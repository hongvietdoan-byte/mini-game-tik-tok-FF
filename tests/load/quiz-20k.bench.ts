import { randomUUID } from 'node:crypto';
import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { createRequire } from 'node:module';
import { createServer } from 'node:net';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { access, mkdir, mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { runMockRoundCheck } from '../../tools/mock_round_check';
import WebSocket, { type RawData } from 'ws';

type Options = {
  sourceDb: string | null;
  players: number;
  questions: number;
  timeoutMs: number;
  persistenceMode: 'sync' | 'worker';
  walAutoCheckpointPages: number | null;
  cpuProfile: boolean;
  help: boolean;
};

type SqliteStats = { players: number; duplicateSourceIds: number };
type SqliteConnection = {
  backup(destination: string): Promise<void>;
  prepare(sql: string): { get(): SqliteStats; run(...values: unknown[]): { changes: number } };
  close(): void;
};
type SqliteConstructor = new (path: string, options?: { readonly?: boolean; fileMustExist?: boolean }) => SqliteConnection;
type CpuProfile = {
  nodes?: { id?: number; callFrame?: { functionName?: string; url?: string; lineNumber?: number }; hitCount?: number }[];
  samples?: number[];
  timeDeltas?: number[];
};
type InspectorTarget = { webSocketDebuggerUrl?: string };

class CpuProfiler {
  private readonly socket: WebSocket;
  private nextId = 1;
  private readonly pending = new Map<number, { resolve(value: unknown): void; reject(error: Error): void; timer: NodeJS.Timeout }>();

  private constructor(socket: WebSocket) {
    this.socket = socket;
    socket.on('message', (data: RawData) => {
      let message: { id?: number; result?: unknown; error?: { message?: string } };
      try { message = JSON.parse(data.toString()) as typeof message; }
      catch { return; }
      if (typeof message.id !== 'number') return;
      const pending = this.pending.get(message.id);
      if (!pending) return;
      clearTimeout(pending.timer);
      this.pending.delete(message.id);
      if (message.error) pending.reject(new Error(message.error.message ?? 'Inspector command thất bại.'));
      else pending.resolve(message.result);
    });
  }

  static async connect(port: number) {
    const response = await fetch(`http://127.0.0.1:${port}/json/list`, { signal: AbortSignal.timeout(3_000) });
    if (!response.ok) throw new Error(`Inspector trả HTTP ${response.status}.`);
    const targets = await response.json() as InspectorTarget[];
    const url = targets.find((target) => target.webSocketDebuggerUrl)?.webSocketDebuggerUrl;
    if (!url) throw new Error('Inspector không công bố WebSocket cục bộ.');
    const socket = new WebSocket(url, { handshakeTimeout: 3_000 });
    await new Promise<void>((resolveOpen, rejectOpen) => {
      socket.once('open', resolveOpen);
      socket.once('error', rejectOpen);
    });
    return new CpuProfiler(socket);
  }

  private request<T>(method: string): Promise<T> {
    const id = this.nextId++;
    return new Promise<T>((resolveResult, rejectResult) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        rejectResult(new Error(`Inspector timeout: ${method}.`));
      }, 30_000);
      this.pending.set(id, { resolve: (value) => resolveResult(value as T), reject: rejectResult, timer });
      this.socket.send(JSON.stringify({ id, method }));
    });
  }

  async start() {
    await this.request('Profiler.enable');
    await this.request('Profiler.start');
  }

  async stop() {
    const result = await this.request<{ profile?: CpuProfile }>('Profiler.stop');
    return result.profile ?? { nodes: [] };
  }

  close() {
    this.socket.close();
  }
}

const PROJECT_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const DEFAULT_PLAYERS = 20_000;
const DEFAULT_QUESTIONS = 15;
const DEFAULT_TIMEOUT_MS = 600_000;
const START_TIMEOUT_MS = 30_000;
const SERVER_STOP_TIMEOUT_MS = 8_000;
const TEMP_PREFIX = '.tmp-c0420-bench-';

function usage() {
  return [
    'Đo một vòng MOCK 15 câu với server con, bản sao SQLite thật, tự dọn thư mục tạm.',
    '  corepack pnpm exec tsx tests/load/quiz-20k.bench.ts [--players 20000] [--questions 15]',
    '    [--source-db data/quiz.db] [--persist-mode sync|worker] [--wal-autocheckpoint-pages 0] [--timeout-ms 600000] [--no-cpu-prof]',
    'Mặc định: DB ở checkout chính, 20000 người, 15 câu, chế độ worker.',
    'Có thể đặt QUIZ_BENCH_SOURCE_DB thay cho --source-db. DB gốc chỉ được mở read-only.',
  ].join('\n');
}

