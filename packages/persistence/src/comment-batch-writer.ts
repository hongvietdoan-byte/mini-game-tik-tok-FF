import { Worker } from 'node:worker_threads';

const WRITE_BATCH_ROWS = 2_000;
const WRITE_BATCH_INTERVAL_MS = 100;
const WORKER_RETRY_MS = 100;

export type CommentWriteTable = 'players' | 'processed_events' | 'answers' | 'round_players' | 'character_assignments' | 'score_events' | 'round_player_streak_resets' | 'round_player_scores' | 'touches' | 'heartbeats' | 'audience_states' | 'database_ops';
export type CommentWritePayload = Partial<Record<CommentWriteTable, (string | number | null)[][]>>;

type WorkItem = { seq: number; table: CommentWriteTable; rows: (string | number | null)[][]; atomic?: boolean };
type WorkerItem = { table: CommentWriteTable; rows: (string | number | null)[][] };
export type CommentCheckpointResult = { durationMs: number; result: unknown };

type WorkerMessage = { type: 'ready' }
  | { type: 'ack' | 'error'; seq: number; message?: string }
  | { type: 'checkpoint'; requestId: number; durationMs: number; result: unknown }
  | { type: 'checkpoint-error'; requestId: number; message: string };
const WRITE_ORDER: CommentWriteTable[] = [
  'players', 'processed_events', 'round_players', 'character_assignments', 'answers', 'score_events', 'round_player_streak_resets', 'round_player_scores', 'touches', 'heartbeats', 'audience_states', 'database_ops',
];

function isRoundStructureWrite(row: (string | number | null)[]) {
  return /^\s*INSERT\s+INTO\s+(rounds|round_questions)\b/i.test(String(row[0]));
}

/** Giữ mọi lô chưa ACK trong RAM và phát lại an toàn sau khi worker thoát. */
export class CommentBatchWriter {
  private worker: Worker | null = null;
  private readyWorker: Worker | null = null;
  private readyWaiters: (() => void)[] = [];
  private inFlight = false;
  private readonly queue: WorkItem[] = [];
  private queuedRows = 0;
  private readonly ackCallbacks = new Map<number, (() => void)[]>();
  private waiters: { seq: number; resolve: (acked: boolean) => void }[] = [];
  private readonly checkpointWaiters = new Map<number, {
    worker: Worker;
    resolve: (result: CommentCheckpointResult | null) => void;
    timer: ReturnType<typeof setTimeout>;
  }>();
  private nextSeq = 0;
  private nextCheckpointRequestId = 0;
  private acknowledgedSeq = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private timerElapsed = false;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private retryDelayMs = WORKER_RETRY_MS;
  private closing = false;
  private stopping = false;
  private readonly warn: (message: string) => void;
  private readonly onSecondWorkerDeathInRound?: (roundId: string) => void;
  private readonly failedWorkers = new WeakSet<Worker>();
  private readonly workerDeathsByRound = new Map<string, number>();
  private currentRoundId: string | null = null;
  private pendingSinceMs: number | null = null;
  private dispatchPausedForTest = false;

  constructor(private readonly databasePath: string, options: {
    warn?: (message: string) => void;
    onSecondWorkerDeathInRound?: (roundId: string) => void;
    walAutoCheckpointPages?: number;
    profilePragmas?: boolean;
  } = {}) {
    this.warn = options.warn ?? console.warn;
    this.onSecondWorkerDeathInRound = options.onSecondWorkerDeathInRound;
    this.walAutoCheckpointPages = options.walAutoCheckpointPages;
    this.profilePragmas = options.profilePragmas ?? false;
    this.startWorker();
  }

  private readonly walAutoCheckpointPages?: number;
  private readonly profilePragmas: boolean;

  setRoundId(roundId: string | null) {
    this.currentRoundId = roundId;
  }

  resumeForRound(roundId: string) {
    this.stopping = false;
    this.closing = false;
    this.currentRoundId = roundId;
    this.workerDeathsByRound.set(roundId, 0);
    this.startWorker();
  }

