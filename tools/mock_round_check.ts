import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { spawn, type ChildProcess } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { GameStateSchema, type AdminSnapshot, type CommandBody, type GameState } from '@quiz/contracts';
import WebSocket from 'ws';
import { analyzeMockRound, type MockRoundSample } from './mock_round_check_analysis';

type CheckRow = { id: string; status: string; reason: string };
type SessionCreated = { sessionId: string; snapshot: AdminSnapshot };
type Options = { base: string; dataDir: string; questions: 10 | 15 | 20; players: number; timeoutMs: number; externalLoad: boolean };
export type MockRoundCheckHooks = {
  onAcceptingQuestionStart?: () => void;
  onAcceptingQuestionEnd?: () => void;
};
type SnapshotEnvelope = { type?: string; payload?: unknown; serverTimeMs?: number };
type EventLoopDelayStats = { resolutionMs: number; samples: number; p50Ms: number; p95Ms: number; p99Ms: number; maxMs: number; meanMs: number };
type SimulatorStopMetrics = { ok: boolean; running: boolean; eventLoopDelay?: EventLoopDelayStats; eventLoopDelayByPhase?: Record<string, EventLoopDelayStats> };
type LoadProducerMessage =
  | { type: 'stop' }
  | { type: 'configure'; base: string; token: string; sessionId: string; players: number; playerOffset: number; totalPlayers: number; producerId: string }
  | { type: 'lobby_complete'; producerId: string; sent: number; received: number; joined: number; dispatchMs: number; responseMs: number }
  | {
    type: 'producer_complete'; producerId: string; lobbySent: number; lobbyReceived: number; lobbyJoined: number;
    answerSent: number; answerReceived: number; answerAccepted: number; questions: number; totalPlayers: number;
    maxDispatchMs: number; slowDispatchPhases: string[]; mockQueueWaitMsSamples: number[];
    mockQueueWaitMs: { count: number; p50: number; p99: number; max: number };
  }
  | { type: 'error'; error: string };
type LoadProducerLobbyMessage = Extract<LoadProducerMessage, { type: 'lobby_complete' }>;
type LoadProducerCompleteMessage = Extract<LoadProducerMessage, { type: 'producer_complete' }>;

const DEFAULT_BASE = 'http://127.0.0.1:8787';
const DEFAULT_QUESTIONS = 10;
const DEFAULT_TIMEOUT_MS = 600_000;
const DEFAULT_API_TIMEOUT_MS = 60_000;
const ADMIN_SNAPSHOT_TIMEOUT_MS = 10_000;

function summarizeNumberSamples(samples: number[]) {
  const sorted = [...samples].sort((left, right) => left - right);
  const percentile = (ratio: number) => sorted[Math.max(0, Math.ceil(sorted.length * ratio) - 1)] ?? 0;
  const round = (value: number) => Number(value.toFixed(2));
  return {
    count: sorted.length,
    p50: round(percentile(0.5)),
    p99: round(percentile(0.99)),
    max: round(sorted.at(-1) ?? 0),
  };
}

function usage() {
  return [
    'Chạy một vòng MOCK trên server đang chạy:',
    '  corepack pnpm exec tsx tools/mock_round_check.ts [--base http://127.0.0.1:8787] [--data-dir data] [--questions 10] [--players 5000] [--external-load]',
    'Server phải dùng cùng QUIZ_DATA_DIR với --data-dir; token chỉ được gửi trong header Authorization.',
  ].join('\n');
}

