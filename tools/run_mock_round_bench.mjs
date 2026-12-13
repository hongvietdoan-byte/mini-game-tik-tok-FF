import { appendFileSync, createWriteStream, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { cpus } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import net from 'node:net';
import WebSocket from 'ws';
import { summarizeBenchCpu } from './bench_cpu_summary.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const flags = new Map();
for (let index = 2; index < process.argv.length; index += 2) {
  const key = process.argv[index];
  const value = process.argv[index + 1];
  if (!key?.startsWith('--') || !value || value.startsWith('--'))
    throw new Error('Dùng: node tools/run_mock_round_bench.mjs [--players 20000] [--questions 15] [--timeout-ms 1200000] [--run-id name] [--artifact-dir path] [--cpu-profile-state ACCEPTING|ANSWER|REVEAL] [--log-mode full|minimal] [--flush-diagnostic 1] [--shutdown-grace-ms 120000] [--load-board-probe 1] [--cinema-poll-open 1] [--cinema-poll-valid-percent 30]');
  flags.set(key.slice(2), value);
}

const players = Number(flags.get('players') ?? 20_000);
const questions = Number(flags.get('questions') ?? 15);
const timeoutMs = Number(flags.get('timeout-ms') ?? 1_200_000);
const runId = String(flags.get('run-id') ?? new Date().toISOString().replace(/[:.]/g, '-'))
  .replace(/[^a-zA-Z0-9_-]/g, '_');
const artifactDir = resolve(flags.get('artifact-dir') ?? 'E:/temp/quiz-c0456');
const cpuProfileState = flags.get('cpu-profile-state') ?? '';
const logMode = flags.get('log-mode') ?? 'full';
const persistMode = process.env.QUIZ_PERSIST_MODE ?? 'worker';
const flushDiagnostic = flags.get('flush-diagnostic') === '1';
const loadBoardProbeEnabled = flags.get('load-board-probe') === '1';
const cinemaPollOpen = flags.get('cinema-poll-open') === '1';
const cinemaPollValidPercent = Number(flags.get('cinema-poll-valid-percent') ?? 30);
const shutdownGraceMs = Number(flags.get('shutdown-grace-ms') ?? 10_000);
if (!Number.isInteger(players) || players < 1 || players > 20_000) throw new Error('--players phải từ 1 đến 20000.');
if (![10, 15, 20].includes(questions)) throw new Error('--questions chỉ nhận 10, 15 hoặc 20.');
if (!Number.isInteger(timeoutMs) || timeoutMs < 30_000 || timeoutMs > 1_200_000) throw new Error('--timeout-ms không hợp lệ.');
if (cpuProfileState && !['ACCEPTING', 'ANSWER', 'REVEAL'].includes(cpuProfileState))
  throw new Error('--cpu-profile-state chỉ nhận ACCEPTING, ANSWER hoặc REVEAL.');
if (!['full', 'minimal'].includes(logMode)) throw new Error('--log-mode chỉ nhận full hoặc minimal.');
if (!['worker', 'sync'].includes(persistMode)) throw new Error('QUIZ_PERSIST_MODE chỉ nhận worker hoặc sync.');
if (flags.has('cinema-poll-open') && !['0', '1'].includes(flags.get('cinema-poll-open'))) throw new Error('--cinema-poll-open chỉ nhận 0 hoặc 1.');
if (cinemaPollOpen && process.env.QUIZ_CINEMA_ENABLED !== '1') throw new Error('--cinema-poll-open 1 cần QUIZ_CINEMA_ENABLED=1.');
if (!Number.isInteger(cinemaPollValidPercent) || cinemaPollValidPercent < 1 || cinemaPollValidPercent > 99)
  throw new Error('--cinema-poll-valid-percent chỉ nhận số nguyên từ 1 đến 99.');
if (!Number.isInteger(shutdownGraceMs) || shutdownGraceMs < 10_000 || shutdownGraceMs > 120_000)
  throw new Error('--shutdown-grace-ms phải từ 10000 đến 120000.');
if (flags.has('load-board-probe') && !['0', '1'].includes(flags.get('load-board-probe')))
  throw new Error('--load-board-probe chỉ nhận 0 hoặc 1.');

mkdirSync(artifactDir, { recursive: true });
const dataDir = join(artifactDir, `${runId}.data`);
const serverLogPath = join(artifactDir, `${runId}.server.log`);
const stallsLogPath = join(artifactDir, 'stalls.log');
const cpuProfilePath = cpuProfileState ? join(artifactDir, `${runId}.cpuprofile`) : '';
const cpuSelfPath = join(artifactDir, `${runId}.cpu-self.ndjson`);
const cpuPath = join(artifactDir, `${runId}.cpu.ndjson`);
const benchEnv = {
  ...process.env,
  QUIZ_BENCH_CPU_SELF_LOG: cpuSelfPath,
  QUIZ_BENCH_CINEMA_POLL_VALID_PERCENT: cinemaPollOpen ? String(cinemaPollValidPercent) : '0',
  NODE_OPTIONS: `${process.env.NODE_OPTIONS ?? ''} --import ${pathToFileURL(resolve(root, 'tools/bench_cpu_self.mjs')).href}`.trim(),
};
writeFileSync(serverLogPath, '', { encoding: 'utf8', flag: 'wx' });
writeFileSync(cpuSelfPath, '', { encoding: 'utf8', flag: 'wx' });
const runHeader = `=== run ${runId} starts persistMode=${persistMode} ===\n`;
if (logMode === 'full') appendFileSync(stallsLogPath, `\n${runHeader}`, 'utf8');
else writeFileSync(stallsLogPath, runHeader, 'utf8');
console.log(`BENCH_START run=${runId} persistMode=${persistMode} players=${players} questions=${questions}`);

const serverLog = createWriteStream(serverLogPath, { flags: 'a' });
const startup = { startedAtMs: Date.now(), serverListenAtMs: null, outputTail: '' };
const logStartup = (message) => {
  const elapsedMs = Date.now() - startup.startedAtMs;
  const line = `[bench-startup] run=${runId} ${message} at=${new Date().toISOString()} elapsedMs=${elapsedMs}\n`;
  serverLog.write(line);
  process.stdout.write(line);
};
const port = await reservePort();
const base = `http://127.0.0.1:${port}`;
const server = spawn(process.execPath, ['--import', 'tsx', resolve(root, 'apps/server/src/main.ts')], {
  cwd: root,
  env: {
    ...benchEnv,
    QUIZ_HOST: '127.0.0.1',
    QUIZ_PORT: String(port),
    QUIZ_DATA_DIR: dataDir,
    QUIZ_PERSIST_MODE: persistMode,
    QUIZ_BENCH_PROFILE_STEPS: '1',
    QUIZ_PHASE_EVENT_LOOP_METRICS: '1',
    QUIZ_BENCH_LOAD_ENDPOINT: '1',
    QUIZ_BENCH_STALL_LOG: stallsLogPath,
    QUIZ_BENCH_RUN_ID: runId,
    QUIZ_BENCH_LOG_MODE: logMode,
    QUIZ_BENCH_FLUSH_DIAGNOSTIC: flushDiagnostic ? '1' : '0',
    QUIZ_BENCH_CPU_PROFILE_PATH: cpuProfilePath,
    QUIZ_BENCH_CPU_PROFILE_QUESTION: '8',
    QUIZ_BENCH_CPU_PROFILE_STATE: cpuProfileState || 'ACCEPTING',
  },
  stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
  windowsHide: true,
});
const relayServer = (chunk) => {
  serverLog.write(chunk);
  process.stdout.write(chunk);
  if (startup.serverListenAtMs === null) {
    const output = startup.outputTail + chunk.toString('utf8');
    const listenMatch = output.match(/\[quiz\] server http:\/\/[^:\s]+:(\d+)\b/);
    if (listenMatch) {
      startup.serverListenAtMs = Date.now();
      logStartup(`server-listen port=${listenMatch[1]}`);
    }
    startup.outputTail = output.slice(-256);
  }
};
server.stdout.on('data', relayServer);
server.stderr.on('data', relayServer);

let checker;
let exitCode = 1;
let cinemaPoll = null;
const totalSamples = [];
let cpuTimer = null;
let cpuStartedAtMs = null;
let cpuEndedAtMs = null;
let loadBoardProbe = null;
let loadBoardStats = null;
try {
  await waitForServer(server, base, serverLogPath, startup, logStartup);
  if (loadBoardProbeEnabled) loadBoardProbe = await startLoadBoardProbe(base, dataDir);
  if (cinemaPollOpen) cinemaPoll = await openCinemaPoll(base, dataDir, runId);
  cpuStartedAtMs = Date.now();
  let previousCpu = cpuTimes();
  cpuTimer = setInterval(() => {
    const nextCpu = cpuTimes();
    const span = nextCpu.total - previousCpu.total;
    if (span > 0) totalSamples.push({
      t: Date.now(),
      totalPct: +((1 - (nextCpu.idle - previousCpu.idle) / span) * 100).toFixed(2),
    });
    previousCpu = nextCpu;
  }, 1_000);
  checker = spawn(process.execPath, [
    '--import',
    'tsx',
    resolve(root, 'tools/mock_round_check.ts'),
    '--base', base,
    '--data-dir', dataDir,
    '--players', String(players),
    '--questions', String(questions),
    '--timeout-ms', String(timeoutMs),
    '--external-load',
  ], { cwd: root, env: benchEnv, stdio: 'inherit', windowsHide: true });
  exitCode = await waitForExit(checker);
} finally {
  if (cpuTimer !== null) clearInterval(cpuTimer);
  cpuEndedAtMs = Date.now();
  if (loadBoardProbe) loadBoardStats = await loadBoardProbe.stop();
  if (checker && checker.exitCode === null) checker.kill('SIGTERM');
  if (cinemaPoll) {
    try {
      const result = await requestJson(base, cinemaPoll.token, '/api/cinema/poll/close', {
        method: 'POST',
        body: JSON.stringify({}),
      });
      const poll = result?.poll;
      if (result?.ok !== true || poll?.state !== 'RESULT') throw new Error('Server không trả kết quả poll Cinema sau khi đóng.');
      const validVotes = Number(poll.validVotes) || 0;
      const otherCount = Number(poll.otherCount) || 0;
      const optionVotes = Array.isArray(poll.options)
        ? poll.options.reduce((sum, option) => sum + (Number(option.votes) || 0), 0)
        : 0;
      const accountedVoters = validVotes + otherCount;
      const sentComments = players * (questions + 1 + (cinemaPollOpen ? 1 : 0));
      const validVotePercent = accountedVoters === 0 ? 0 : Number((validVotes * 100 / accountedVoters).toFixed(2));
      const expectedValidVotes = Math.floor(players * cinemaPollValidPercent / 100);
      console.log(`BENCH_CINEMA_POLL run=${runId} commentsSent=${sentComments} pollCommenters=${accountedVoters} targetValidPercent=${cinemaPollValidPercent} validVotePercent=${validVotePercent} validVotes=${validVotes} otherCount=${otherCount} optionVotes=${optionVotes} accountedVoters=${accountedVoters} expectedVoters=${players} elapsedMs=${Date.now() - cinemaPoll.startedAtMs}`);
      if (accountedVoters !== players) {
        console.error(`BENCH_CINEMA_POLL_MISMATCH run=${runId} expectedVoters=${players} accountedVoters=${accountedVoters}`);
        exitCode = 1;
      }
      if (validVotes !== expectedValidVotes || otherCount !== players - expectedValidVotes) {
        console.error(`BENCH_CINEMA_POLL_SHARE_MISMATCH run=${runId} expectedValidVotes=${expectedValidVotes} actualValidVotes=${validVotes} expectedOther=${players - expectedValidVotes} actualOther=${otherCount}`);
        exitCode = 1;
      }
    } catch (error) {
      console.error(`BENCH_CINEMA_POLL_FAILED run=${runId}: ${error instanceof Error ? error.message : String(error)}`);
      exitCode = 1;
    }
  }
  if (server.exitCode === null) {
    const serverExit = waitForExit(server);
    if (server.connected) server.send('QUIZ_BENCH_SHUTDOWN');
    const fallbackKill = setTimeout(() => { if (server.exitCode === null) server.kill(); }, shutdownGraceMs);
    await serverExit;
    clearTimeout(fallbackKill);
  }
  await new Promise((resolveClose, rejectClose) => serverLog.end((error) => error ? rejectClose(error) : resolveClose()));
  appendFileSync(stallsLogPath, `=== run ${runId} ends ===\n`, 'utf8');
  const selfSamples = existsSync(cpuSelfPath)
    ? readFileSync(cpuSelfPath, 'utf8').split(/\r?\n/).filter(Boolean).map((line) => JSON.parse(line))
    : [];
  const { rows, stats } = summarizeBenchCpu({
    totalSamples,
    selfSamples,
    startedAtMs: cpuStartedAtMs ?? startup.startedAtMs,
    endedAtMs: cpuEndedAtMs,
  });
  writeFileSync(cpuPath, rows.map((row) => JSON.stringify(row)).join('\n') + (rows.length ? '\n' : ''), 'utf8');
  const fmt = (value) => value.toFixed(2);
  console.log(`BENCH_CPU run=${runId} samples=${stats.samples} total(avg/max)=${fmt(stats.totalAvg)}/${fmt(stats.totalMax)} bench(avg/max)=${fmt(stats.benchAvg)}/${fmt(stats.benchMax)} other(avg/p95/max)=${fmt(stats.otherAvg)}/${fmt(stats.otherP95)}/${fmt(stats.otherMax)} noisyStreakMaxSec=${stats.noisyStreakMaxSec} verdict=${stats.verdict}`);
}

console.log(`BENCH_ARTIFACTS run=${runId} serverLog=${serverLogPath} stallsLog=${stallsLogPath} cpuProfile=${cpuProfilePath || '(disabled)'} cpuSelf=${cpuSelfPath} cpu=${cpuPath}`);
if (loadBoardStats) {
  console.log(`BENCH_LOAD_BOARD run=${runId} messages=${loadBoardStats.messages} periodicMessages=${loadBoardStats.periodicMessages} elapsedSec=${loadBoardStats.elapsedSec.toFixed(2)} messagesPerSec=${loadBoardStats.messagesPerSec.toFixed(3)} initialBytes=${loadBoardStats.initialBytes} periodicBytes=${loadBoardStats.periodicBytes} messageBytesPerSec=${loadBoardStats.messageBytesPerSec.toFixed(1)} rssAvgMb=${loadBoardStats.rssAvgMb.toFixed(1)} eventLoopP99AvgMs=${loadBoardStats.eventLoopP99AvgMs.toFixed(2)} eventLoopP99MaxMs=${loadBoardStats.eventLoopP99MaxMs.toFixed(2)} levelCounts=${JSON.stringify(loadBoardStats.levelCounts)} levelTransitions=${JSON.stringify(loadBoardStats.levelTransitions)}`);
}
process.exitCode = exitCode;

async function startLoadBoardProbe(baseUrl, dataDir) {
  const adminToken = readFileSync(join(dataDir, 'admin-token.txt'), 'utf8').trim();
  if (!adminToken) throw new Error('Không đọc được admin token trong thư mục bench tạm.');
  const socket = new WebSocket(`${baseUrl.replace(/^http:/, 'ws:')}/ws`, { handshakeTimeout: 5_000 });
  await new Promise((resolveOpen, rejectOpen) => {
    socket.once('open', resolveOpen);
    socket.once('error', rejectOpen);
  });

  let firstMessageAt = null;
  let lastMessageAt = null;
  let messages = 0;
  let initialBytes = 0;
  let messageBytes = 0;
  const rssSamples = [];
  const eventLoopSamples = [];
  const levelCounts = { L0: 0, L1: 0, L2: 0, L3: 0 };
  const levelTransitions = [];
  socket.on('message', (data) => {
    const text = data.toString();
    let message;
    try { message = JSON.parse(text); }
    catch { return; }
    if (message.type !== 'LOAD_BOARD') return;
    const now = Date.now();
    const bytes = Buffer.byteLength(text);
    firstMessageAt ??= now;
    lastMessageAt = now;
    if (messages === 0) initialBytes = bytes;
    messages += 1;
    messageBytes += bytes;
    const level = message.payload?.level;
    if (Object.hasOwn(levelCounts, level)) {
      levelCounts[level] += 1;
      if (levelTransitions.at(-1)?.level !== level) levelTransitions.push({ atMs: now - firstMessageAt, level });
    }
    if (Number.isFinite(message.payload?.rssMb)) rssSamples.push(message.payload.rssMb);
    if (Number.isFinite(message.payload?.eventLoopP99Ms)) eventLoopSamples.push(message.payload.eventLoopP99Ms);
  });
  socket.send(JSON.stringify({ type: 'HELLO', role: 'admin', token: adminToken }));

  return {
    async stop() {
      const endedAt = Date.now();
      await new Promise((resolveClose) => {
        if (socket.readyState === WebSocket.CLOSED) return resolveClose();
        const timer = setTimeout(() => { socket.terminate(); resolveClose(); }, 1_000);
        socket.once('close', () => { clearTimeout(timer); resolveClose(); });
        socket.close();
      });
      const elapsedMs = firstMessageAt === null ? 0 : Math.max(0, (lastMessageAt ?? endedAt) - firstMessageAt);
      const elapsedSec = elapsedMs / 1_000;
      const periodicMessages = Math.max(0, messages - 1);
      const sortedEventLoop = [...eventLoopSamples].sort((a, b) => a - b);
      const periodicBytes = Math.max(0, messageBytes - initialBytes);
      return {
        messages,
        periodicMessages,
        elapsedSec,
        messagesPerSec: elapsedSec > 0 ? periodicMessages / elapsedSec : 0,
        initialBytes,
        periodicBytes,
        messageBytesPerSec: elapsedSec > 0 ? periodicBytes / elapsedSec : 0,
        rssAvgMb: rssSamples.length ? rssSamples.reduce((sum, value) => sum + value, 0) / rssSamples.length : 0,
        eventLoopP99AvgMs: eventLoopSamples.length ? eventLoopSamples.reduce((sum, value) => sum + value, 0) / eventLoopSamples.length : 0,
        eventLoopP99MaxMs: sortedEventLoop.at(-1) ?? 0,
        levelCounts,
        levelTransitions,
      };
    },
  };
}

async function reservePort() {
  const listener = net.createServer();
  listener.listen(0, '127.0.0.1');
  await once(listener, 'listening');
  const address = listener.address();
  if (!address || typeof address === 'string') throw new Error('Không lấy được cổng localhost tạm.');
  await new Promise((resolveClose, rejectClose) => listener.close((error) => error ? rejectClose(error) : resolveClose()));
  return address.port;
}

async function waitForServer(child, origin, logPath, startup, logStartup) {
  const timeoutMs = 120_000;
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error(`Server thoát sớm (exit=${child.exitCode}); xem ${logPath}.`);
    try {
      const response = await fetch(`${origin}/health`, { signal: AbortSignal.timeout(1_000) });
      if (response.ok) {
        const listenToHealthMs = startup.serverListenAtMs === null ? 'unknown' : Date.now() - startup.serverListenAtMs;
        logStartup(`health-first-200 url=${origin}/health status=${response.status} listenToHealthMs=${listenToHealthMs}`);
        return;
      }
    } catch { /* Server đang nạp module/DB; thử lại. */ }
    await new Promise((resolveDelay) => setTimeout(resolveDelay, Math.min(250, Math.max(0, deadline - Date.now()))));
  }
  const listenElapsedMs = startup.serverListenAtMs === null ? 'not-logged' : startup.serverListenAtMs - startup.startedAtMs;
  throw new Error(`Health ${origin}/health chưa trả 200 trong ${timeoutMs / 1_000} giây; serverListenElapsedMs=${listenElapsedMs}; xem ${logPath}.`);
}