  /** Returns the last write sequence in this logical comment batch. */
  enqueue(payload: CommentWritePayload, onAck?: () => void, options: { atomic?: boolean } = {}): number {
    if (this.closing) throw new Error('SQLite comment writer is closing.');
    if (options.atomic) {
      const tables = WRITE_ORDER.filter((table) => payload[table]?.length);
      if (!tables.length) {
        onAck?.();
        return this.acknowledgedSeq;
      }
      if (this.queue.length === 0) this.pendingSinceMs = Date.now();
      const seq = ++this.nextSeq;
      for (const table of tables) {
        const rows = payload[table]!;
        this.queue.push({ seq, table, rows, atomic: true });
        this.queuedRows += rows.length;
      }
      if (onAck) {
        const callbacks = this.ackCallbacks.get(seq) ?? [];
        callbacks.push(onAck);
        this.ackCallbacks.set(seq, callbacks);
      }
      this.scheduleDispatch(this.pendingRows >= WRITE_BATCH_ROWS);
      return seq;
    }

    let logicalBatchLastSeq = this.acknowledgedSeq;
    for (const table of WRITE_ORDER) {
      const rows = payload[table] ?? [];
      for (let offset = 0; offset < rows.length; offset += WRITE_BATCH_ROWS) {
        const chunk = rows.slice(offset, offset + WRITE_BATCH_ROWS);
        if (this.queue.length === 0) this.pendingSinceMs = Date.now();
        const seq = ++this.nextSeq;
        this.queue.push({ seq, table, rows: chunk });
        this.queuedRows += chunk.length;
        logicalBatchLastSeq = seq;
      }
    }
    if (logicalBatchLastSeq === this.acknowledgedSeq) {
      onAck?.();
      return logicalBatchLastSeq;
    }
    if (onAck) {
      const callbacks = this.ackCallbacks.get(logicalBatchLastSeq) ?? [];
      callbacks.push(onAck);
      this.ackCallbacks.set(logicalBatchLastSeq, callbacks);
    }
    this.scheduleDispatch(this.pendingRows >= WRITE_BATCH_ROWS);
    return logicalBatchLastSeq;
  }

  get pendingRows() {
    return this.queuedRows;
  }

  get slowPendingRows() {
    return this.pendingSinceMs !== null && Date.now() - this.pendingSinceMs >= 5_000 ? this.queuedRows : 0;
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
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.retryTimer = null;
    const worker = this.worker;
    this.worker = null;
    this.readyWorker = null;
    if (worker) this.resolveCheckpointWaiters(worker, null);
    if (worker) await worker.terminate();
    this.inFlight = false;
  }

  /** Mark queued writes as handled after Store commits the retained payloads synchronously. */
  acknowledgeSynchronousFallback(): void {
    this.queue.length = 0;
    this.queuedRows = 0;
    this.pendingSinceMs = null;
    this.inFlight = false;
    this.acknowledgedSeq = this.nextSeq;
    this.ackCallbacks.clear();
    this.resolveWaiters();
  }

  waitUntilReady(): Promise<void> {
    if (this.worker && this.worker === this.readyWorker) return Promise.resolve();
    return new Promise((resolve) => this.readyWaiters.push(resolve));
  }