export function parseMockRoundArgs(args: readonly string[], cwd = process.cwd()): Options | { help: true } {
  const options: Options = {
    base: DEFAULT_BASE,
    dataDir: resolve(cwd, 'data'),
    questions: DEFAULT_QUESTIONS,
    players: 30,
    timeoutMs: DEFAULT_TIMEOUT_MS,
    externalLoad: false,
  };
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index]!;
    if (arg === '--help' || arg === '-h') return { help: true };
    if (arg === '--external-load') {
      options.externalLoad = true;
      continue;
    }
    const value = args[index + 1];
    if (!value || value.startsWith('--')) throw new Error(`Thiếu giá trị cho ${arg}.`);
    if (arg === '--base') options.base = value;
    else if (arg === '--data-dir') options.dataDir = resolve(cwd, value);
    else if (arg === '--questions') options.questions = Number(value) as Options['questions'];
    else if (arg === '--players') options.players = Number(value);
    else if (arg === '--timeout-ms') options.timeoutMs = Number(value);
    else throw new Error(`Tham số không được hỗ trợ: ${arg}.`);
    index += 1;
  }

  const base = new URL(options.base);
  if (base.protocol !== 'http:' || !['127.0.0.1', 'localhost', '[::1]'].includes(base.hostname)) {
    throw new Error('--base chỉ được trỏ tới server HTTP trên localhost để không gửi token ra mạng.');
  }
  if (![10, 15, 20].includes(options.questions)) throw new Error('--questions chỉ nhận 10, 15 hoặc 20 theo contract hiện tại.');
  if (!Number.isInteger(options.players) || options.players < 1 || options.players > 20_000)
    throw new Error('--players phải là số nguyên trong khoảng 1–20000.');
  if (!Number.isInteger(options.timeoutMs) || options.timeoutMs < 30_000 || options.timeoutMs > 1_200_000) {
    throw new Error('--timeout-ms phải nằm trong khoảng 30000–1200000.');
  }
  options.base = base.origin;
  return options;
}

export function splitLoadProducerRanges(totalPlayers: number) {
  const producerCount = totalPlayers < 5_000 ? 1 : Math.min(4, Math.ceil(totalPlayers / 2_500));
  const baseSize = Math.floor(totalPlayers / producerCount);
  const remainder = totalPlayers % producerCount;
  let playerOffset = 0;
  return Array.from({ length: producerCount }, (_, index) => {
    const players = baseSize + (index < remainder ? 1 : 0);
    const range = { producerId: `p${index + 1}`, playerOffset, players };
    playerOffset += players;
    return range;
  });
}

function isAdminSnapshot(value: unknown): value is AdminSnapshot {
  if (!value || typeof value !== 'object') return false;
  const snapshot = value as Partial<AdminSnapshot>;
  return Boolean(
    snapshot.public
      && GameStateSchema.safeParse(snapshot.public.state).success
      && typeof snapshot.public.stateVersion === 'number'
      && snapshot.metrics
      && typeof snapshot.metrics.accepted === 'number',
  );
}

function sampleFromSnapshot(snapshot: AdminSnapshot, atMs: number): MockRoundSample {
  return {
    atMs,
    state: snapshot.public.state,
    questionCount: snapshot.public.round?.questionCount ?? null,
    acceptedAnswers: snapshot.metrics.accepted,
    podium: snapshot.public.podium,
  };
}

class AdminSnapshotMonitor {
  readonly samples: MockRoundSample[] = [];
  latest: AdminSnapshot | null = null;
  private readonly socket: WebSocket;
  private readonly onStateChange?: (snapshot: AdminSnapshot) => void;
  private priorState: GameState | null = null;
  private closedError: Error | null = null;
  private waiters = new Set<() => void>();

  private constructor(socket: WebSocket, onStateChange?: (snapshot: AdminSnapshot) => void) {
    this.socket = socket;
    this.onStateChange = onStateChange;
    socket.on('message', (data) => this.onMessage(data));
    socket.on('error', (error) => {
      this.closedError = error instanceof Error ? error : new Error('WebSocket lỗi.');
      this.notify();
    });
    socket.on('close', (code) => {
      this.closedError ??= new Error(`WebSocket đóng trước khi vòng hoàn tất (mã ${code}).`);
      this.notify();
    });
  }

  static async connect(base: string, token: string, onStateChange?: (snapshot: AdminSnapshot) => void) {
    const url = new URL('/ws', base);
    url.protocol = 'ws:';
    const socket = new WebSocket(url, { handshakeTimeout: ADMIN_SNAPSHOT_TIMEOUT_MS });
    const monitor = new AdminSnapshotMonitor(socket, onStateChange);
    await new Promise<void>((resolveOpen, rejectOpen) => {
      const timer = setTimeout(() => rejectOpen(new Error('Hết giờ chờ WebSocket mở.')), ADMIN_SNAPSHOT_TIMEOUT_MS);
      socket.once('open', () => {
        clearTimeout(timer);
        socket.send(JSON.stringify({ type: 'HELLO', role: 'admin', token }));
        resolveOpen();
      });
      socket.once('error', (error) => {
        clearTimeout(timer);
        rejectOpen(error);
      });
    });
    await monitor.waitForSnapshot(() => true, ADMIN_SNAPSHOT_TIMEOUT_MS);
    return monitor;
  }

