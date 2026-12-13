import { Worker } from 'node:worker_threads';
import { statSync } from 'node:fs';

const WRITE_BATCH_ROWS = 4_000;
const PIPELINE_WRITE_BATCH_ROWS = 16_000;
const PIPELINE_MAX_IN_FLIGHT = 2;
const PIPELINE_MAX_IN_FLIGHT_ENV = 'QUIZ_PERSIST_MAX_IN_FLIGHT';
const WORKER_BUSY_WINDOW_MS = 1_000;
const ANSWER_DISPATCH_ROWS = 1_000;
const WRITE_BATCH_INTERVAL_MS = 100;
const WORKER_RETRY_MS = 100;
let warnedInvalidPipelineMaxInFlight = false;
export const COMMENT_WORKER_RESPONSE_TIMEOUT_MS = 10_000;

export function parsePipelineMaxInFlight(value: string | undefined): number | null {
  if (value === undefined || value.trim() === '') return null;
  const parsed = Number(value.trim());
  return Number.isInteger(parsed) && parsed >= 1 && parsed <= 4 ? parsed : null;
}

export type CommentWriteTable = 'players' | 'processed_events' | 'answers' | 'round_players' | 'character_assignments' | 'score_events' | 'round_player_scores' | 'touches' | 'heartbeats' | 'audience_states' | 'counter_events' | 'database_ops';
export type CommentWritePayload = Partial<Record<CommentWriteTable, (string | number | null)[][]>>;
export type CommentWriteSegment = { table: CommentWriteTable; rows: (string | number | null)[][] };
export type CommentWriteBatch = CommentWritePayload | CommentWriteSegment[];

type WorkItem = {
  seq: number;
  table: CommentWriteTable;
  rows: (string | number | null)[][];
  atomic?: boolean;
  answerCommitLagStartAtMs?: (number | null)[];
};
type WorkerItem = { table: CommentWriteTable; rows: (string | number | null)[][] };
type WorkerCheckpointSummary = {
  count: number;
  walPhysicalMaxBytes: number;
  byMode: Record<string, { count: number; p99Ms: number; maxMs: number }>;
};
type NumericSummary = { count: number; p50: number; p99: number; max: number };
type WorkerTransactionTiming = {
  durationMs: number;
  rowsSubmitted: number;
  rowsPerSecond: number;
};
type WorkerBusyWindow = { durationMs: number; busyMs: number; rowsSubmitted: number };
type WorkerBatchTiming = {
  receiveToTransactionStartMs: number;
  transactions: WorkerTransactionTiming[];
  busyWindows?: WorkerBusyWindow[];
};
export type CommentBatchWriterDiagnostics = {
  queuedRows: number;
  queuedItems: number;
  inFlight: boolean;
  inFlightSeq: number | null;
  inFlightRows: number;
  inFlightElapsedMs: number;
  workerReady: boolean;
  workerActivity: { operation: string; seq: number | null; startedAtMs: number; elapsedMs: number } | null;
  walPhysicalBytes: number;
  inFlightBatchCount?: number;
};

function summarizeSamples(samples: number[]): NumericSummary {
  const sorted = [...samples].sort((left, right) => left - right);
  const percentile = (ratio: number) => sorted[Math.max(0, Math.ceil(sorted.length * ratio) - 1)] ?? 0;
  const rounded = (value: number) => Number(value.toFixed(2));
  return {
    count: sorted.length,
    p50: rounded(percentile(0.5)),
    p99: rounded(percentile(0.99)),
    max: rounded(sorted.at(-1) ?? 0),
  };
}
function monotonicMs() {
  return Number(process.hrtime.bigint()) / 1_000_000;
}
export type CommentCheckpointResult = { durationMs: number; result: unknown };

type WorkerMessage = { type: 'ready' }
  | { type: 'ack'; seq: number; timing?: WorkerBatchTiming; ackSentAtMs?: number }
  | { type: 'error'; seq: number; message?: string; tables?: string[] }
  | { type: 'worker-activity'; phase: 'start' | 'end'; operation: string; seq: number | null; atMs: number }
  | { type: 'checkpoint-span'; label: string; startMs: number; endMs: number }
  | { type: 'benchmark-summary'; summary: WorkerCheckpointSummary }
  | { type: 'checkpoint'; requestId: number; durationMs: number; result: unknown }
  | { type: 'checkpoint-error'; requestId: number; message: string };