async function openCinemaPoll(origin, dataDir, runId) {
  const token = readFileSync(join(dataDir, 'admin-token.txt'), 'utf8').trim();
  if (!token) throw new Error('Thiếu admin token để mở poll Cinema benchmark.');
  const state = await requestJson(origin, token, '/api/cinema/state');
  if (state.appMode !== 'CINEMA') {
    const changed = await requestJson(origin, token, '/api/cinema/mode', {
      method: 'PATCH',
      body: JSON.stringify({
        commandId: `${runId}-cinema-mode`,
        expectedRevision: state.revision,
        appMode: 'CINEMA',
      }),
    });
    if (changed?.ok !== true) throw new Error(`Không chuyển được Cinema mode: ${changed?.code ?? 'unknown'}.`);
  }
  const opened = await requestJson(origin, token, '/api/cinema/poll/open', {
    method: 'POST',
    body: JSON.stringify({
      title: 'Bench Cinema poll',
      options: ['POLL A', 'POLL B', 'POLL C', 'POLL D'],
      durationSec: 600,
      allowChange: true,
      display: 'COMPACT',
    }),
  });
  if (opened?.ok !== true || opened?.poll?.state !== 'OPEN') throw new Error(`Không mở được Cinema poll: ${opened?.code ?? 'unknown'}.`);
  console.log(`BENCH_CINEMA_POLL_STARTED run=${runId} questionId=${opened.poll.questionId} durationSec=600`);
  return { token, startedAtMs: Date.now() };
}

async function requestJson(origin, token, path, init = {}) {
  const response = await fetch(new URL(path, origin), {
    ...init,
    headers: {
      authorization: `Bearer ${token}`,
      ...(init.body ? { 'content-type': 'application/json' } : {}),
      ...init.headers,
    },
    signal: AbortSignal.timeout(15_000),
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const detail = payload && typeof payload === 'object'
      ? [payload.code, payload.message].filter((value) => typeof value === 'string').join(': ')
      : '';
    throw new Error(`HTTP ${response.status}${detail ? ` — ${detail}` : ''}`);
  }
  return payload;
}

function cpuTimes() {
  return cpus().reduce((sum, cpu) => {
    const total = Object.values(cpu.times).reduce((subtotal, value) => subtotal + value, 0);
    return { idle: sum.idle + cpu.times.idle, total: sum.total + total };
  }, { idle: 0, total: 0 });
}

async function waitForExit(child) {
  if (child.exitCode !== null) return child.exitCode;
  return new Promise((resolveExit, rejectExit) => {
    child.once('error', rejectExit);
    child.once('exit', (code) => resolveExit(code ?? 1));
  });
}