  private onMessage(data: WebSocket.RawData) {
    let envelope: SnapshotEnvelope;
    try {
      envelope = JSON.parse(data.toString()) as SnapshotEnvelope;
    } catch {
      return;
    }
    if (envelope.type !== 'ADMIN_SNAPSHOT' || !isAdminSnapshot(envelope.payload)) return;
    const snapshot = envelope.payload;
    const state = snapshot.public.state;
    if (state !== this.priorState) this.onStateChange?.(snapshot);
    this.priorState = state;
    this.latest = snapshot;
    this.samples.push(sampleFromSnapshot(snapshot, typeof envelope.serverTimeMs === 'number' ? envelope.serverTimeMs : Date.now()));
    this.notify();
  }

  private notify() {
    for (const wake of this.waiters) wake();
    this.waiters.clear();
  }

  async waitForSnapshot(predicate: (snapshot: AdminSnapshot) => boolean, timeoutMs: number) {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      if (this.latest && predicate(this.latest)) return this.latest;
      if (this.closedError) throw this.closedError;
      await new Promise<void>((resolveWake) => {
        const timer = setTimeout(() => {
          this.waiters.delete(wake);
          resolveWake();
        }, Math.min(100, Math.max(1, deadline - Date.now())));
        const wake = () => {
          clearTimeout(timer);
          resolveWake();
        };
        this.waiters.add(wake);
      });
    }
    throw new Error(`Hết giờ chờ snapshot${this.latest ? ` ở pha ${this.latest.public.state}` : ''}.`);
  }

  async waitForState(state: GameState, timeoutMs: number) {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      const reached = this.samples.some((sample) => sample.state === state);
      if (reached) return;
      if (this.closedError) throw this.closedError;
      await new Promise<void>((resolveWake) => {
        const timer = setTimeout(() => {
          this.waiters.delete(wake);
          resolveWake();
        }, Math.min(100, Math.max(1, deadline - Date.now())));
        const wake = () => {
          clearTimeout(timer);
          resolveWake();
        };
        this.waiters.add(wake);
      });
    }
    throw new Error(`Hết giờ chờ pha ${state}; trạng thái gần nhất là ${this.latest?.public.state ?? 'chưa có snapshot'}.`);
  }

  async close() {
    if (this.socket.readyState === WebSocket.CLOSED) return;
    await new Promise<void>((resolveClose) => {
      const timer = setTimeout(() => {
        this.socket.terminate();
        resolveClose();
      }, 1_000);
      this.socket.once('close', () => {
        clearTimeout(timer);
        resolveClose();
      });
      if (this.socket.readyState === WebSocket.OPEN) this.socket.close();
      else this.socket.terminate();
    });
  }
}

function errorDetails(value: unknown) {
  if (!value || typeof value !== 'object') return '';
  const body = value as { code?: unknown; message?: unknown };
  const code = typeof body.code === 'string' ? body.code : '';
  const message = typeof body.message === 'string' ? body.message : '';
  return [code, message].filter(Boolean).join(': ');
}

type StateVersionSnapshot = { public: { stateVersion: number } };

/** The cleanup STOP is the only command allowed to retry a stale UI version. */
export async function commandWithStaleStateVersionRetry<T>(
  initial: StateVersionSnapshot,
  readLatest: () => Promise<StateVersionSnapshot>,
  send: (expectedStateVersion: number) => Promise<T>,
  maxRetries = 3,
): Promise<T> {
  let stateVersion = initial.public.stateVersion;
  for (let retry = 0; ; retry += 1) {
    try {
      return await send(stateVersion);
    } catch (error) {
      const staleStateVersion = error instanceof Error && /HTTP 409.*STALE_STATE_VERSION/.test(error.message);
      if (!staleStateVersion || retry >= maxRetries) throw error;
      stateVersion = (await readLatest()).public.stateVersion;
    }
  }
}

async function apiRequest<T>(base: string, token: string, path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(new URL(path, `${base}/`), {
    ...init,
    headers: {
      authorization: `Bearer ${token}`,
      ...(init.body ? { 'content-type': 'application/json' } : {}),
      ...init.headers,
    },
    signal: init.signal ?? AbortSignal.timeout(DEFAULT_API_TIMEOUT_MS),
  });
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const detail = errorDetails(body);
    throw new Error(`${init.method ?? 'GET'} ${path} → HTTP ${response.status}${detail ? ` — ${detail}` : ''}`);
  }
  return body as T;
}