/** Giữ mọi lô chưa ACK trong RAM và phát lại an toàn sau khi worker thoát. */
export class CommentBatchWriter {
  private worker: Worker | null = null;
  private readyWorker: Worker | null = null;
  private readyWaiters: (() => void)[] = [];
  private inFlight = false;
  private inFlightSeq: number | null = null;
  private inFlightRows = 0;
  private inFlightStartedAtMs = 0;
  private readonly inFlightBatches = new Map<number, { rows: number; startedAtMs: number }>();
  private readonly responseTimers = new Map<number, ReturnType<typeof setTimeout>>();
  private dispatchedSeq = 0;
  private workerActivity: { operation: string; seq: number | null; startedAtMs: number } | null = null;
  private readonly queue: WorkItem[] = [];
  private queuedRows = 0;
  private maxQueuedRows = 0;
  private readonly commitLagSamplesMs: number[] = [];
  private readonly commitLagFromMockEmitSamplesMs: number[] = [];
  private readonly answerToPostMessageSamplesMs: number[] = [];
  private readonly dispatchWaitForSlotSamplesMs: number[] = [];
  private readonly dispatchTimerWaitSamplesMs: number[] = [];
  private readonly ackToNextPostMessageSamplesMs: number[] = [];
  private readonly workerReceiveToTransactionSamplesMs: number[] = [];
  private readonly workerTransactionCommitSamplesMs: number[] = [];
  private readonly workerRowsPerSecondSamples: number[] = [];
  private readonly workerBusyPercentBySecondSamples: number[] = [];
  private readonly workerRowsPerSecondBySecondSamples: number[] = [];
  private workerRowsSubmitted = 0;
  private workerTransactionElapsedMs = 0;
  private readonly questionBoundaryQueueRows: number[] = [];
  private readonly answerStartQueueRows: number[] = [];
  private readonly ackCallbacks = new Map<number, (() => void)[]>();
  private waiters: { seq: number; resolve: (acked: boolean) => void }[] = [];
  private readonly checkpointWaiters = new Map<number, {
    worker: Worker;
    resolve: (result: CommentCheckpointResult | null) => void;
    timer: ReturnType<typeof setTimeout>;
  }>();
  private benchmarkSummaryWaiter: { worker: Worker; resolve: () => void; timer: ReturnType<typeof setTimeout> } | null = null;
  private nextSeq = 0;
  private nextCheckpointRequestId = 0;
  private acknowledgedSeq = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private startupTimer: ReturnType<typeof setTimeout> | null = null;
  private responseTimer: ReturnType<typeof setTimeout> | null = null;
  private timerScheduledAtMs: number | null = null;
  private dispatchBlockedAtMs: number | null = null;
  private pendingAckSentAtMs: number | null = null;
  private timerElapsed = false;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private retryDelayMs = WORKER_RETRY_MS;
  private closing = false;
  private stopping = false;
  private readonly warn: (message: string) => void;
  private readonly onWorkerFailure?: (reason: string) => void;
  private readonly onSecondWorkerDeathInRound?: (roundId: string) => void;
  private readonly failedWorkers = new WeakSet<Worker>();
  private readonly workerDeathsByRound = new Map<string, number>();
  private readonly coalesceAtomicPayloads: boolean;
  private readonly persistPipeline: boolean;
  private readonly batchRows: number;
  private readonly maxInFlightBatches: number;
  private currentRoundId: string | null = null;
  private pendingSinceMs: number | null = null;
  private dispatchPausedForTest = false;
  private failureNotified = false;
  private answerPhaseActive = false;

  constructor(private readonly databasePath: string, options: {
    warn?: (message: string) => void;
    onWorkerFailure?: (reason: string) => void;
    onSecondWorkerDeathInRound?: (roundId: string) => void;
    walAutoCheckpointPages?: number;
    profilePragmas?: boolean;
    onBenchSpan?: (label: string, startMs: number, endMs: number) => void;
  } = {}) {
    this.warn = options.warn ?? console.warn;
    this.onWorkerFailure = options.onWorkerFailure;
    this.onSecondWorkerDeathInRound = options.onSecondWorkerDeathInRound;
    this.walAutoCheckpointPages = options.walAutoCheckpointPages;
    this.profilePragmas = options.profilePragmas ?? false;
    this.onBenchSpan = options.onBenchSpan;
    this.coalesceAtomicPayloads = process.env.QUIZ_PERSIST_COALESCE === '1';
    this.persistPipeline = process.env.QUIZ_PERSIST_PIPELINE === '1' && this.coalesceAtomicPayloads;
    this.batchRows = this.persistPipeline ? PIPELINE_WRITE_BATCH_ROWS : WRITE_BATCH_ROWS;
    this.maxInFlightBatches = this.persistPipeline ? this.pipelineMaxInFlightFromEnv() : 1;
    this.startWorker();
  }

  private pipelineMaxInFlightFromEnv() {
    const configured = process.env[PIPELINE_MAX_IN_FLIGHT_ENV];
    const parsed = parsePipelineMaxInFlight(configured);
    if (parsed !== null) return parsed;
    if (!warnedInvalidPipelineMaxInFlight) {
      warnedInvalidPipelineMaxInFlight = true;
      this.warn(`[quiz] ${PIPELINE_MAX_IN_FLIGHT_ENV}=${configured ?? '(unset)'} không hợp lệ; dùng mặc định ${PIPELINE_MAX_IN_FLIGHT} (chấp nhận số nguyên 1–4).`);
    }
    return PIPELINE_MAX_IN_FLIGHT;
  }

  private readonly walAutoCheckpointPages?: number;
  private readonly profilePragmas: boolean;
  private readonly onBenchSpan?: (label: string, startMs: number, endMs: number) => void;
  private checkpointSafeWindow = false;

  setRoundId(roundId: string | null) {
    this.currentRoundId = roundId;
  }

  setCheckpointSafeWindow(safe: boolean) {
    if (this.checkpointSafeWindow === safe) return;
    this.checkpointSafeWindow = safe;
    const worker = this.worker;
    if (worker && worker === this.readyWorker && !this.stopping)
      worker.postMessage({ type: 'checkpoint-window', safe });
  }

  resumeForRound(roundId: string) {
    if (this.failureNotified) return;
    this.stopping = false;
    this.closing = false;
    this.currentRoundId = roundId;
    this.workerDeathsByRound.set(roundId, 0);
    this.startWorker();
  }