function parseArgs(args: readonly string[]): Options {
  const options: Options = {
    sourceDb: process.env.QUIZ_BENCH_SOURCE_DB?.trim() || null,
    players: DEFAULT_PLAYERS,
    questions: DEFAULT_QUESTIONS,
    timeoutMs: DEFAULT_TIMEOUT_MS,
    persistenceMode: 'worker',
    walAutoCheckpointPages: null,
    cpuProfile: true,
    help: false,
  };

  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index]!;
    if (arg === '--help' || arg === '-h') {
      options.help = true;
      continue;
    }
    if (arg === '--no-cpu-prof') {
      options.cpuProfile = false;
      continue;
    }
    const value = args[index + 1];
    if (!value || value.startsWith('--')) throw new Error(`Thiếu giá trị cho ${arg}.`);
    if (arg === '--source-db') options.sourceDb = value;
    else if (arg === '--players') options.players = Number(value);
    else if (arg === '--questions') options.questions = Number(value);
    else if (arg === '--timeout-ms') options.timeoutMs = Number(value);
    else if (arg === '--persist-mode' && (value === 'sync' || value === 'worker')) options.persistenceMode = value;
    else if (arg === '--wal-autocheckpoint-pages') options.walAutoCheckpointPages = Number(value);
    else throw new Error(`Tham số không được hỗ trợ hoặc không hợp lệ: ${arg}.`);
    index += 1;
  }

  if (!Number.isInteger(options.players) || options.players < 1 || options.players > 20_000)
    throw new Error('--players phải là số nguyên trong khoảng 1–20000.');
  if (![10, 15, 20].includes(options.questions))
    throw new Error('--questions chỉ nhận 10, 15 hoặc 20 theo contract hiện tại.');
  if (!Number.isInteger(options.timeoutMs) || options.timeoutMs < 30_000 || options.timeoutMs > 1_200_000)
    throw new Error('--timeout-ms phải nằm trong khoảng 30000–1200000.');
  if (options.walAutoCheckpointPages !== null &&
    (!Number.isInteger(options.walAutoCheckpointPages) || options.walAutoCheckpointPages < 0))
    throw new Error('--wal-autocheckpoint-pages phải là số nguyên không âm.');
  return options;
}