function printPreflight(checks: readonly CheckRow[]) {
  console.log('Preflight:');
  for (const check of checks) console.log(`  ${check.status.padEnd(10)} ${check.id}: ${check.reason}`);
}

function formatDuration(durationMs: number) {
  return `${(durationMs / 1_000).toFixed(2)}s`;
}

function waitForExit(child: ChildProcess, timeoutMs: number) {
  if (child.exitCode !== null || child.signalCode !== null) return Promise.resolve(true);
  return new Promise<boolean>((resolveExit) => {
    const finish = (exited: boolean) => {
      clearTimeout(timer);
      child.off('exit', onExit);
      resolveExit(exited);
    };
    const onExit = () => finish(true);
    const timer = setTimeout(() => finish(false), timeoutMs);
    child.once('exit', onExit);
  });
}

function waitForProducerMessage<T extends LoadProducerLobbyMessage | LoadProducerCompleteMessage>(
  child: ChildProcess,
  isExpected: (message: LoadProducerMessage) => message is T,
  timeoutMs: number,
) {
  return new Promise<T>((resolveMessage, rejectMessage) => {
    const finish = (error: Error | null, message?: T) => {
      clearTimeout(timer);
      child.off('message', onMessage);
      child.off('exit', onExit);
      if (error) rejectMessage(error);
      else resolveMessage(message!);
    };
    const onMessage = (message: LoadProducerMessage) => {
      if (message?.type === 'error') finish(new Error(message.error));
      else if (isExpected(message)) finish(null, message);
    };
    const onExit = (code: number | null, signal: NodeJS.Signals | null) =>
      finish(new Error(`Tiến trình phát tải dừng trước khi gửi đủ kết quả (exit=${code ?? '—'}, signal=${signal ?? '—'}).`));
    const timer = setTimeout(() => finish(new Error('Hết giờ chờ tiến trình phát tải gửi kết quả.')), timeoutMs);
    if (child.exitCode !== null || child.signalCode !== null) {
      finish(new Error('Tiến trình phát tải đã dừng trước thông điệp cần chờ.'));
      return;
    }
    child.on('message', onMessage);
    child.once('exit', onExit);
  });
}

