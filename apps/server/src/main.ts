import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PerformanceObserver } from 'node:perf_hooks';
import { format } from 'node:util';
import { questionLengthWarnings } from '@quiz/contracts';
import { RealScheduler } from '@quiz/live-adapters';
import { Store } from '@quiz/persistence';
import { reportMainConnectionSqlCounts } from '@quiz/persistence';
import { DEMO_PACK, DEMO_QUESTIONS } from '../../../fixtures/index';
import { buildApp, loadOrCreateAdminToken } from './app';
import { configuredMcVoiceRuntime } from './voice/configured-runtime';
import { recordBenchSpan, traceBenchScheduler } from './bench-profiler';
import { commentPersistenceModeFromEnv } from './persistence-mode';
import { installRunLogging, RunLogger } from './run-log';

const ROOT = resolve(fileURLToPath(import.meta.url), '..', '..', '..', '..');
const DATA = process.env.QUIZ_DATA_DIR ?? join(ROOT, 'data');
const HOST = process.env.QUIZ_HOST ?? '127.0.0.1';
const PORT = Number(process.env.QUIZ_PORT ?? 8787);
process.env.QUIZ_MIGRATIONS_DIR ??= join(ROOT, 'packages', 'persistence', 'migrations');

const MINIMAL_BENCH_LOGS = process.env.QUIZ_BENCH_LOG_MODE === 'minimal';
if (MINIMAL_BENCH_LOGS) {
  const finalSummaryLines: string[] = [];
  console.log = (...args: unknown[]) => {
    const line = format(...args);
    if (line.startsWith('[bench-sql-counts]') || line.startsWith('[bench-checkpoint-summary]') ||
      line.startsWith('[bench-persistence-summary]'))
      finalSummaryLines.push(line);
  };
  process.once('exit', () => {
    if (finalSummaryLines.length) process.stdout.write(`${finalSummaryLines.join('\n')}\n`);
  });
}

const runLogger = new RunLogger({
  dataDir: DATA,
  enabled: process.env.QUIZ_RUN_LOG !== '0',
  warn: (message) => process.stderr.write(`${message}\n`),
});
await runLogger.readyForLogging();
runLogger.addSecret(process.env.CLIPAI_TOKEN ?? '');
runLogger.addSecret(process.env.DEEPIX_TOKEN ?? '');
installRunLogging(runLogger);
console.log('SERVER_PROCESS_STARTED host=%s port=%d', HOST, PORT);

if (HOST !== '127.0.0.1' && HOST !== 'localhost' && process.env.QUIZ_ALLOW_REMOTE !== '1') {
  console.error(`Từ chối bind ${HOST}: server chỉ chạy localhost (đặt QUIZ_ALLOW_REMOTE=1 nếu thật sự cần).`);
  process.exit(1);
}

const scheduler = traceBenchScheduler(new RealScheduler());
const walAutoCheckpointValue = process.env.QUIZ_WAL_AUTOCHECKPOINT_PAGES;
const walAutoCheckpointPages = walAutoCheckpointValue === undefined ? undefined : Number(walAutoCheckpointValue);
if (walAutoCheckpointPages !== undefined && (!Number.isInteger(walAutoCheckpointPages) || walAutoCheckpointPages < 0))
  throw new Error('QUIZ_WAL_AUTOCHECKPOINT_PAGES phải là số nguyên không âm.');
const store = new Store(process.env.QUIZ_DB ?? join(DATA, 'quiz.db'), {
  commentPersistenceMode: commentPersistenceModeFromEnv(process.env.QUIZ_PERSIST_MODE),
  walAutoCheckpointPages,
  profilePragmas: process.env.QUIZ_BENCH_PROFILE_STEPS === '1',
  benchSpanRecorder: process.env.QUIZ_BENCH_PROFILE_STEPS === '1' ? recordBenchSpan : undefined,
});
await store.awaitCommentPersistenceReady();
// Prune and prime the live-ingest caches before Fastify opens its port.
store.primeCommentIngestCache(scheduler.now(), { pruneStale: true });
if (process.env.QUIZ_BENCH_PROFILE_STEPS === '1') {
  const gcObserver = new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      if (entry.duration < 5) continue;
      const kind = (entry as PerformanceEntry & { kind?: number }).kind ?? 'unknown';
      console.log(`[bench-gc] startMs=${entry.startTime.toFixed(2)} durationMs=${entry.duration.toFixed(2)} kind=${kind}`);
    }
  });
  gcObserver.observe({ entryTypes: ['gc'] });
}
const mcVoice = await configuredMcVoiceRuntime({ cacheDirectory: join(dirname(store.path), 'mc-voice-cache') });
if (!mcVoice && (process.env.CLIPAI_TOKEN?.trim() || process.env.DEEPIX_TOKEN?.trim()))
  console.warn('[quiz] MC Voice chưa sẵn sàng; cần cấu hình runtime cục bộ đã duyệt. Không có chi tiết provider nào được ghi log.');