function mainCheckoutRoot() {
  const commonDir = execFileSync('git', ['rev-parse', '--git-common-dir'], {
    cwd: PROJECT_ROOT,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();
  if (!commonDir) throw new Error('Không xác định được thư mục Git dùng chung để tìm DB gốc.');
  return dirname(isAbsolute(commonDir) ? commonDir : resolve(PROJECT_ROOT, commonDir));
}

function sqliteConstructor(): SqliteConstructor {
  const requireFromPersistence = createRequire(join(PROJECT_ROOT, 'packages', 'persistence', 'package.json'));
  return requireFromPersistence('better-sqlite3') as SqliteConstructor;
}

async function snapshotDatabase(sourcePath: string, destinationPath: string) {
  const Database = sqliteConstructor();
  const source = new Database(sourcePath, { readonly: true, fileMustExist: true });
  try {
    // SQLite backup API takes a consistent snapshot even when the live DB uses WAL.
    await source.backup(destinationPath);
  } finally {
    source.close();
  }
}

function closeOpenSessionsInCopy(databasePath: string) {
  const Database = sqliteConstructor();
  const db = new Database(databasePath, { fileMustExist: true });
  try {
    // A copied live DB may contain an OPEN TikTok session. Close only the disposable
    // clone, before server startup, so this benchmark can never reconnect to TikTok.
    return db.prepare(
      "UPDATE live_sessions SET status = 'CLOSED', closed_at_ms = COALESCE(closed_at_ms, ?) WHERE status = 'OPEN'",
    ).run(Date.now()).changes;
  } finally {
    db.close();
  }
}

function readSqliteStats(databasePath: string): SqliteStats {
  const Database = sqliteConstructor();
  const db = new Database(databasePath, { readonly: true, fileMustExist: true });
  try {
    return db.prepare(`
      SELECT
        (SELECT COUNT(*) FROM players) AS players,
        (SELECT COUNT(*) FROM (
          SELECT 1 FROM players GROUP BY source, source_user_id HAVING COUNT(*) > 1
        )) AS duplicateSourceIds
    `).get();
  } finally {
    db.close();
  }
}

async function freePort() {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const server = createServer();
    const port = await new Promise<number>((resolvePort, rejectPort) => {
      server.once('error', rejectPort);
      server.listen(0, '127.0.0.1', () => {
        const address = server.address();
        if (!address || typeof address === 'string') {
          rejectPort(new Error('Không lấy được cổng localhost trống.'));
          return;
        }
        resolvePort(address.port);
      });
    });
    await new Promise<void>((resolveClose, rejectClose) =>
      server.close((error) => error ? rejectClose(error) : resolveClose()),
    );
    if (port !== 8787) return port;
  }
  throw new Error('Không cấp được cổng riêng khác 8787.');
}

async function waitForHealth(child: ChildProcess, base: string) {
  const deadline = Date.now() + START_TIMEOUT_MS;
  while (Date.now() < deadline) {
    if (child.exitCode !== null || child.signalCode !== null)
      throw new Error(`Server con thoát trước khi sẵn sàng (exit=${child.exitCode ?? '—'}, signal=${child.signalCode ?? '—'}).`);
    try {
      const response = await fetch(new URL('/health', base), { signal: AbortSignal.timeout(1_000) });
      if (response.ok) return;
    } catch {
      // Server đang khởi động; thử lại trong giới hạn 30 giây.
    }
    await delay(100);
  }
  throw new Error(`Server con không sẵn sàng sau ${START_TIMEOUT_MS} ms.`);
}

async function waitForExit(child: ChildProcess, timeoutMs: number) {
  if (child.exitCode !== null || child.signalCode !== null) return true;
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

async function stopServer(child: ChildProcess | null) {
  if (!child || child.exitCode !== null || child.signalCode !== null) return;
  child.kill(process.platform === 'win32' ? 'SIGINT' : 'SIGTERM');
  if (await waitForExit(child, SERVER_STOP_TIMEOUT_MS)) return;

  if (process.platform === 'win32' && child.pid) {
    try {
      execFileSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
    } catch {
      // The process may have exited between the timeout and taskkill.
    }
  } else {
    child.kill('SIGKILL');
  }
  if (!await waitForExit(child, 3_000)) throw new Error('Không dừng được server con benchmark.');
}

function childEnvironment(
  dataDir: string,
  databasePath: string,
  port: number,
  persistMode: Options['persistenceMode'],
  walAutoCheckpointPages: number | null,
) {
  const env: NodeJS.ProcessEnv = { ...process.env };
  // The benchmark uses no provider credentials or live connector credentials.
  for (const key of Object.keys(env)) {
    if (/^(CLIPAI_TOKEN|DEEPIX_TOKEN|TIKTOK_|.*COOKIE$|.*API_KEY$)/i.test(key)) delete env[key];
  }
  env.QUIZ_HOST = '127.0.0.1';
  env.QUIZ_PORT = String(port);
  env.QUIZ_DATA_DIR = dataDir;
  env.QUIZ_DB = databasePath;
  env.QUIZ_THEMES_DIR = join(dataDir, 'themes');
  env.QUIZ_PERSIST_MODE = persistMode;
  if (walAutoCheckpointPages !== null)
    env.QUIZ_WAL_AUTOCHECKPOINT_PAGES = String(walAutoCheckpointPages);
  env.QUIZ_LOG = '0';
  env.QUIZ_PHASE_EVENT_LOOP_METRICS = '1';
  env.QUIZ_BENCH_LOAD_ENDPOINT = '1';
  env.QUIZ_BENCH_PROFILE_STEPS = '1';
  env.QUIZ_BENCH_PROFILE_MIN_MS = '1';
  return env;
}

function printCpuHotspots(profile: CpuProfile) {
  if (!profile.nodes?.length) {
    console.log('CPU profile: Inspector không trả mẫu CPU.');
    return;
  }
  const sampledSelfMs = new Map<number, number>();
  for (const [index, nodeId] of (profile.samples ?? []).entries()) {
    const deltaUs = profile.timeDeltas?.[index] ?? 1_000;
    sampledSelfMs.set(nodeId, (sampledSelfMs.get(nodeId) ?? 0) + deltaUs / 1_000);
  }
  const frames = new Map<string, { selfMs: number; file: string; line: number; fn: string }>();
  for (const node of profile.nodes) {
    const frame = node.callFrame;
    const url = frame?.url ?? '';
    const file = url.startsWith('file:')
      ? relative(PROJECT_ROOT, fileURLToPath(url)).replaceAll('\\', '/')
      : url || '(native)';
    if (file === '.' || file.startsWith('../') || file.includes('/node_modules/')) continue;
    const line = Math.max(1, (frame?.lineNumber ?? 0) + 1);
    const fn = frame?.functionName?.trim() || '(anonymous)';
    const key = `${file}:${line}:${fn}`;
    const prior = frames.get(key);
    const selfMs = profile.samples?.length
      ? sampledSelfMs.get(node.id ?? -1) ?? 0
      : (node.hitCount ?? 0);
    frames.set(key, { selfMs: (prior?.selfMs ?? 0) + selfMs, file, line, fn });
  }
  const top = [...frames.values()].sort((a, b) => b.selfMs - a.selfMs).filter((entry) => entry.selfMs > 0).slice(0, 10);
  console.log(`CPU hot spots (self time in one ACCEPTING question; nodes=${profile.nodes.length}, samples=${profile.samples?.length ?? 0}):`);
  if (top.length === 0) console.log(`  Không có mẫu CPU trong mã checkout (nodes=${profile.nodes.length}, samples=${profile.samples?.length ?? 0}).`);
  for (const entry of top) console.log(`  ${entry.file}:${entry.line} ${entry.fn} — ${entry.selfMs.toFixed(2)} ms self`);
}

function assertOwnedTempDir(path: string) {
  const root = resolve(PROJECT_ROOT);
  const candidate = resolve(path);
  const rel = relative(root, candidate);
  if (!rel || rel.startsWith(`..${sep}`) || rel === '..' || isAbsolute(rel) || !candidate.includes(TEMP_PREFIX))
    throw new Error(`Từ chối dọn đường dẫn tạm ngoài vùng benchmark: ${candidate}`);
}

async function run() {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) {
    console.log(usage());
    return;
  }

  const sourcePath = resolve(mainCheckoutRoot(), options.sourceDb ?? 'data/quiz.db');
  await access(sourcePath).catch(() => {
    throw new Error(`Không tìm thấy DB nguồn: ${sourcePath}. Đặt --source-db hoặc QUIZ_BENCH_SOURCE_DB.`);
  });

  let tempDir: string | null = null;
  let child: ChildProcess | null = null;
  let profiler: CpuProfiler | null = null;
  let cpuProfile: CpuProfile | null = null;
  let walSampler: NodeJS.Timeout | null = null;
  let maxWalBytes = 0;
  let childOutput = '';
  let failure: unknown;
  try {
    // The temp directory is created under this E: checkout, not the system C: temp folder.
    tempDir = await mkdtemp(join(PROJECT_ROOT, TEMP_PREFIX));
    const dataDir = join(tempDir, 'data');
    await mkdir(dataDir, { recursive: true });
    const databasePath = join(dataDir, 'quiz.db');
    await snapshotDatabase(sourcePath, databasePath);
    const openSessionsClosed = closeOpenSessionsInCopy(databasePath);
    const before = readSqliteStats(databasePath);
    console.log(`DB snapshot: players=${before.players}; duplicate source IDs=${before.duplicateSourceIds}; phiên OPEN đóng trong bản sao=${openSessionsClosed}`);
    const sampleWalSize = async () => {
      try { maxWalBytes = Math.max(maxWalBytes, (await stat(`${databasePath}-wal`)).size); }
      catch { /* WAL may not exist before the server opens the copy. */ }
    };
    await sampleWalSize();
    walSampler = setInterval(() => { void sampleWalSize(); }, 100);

    const port = await freePort();
    const captureCpuProfile = options.cpuProfile && options.players === 20_000;
    const inspectorPort = captureCpuProfile ? await freePort() : null;
    const base = `http://127.0.0.1:${port}`;
    const rootRequire = createRequire(join(PROJECT_ROOT, 'package.json'));
    const tsxCli = rootRequire.resolve('tsx/cli');
    child = spawn(process.execPath, [
      ...(inspectorPort ? [`--inspect=127.0.0.1:${inspectorPort}`] : []),
      tsxCli,
      join(PROJECT_ROOT, 'apps', 'server', 'src', 'main.ts'),
    ], {
      cwd: PROJECT_ROOT,
      env: childEnvironment(dataDir, databasePath, port, options.persistenceMode, options.walAutoCheckpointPages),
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    });
    let childLogRemainder = '';
    const captureChildOutput = (chunk: Buffer) => {
      const text = chunk.toString('utf8');
      childOutput = `${childOutput}${text}`.slice(-24_000);
      const lines = `${childLogRemainder}${text}`.split(/\r?\n/u);
      childLogRemainder = lines.pop() ?? '';
      for (const line of lines)
        if (line.startsWith('[bench-step]') || line.startsWith('[bench-gc]') || line.startsWith('[bench-loop]')
          || line.startsWith('[bench-stall]') || line.startsWith('[bench-sql]') || line.startsWith('[bench-cpu]')
          || line.startsWith('[sqlite-pragmas]') || line.startsWith('[wal-checkpoint]') || line.startsWith('[quiz]'))
          console.log(`[server] ${line}`);
    };
    child.stdout?.on('data', captureChildOutput);
    child.stderr?.on('data', captureChildOutput);
    await waitForHealth(child, base);
    profiler = inspectorPort ? await CpuProfiler.connect(inspectorPort) : null;
    if (profiler) {
      console.log(`CPU profile target: one ACCEPTING question at 20k; server child pid=${child.pid ?? 'unknown'} via Inspector ${inspectorPort}.`);
    }

    console.log(`Benchmark C-0420: players=${options.players}; questions=${options.questions}; persistence=${options.persistenceMode}; port=${port}`);
    let cpuProfileActive = false;
    let cpuProfileError: unknown;
    let cpuProfileTransition = Promise.resolve();
    const queueCpuProfileTransition = (action: () => Promise<void>) => {
      cpuProfileTransition = cpuProfileTransition.then(action).catch((error: unknown) => { cpuProfileError ??= error; });
    };
    try {
      const sessionId = await runMockRoundCheck([
        '--base', base,
        '--data-dir', dataDir,
        '--questions', String(options.questions),
        '--players', String(options.players),
        '--timeout-ms', String(options.timeoutMs),
        '--external-load',
      ], profiler ? {
        onAcceptingQuestionStart: () => queueCpuProfileTransition(async () => {
          if (cpuProfileActive || !profiler) return;
          await profiler.start();
          cpuProfileActive = true;
          console.log('[bench-cpu] capture=start scope=one-ACCEPTING-question');
        }),
        onAcceptingQuestionEnd: () => queueCpuProfileTransition(async () => {
          if (!cpuProfileActive || !profiler) return;
          cpuProfile = await profiler.stop();
          cpuProfileActive = false;
          console.log('[bench-cpu] capture=stop scope=one-ACCEPTING-question');
        }),
      } : undefined);
      await cpuProfileTransition;
      if (cpuProfileError) throw cpuProfileError;
      if (!sessionId) throw new Error('Không lấy được sessionId sau khi hoàn tất vòng MOCK.');
      const token = (await readFile(join(dataDir, 'admin-token.txt'), 'utf8')).trim();
      const checkpointResponse = await fetch(
        `${base}/api/sessions/${encodeURIComponent(sessionId)}/bench/checkpoint`,
        {
          method: 'POST',
          headers: { authorization: `Bearer ${token}` },
          signal: AbortSignal.timeout(30_000),
        },
      );
      const checkpoint = await checkpointResponse.json().catch(() => null);
      if (!checkpointResponse.ok)
        throw new Error(`Không chạy được checkpoint WAL sau vòng: HTTP ${checkpointResponse.status} ${JSON.stringify(checkpoint)}`);
      console.log(`WAL checkpoint ngoài handler: ${JSON.stringify(checkpoint)}`);
      await sampleWalSize();
    } finally {
      await cpuProfileTransition;
      if (profiler && cpuProfileActive) {
        try {
          cpuProfile = await profiler.stop();
          cpuProfileActive = false;
        } finally {
          profiler.close();
          profiler = null;
        }
      }
    }
    const after = readSqliteStats(databasePath);
    await stopServer(child);
    child = null;

    console.log(`DB snapshot sau vòng: players=${after.players}; duplicate source IDs=${after.duplicateSourceIds}; delta=${after.players - before.players}`);
    if (before.duplicateSourceIds !== 0 || after.duplicateSourceIds !== 0)
      throw new Error('Phát hiện trùng (source, source_user_id) trong DB snapshot.');
    console.log('QUIZ_20K_BENCH_PASSED');
  } catch (error) {
    failure = error;
  } finally {
    if (walSampler) clearInterval(walSampler);
    profiler?.close();
    try {
      await stopServer(child);
    } catch (error) {
      failure ??= error;
    }
    if (tempDir) {
      try {
        assertOwnedTempDir(tempDir);
        await rm(tempDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 250 });
      } catch (error) {
        failure ??= error;
      }
    }
    if (cpuProfile) printCpuHotspots(cpuProfile);
    console.log(`WAL size lớn nhất được quan sát: ${maxWalBytes} bytes (${(maxWalBytes / 1024 / 1024).toFixed(2)} MiB).`);
  }
  if (failure) {
    if (childOutput.trim()) console.error(`Server con (đuôi log):\n${childOutput.trimEnd()}`);
    throw failure;
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  run().catch((error: unknown) => {
    console.error(`QUIZ_20K_BENCH_FAILED — ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  });
}