  /** Returns the last write sequence in this logical comment batch. */
  enqueue(payload: CommentWriteBatch, onAck?: () => void, options: {
    atomic?: boolean;
    answerCommitLagStartAtMs?: (number | null)[];
  } = {}): number {
    if (this.closing) throw new Error('SQLite comment writer is closing.');
    const segments: CommentWriteSegment[] = Array.isArray(payload)
      ? payload.filter((segment) => segment.rows.length)
      : (Object.entries(payload) as [CommentWriteTable, (string | number | null)[][] | undefined][])
        .filter(([, rows]) => rows?.length)
        .map(([table, rows]) => ({ table, rows: rows! }));
    if (options.atomic) {
      if (!segments.length) {
        onAck?.();
        return this.acknowledgedSeq;
      }
      if (this.queue.length === 0) this.pendingSinceMs = Date.now();
      const seq = ++this.nextSeq;
      let answerOffset = 0;
      for (const { table, rows } of segments) {
        this.queue.push({
          seq, table, rows, atomic: true,
          ...(table === 'answers' && options.answerCommitLagStartAtMs
            ? { answerCommitLagStartAtMs: options.answerCommitLagStartAtMs.slice(answerOffset, answerOffset + rows.length) }
            : {}),
        });
        if (table === 'answers') answerOffset += rows.length;
        this.queuedRows += rows.length;
      }
      if (this.profilePragmas) this.maxQueuedRows = Math.max(this.maxQueuedRows, this.queuedRows);
      if (onAck) {
        const callbacks = this.ackCallbacks.get(seq) ?? [];
        callbacks.push(onAck);
        this.ackCallbacks.set(seq, callbacks);
      }
      this.scheduleDispatch(this.pendingRows >= this.dispatchThresholdRows);
      return seq;
    }

    let logicalBatchLastSeq = this.acknowledgedSeq;
    let answerOffset = 0;
    for (const { table, rows } of segments) {
      for (let offset = 0; offset < rows.length; offset += this.batchRows) {
        const chunk = rows.slice(offset, offset + this.batchRows);
        if (this.queue.length === 0) this.pendingSinceMs = Date.now();
        const seq = ++this.nextSeq;
        this.queue.push({
          seq, table, rows: chunk,
          ...(table === 'answers' && options.answerCommitLagStartAtMs
            ? { answerCommitLagStartAtMs: options.answerCommitLagStartAtMs.slice(answerOffset + offset, answerOffset + offset + chunk.length) }
            : {}),
        });
        this.queuedRows += chunk.length;
        logicalBatchLastSeq = seq;
      }
      if (table === 'answers') answerOffset += rows.length;
    }
    if (this.profilePragmas) this.maxQueuedRows = Math.max(this.maxQueuedRows, this.queuedRows);
    if (logicalBatchLastSeq === this.acknowledgedSeq) {
      onAck?.();
      return logicalBatchLastSeq;
    }
    if (onAck) {
      const callbacks = this.ackCallbacks.get(logicalBatchLastSeq) ?? [];
      callbacks.push(onAck);
      this.ackCallbacks.set(logicalBatchLastSeq, callbacks);
    }
    this.scheduleDispatch(this.pendingRows >= this.dispatchThresholdRows);
    return logicalBatchLastSeq;
  }

  get pendingRows() {
    return this.queuedRows;
  }

  get slowPendingRows() {
    return this.pendingSinceMs !== null && Date.now() - this.pendingSinceMs >= 5_000 ? this.queuedRows : 0;
  }

  recordQuestionBoundary() {
    if (this.profilePragmas) this.questionBoundaryQueueRows.push(this.queuedRows);
    this.answerPhaseActive = false;
  }

  recordAnswerStart() {
    if (this.profilePragmas) this.answerStartQueueRows.push(this.queuedRows);
  }

  setAnswerPhaseActive(active: boolean) {
    this.answerPhaseActive = active;
    if (active && this.queuedRows > 0)
      this.scheduleDispatch(this.queuedRows >= this.dispatchThresholdRows);
  }

  private get dispatchThresholdRows() {
    return this.answerPhaseActive ? ANSWER_DISPATCH_ROWS : WRITE_BATCH_ROWS;
  }

  diagnostics(): CommentBatchWriterDiagnostics {
    let walPhysicalBytes = 0;
    try { walPhysicalBytes = statSync(`${this.databasePath}-wal`).size; } catch { /* WAL may not exist or may be checkpointed. */ }
    const now = Date.now();
    const activity = this.workerActivity;
    return {
      queuedRows: this.queuedRows,
      queuedItems: this.queue.length,
      inFlight: this.inFlight,
      inFlightSeq: this.inFlightSeq,
      inFlightRows: this.inFlightRows,
      inFlightElapsedMs: this.inFlightStartedAtMs ? Math.max(0, now - this.inFlightStartedAtMs) : 0,
      workerReady: this.worker !== null && this.worker === this.readyWorker,
      workerActivity: activity ? { ...activity, elapsedMs: Math.max(0, now - activity.startedAtMs) } : null,
      walPhysicalBytes,
      ...(this.persistPipeline ? { inFlightBatchCount: this.inFlightBatches.size } : {}),
    };
  }