export async function runMockRoundCheck(
  args: readonly string[] = process.argv.slice(2),
  hooks: MockRoundCheckHooks = {},
): Promise<string | null> {
  const options = parseMockRoundArgs(args);
  if ('help' in options) {
    console.log(usage());
    return null;
  }

  const tokenPath = join(options.dataDir, 'admin-token.txt');
  const token = (await readFile(tokenPath, 'utf8')).trim();
  if (!token) throw new Error(`Không có admin token trong ${tokenPath}.`);

  let monitor: AdminSnapshotMonitor | null = null;
  let sessionId: string | null = null;
  let simulatorStarted = false;
  let loadProducers: ChildProcess[] = [];
  let loadProducerLobby: Promise<LoadProducerLobbyMessage[]> | null = null;
  let loadProducerCompletion: Promise<LoadProducerCompleteMessage[]> | null = null;
  let roundComplete = false;
  let cleanupError: string | null = null;
  const request = <T>(path: string, init?: RequestInit) => apiRequest<T>(options.base, token, path, init);
  const command = async <T = unknown>(
    body: CommandBody,
    fallbackSnapshot?: AdminSnapshot,
    retryStaleStateVersion = false,
  ): Promise<T> => {
    if (!sessionId) throw new Error('Chưa có phiên để gửi lệnh.');
    const snapshot = fallbackSnapshot ?? monitor?.latest ?? await request<AdminSnapshot>(
      `/api/sessions/${encodeURIComponent(sessionId)}/state`,
    );
    const send = (expectedStateVersion: number) => request<T>(
      `/api/sessions/${encodeURIComponent(sessionId!)}/commands`,
      {
        method: 'POST',
        body: JSON.stringify({
          commandId: randomUUID(),
          expectedStateVersion,
          operatorId: 'mock-round-check',
          requestedAtMs: Date.now(),
          command: body,
        }),
      },
    );
    return retryStaleStateVersion
      ? commandWithStaleStateVersionRetry(snapshot, async () =>
        request<AdminSnapshot>(`/api/sessions/${encodeURIComponent(sessionId!)}/state`), send)
      : send(snapshot.public.stateVersion);
  };

  try {
    const preflight = await request<{ checks?: CheckRow[] }>('/api/preflight');
    printPreflight(Array.isArray(preflight.checks) ? preflight.checks : []);

    const created = await request<SessionCreated>('/api/sessions', {
      method: 'POST',
      body: JSON.stringify({
        name: `Kiểm tra MOCK ${new Date().toISOString()}`,
        config: {
          mode: 'MOCK',
          packId: 'demo',
          allowDemoQuestions: true,
          questionsPerRound: options.questions,
          mcVoiceEnabled: true,
          leaderboardInterval: 1,
          speedMultiplier: 2,
          timings: {
            lobbyMs: 0,
            prepareMs: 500,
            // speedMultiplier=2 gives the 20k burst a full two-second answer window.
            answerMs: 4_000,
            revealMs: 500,
            leaderboardMs: 500,
            bigLeaderboardMs: 500,
            roundEndMs: 500,
            victoryMs: 1_000,
            intermissionMs: 1_000,
          },
        },
      }),
    });
    sessionId = created.sessionId;
    console.log(`Phiên MOCK: ${sessionId} · ${options.questions} câu`);

    let profileAcceptingQuestion = false;
    monitor = await AdminSnapshotMonitor.connect(options.base, token, (snapshot) => {
      const state = snapshot.public.state;
      if (state === 'ACCEPTING' && !profileAcceptingQuestion) {
        profileAcceptingQuestion = true;
        hooks.onAcceptingQuestionStart?.();
      } else if (state !== 'ACCEPTING' && profileAcceptingQuestion) {
        profileAcceptingQuestion = false;
        hooks.onAcceptingQuestionEnd?.();
      }
      console.log(`  Pha: ${state}`);
    });
    await monitor.waitForSnapshot((snapshot) => snapshot.public.sessionId === sessionId, ADMIN_SNAPSHOT_TIMEOUT_MS);

    const simulator = await request<{ ok: boolean; running: boolean; players: number }>(
      `/api/sessions/${encodeURIComponent(sessionId)}/simulator`,
      {
        method: 'POST',
        body: JSON.stringify({
          action: 'START',
          players: options.externalLoad ? 1 : options.players,
          accuracy: 0.72,
          participation: options.externalLoad ? 0 : 1,
          spamRate: 0,
          noiseRate: 0,
          lateRate: 0,
          answerBurstWindowMs: 2_000,
          seed: 20261112,
        }),
      },
    );
    if (!simulator.ok || !simulator.running) throw new Error('Server không khởi động được MOCK simulator.');
    simulatorStarted = true;

    if (options.externalLoad) {
      const producerPath = join(dirname(fileURLToPath(import.meta.url)), 'mock_round_load_producer.mjs');
      const ranges = splitLoadProducerRanges(options.players);
      loadProducers = ranges.map(() => spawn(process.execPath, [producerPath], {
        cwd: dirname(fileURLToPath(import.meta.url)),
        env: process.env,
        stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
        windowsHide: true,
      }));
      const relayProducerOutput = (chunk: Buffer) => process.stdout.write(`[load producer] ${chunk.toString('utf8')}`);
      for (const producer of loadProducers) {
        producer.stdout?.on('data', relayProducerOutput);
        producer.stderr?.on('data', relayProducerOutput);
        producer.once('error', (error) => { cleanupError ??= `Không khởi động được tiến trình phát tải: ${error.message}`; });
      }
      loadProducerLobby = Promise.all(loadProducers.map((producer) =>
        waitForProducerMessage(producer, (message): message is LoadProducerLobbyMessage => message.type === 'lobby_complete', options.timeoutMs)));
      loadProducerCompletion = Promise.all(loadProducers.map((producer) =>
        waitForProducerMessage(producer, (message): message is LoadProducerCompleteMessage => message.type === 'producer_complete', options.timeoutMs)));
      loadProducers.forEach((producer, index) => producer.send({
        type: 'configure', base: options.base, token, sessionId, totalPlayers: options.players, ...ranges[index]!,
      }));
    }

    await command({ type: 'OPEN_LOBBY' });
    await monitor.waitForState('LOBBY', 5_000);
    if (loadProducerLobby) {
      const lobby = await loadProducerLobby;
      const aggregate = lobby.reduce((sum, item) => ({
        sent: sum.sent + item.sent, received: sum.received + item.received, joined: sum.joined + item.joined,
      }), { sent: 0, received: 0, joined: 0 });
      const state = await request<AdminSnapshot>(`/api/sessions/${encodeURIComponent(sessionId)}/state`);
      const audience = state.public.audience;
      const occupied = audience?.seats.filter((seat) => seat.occupant !== null).length ?? 0;
      const queued = audience?.queued ?? -1;
      const total = audience?.total ?? -1;
      if (aggregate.sent !== options.players || aggregate.received !== options.players || aggregate.joined !== options.players
        || occupied !== Math.min(30, options.players) || queued !== Math.max(0, options.players - 30) || total !== options.players)
        throw new Error(`Số người ở sảnh sai: ${JSON.stringify({ ...aggregate, occupied, queued, total, producers: lobby })}.`);
      console.log(`LOAD_PRODUCERS count=${loadProducers.length} players=${options.players} lobbySent=${aggregate.sent} lobbyReceived=${aggregate.received} joined=${aggregate.joined}`);
    }
    await command({ type: 'START_ROUND', questionCount: options.questions });
    await monitor.waitForState('VICTORY', options.timeoutMs);
    if (loadProducerCompletion) {
      const completions = await loadProducerCompletion;
      const totals = completions.reduce((sum, item) => ({
        answerSent: sum.answerSent + item.answerSent,
        answerReceived: sum.answerReceived + item.answerReceived,
        answerAccepted: sum.answerAccepted + item.answerAccepted,
        lobbySent: sum.lobbySent + item.lobbySent,
        lobbyReceived: sum.lobbyReceived + item.lobbyReceived,
        lobbyJoined: sum.lobbyJoined + item.lobbyJoined,
      }), { answerSent: 0, answerReceived: 0, answerAccepted: 0, lobbySent: 0, lobbyReceived: 0, lobbyJoined: 0 });
      const expectedAnswers = options.players * options.questions;
      if (totals.answerSent !== expectedAnswers || totals.answerReceived !== totals.answerSent
        || totals.answerAccepted !== totals.answerSent || totals.lobbySent !== options.players
        || totals.lobbyReceived !== options.players || totals.lobbyJoined !== options.players)
        throw new Error(`Tổng phát tải producer không khớp: ${JSON.stringify({ ...totals, expectedAnswers, completions })}.`);
      console.log(`LOAD_AGGREGATE sent=${totals.answerSent} received=${totals.answerReceived} accepted=${totals.answerAccepted} expected=${expectedAnswers}`);
      const mockQueueWaitMs = summarizeNumberSamples(completions.flatMap((item) => item.mockQueueWaitMsSamples));
      console.log(`LOAD_MOCK_QUEUE_WAIT ${JSON.stringify(mockQueueWaitMs)}`);
      for (const producer of loadProducers) {
        if (!await waitForExit(producer, 10_000))
          throw new Error('Tiến trình phát tải không dừng sau khi server vào VICTORY.');
        if (producer.exitCode !== 0)
          throw new Error(`Tiến trình phát tải thoát với mã ${producer.exitCode}.`);
      }
      const maxDispatchMs = Math.max(0, ...completions.map((item) => item.maxDispatchMs));
      const slowDispatches = completions.flatMap((item) => item.slowDispatchPhases.map((phase) => `${item.producerId}:${phase}`));
      console.log(`LOAD_PRODUCER_DISPATCH maxMs=${maxDispatchMs} limitMs=1000 slowCount=${slowDispatches.length} slowPhases=${slowDispatches.length ? slowDispatches.join('|') : 'none'}`);
      loadProducers = [];
      if (slowDispatches.length > 0)
        throw new Error(`Producer gửi payload vượt giới hạn 1000ms: ${slowDispatches.join(', ')}.`);
    }

    const endedAtMs = Date.now();
    const analysis = analyzeMockRound(monitor.samples, options.questions, endedAtMs);
    console.log(`\nServer nhận và chấp nhận: ${analysis.acceptedAnswers} đáp án (đếm từ AdminSnapshot phía server).`);
    const expectedAnswers = options.players * options.questions;
    console.log('Thời gian từng pha:');
    for (const visit of analysis.phaseVisits) console.log(`  ${visit.state.padEnd(12)} ${formatDuration(visit.durationMs)}`);
    console.log('Top 3 cuối:');
    if (analysis.top3.length === 0) console.log('  (không có người chơi trên bục)');
    for (const player of analysis.top3) console.log(`  #${player.rank} ${player.safeDisplayName} — ${player.score} điểm${player.tied ? ' (đồng hạng)' : ''}`);

    const failures = [
      ...(analysis.missingPhases.length ? [`thiếu pha ${analysis.missingPhases.join(', ')}`] : []),
      ...(!analysis.phaseOrderValid ? ['thứ tự pha không hợp lệ'] : []),
      ...(analysis.questionCount !== options.questions ? [`server chạy ${analysis.questionCount ?? 'không rõ'} câu thay vì ${options.questions}`] : []),
      ...(analysis.top3.length === 0 ? ['không có Top 3 cuối'] : []),
      ...(analysis.acceptedAnswers !== expectedAnswers
        ? [`nhận ${analysis.acceptedAnswers}/${expectedAnswers} đáp án trong hạn`] : []),
    ];
    if (!analysis.complete || failures.length > 0)
      throw new Error(failures.join('; ') || 'kết quả vòng chưa hoàn tất');
    roundComplete = true;
  } finally {
    if (sessionId) {
      for (const producer of loadProducers) {
        if (producer.exitCode !== null || producer.signalCode !== null) continue;
        try {
          producer.send({ type: 'stop' } satisfies LoadProducerMessage);
          if (!await waitForExit(producer, 3_000)) producer.kill('SIGTERM');
        } catch {
          producer.kill('SIGTERM');
        }
      }
      if (simulatorStarted) {
        try {
          const stopped = await request<SimulatorStopMetrics>(`/api/sessions/${encodeURIComponent(sessionId)}/simulator`, {
            method: 'POST',
            body: JSON.stringify({ action: 'STOP' }),
          });
          if (stopped.eventLoopDelay) {
            const stats = stopped.eventLoopDelay;
            console.log(`Event-loop delay trong tiến trình server (resolution ${stats.resolutionMs} ms, ${stats.samples} samples): ` +
              `p50=${stats.p50Ms} ms · p95=${stats.p95Ms} ms · p99=${stats.p99Ms} ms · max=${stats.maxMs} ms · mean=${stats.meanMs} ms`);
          }
          for (const [phase, stats] of Object.entries(stopped.eventLoopDelayByPhase ?? {})) {
            const label = phase === 'ACCEPTING' ? 'ANSWER' : phase;
            console.log(`Event-loop server phase ${label} (20 ms timer-lateness samples, ${stats.samples}): ` +
              `p50=${stats.p50Ms} ms · p95=${stats.p95Ms} ms · p99=${stats.p99Ms} ms · max=${stats.maxMs} ms · mean=${stats.meanMs} ms`);
          }
          if (!stopped.ok || stopped.running) cleanupError = 'Simulator MOCK chưa dừng sạch.';
        } catch (error) {
          cleanupError = error instanceof Error ? error.message : 'Không dừng được simulator MOCK.';
        }
      }
      try {
        const state = await request<AdminSnapshot>(`/api/sessions/${encodeURIComponent(sessionId)}/state`);
        if (state.sessionStatus === 'OPEN') {
          const stopped = await command<{ ok: boolean; message?: string }>(
            { type: 'STOP', reason: 'Kết thúc kiểm tra MOCK' }, state, true);
          if (!stopped.ok) cleanupError ??= stopped.message ?? 'Server từ chối dừng phiên MOCK.';
        }
        const finalState = await request<AdminSnapshot>(`/api/sessions/${encodeURIComponent(sessionId)}/state`);
        if (finalState.sessionStatus === 'OPEN') cleanupError ??= 'Phiên MOCK vẫn mở sau lệnh STOP.';
      } catch (error) {
        cleanupError ??= error instanceof Error ? error.message : 'Không dừng được phiên MOCK.';
      }
    }
    await monitor?.close();
    if (cleanupError) throw new Error(`Không dọn phiên MOCK sạch: ${cleanupError}`);
  }
  if (roundComplete) console.log('\nMOCK_ROUND_CHECK_PASSED');
  return roundComplete ? sessionId : null;
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  runMockRoundCheck().catch((error: unknown) => {
    console.error(`MOCK_ROUND_CHECK_FAILED — ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  });
}
