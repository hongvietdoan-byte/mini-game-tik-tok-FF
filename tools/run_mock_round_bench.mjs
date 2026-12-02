import { appendFileSync, createWriteStream, mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import net from 'node:net';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const tsxCli = require.resolve('tsx/cli');
const flags = new Map();
for (let index = 2; index < process.argv.length; index += 2) {
  const key = process.argv[index];
  const value = process.argv[index + 1];
  if (!key?.startsWith('--') || !value || value.startsWith('--'))
    throw new Error('Dùng: node tools/run_mock_round_bench.mjs [--players 20000] [--questions 15] [--timeout-ms 1200000] [--run-id name] [--artifact-dir path] [--cpu-profile-state ACCEPTING|ANSWER|REVEAL] [--log-mode full|minimal] [--flush-diagnostic 1] [--shutdown-grace-ms 120000]');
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
const shutdownGraceMs = Number(flags.get('shutdown-grace-ms') ?? 10_000);
if (!Number.isInteger(players) || players < 1 || players > 20_000) throw new Error('--players phải từ 1 đến 20000.');
if (![10, 15, 20].includes(questions)) throw new Error('--questions chỉ nhận 10, 15 hoặc 20.');
if (!Number.isInteger(timeoutMs) || timeoutMs < 30_000 || timeoutMs > 1_200_000) throw new Error('--timeout-ms không hợp lệ.');
if (cpuProfileState && !['ACCEPTING', 'ANSWER', 'REVEAL'].includes(cpuProfileState))
  throw new Error('--cpu-profile-state chỉ nhận ACCEPTING, ANSWER hoặc REVEAL.');
if (!['full', 'minimal'].includes(logMode)) throw new Error('--log-mode chỉ nhận full hoặc minimal.');
if (!['worker', 'sync'].includes(persistMode)) throw new Error('QUIZ_PERSIST_MODE chỉ nhận worker hoặc sync.');
if (!Number.isInteger(shutdownGraceMs) || shutdownGraceMs < 10_000 || shutdownGraceMs > 120_000)
  throw new Error('--shutdown-grace-ms phải từ 10000 đến 120000.');

mkdirSync(artifactDir, { recursive: true });
const dataDir = join(artifactDir, `${runId}.data`);
const serverLogPath = join(artifactDir, `${runId}.server.log`);
const stallsLogPath = join(artifactDir, 'stalls.log');
const cpuProfilePath = cpuProfileState ? join(artifactDir, `${runId}.cpuprofile`) : '';
writeFileSync(serverLogPath, '', { encoding: 'utf8', flag: 'wx' });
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
const server = spawn(process.execPath, [tsxCli, resolve(root, 'apps/server/src/main.ts')], {
  cwd: root,
  env: {
    ...process.env,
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
try {
  await waitForServer(server, base, serverLogPath, startup, logStartup);
  checker = spawn(process.execPath, [
    tsxCli,
    resolve(root, 'tools/mock_round_check.ts'),
    '--base', base,
    '--data-dir', dataDir,
    '--players', String(players),
    '--questions', String(questions),
    '--timeout-ms', String(timeoutMs),
    '--external-load',
  ], { cwd: root, env: process.env, stdio: 'inherit', windowsHide: true });
  exitCode = await waitForExit(checker);
} finally {
  if (checker && checker.exitCode === null) checker.kill('SIGTERM');
  if (server.exitCode === null) {
    const serverExit = waitForExit(server);
    if (server.connected) server.send('QUIZ_BENCH_SHUTDOWN');
    const fallbackKill = setTimeout(() => { if (server.exitCode === null) server.kill(); }, shutdownGraceMs);
    await serverExit;
    clearTimeout(fallbackKill);
  }
  await new Promise((resolveClose, rejectClose) => serverLog.end((error) => error ? rejectClose(error) : resolveClose()));
  appendFileSync(stallsLogPath, `=== run ${runId} ends ===\n`, 'utf8');
}

console.log(`BENCH_ARTIFACTS run=${runId} serverLog=${serverLogPath} stallsLog=${stallsLogPath} cpuProfile=${cpuProfilePath || '(disabled)'}`);
process.exitCode = exitCode;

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

async function waitForExit(child) {
  if (child.exitCode !== null) return child.exitCode;
  return new Promise((resolveExit, rejectExit) => {
    child.once('error', rejectExit);
    child.once('exit', (code) => resolveExit(code ?? 1));
  });
}