  reportBenchmarkSummary(
    shutdownFlushMs: number,
    shutdownFlushAcknowledged: boolean,
    flushDiagnostics?: Record<string, unknown>,
  ) {
    if (!this.profilePragmas) return;
    console.log(`[bench-persistence-summary] ${JSON.stringify({
      commitLagMs: summarizeSamples(this.commitLagSamplesMs),
      commitLagFromMockEmitMs: summarizeSamples(this.commitLagFromMockEmitSamplesMs),
      commitLagStages: {
        answerReceivedToPostMessageMs: summarizeSamples(this.answerToPostMessageSamplesMs),
        dispatchWaitForPriorBatchMs: summarizeSamples(this.dispatchWaitForSlotSamplesMs),
        dispatchTimerWaitMs: summarizeSamples(this.dispatchTimerWaitSamplesMs),
        ackToNextPostMessageMs: summarizeSamples(this.ackToNextPostMessageSamplesMs),
        workerReceiveToTransactionStartMs: summarizeSamples(this.workerReceiveToTransactionSamplesMs),
        workerTransactionCommitMs: summarizeSamples(this.workerTransactionCommitSamplesMs),
        workerRowsPerSecond: summarizeSamples(this.workerRowsPerSecondSamples),
        workerBusyBySecond: {
          windowMs: WORKER_BUSY_WINDOW_MS,
          count: this.workerBusyPercentBySecondSamples.length,
          averageBusyPercent: Number((this.workerBusyPercentBySecondSamples.reduce((sum, value) => sum + value, 0)
            / Math.max(1, this.workerBusyPercentBySecondSamples.length)).toFixed(2)),
          maxBusyPercent: Number(this.workerBusyPercentBySecondSamples.reduce((max, value) => Math.max(max, value), 0).toFixed(2)),
          averageRowsPerSecond: Number((this.workerRowsPerSecondBySecondSamples.reduce((sum, value) => sum + value, 0)
            / Math.max(1, this.workerRowsPerSecondBySecondSamples.length)).toFixed(2)),
          maxRowsPerSecond: Number(this.workerRowsPerSecondBySecondSamples.reduce((max, value) => Math.max(max, value), 0).toFixed(2)),
        },
        workerThroughput: {
          rowsSubmitted: this.workerRowsSubmitted,
          transactionMs: Number(this.workerTransactionElapsedMs.toFixed(2)),
          rowsPerSecond: Number((this.workerTransactionElapsedMs > 0
            ? this.workerRowsSubmitted * 1_000 / this.workerTransactionElapsedMs : 0).toFixed(2)),
        },
      },
      workerQueueDepthMaxRows: this.maxQueuedRows,
      questionBoundaryQueueDepthRows: summarizeSamples(this.questionBoundaryQueueRows),
      answerStartQueueDepthRows: summarizeSamples(this.answerStartQueueRows),
      shutdownFlushMs: Number(shutdownFlushMs.toFixed(2)),
      shutdownFlushAcknowledged,
      queueRowsAtShutdown: this.queuedRows,
      flushDiagnostics: flushDiagnostics ?? null,
    })}`);
  }

  async flush(timeoutMs = 5_000, warnOnTimeout = true): Promise<boolean> {
    const target = this.nextSeq;
    if (target <= this.acknowledgedSeq) return true;
    this.scheduleDispatch(true);
    let waiter: { seq: number; resolve: (acked: boolean) => void };
    const ackPromise = new Promise<boolean>((resolve) => {
      waiter = { seq: target, resolve };
      this.waiters.push(waiter);
    });
    let timeout: ReturnType<typeof setTimeout> | null = null;
    const acked = await Promise.race([ackPromise, new Promise<boolean>((resolve) => {
      timeout = setTimeout(() => resolve(false), timeoutMs);
    })]);
    if (timeout) clearTimeout(timeout);
    if (!acked) this.waiters = this.waiters.filter((entry) => entry !== waiter!);
    if (!acked && warnOnTimeout) this.warn(`[quiz] SQLite worker flush vẫn chờ ACK seq=${target} sau ${timeoutMs}ms; hàng đợi chưa ACK vẫn giữ trong RAM.`);
    return acked;
  }