  async close(): Promise<void> {
    this.closing = true;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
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
    this.stopping = true;
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.retryTimer = null;
    const worker = this.worker;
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
      this.timer = setTimeout(() => {
        this.timer = null;
        this.timerElapsed = true;
        this.dispatch();
      }, WRITE_BATCH_INTERVAL_MS);
    }
  }

  private startWorker() {
    if (this.stopping || this.worker) return;
    try {
      const worker = new Worker(new URL('./comment-persistence-worker.mjs', import.meta.url), {
        workerData: {
          path: this.databasePath,
          walAutoCheckpointPages: this.walAutoCheckpointPages,
          profilePragmas: this.profilePragmas,
        },
      });
      this.worker = worker;
      worker.on('message', (message: WorkerMessage) => {
        if (message.type === 'ready') {
          this.readyWorker = worker;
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
          this.warn(`[quiz] SQLite worker lỗi ở seq=${message.seq}: ${message.message ?? 'unknown error'}; sẽ thử lại.`);
          this.noteWorkerDeath(worker);
          void worker.terminate();
          return;
        }
        if (!this.queue.some((item) => item.seq === message.seq)) {
          this.warn(`[quiz] SQLite worker ACK không khớp seq=${message.seq}.`);
          this.noteWorkerDeath(worker);
          void worker.terminate();
          return;
        }
        while (this.queue.length && this.queue[0]!.seq <= message.seq) {
          this.queuedRows -= this.queue.shift()!.rows.length;
        }
        this.inFlight = false;
        this.acknowledgedSeq = message.seq;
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
        } else if (this.timerElapsed || this.pendingRows >= WRITE_BATCH_ROWS || this.stopping) this.dispatch();
        else this.scheduleDispatch(false);
      });
      worker.on('error', (error) => {
        this.warn(`[quiz] Không chạy được SQLite worker: ${error.message}; sẽ thử lại.`);
        this.noteWorkerDeath(worker);
        this.resolveCheckpointWaiters(worker, null);
        if (this.worker === worker) this.worker = null;
        if (this.readyWorker === worker) this.readyWorker = null;
        this.inFlight = false;
        this.scheduleRetry();
      });
      worker.on('exit', (code) => {
        this.resolveCheckpointWaiters(worker, null);
        if (this.worker !== worker) return;
        this.worker = null;
        if (this.readyWorker === worker) this.readyWorker = null;
        this.inFlight = false;
        if (this.stopping) return;
        this.noteWorkerDeath(worker);
        if (code !== 0) this.warn(`[quiz] SQLite worker thoát mã ${code}; giữ và phát lại lô chưa ACK.`);
        this.scheduleRetry();
      });
      this.dispatch();
    } catch (error) {
      this.warn(`[quiz] Không khởi động được SQLite worker: ${error instanceof Error ? error.message : String(error)}; sẽ thử lại.`);
      this.scheduleRetry();
    }
  }

  private dispatch() {
    if (this.dispatchPausedForTest) return;
    const worker = this.worker;
    const head = this.queue[0];
    if (!worker || this.readyWorker !== worker || !head || this.inFlight || this.stopping && this.acknowledgedSeq === this.nextSeq) return;
    if (!this.timerElapsed && this.pendingRows < WRITE_BATCH_ROWS && !this.stopping) return;
    const items: WorkItem[] = [];
    let rows = 0;
    if (head.atomic) {
      for (const item of this.queue) {
        if (!item.atomic || item.seq !== head.seq) break;
        items.push(item);
      }
    } else {
      for (const item of this.queue) {
        if (item.atomic || (items.length && rows + item.rows.length > WRITE_BATCH_ROWS)) break;
        items.push(item);
        rows += item.rows.length;
        if (rows >= WRITE_BATCH_ROWS) break;
      }
    }
    if (!items.length) return;
    this.inFlight = true;
    const groupedRows = new Map<CommentWriteTable, (string | number | null)[][]>();
    for (const item of items) {
      const tableRows = groupedRows.get(item.table) ?? [];
      tableRows.push(...item.rows);
      groupedRows.set(item.table, tableRows);
    }
    const databaseOps = groupedRows.get('database_ops') ?? [];
    const roundStructureOps = databaseOps.filter(isRoundStructureWrite);
    const deferredDatabaseOps = databaseOps.filter((row) => !isRoundStructureWrite(row));
    const beforeRoundPlayers: CommentWriteTable[] = ['players', 'processed_events'];
    const afterRoundPlayers = WRITE_ORDER.filter((table) => !beforeRoundPlayers.includes(table) && table !== 'database_ops');
    const workerItems: WorkerItem[] = [
      ...beforeRoundPlayers.flatMap((table) => {
        const tableRows = groupedRows.get(table);
        return tableRows?.length ? [{ table, rows: tableRows }] : [];
      }),
      ...(roundStructureOps.length ? [{ table: 'database_ops' as const, rows: roundStructureOps }] : []),
      ...afterRoundPlayers.flatMap((table) => {
        const tableRows = groupedRows.get(table);
        return tableRows?.length ? [{ table, rows: tableRows }] : [];
      }),
      ...(deferredDatabaseOps.length ? [{ table: 'database_ops' as const, rows: deferredDatabaseOps }] : []),
    ];
    try { worker.postMessage({ items: workerItems, ackSeq: items.at(-1)!.seq }); }
    catch (error) {
      this.inFlight = false;
      this.warn(`[quiz] Không gửi được lô SQLite seq=${head.seq}: ${error instanceof Error ? error.message : String(error)}.`);
      this.noteWorkerDeath(worker);
      void worker.terminate();
    }
  }

  private scheduleRetry() {
    if (this.stopping || this.retryTimer) return;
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
