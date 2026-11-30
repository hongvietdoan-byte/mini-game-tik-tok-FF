import type { Scheduler } from '@quiz/live-adapters';

import { appendFileSync } from 'node:fs';

export type BenchTraceSpan = { label: string; startMs: number; endMs: number };
export type BenchSpanRecorder = (label: string, startMs: number, endMs: number) => void;

const BENCH_PROFILE_ENABLED = process.env.QUIZ_BENCH_PROFILE_STEPS === '1';
const BENCH_STALL_LOG_PATH = process.env.QUIZ_BENCH_STALL_LOG?.trim();
const BENCH_RUN_ID = process.env.QUIZ_BENCH_RUN_ID?.trim() || 'unknown';
const MINIMAL_BENCH_LOGS = process.env.QUIZ_BENCH_LOG_MODE === 'minimal';
const bufferedStallLines: string[] = [];
const TRACE_CAPACITY = 2_000;
const traceRing: (BenchTraceSpan | undefined)[] = new Array(TRACE_CAPACITY);
let traceNext = 0;
let traceCount = 0;

if (MINIMAL_BENCH_LOGS && BENCH_STALL_LOG_PATH) {
  process.once('exit', () => {
    if (!bufferedStallLines.length) return;
    try { appendFileSync(BENCH_STALL_LOG_PATH, `${bufferedStallLines.join('\n')}\n`, 'utf8'); }
    catch (error) {
      process.stderr.write(`[bench-stall] final append failed path=${BENCH_STALL_LOG_PATH}: ${error instanceof Error ? error.message : String(error)}\n`);
    }
  });
}

/** hrtime is monotonic and shares its clock across Node worker threads. */
export function benchNowMs() {
  return Number(process.hrtime.bigint()) / 1_000_000;
}

export function recordBenchSpan(label: string, startMs: number, endMs: number) {
  if (!BENCH_PROFILE_ENABLED || !Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs < startMs) return;
  traceRing[traceNext] = { label, startMs, endMs };
  traceNext = (traceNext + 1) % TRACE_CAPACITY;
  traceCount = Math.min(traceCount + 1, TRACE_CAPACITY);
}

export function traceBenchOperation<T>(label: string, run: () => T): T {
  if (!BENCH_PROFILE_ENABLED) return run();
  const startedAtMs = benchNowMs();
  try {
    const result = run();
    if (result && typeof (result as { then?: unknown }).then === 'function') {
      return Promise.resolve(result).finally(() => recordBenchSpan(label, startedAtMs, benchNowMs())) as T;
    }
    recordBenchSpan(label, startedAtMs, benchNowMs());
    return result;
  } catch (error) {
    recordBenchSpan(label, startedAtMs, benchNowMs());
    throw error;
  }
}

export function traceBenchScheduler(scheduler: Scheduler): Scheduler {
  if (!BENCH_PROFILE_ENABLED) return scheduler;
  return {
    now: () => scheduler.now(),
    clearTimeout: (handle) => scheduler.clearTimeout(handle),
    setTimeout(fn, delayMs) {
      const caller = new Error().stack?.split(/\r?\n/)[2]?.trim().replace(/^at\s+/, '') ?? 'caller=unknown';
      const label = `scheduler.timer ${fn.name || 'anonymous'} @ ${caller}`;
      return scheduler.setTimeout(() => traceBenchOperation(label, fn), delayMs);
    },
  };
}

export function reportBenchStall(expectedAtMs: number, observedAtMs: number, phase: string) {
  if (!BENCH_PROFILE_ENABLED || traceCount === 0 || observedAtMs <= expectedAtMs) return;
  const recent: BenchTraceSpan[] = [];
  const first = (traceNext - traceCount + TRACE_CAPACITY) % TRACE_CAPACITY;
  for (let offset = 0; offset < traceCount; offset += 1) {
    const span = traceRing[(first + offset) % TRACE_CAPACITY];
    if (span && span.endMs > expectedAtMs && span.startMs < observedAtMs) recent.push(span);
  }
  const overlapByLabel = new Map<string, number>();
  const intervals: { startMs: number; endMs: number }[] = [];
  const checkpoints: { startMs: number; endMs: number; overlapMs: number; label: string }[] = [];
  for (const span of recent) {
    const startMs = Math.max(expectedAtMs, span.startMs);
    const endMs = Math.min(observedAtMs, span.endMs);
    if (endMs <= startMs) continue;
    const overlapMs = endMs - startMs;
    overlapByLabel.set(span.label, (overlapByLabel.get(span.label) ?? 0) + overlapMs);
    intervals.push({ startMs, endMs });
    if (span.label.startsWith('worker.wal-checkpoint')) checkpoints.push({ ...span, overlapMs });
  }
  intervals.sort((left, right) => left.startMs - right.startMs || left.endMs - right.endMs);
  let coveredMs = 0;
  let coveredUntilMs = expectedAtMs;
  for (const interval of intervals) {
    if (interval.startMs > coveredUntilMs) coveredUntilMs = interval.startMs;
    if (interval.endMs > coveredUntilMs) {
      coveredMs += interval.endMs - coveredUntilMs;
      coveredUntilMs = interval.endMs;
    }
  }
  const top = [...overlapByLabel].sort((left, right) => right[1] - left[1]).slice(0, 5)
    .map(([label, overlapMs]) => ({ label, overlapMs: Number(overlapMs.toFixed(2)) }));
  const windowMs = observedAtMs - expectedAtMs;
  const coveragePct = windowMs > 0 ? Math.min(100, coveredMs / windowMs * 100) : 0;
  const line = `[bench-stall] run=${BENCH_RUN_ID} phase=${phase} windowMs=${windowMs.toFixed(2)}` +
    ` coveredMs=${coveredMs.toFixed(2)} coveragePct=${coveragePct.toFixed(1)} top=${JSON.stringify(top)}` +
    ` workerCheckpoints=${JSON.stringify(checkpoints.map(({ label, overlapMs }) => ({ label, overlapMs: Number(overlapMs.toFixed(2)) })))}`;
  if (MINIMAL_BENCH_LOGS) {
    bufferedStallLines.push(line);
    return;
  }
  console.log(line);
  if (BENCH_STALL_LOG_PATH) {
    try { appendFileSync(BENCH_STALL_LOG_PATH, `${line}\n`, 'utf8'); }
    catch (error) {
      console.error(`[bench-stall] append failed path=${BENCH_STALL_LOG_PATH}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
}