const tokenPath = join(DATA, 'admin-token.txt');
const adminToken = loadOrCreateAdminToken(tokenPath);
runLogger.addSecret(adminToken);

// Nạp bộ câu hỏi DEMO (hư cấu) — không ghi đè câu đã tồn tại.
try {
  const added = store.seedQuestions(DEMO_PACK, DEMO_QUESTIONS, scheduler.now());
  console.log(`[quiz] câu hỏi DEMO: thêm ${added} câu (gói ${DEMO_PACK.id})`);
  const approvedTooLong = store.listQuestions(DEMO_PACK.id)
    .filter((question) => question.approvalStatus === 'APPROVED' && questionLengthWarnings(question).length > 0);
  if (approvedTooLong.length > 0) {
    console.warn(
      `[quiz] import TOO_LONG: ${approvedTooLong.length} câu APPROVED vượt ngưỡng khuyến nghị (id: ${approvedTooLong.map((question) => question.id).join(', ')}).`,
    );
  }
} catch (err) {
  console.warn(`[quiz] chưa nạp được fixtures DEMO: ${(err as Error).message}`);
}

const webRoots = {
  dashboard: process.env.QUIZ_DASHBOARD_DIR ?? join(ROOT, 'apps', 'dashboard', 'dist'),
  overlay: process.env.QUIZ_OVERLAY_DIR ?? join(ROOT, 'apps', 'overlay', 'dist'),
  // asset cục bộ chưa xác nhận quyền phân phối (MC Kelly, chibi tách nền) — ngoài git
  assets: process.env.QUIZ_ASSETS_DIR ?? join(ROOT, 'assets-local'),
};
// Kho chibi đã tách nền (tools/prep_chibi_bank.py) → mỗi người chơi được gán 1 nhân vật trong kho
let characterPool: string[] | undefined;
try {
  const manifest = JSON.parse(readFileSync(join(webRoots.assets, 'chibi', 'manifest.json'), 'utf8')) as { characters: { id: string }[] };
  characterPool = manifest.characters.map((c) => c.id);
  console.log(`[quiz] kho nhân vật: ${characterPool.length} chibi`);
} catch {
  console.log('[quiz] chưa có kho chibi (assets-local/chibi/manifest.json) — dùng hình giữ chỗ');
}
const quiz = await buildApp({ store, scheduler, adminToken, repositoryRoot: ROOT, webRoots, themesDir: process.env.QUIZ_THEMES_DIR ?? join(DATA, 'themes'), characterPool, mcVoice: mcVoice ?? undefined, logger: process.env.QUIZ_LOG === '1', cinemaEnabled: process.env.QUIZ_CINEMA_ENABLED === '1' });
const recovered = await quiz.recover();
if (recovered)
  console.log(`[quiz] khôi phục phiên ${recovered.id} → ${recovered.engine.state} (chờ operator chọn Tiếp tục / Huỷ câu / Dừng)`);

await quiz.app.listen({ host: HOST, port: PORT });
runLogger.log('INFO', 'SERVER_READY port=%d', PORT);
console.log(`[quiz] server http://${HOST}:${PORT}  — mã quản trị lưu tại ${tokenPath}`);
const health = (await quiz.app.inject({ method: 'GET', url: '/health' })).json() as { web: { dashboard: boolean; overlay: boolean } };
if (health.web.dashboard) console.log(`[quiz] Dashboard: http://${HOST}:${PORT}/dashboard/`);
if (health.web.overlay) console.log(`[quiz] Overlay (OBS Browser Source 1080x1920): http://${HOST}:${PORT}/overlay/`);
if (!health.web.dashboard || !health.web.overlay) console.log('[quiz] chưa có bản build web — chạy: corepack pnpm build:web');

let closing = false;
const shutdown = () => {
  if (closing) return;
  closing = true;
  void (async () => {
    try { await quiz.close(); }
    finally {
      await store.closeAsync();
      reportMainConnectionSqlCounts();
      await runLogger.flush();
      process.exit(0);
    }
  })();
};
for (const sig of ['SIGINT', 'SIGTERM'] as const) process.on(sig, shutdown);
if (process.env.QUIZ_BENCH_PROFILE_STEPS === '1')
  process.on('message', (message) => { if (message === 'QUIZ_BENCH_SHUTDOWN') shutdown(); });