  /** Chạy checkpoint bằng chính connection của worker để không khóa event loop server. */
  async checkpoint(timeoutMs = 30_000): Promise<CommentCheckpointResult | null> {
    if (!await this.flush(timeoutMs)) return null;
    const worker = this.worker;
    if (!worker || this.readyWorker !== worker || this.stopping) return null;

    const requestId = ++this.nextCheckpointRequestId;
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        this.checkpointWaiters.delete(requestId);
        resolve(null);
      }, timeoutMs);
      this.checkpointWaiters.set(requestId, { worker, resolve, timer });
      try {
        worker.postMessage({ type: 'checkpoint', requestId, mode: 'TRUNCATE' });
      } catch (error) {
        clearTimeout(timer);
        this.checkpointWaiters.delete(requestId);
        this.warn(`[quiz] Không gửi được yêu cầu checkpoint WAL: ${error instanceof Error ? error.message : String(error)}.`);
        resolve(null);
      }
    });
  }

  /** Stop the writer without discarding its queue so Store can persist it on the main thread. */
  async stopForSynchronousFallback(): Promise<void> {
    if (this.stopping) return;
    this.stopping = true;
    if (this.startupTimer) clearTimeout(this.startupTimer);
    this.clearInFlightBatches();
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.startupTimer = null;
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.retryTimer = null;
    const worker = this.worker;
    this.worker = null;
    this.readyWorker = null;
    if (worker) this.resolveCheckpointWaiters(worker, null);
    if (worker) await worker.terminate();
    this.workerActivity = null;
  }

  /** Mark queued writes as handled after Store commits the retained payloads synchronously. */
  acknowledgeSynchronousFallback(): void {
    this.queue.length = 0;
    this.queuedRows = 0;
    this.pendingSinceMs = null;
    this.inFlight = false;
    this.inFlightSeq = null;
    this.inFlightRows = 0;
    this.inFlightStartedAtMs = 0;
    this.acknowledgedSeq = this.nextSeq;
    this.clearInFlightBatches();
    this.ackCallbacks.clear();
    this.resolveWaiters();
  }

  waitUntilReady(): Promise<void> {
    if (this.failureNotified) return Promise.resolve();
    if (this.worker && this.worker === this.readyWorker) return Promise.resolve();
    return new Promise((resolve) => this.readyWaiters.push(resolve));
  }

  async close(): Promise<void> {
    this.closing = true;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    if (this.failureNotified) {
      await this.stopForSynchronousFallback();
      return;
    }
    if (this.stopping) {
      const worker = this.worker;
      this.worker = null;
      this.readyWorker = null;
      if (worker) await worker.terminate();
      return;
    }
    this.timerElapsed = true;
    const target = this.nextSeq;
    if (target > this.acknowledgedSeq) {
      if (!this.worker) this.startWorker();
      this.dispatch();
      await new Promise<void>((resolve) => this.waiters.push({ seq: target, resolve: () => resolve() }));
    }
    const worker = this.worker;
    if (worker && this.profilePragmas && process.env.QUIZ_BENCH_LOG_MODE === 'minimal') {
      await new Promise<void>((resolve) => {
        const timer = setTimeout(() => {
          this.benchmarkSummaryWaiter = null;
          resolve();
        }, 2_000);
        this.benchmarkSummaryWaiter = { worker, resolve, timer };
        try { worker.postMessage({ type: 'benchmark-summary' }); }
        catch {
          clearTimeout(timer);
          this.benchmarkSummaryWaiter = null;
          resolve();
        }
      });
    }
    this.stopping = true;
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.retryTimer = null;
    this.worker = null;
    if (worker) await worker.terminate();
  }

  /** Test hook: models a worker crash without deleting the unacknowledged batch. */
  terminateWorkerForTest(): Promise<number> {
    const worker = this.worker;
    if (!worker) return Promise.resolve(0);
    const pending = this.queue[0]?.seq ?? 0;
    return worker.terminate().then(() => pending);
  }

  pauseDispatchForTest() {
    this.dispatchPausedForTest = true;
  }

  resumeDispatchForTest() {
    this.dispatchPausedForTest = false;
    this.timerElapsed = true;
    this.dispatch();
  }

  private scheduleDispatch(force: boolean) {
    if (force) this.timerElapsed = true;
    if (this.timerElapsed) {
      this.dispatch();
      return;
    }
    if (!this.timer) {
      this.timerScheduledAtMs = monotonicMs();
      this.timer = setTimeout(() => {
        this.timer = null;
        if (this.profilePragmas && this.timerScheduledAtMs !== null)
          this.dispatchTimerWaitSamplesMs.push(monotonicMs() - this.timerScheduledAtMs);
        this.timerScheduledAtMs = null;
        this.timerElapsed = true;
        this.dispatch();
      }, WRITE_BATCH_INTERVAL_MS);
    }
  }

  private startWorker() {
    if (this.stopping || this.failureNotified || this.worker) return;
    try {
      const worker = new Worker(new URL('./comment-persistence-worker.mjs', import.meta.url), {
        workerData: {
          path: this.databasePath,
          walAutoCheckpointPages: this.walAutoCheckpointPages,
          profilePragmas: this.profilePragmas,
          diagnosticActivity: process.env.QUIZ_BENCH_FLUSH_DIAGNOSTIC === '1',
          traceCheckpoints: !!this.onBenchSpan,
          traceWalPayloads: this.profilePragmas,
          checkpointSafeWindow: this.checkpointSafeWindow,
        },
      });
      this.worker = worker;
      worker.on('message', (message: WorkerMessage) => {
        if (this.failureNotified) return;
        if (message.type === 'checkpoint-span') {
          this.onBenchSpan?.(message.label, message.startMs, message.endMs);
          return;
        }
        if (message.type === 'worker-activity') {
          if (message.phase === 'start')
            this.workerActivity = { operation: message.operation, seq: message.seq, startedAtMs: message.atMs };
          else if (this.workerActivity?.operation === message.operation && this.workerActivity.seq === message.seq)
            this.workerActivity = null;
          return;
        }
        if (message.type === 'benchmark-summary') {
          console.log(`[bench-checkpoint-summary] ${JSON.stringify(message.summary)}`);
          const waiter = this.benchmarkSummaryWaiter;
          if (waiter?.worker === worker) {
            clearTimeout(waiter.timer);
            this.benchmarkSummaryWaiter = null;
            waiter.resolve();
          }
          return;
        }
        if (message.type === 'ready') {
          if (this.startupTimer) clearTimeout(this.startupTimer);
          this.startupTimer = null;
          this.readyWorker = worker;
          worker.postMessage({ type: 'checkpoint-window', safe: this.checkpointSafeWindow });
          for (const resolve of this.readyWaiters.splice(0)) resolve();
          this.dispatch();
          return;
        }
        if (message.type === 'checkpoint' || message.type === 'checkpoint-error') {
          const waiter = this.checkpointWaiters.get(message.requestId);
          if (!waiter || waiter.worker !== worker) return;
          clearTimeout(waiter.timer);
          this.checkpointWaiters.delete(message.requestId);
          if (message.type === 'checkpoint') waiter.resolve({ durationMs: message.durationMs, result: message.result });
          else {
            this.warn(`[quiz] SQLite worker checkpoint WAL lỗi: ${message.message}`);
            waiter.resolve(null);
          }
          return;
        }
        if (message.type === 'error') {
          const reason = `lỗi khi ghi seq=${message.seq} tables=${message.tables?.join(',') ?? 'unknown'}: ${message.message ?? 'không rõ lỗi'}`;
          if (this.handleWorkerFailure(worker, reason)) return;
          this.warn(`[quiz] SQLite worker lỗi ở seq=${message.seq} tables=${message.tables?.join(',') ?? 'unknown'}: ${message.message ?? 'unknown error'}; sẽ thử lại.`);
          this.noteWorkerDeath(worker);
          void worker.terminate();
          return;
        }
        if (this.persistPipeline) {
          const ackStatus = this.classifyPipelineAck(message.seq);
          if (ackStatus === 'duplicate') return;
          if (ackStatus !== 'expected') {
            const expectedSeq = this.inFlightBatches.keys().next().value as number | undefined;
            const reason = `ACK không theo thứ tự: nhận seq=${message.seq}, chờ seq=${expectedSeq ?? 'none'}`;
            if (this.handleWorkerFailure(worker, reason)) return;
            this.warn(`[quiz] SQLite worker ${reason}; sẽ phát lại các lô chưa ACK.`);
            this.noteWorkerDeath(worker);
            void worker.terminate();
            return;
          }
        }
        if (this.profilePragmas && message.timing) {
          this.workerReceiveToTransactionSamplesMs.push(message.timing.receiveToTransactionStartMs);
          for (const transaction of message.timing.transactions) {
            this.workerTransactionCommitSamplesMs.push(transaction.durationMs);
            this.workerRowsPerSecondSamples.push(transaction.rowsPerSecond);
            this.workerRowsSubmitted += transaction.rowsSubmitted;
            this.workerTransactionElapsedMs += transaction.durationMs;
          }
          for (const window of message.timing.busyWindows ?? []) {
            if (window.durationMs <= 0) continue;
            this.workerBusyPercentBySecondSamples.push(window.busyMs * 100 / window.durationMs);
            this.workerRowsPerSecondBySecondSamples.push(window.rowsSubmitted * 1_000 / window.durationMs);
          }
        }
        if (!this.queue.some((item) => item.seq === message.seq)) {
          if (this.handleWorkerFailure(worker, `ACK không khớp seq=${message.seq}`)) return;
          this.warn(`[quiz] SQLite worker ACK không khớp seq=${message.seq}.`);
          this.noteWorkerDeath(worker);
          void worker.terminate();
          return;
        }
        if (this.profilePragmas) {
          const acknowledgedAtMs = Date.now();
          for (const item of this.queue) {
            if (item.seq > message.seq) break;
            if (item.table !== 'answers') continue;
            for (const [rowIndex, row] of item.rows.entries()) {
              const receivedAtMs = Number(row[4]);
              const lagMs = acknowledgedAtMs - receivedAtMs;
              if (Number.isFinite(receivedAtMs) && Number.isFinite(lagMs) && lagMs >= 0)
                this.commitLagSamplesMs.push(lagMs);
              const mockEmitAtMs = item.answerCommitLagStartAtMs?.[rowIndex];
              const mockEmitLagMs = typeof mockEmitAtMs === 'number' ? acknowledgedAtMs - mockEmitAtMs : -1;
              if (typeof mockEmitAtMs === 'number' && Number.isFinite(mockEmitLagMs) && mockEmitLagMs >= 0)
                this.commitLagFromMockEmitSamplesMs.push(mockEmitLagMs);
            }
          }
        }
        while (this.queue.length && this.queue[0]!.seq <= message.seq) {
          this.queuedRows -= this.queue.shift()!.rows.length;
        }
        if (this.responseTimer) clearTimeout(this.responseTimer);
        this.responseTimer = null;
        const responseTimer = this.responseTimers.get(message.seq);
        if (responseTimer) clearTimeout(responseTimer);
        this.responseTimers.delete(message.seq);
        this.inFlightBatches.delete(message.seq);
        this.syncInFlightDiagnostics();
        this.acknowledgedSeq = message.seq;
        if (!this.inFlightBatches.size) this.dispatchedSeq = this.acknowledgedSeq;
        this.pendingAckSentAtMs = this.profilePragmas && this.queue.some((item) => item.seq > message.seq)
          ? message.ackSentAtMs ?? null
          : null;
        this.retryDelayMs = WORKER_RETRY_MS;
        this.ackCallbacks.forEach((callbacks, seq) => {
          if (seq > this.acknowledgedSeq) return;
          this.ackCallbacks.delete(seq);
          for (const callback of callbacks) callback();
        });
        this.resolveWaiters();
        if (!this.queue.length) {
          this.pendingSinceMs = null;
          this.timerElapsed = false;
          if (this.timer) clearTimeout(this.timer);
          this.timer = null;
          this.timerScheduledAtMs = null;
          this.dispatchBlockedAtMs = null;
        } else if (this.timerElapsed || this.pendingRows >= this.dispatchThresholdRows || this.stopping) this.dispatch();
        else this.scheduleDispatch(false);
      });
      worker.on('error', (error) => {
        if (this.handleWorkerFailure(worker, `worker phát lỗi: ${error.message}`)) return;
        this.warn(`[quiz] Không chạy được SQLite worker: ${error.message}; sẽ thử lại.`);
        this.noteWorkerDeath(worker);
        this.resolveCheckpointWaiters(worker, null);
        if (this.worker === worker) this.worker = null;
        if (this.readyWorker === worker) this.readyWorker = null;
        this.clearInFlightBatches();
        this.workerActivity = null;
        this.scheduleRetry();
      });
      worker.on('exit', (code) => {
        this.resolveCheckpointWaiters(worker, null);
        if (this.worker !== worker) return;
        if (this.handleWorkerFailure(worker, `worker thoát với mã ${code}`)) return;
        this.worker = null;
        if (this.readyWorker === worker) this.readyWorker = null;
        this.clearInFlightBatches();
        this.workerActivity = null;
        if (this.stopping) return;
        this.noteWorkerDeath(worker);
        if (code !== 0) this.warn(`[quiz] SQLite worker thoát mã ${code}; giữ và phát lại lô chưa ACK.`);
        this.scheduleRetry();
      });
      this.startupTimer = setTimeout(() => {
        if (this.worker === worker && this.readyWorker !== worker)
          this.handleWorkerFailure(worker, `không sẵn sàng sau ${COMMENT_WORKER_RESPONSE_TIMEOUT_MS} ms`);
      }, COMMENT_WORKER_RESPONSE_TIMEOUT_MS);
      this.dispatch();
    } catch (error) {
      if (this.handleWorkerFailure(null, `không khởi động được: ${error instanceof Error ? error.message : String(error)}`)) return;
      this.warn(`[quiz] Không khởi động được SQLite worker: ${error instanceof Error ? error.message : String(error)}; sẽ thử lại.`);
      this.scheduleRetry();
    }
  }

  private dispatch() {
    if (this.failureNotified) return;
    if (this.dispatchPausedForTest) return;
    const worker = this.worker;
    if (!worker || this.readyWorker !== worker || !this.queue.length || this.stopping && this.acknowledgedSeq === this.nextSeq) return;
    if (!this.timerElapsed && this.pendingRows < this.dispatchThresholdRows && !this.stopping) return;
    if (this.inFlightBatches.size >= this.maxInFlightBatches) {
      if (this.profilePragmas && this.queue.some((item) => item.seq > this.dispatchedSeq) && this.dispatchBlockedAtMs === null)
        this.dispatchBlockedAtMs = monotonicMs();
      return;
    }
    if (this.profilePragmas && this.dispatchBlockedAtMs !== null) {
      this.dispatchWaitForSlotSamplesMs.push(monotonicMs() - this.dispatchBlockedAtMs);
      this.dispatchBlockedAtMs = null;
    }
    while (this.inFlightBatches.size < this.maxInFlightBatches) {
      const startIndex = this.queue.findIndex((item) => item.seq > this.dispatchedSeq);
      if (startIndex < 0) return;
      const pending = this.queue.slice(startIndex);
      const head = pending[0]!;
      const items: WorkItem[] = [];
      let rows = 0;
      if (head.atomic) {
        if (!this.coalesceAtomicPayloads) {
          for (const item of pending) {
            if (!item.atomic || item.seq !== head.seq) break;
            items.push(item);
          }
        } else {
          let index = 0;
          while (index < pending.length) {
            const first = pending[index]!;
            if (!first.atomic) break;
            const seq = first.seq;
            const segment: WorkItem[] = [];
            let segmentRows = 0;
            while (index < pending.length) {
              const item = pending[index]!;
              if (!item.atomic || item.seq !== seq) break;
              segment.push(item);
              segmentRows += item.rows.length;
              index += 1;
            }
            // A logical atomic enqueue stays intact, even if it alone exceeds the cap.
            if (items.length && rows + segmentRows > this.batchRows) break;
            items.push(...segment);
            rows += segmentRows;
            if (rows >= this.batchRows) break;
          }
        }
      } else {
        for (const item of pending) {
          if (item.atomic || (items.length && rows + item.rows.length > this.batchRows)) break;
          items.push(item);
          rows += item.rows.length;
          if (rows >= this.batchRows) break;
        }
      }
      if (!items.length) return;
      const seq = items.at(-1)!.seq;
      const batchRows = items.reduce((sum, item) => sum + item.rows.length, 0);
      const startedAtMs = Date.now();
      const workerItems: WorkerItem[] = [];
      for (const item of items) {
        const previous = workerItems.at(-1);
        if (previous?.table === item.table) previous.rows.push(...item.rows);
        else workerItems.push({ table: item.table, rows: [...item.rows] });
      }
      try {
        const postedAtMs = Date.now();
        if (this.profilePragmas) {
          for (const item of workerItems) {
            if (item.table !== 'answers') continue;
            for (const row of item.rows) {
              const receivedAtMs = Number(row[4]);
              const elapsedMs = postedAtMs - receivedAtMs;
              if (Number.isFinite(receivedAtMs) && Number.isFinite(elapsedMs) && elapsedMs >= 0)
                this.answerToPostMessageSamplesMs.push(elapsedMs);
            }
          }
        }
        worker.postMessage({ items: workerItems, ackSeq: seq });
        if (this.profilePragmas && this.pendingAckSentAtMs !== null) {
          this.ackToNextPostMessageSamplesMs.push(monotonicMs() - this.pendingAckSentAtMs);
          this.pendingAckSentAtMs = null;
        }
        this.inFlightBatches.set(seq, { rows: batchRows, startedAtMs });
        this.dispatchedSeq = seq;
        this.syncInFlightDiagnostics();
        if (this.persistPipeline) {
          this.responseTimers.set(seq, setTimeout(() => {
            this.handleWorkerFailure(worker, `không có ACK seq=${seq} sau ${COMMENT_WORKER_RESPONSE_TIMEOUT_MS} ms`);
          }, COMMENT_WORKER_RESPONSE_TIMEOUT_MS));
        } else {
          if (this.responseTimer) clearTimeout(this.responseTimer);
          this.responseTimer = setTimeout(() => {
            this.handleWorkerFailure(worker, `không có ACK sau ${COMMENT_WORKER_RESPONSE_TIMEOUT_MS} ms`);
          }, COMMENT_WORKER_RESPONSE_TIMEOUT_MS);
        }
      }
      catch (error) {
        this.inFlightBatches.delete(seq);
        this.dispatchedSeq = this.inFlightBatches.size
          ? [...this.inFlightBatches.keys()].at(-1)!
          : this.acknowledgedSeq;
        this.syncInFlightDiagnostics();
        const reason = `không gửi được lô seq=${head.seq}: ${error instanceof Error ? error.message : String(error)}`;
        if (this.handleWorkerFailure(worker, reason)) return;
        this.warn(`[quiz] Không gửi được lô SQLite seq=${head.seq}: ${error instanceof Error ? error.message : String(error)}.`);
        this.noteWorkerDeath(worker);
        void worker.terminate();
        return;
      }
    }
    if (this.profilePragmas
      && this.inFlightBatches.size >= this.maxInFlightBatches
      && this.queue.some((item) => item.seq > this.dispatchedSeq)
      && this.dispatchBlockedAtMs === null) {
      this.dispatchBlockedAtMs = monotonicMs();
    }
  }

  private syncInFlightDiagnostics() {
    const [seq, batch] = this.inFlightBatches.entries().next().value ?? [];
    this.inFlight = this.inFlightBatches.size > 0;
    this.inFlightSeq = seq ?? null;
    this.inFlightRows = batch?.rows ?? 0;
    this.inFlightStartedAtMs = batch?.startedAtMs ?? 0;
  }

  private classifyPipelineAck(seq: number): 'expected' | 'duplicate' | 'out-of-order' {
    if (seq <= this.acknowledgedSeq) return 'duplicate';
    const expectedSeq = this.inFlightBatches.keys().next().value as number | undefined;
    return seq === expectedSeq ? 'expected' : 'out-of-order';
  }

  private clearInFlightBatches() {
    if (this.responseTimer) clearTimeout(this.responseTimer);
    this.responseTimer = null;
    for (const timer of this.responseTimers.values()) clearTimeout(timer);
    this.responseTimers.clear();
    this.inFlightBatches.clear();
    this.dispatchedSeq = this.acknowledgedSeq;
    this.dispatchBlockedAtMs = null;
    this.pendingAckSentAtMs = null;
    this.syncInFlightDiagnostics();
  }

  private handleWorkerFailure(worker: Worker | null, reason: string) {
    if (!this.onWorkerFailure) return false;
    if (this.failureNotified) return true;
    this.failureNotified = true;
    if (this.startupTimer) clearTimeout(this.startupTimer);
    this.clearInFlightBatches();
    if (this.timer) clearTimeout(this.timer);
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.startupTimer = null;
    this.timer = null;
    this.timerScheduledAtMs = null;
    this.dispatchBlockedAtMs = null;
    this.pendingAckSentAtMs = null;
    this.retryTimer = null;
    if (worker && this.worker === worker) this.readyWorker = null;
    this.workerActivity = null;
    if (worker) this.resolveCheckpointWaiters(worker, null);
    queueMicrotask(() => {
      try {
        this.onWorkerFailure?.(reason);
      } finally {
        for (const resolve of this.readyWaiters.splice(0)) resolve();
        const pending = this.waiters.splice(0);
        for (const waiter of pending) waiter.resolve(false);
      }
    });
    return true;
  }

  private scheduleRetry() {
    if (this.stopping || this.failureNotified || this.retryTimer) return;
    const delay = this.retryDelayMs;
    this.retryDelayMs = Math.min(this.retryDelayMs * 2, 2_000);
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;
      this.startWorker();
    }, delay);
  }

  private noteWorkerDeath(worker: Worker) {
    if (this.failedWorkers.has(worker)) return;
    this.failedWorkers.add(worker);
    const roundId = this.currentRoundId;
    if (!roundId) return;
    const deaths = (this.workerDeathsByRound.get(roundId) ?? 0) + 1;
    this.workerDeathsByRound.set(roundId, deaths);
    if (deaths === 2) this.onSecondWorkerDeathInRound?.(roundId);
  }

  private resolveWaiters() {
    const pending: typeof this.waiters = [];
    for (const waiter of this.waiters) {
      if (waiter.seq <= this.acknowledgedSeq) waiter.resolve(true);
      else pending.push(waiter);
    }
    this.waiters = pending;
  }

  private resolveCheckpointWaiters(worker: Worker, result: CommentCheckpointResult | null) {
    for (const [requestId, waiter] of this.checkpointWaiters) {
      if (waiter.worker !== worker) continue;
      clearTimeout(waiter.timer);
      this.checkpointWaiters.delete(requestId);
      waiter.resolve(result);
    }
  }
}
