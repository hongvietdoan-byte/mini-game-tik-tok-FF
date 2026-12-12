import { mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { monitorEventLoopDelay, performance } from 'node:perf_hooks';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import {
  CommentBatchWriter,
  type CommentCheckpointResult,
  type CommentWriteBatch,
  type CommentWritePayload,
  type CommentWriteSegment,
  type CommentWriteTable,
} from './comment-batch-writer';
import {
  QuestionSchema,
  type LeaderboardEntry,
  type RankedEntry,
  type OptionId,
  type Question,
  type QuestionSnapshot,
  type RankingScope,
  type RankingSnapshot,
  type RankingSnapshotEntries,
  type SessionConfig,
} from '@quiz/contracts';
import type { CommentCounterResult, CounterBallot, CounterEvent, CounterQuestion, EngineState, LedgerEntry, PlayerTotals } from '@quiz/quiz-core';
import * as schema from './schema';
import { instrumentSqliteConnection } from './sqlite-bench-profile';
export { reportMainConnectionSqlCounts, withSqlProfilePhase } from './sqlite-bench-profile';

// better-sqlite3 v12 ships SQLite with a 32,766-variable default limit;
// 5,000 rows × 6 values stays below it and reduces scoring statement overhead.
const SCORE_WRITE_BATCH_SIZE = 5_000;
const INGEST_WRITE_BATCH_SIZE = 1_000;
const KNOWN_PLAYER_CACHE_MAX = 50_000;
const PROCESSED_EVENT_CACHE_MAX = 600_000;
const PROCESSED_EVENT_RETENTION_MS = 7 * 24 * 60 * 60 * 1_000;
const PLAYER_TOUCH_INTERVAL_MS = 60_000; // Keep last_seen fresh at most once per minute; identity changes bypass this throttle.
const SYNC_FALLBACK_TRANSACTION_ROWS = 5_000;
const BATCH_VALUES = (width: number, count: number) =>
  Array.from({ length: count }, () => `(${Array.from({ length: width }, () => '?').join(', ')})`).join(', ');

type PendingCommentBatch = {
  roundId: string | null;
  questionInstanceId: string | null;
  players: Map<string, string>;
  newPlayers: (string | number | null)[][];
  events: Set<string>;
  newEvents: (string | number | null)[][];
  answeredPlayerIds: Set<string>;
  newAnswers: (string | number | null)[][];
  newAnswerCommitLagStartAtMs: (number | null)[];
  roundPlayerIds: Set<string>;
  newRoundPlayers: (string | number | null)[][];
  characters: Map<string, string>;
  newCharacters: (string | number | null)[][];
  touches: Map<string, { displayName: string; now: number; uniqueId: string | null }>;
  databaseOps: { row: (string | number | null)[]; onAck?: () => void }[];
};

function commentWriteEntries(payload: CommentWriteBatch): [CommentWriteTable, (string | number | null)[][]][] {
  return Array.isArray(payload)
    ? payload.map(({ table, rows }) => [table, rows])
    : Object.entries(payload) as [CommentWriteTable, (string | number | null)[][]][];
}

function commentWriteRows(payload: CommentWriteBatch, table: CommentWriteTable) {
  return Array.isArray(payload)
    ? payload.filter((segment) => segment.table === table).flatMap((segment) => segment.rows)
    : payload[table] ?? [];
}

function commentWriteRowCount(payload: CommentWriteBatch) {
  return commentWriteEntries(payload).reduce((count, [, rows]) => count + rows.length, 0);
}

function appendCommentWriteSegment(target: CommentWriteBatch, table: CommentWriteTable, rows: (string | number | null)[][]) {
  if (!rows.length) return;
  if (Array.isArray(target)) {
    const previous = target.at(-1);
    if (previous?.table === table) previous.rows.push(...rows);
    else target.push({ table, rows: [...rows] });
    return;
  }
  (target[table] ??= []).push(...rows);
}

export type CommentPersistenceMode = 'sync' | 'worker';
export type StoreOptions = {
  commentPersistenceMode?: CommentPersistenceMode;
  warn?: (message: string) => void;
  walAutoCheckpointPages?: number;
  profilePragmas?: boolean;
  benchSpanRecorder?: (label: string, startMs: number, endMs: number) => void;
};

export { schema };
export * from './session-analytics';
export * from './data-prune';

/** Bản đóng gói (Electron) đặt QUIZ_MIGRATIONS_DIR vì không còn đường dẫn source. Đọc lúc mở Store, không lúc nạp module. */
const migrationsDir = () =>
  process.env.QUIZ_MIGRATIONS_DIR ?? join(dirname(fileURLToPath(import.meta.url)), '..', 'migrations');

export type SessionRow = {
  id: string;
  name: string;
  mode: string;
  packId: string;
  status: 'OPEN' | 'CLOSED';
  config: SessionConfig;
  stateVersion: number;
  lastHeartbeatMs: number | null;
  createdAtMs: number;
  closedAtMs: number | null;
};

export type RoundQuestionRow = {
  id: string;
  roundId: string;
  position: number;
  snapshot: QuestionSnapshot;
  status: 'PENDING' | 'OPEN' | 'CLOSED' | 'VOIDED';
  voidedAfterReveal: boolean;
  openedAtMs: number | null;
  closedAtMs: number | null;
  streamDelayMs: number | null;
};

export type StoredAnswer = { questionInstanceId: string; playerId: string; option: OptionId; receivedAtMs: number };
export type QuestionScoringRow = StoredAnswer & PlayerTotals;
export type RoundWinnerRow = {
  sessionId: string;
  sessionName: string;
  roundId: string;
  roundNumber: number;
  roundStatus: string;
  endedAtMs: number | null;
  rank: number;
  source: string;
  displayName: string;
  uniqueId: string | null;
  sourceUserId: string;
  score: number;
  correctCount: number;
};

function collectPlayerNames(value: unknown, playerId: string, names: Set<string>) {
  if (Array.isArray(value)) {
    for (const child of value) collectPlayerNames(child, playerId, names);
    return;
  }
  if (!value || typeof value !== 'object') return;
  const record = value as Record<string, unknown>;
  if (record.playerId === playerId && typeof record.displayName === 'string') names.add(record.displayName);
  for (const child of Object.values(record)) collectPlayerNames(child, playerId, names);
}

function prepareStatements(r: Database.Database) {
  return {
    playerGet: r.prepare('SELECT id FROM players WHERE source = ? AND source_user_id = ?'),
    playerInsert: r.prepare(
      'INSERT INTO players (id, source, source_user_id, display_name, unique_id, first_seen_at_ms, last_seen_at_ms) VALUES (?, ?, ?, ?, ?, ?, ?)',
    ),
    playerInsertIfAbsent: r.prepare(
      `INSERT INTO players (id, source, source_user_id, display_name, unique_id, first_seen_at_ms, last_seen_at_ms)
       VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT (source, source_user_id) DO NOTHING`,
    ),
    playerTouch: r.prepare("UPDATE players SET display_name = ?, last_seen_at_ms = ?, unique_id = COALESCE(NULLIF(?, ''), unique_id) WHERE id = ?"),
    answerInsert: r.prepare(
      `INSERT INTO answers (question_instance_id, round_id, player_id, option_id, received_at_ms, source_event_id)
       VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (question_instance_id, player_id) DO NOTHING`,
    ),
    roundPlayerJoin: r.prepare(
      `INSERT INTO round_players (round_id, player_id, joined_at_ms) VALUES (?, ?, ?)
       ON CONFLICT (round_id, player_id) DO NOTHING`,
    ),
    ledgerInsert: r.prepare(
      `INSERT INTO score_events (round_id, question_instance_id, player_id, score_reason, points, created_at_ms)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT DO NOTHING`,
    ),
    ledgerInsertBatch: r.prepare(
      `INSERT INTO score_events (round_id, question_instance_id, player_id, score_reason, points, created_at_ms)
       VALUES ${BATCH_VALUES(6, SCORE_WRITE_BATCH_SIZE)}
       ON CONFLICT DO NOTHING`,
    ),
    roundPlayerUpsert: r.prepare(
      `INSERT INTO round_players (round_id, player_id, score, correct_count, streak, joined_at_ms)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT (round_id, player_id) DO UPDATE SET score = excluded.score,
         correct_count = excluded.correct_count, streak = excluded.streak`,
    ),
    roundPlayerUpsertBatch: r.prepare(
      `INSERT INTO round_players (round_id, player_id, score, correct_count, streak, joined_at_ms)
       VALUES ${BATCH_VALUES(6, SCORE_WRITE_BATCH_SIZE)}
       ON CONFLICT (round_id, player_id) DO UPDATE SET score = excluded.score,
         correct_count = excluded.correct_count, streak = excluded.streak`,
    ),
    questionScoringRows: r.prepare(
      `SELECT a.question_instance_id AS questionInstanceId, a.player_id AS playerId,
              a.option_id AS option, a.received_at_ms AS receivedAtMs,
              rp.score AS score, rp.correct_count AS correctCount, rp.streak AS streak
       FROM answers a
       JOIN round_players rp ON rp.round_id = a.round_id AND rp.player_id = a.player_id
       WHERE a.round_id = ? AND a.question_instance_id = ? AND a.option_id = ?`,
    ),
    heartbeat: r.prepare('UPDATE live_sessions SET last_heartbeat_ms = ? WHERE id = ?'),
    eventMark: r.prepare(
      `INSERT INTO processed_events (source, event_id, question_instance_id, received_at_ms) VALUES (?, ?, ?, ?)
       ON CONFLICT (source, event_id) DO NOTHING`,
    ),
  };
}

/**
 * Kho lưu trữ đồng bộ trên better-sqlite3 (WAL). Mọi thay đổi trạng thái trò chơi
 * được gói trong `transaction()` bởi tầng server.
 */
export class Store {
  readonly raw: Database.Database;
  readonly db: ReturnType<typeof drizzle<typeof schema>>;
  private stmt: ReturnType<typeof prepareStatements>;
  private readonly cinemaPlayerIdByLiveIdentity = new Map<string, string>();
  private pendingCommentBatch: PendingCommentBatch | null = null;
  readonly commentPersistenceMode: CommentPersistenceMode;
  private readonly commentBatchWriter: CommentBatchWriter | null;
  private readonly commentPersistenceFlushes: Record<string, unknown>[] = [];
  private commentPersistenceFallbackDiagnostics: Record<string, unknown> | null = null;
  private commentPersistenceFellBackToSync = false;
  private commentPersistenceFailureReason: string | null = null;
  private commentPersistenceFallbackPromise: Promise<boolean> | null = null;
  private readonly warn: (message: string) => void;
  private readonly pendingAsyncCommentBatches = new Map<number, CommentWriteBatch>();
  private readonly pendingAsyncPlayerIds = new Map<string, { id: string; seq: number }>();
  private readonly knownPlayerIds = new Map<string, string>();
  private readonly recentCommentTouches = new Map<string, { displayName: string; now: number; uniqueId: string | null }>();
  private readonly recentTouchOldest = this.recentCommentTouches.keys();
  private readonly pendingAsyncEventIds = new Set<string>();
  private readonly processedEventIds = new Map<string, number>();
  private readonly processedEventOldest = this.processedEventIds.keys();
  private commentIngestCacheReady = false;
  private stagedWorkerPayload: CommentWriteBatch | null = null;
  private stagedWorkerAtomicPayload = false;
  private stagedWorkerAnswerCommitLagStartAtMs: (number | null)[] = [];
  private stagedWorkerAckCallbacks: (() => void)[] = [];
  private stagedWorkerRollbackCallbacks: (() => void)[] = [];
  private readonly pendingFallbackAckCallbacks = new Map<number, (() => void)[]>();
  private nextFallbackWriteSeq = 0;
  private readonly pendingActionResults = new Map<string, string>();
  private readonly pendingOutbox = new Map<number, {
    sessionId: string;
    stateVersion: number;
    type: string;
    payload: unknown;
    payloadJson: string;
    createdAtMs: number;
    publishedAtMs: number | null;
  }>();
  private readonly pendingOutboxKeys = new Map<string, number>();
  private nextPendingOutboxId = -1;
  private cachedWorkerQuestionId: string | null = null;
  private cachedWorkerAnsweredPlayerIds = new Set<string>();
  private cachedWorkerRoundId: string | null = null;
  private cachedWorkerRoundPlayerIds = new Set<string>();
  private cachedWorkerCharacters = new Map<string, string>();

  constructor(readonly path: string, options: StoreOptions = {}) {
    if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
    this.commentPersistenceMode = options.commentPersistenceMode ?? 'sync';
    const walAutoCheckpointPages = options.walAutoCheckpointPages ??
      (this.commentPersistenceMode === 'worker' ? 0 : undefined);
    this.warn = options.warn ?? console.warn;
    if (this.commentPersistenceMode === 'worker' && path === ':memory:')
      throw new Error('SQLite worker mode requires a file-backed database.');
    this.raw = new Database(path);
    instrumentSqliteConnection(this.raw, options.benchSpanRecorder ?? (() => undefined));
    this.raw.pragma('journal_mode = WAL');
    this.raw.pragma('journal_size_limit = 67108864');
    this.raw.pragma('synchronous = NORMAL');
    this.raw.pragma('foreign_keys = ON');
    this.raw.pragma('busy_timeout = 5000');
    if (Number.isInteger(walAutoCheckpointPages) && walAutoCheckpointPages! >= 0)
      this.raw.pragma(`wal_autocheckpoint = ${walAutoCheckpointPages}`);
    if (options.profilePragmas) {
      console.log(`[sqlite-pragmas] connection=server journal_mode=${this.raw.pragma('journal_mode', { simple: true })}` +
        ` journal_size_limit=${this.raw.pragma('journal_size_limit', { simple: true })}` +
        ` synchronous=${this.raw.pragma('synchronous', { simple: true })}` +
        ` wal_autocheckpoint=${this.raw.pragma('wal_autocheckpoint', { simple: true })}`);
    }
    this.db = drizzle(this.raw, { schema });
    migrate(this.db, { migrationsFolder: migrationsDir() });
    this.stmt = prepareStatements(this.raw);
    this.commentBatchWriter = this.commentPersistenceMode === 'worker'
      ? new CommentBatchWriter(path, {
        warn: options.warn,
        walAutoCheckpointPages,
        profilePragmas: options.profilePragmas,
        onBenchSpan: options.benchSpanRecorder,
        onWorkerFailure: (reason) => {
          this.commentPersistenceFailureReason = reason;
          this.warn(`[quiz] SQLite worker gặp sự cố (${reason}); chuyển sang ghi đồng bộ đến hết phiên.`);
          void this.fallbackCommentPersistenceToSync().catch((error) => {
            this.warn(`[quiz] Không chuyển được sang ghi đồng bộ: ${error instanceof Error ? error.message : String(error)}.`);
          });
        },
      })
      : null;
    const knownPlayers = this.raw.prepare("SELECT id, source, source_user_id AS sourceUserId FROM players WHERE source IN ('TIKTOK', 'MOCK')").all() as {
      id: string; source: string; sourceUserId: string;
    }[];
    for (const player of knownPlayers) this.rememberCinemaPlayer(player.source, player.sourceUserId, player.id);
  }

  close() {
    if (this.commentBatchWriter) throw new Error('Use closeAsync() to drain the SQLite comment worker before closing Store.');
    if (this.raw.open) this.raw.close();
  }

  /** Prime all lookup state before a session accepts comments; live batches then need no SQLite reads. */
  primeCommentIngestCache(nowMs = Date.now(), options: { pruneStale?: boolean } = {}) {
    if (!this.commentIngestCacheReady) {
      const players = this.raw.prepare(
        'SELECT id, source, source_user_id AS userId FROM players',
      ).all() as { id: string; source: string; userId: string }[];
      for (const row of players) this.rememberKnownPlayerId(`${row.source}\u0000${row.userId}`, row.id);

      const cutoff = Math.floor(nowMs - PROCESSED_EVENT_RETENTION_MS);
      const events = this.raw.prepare(
        `SELECT source, event_id AS eventId, received_at_ms AS receivedAtMs
         FROM processed_events WHERE received_at_ms >= ?
         ORDER BY received_at_ms DESC LIMIT ?`,
      ).all(cutoff, PROCESSED_EVENT_CACHE_MAX) as { source: string; eventId: string; receivedAtMs: number }[];
      for (const row of events.reverse())
        this.rememberProcessedEvent(`${row.source}\u0000${row.eventId}`, row.receivedAtMs);
      this.commentIngestCacheReady = true;
    }
    if (options.pruneStale) this.pruneProcessedEvents(nowMs - PROCESSED_EVENT_RETENTION_MS);
  }

  /** Restore a recovered round's small live lookup sets before listeners are attached. */
  primeRoundCommentIngestCache(roundId: string | null, questionInstanceId: string | null) {
    this.primeCommentIngestCache();
    if (this.cachedWorkerRoundId !== roundId) {
      this.cachedWorkerRoundId = roundId;
      this.cachedWorkerRoundPlayerIds = new Set(roundId
        ? (this.raw.prepare('SELECT player_id AS playerId FROM round_players WHERE round_id = ?')
          .all(roundId) as { playerId: string }[]).map((row) => row.playerId)
        : []);
      this.cachedWorkerCharacters = new Map(roundId
        ? (this.raw.prepare('SELECT player_id AS playerId, character_id AS characterId FROM character_assignments WHERE round_id = ?')
          .all(roundId) as { playerId: string; characterId: string }[]).map((row) => [row.playerId, row.characterId])
        : []);
    }
    if (this.cachedWorkerQuestionId !== questionInstanceId) {
      this.cachedWorkerQuestionId = questionInstanceId;
      this.cachedWorkerAnsweredPlayerIds = new Set(questionInstanceId
        ? (this.raw.prepare('SELECT player_id AS playerId FROM answers WHERE question_instance_id = ?')
          .all(questionInstanceId) as { playerId: string }[]).map((row) => row.playerId)
        : []);
    }
  }

  async closeAsync() {
    if (this.commentBatchWriter) {
      const flushStartedAt = performance.now();
      const acknowledged = await this.flushCommentPersistence(30_000, true, 'server-shutdown');
      if (!acknowledged && !await this.fallbackCommentPersistenceToSync())
        this.warn('[quiz] Không thể đồng bộ hàng đợi SQLite khi tắt server; dữ liệu vẫn còn trong RAM cho tới khi tiến trình dừng.');
      const shutdownFlushMs = performance.now() - flushStartedAt;
      await this.commentBatchWriter.close();
      this.commentBatchWriter.reportBenchmarkSummary(shutdownFlushMs, acknowledged, {
        flushes: this.commentPersistenceFlushes,
        fallback: this.commentPersistenceFallbackDiagnostics ?? {
          fallbackTriggered: false,
          fallbackThread: 'not-run',
          fallbackTotalMs: 0,
          fallbackSyncMs: 0,
          fallbackEventLoopMaxMs: 0,
        },
      });
    }
    if (this.raw.open) this.raw.close();
  }

  get usesCommentPersistenceWorker() {
    return this.commentBatchWriter !== null && !this.commentPersistenceFellBackToSync;
  }

  get commentPersistenceFallbackReason() {
    return this.commentPersistenceFailureReason;
  }

  async awaitCommentPersistenceReady() {
    if (!this.commentBatchWriter) return;
    await this.commentBatchWriter.waitUntilReady();
    if (this.commentPersistenceFallbackPromise) await this.commentPersistenceFallbackPromise;
  }

  /** Cập nhật round id cho diagnostics; sau khi fallback thì giữ sync cho phần còn lại của phiên. */
  beginCommentPersistenceRound(roundId: string) {
    if (!this.commentBatchWriter) return;
    this.cachedWorkerRoundId = roundId;
    this.cachedWorkerRoundPlayerIds = new Set<string>();
    this.cachedWorkerCharacters = new Map<string, string>();
    if (this.commentPersistenceFellBackToSync) return;
    this.commentBatchWriter.setRoundId(roundId);
  }

  async flushCommentPersistence(timeoutMs = 5_000, warnOnTimeout = true, reason = 'unspecified'): Promise<boolean> {
    if (this.commentPersistenceFallbackPromise) return this.commentPersistenceFallbackPromise;
    if (!this.commentBatchWriter) return !this.hasPendingCommentPersistence;
    if (this.commentPersistenceFellBackToSync)
      return this.hasPendingCommentPersistence ? this.fallbackCommentPersistenceToSync() : true;
    const startedAt = performance.now();
    const before = this.commentBatchWriter.diagnostics();
    const diagnostics: Record<string, unknown> = {
      reason,
      timeoutMs,
      queueRowsAtFlushStart: before.queuedRows,
      queueItemsAtFlushStart: before.queuedItems,
      walBytesAtFlushStart: before.walPhysicalBytes,
      workerReadyAtFlushStart: before.workerReady,
      workerInFlightAtFlushStart: before.inFlight,
      workerInFlightSeqAtFlushStart: before.inFlightSeq,
      workerInFlightRowsAtFlushStart: before.inFlightRows,
      workerActivityAtFlushStart: before.workerActivity,
    };
    this.commentPersistenceFlushes.push(diagnostics);
    if (process.env.QUIZ_BENCH_FLUSH_DIAGNOSTIC === '1')
      this.warn(`[bench-persistence-flush] ${JSON.stringify({ event: 'start', ...diagnostics })}`);

    let acknowledged = await this.commentBatchWriter.flush(timeoutMs, warnOnTimeout);
    if (this.commentPersistenceFallbackPromise) return this.commentPersistenceFallbackPromise;
    const timedOutAt = performance.now();
    if (acknowledged) {
      diagnostics.ackElapsedMs = Number((timedOutAt - startedAt).toFixed(2));
      diagnostics.ackAfterTimeout = false;
      if (process.env.QUIZ_BENCH_FLUSH_DIAGNOSTIC === '1')
        this.warn(`[bench-persistence-flush] ${JSON.stringify({ event: 'ack', ...diagnostics })}`);
      return true;
    }

    const afterTimeout = this.commentBatchWriter.diagnostics();
    Object.assign(diagnostics, {
      timedOutAtMs: Number((timedOutAt - startedAt).toFixed(2)),
      queueRowsAtTimeout: afterTimeout.queuedRows,
      queueItemsAtTimeout: afterTimeout.queuedItems,
      walBytesAtTimeout: afterTimeout.walPhysicalBytes,
      workerReadyAtTimeout: afterTimeout.workerReady,
      workerInFlightAtTimeout: afterTimeout.inFlight,
      workerInFlightSeqAtTimeout: afterTimeout.inFlightSeq,
      workerInFlightRowsAtTimeout: afterTimeout.inFlightRows,
      workerInFlightElapsedMsAtTimeout: afterTimeout.inFlightElapsedMs,
      workerActivityAtTimeout: afterTimeout.workerActivity,
    });
    if (process.env.QUIZ_BENCH_FLUSH_DIAGNOSTIC === '1') {
      this.warn(`[bench-persistence-flush] ${JSON.stringify({ event: 'timeout', ...diagnostics })}`);
      acknowledged = await this.commentBatchWriter.flush(Math.max(0, 30_000 - timeoutMs), false);
      const finishedAt = performance.now();
      diagnostics.ackElapsedMs = Number((finishedAt - startedAt).toFixed(2));
      diagnostics.ackAfterTimeout = acknowledged;
      const afterWait = this.commentBatchWriter.diagnostics();
      Object.assign(diagnostics, {
        queueRowsAtFinalWait: afterWait.queuedRows,
        walBytesAtFinalWait: afterWait.walPhysicalBytes,
        workerActivityAtFinalWait: afterWait.workerActivity,
      });
      this.warn(`[bench-persistence-flush] ${JSON.stringify({ event: acknowledged ? 'late-ack' : 'late-timeout', ...diagnostics })}`);
    }
    return acknowledged;
  }

  checkpointCommentPersistence(timeoutMs = 30_000): Promise<CommentCheckpointResult | null> {
    if (!this.commentBatchWriter || !this.usesCommentPersistenceWorker) return Promise.resolve(null);
    return this.commentBatchWriter.checkpoint(timeoutMs);
  }

  setCommentPersistenceCheckpointWindow(safe: boolean) {
    this.commentBatchWriter?.setCheckpointSafeWindow(safe);
  }

  recordCommentPersistenceQuestionBoundary() {
    this.commentBatchWriter?.recordQuestionBoundary();
  }

  recordCommentPersistenceAnswerStart() {
    this.commentBatchWriter?.recordAnswerStart();
  }

  setCommentPersistenceAnswerPhaseActive(active: boolean) {
    this.commentBatchWriter?.setAnswerPhaseActive(active);
  }

  /** Stop a stalled worker and persist retained writes in bounded main-thread slices. */
  fallbackCommentPersistenceToSync(): Promise<boolean> {
    if (!this.commentBatchWriter) return Promise.resolve(!this.hasPendingCommentPersistence);
    if (this.commentPersistenceFallbackPromise) return this.commentPersistenceFallbackPromise;
    this.commentPersistenceFellBackToSync = true;
    let shared: Promise<boolean>;
    shared = this.runCommentPersistenceFallback().then((completed) => {
      if (this.commentPersistenceFallbackPromise === shared) this.commentPersistenceFallbackPromise = null;
      return completed;
    }, (error) => {
      if (this.commentPersistenceFallbackPromise === shared) this.commentPersistenceFallbackPromise = null;
      throw error;
    });
    this.commentPersistenceFallbackPromise = shared;
    return shared;
  }

  private async runCommentPersistenceFallback(): Promise<boolean> {
    if (!this.commentBatchWriter) return !this.hasPendingCommentPersistence;
    const fallbackStartedAt = performance.now();
    const fallbackQueue = this.commentBatchWriter.diagnostics();
    const loopDelay = process.env.QUIZ_BENCH_FLUSH_DIAGNOSTIC === '1'
      ? monitorEventLoopDelay({ resolution: 10 })
      : null;
    loopDelay?.enable();
    let syncStartedAt = 0;
    let fallbackCompleted = false;
    try {
    this.commentPersistenceFellBackToSync = true;
    await this.commentBatchWriter.stopForSynchronousFallback();
    const persistedSequences = new Set<number>();
    syncStartedAt = performance.now();
    while (true) {
      const pending = [...this.pendingAsyncCommentBatches.entries()]
        .filter(([seq]) => !persistedSequences.has(seq));
      if (!pending.length) break;
      let end = 0;
      let rows = 0;
      while (end < pending.length && (rows < SYNC_FALLBACK_TRANSACTION_ROWS || end === 0)) {
        rows += commentWriteRowCount(pending[end]![1]);
        end += 1;
      }
      try {
        this.transaction(() => {
          for (let index = 0; index < end; index += 1) this.persistCommentPayload(pending[index]![1]);
        });
      } catch (error) {
        this.warn(`[quiz] SQLite worker fallback đồng bộ chưa ghi được; giữ nguyên hàng đợi trong RAM để thử lại: ${error instanceof Error ? error.message : String(error)}`);
        return false;
      }
      for (let index = 0; index < end; index += 1) persistedSequences.add(pending[index]![0]);
      if ([...this.pendingAsyncCommentBatches.keys()].some((seq) => !persistedSequences.has(seq)))
        await new Promise<void>((resolve) => setImmediate(resolve));
    }
    this.pendingAsyncCommentBatches.clear();
    this.pendingAsyncPlayerIds.clear();
    this.pendingAsyncEventIds.clear();
    for (const callbacks of this.pendingFallbackAckCallbacks.values()) callbacks.forEach((callback) => callback());
    this.pendingFallbackAckCallbacks.clear();
    this.pendingActionResults.clear();
    this.pendingOutbox.clear();
    this.pendingOutboxKeys.clear();
    this.cachedWorkerQuestionId = null;
    this.cachedWorkerRoundId = null;
    this.cachedWorkerAnsweredPlayerIds.clear();
    this.cachedWorkerRoundPlayerIds.clear();
    this.cachedWorkerCharacters.clear();
    this.commentBatchWriter.acknowledgeSynchronousFallback();
    fallbackCompleted = true;
    return true;
    } finally {
      loopDelay?.disable();
      const finishedAt = performance.now();
      const eventLoopMaxMs = loopDelay ? Number((loopDelay.max / 1_000_000).toFixed(2)) : null;
      const fallbackSummary = {
        fallbackThread: 'main',
        fallbackCompleted,
        fallbackQueueRowsAtStart: fallbackQueue.queuedRows,
        fallbackQueueItemsAtStart: fallbackQueue.queuedItems,
        fallbackInFlightSeqAtStart: fallbackQueue.inFlightSeq,
        fallbackWorkerActivityAtStart: fallbackQueue.workerActivity,
        fallbackTotalMs: Number((finishedAt - fallbackStartedAt).toFixed(2)),
        fallbackSyncMs: syncStartedAt ? Number((finishedAt - syncStartedAt).toFixed(2)) : 0,
        fallbackEventLoopMaxMs: eventLoopMaxMs,
      };
      this.commentPersistenceFallbackDiagnostics = { fallbackTriggered: true, ...fallbackSummary };
      const lastFlush = this.commentPersistenceFlushes.at(-1);
      if (lastFlush) lastFlush.fallback = this.commentPersistenceFallbackDiagnostics;
      if (process.env.QUIZ_BENCH_FLUSH_DIAGNOSTIC === '1')
        this.warn(`[bench-persistence-fallback] ${JSON.stringify(fallbackSummary)}`);
    }
  }

  get hasPendingCommentPersistence() {
    return this.pendingAsyncCommentBatches.size > 0;
  }

  get slowPendingCommentPersistenceRows() {
    return this.commentBatchWriter?.slowPendingRows ?? 0;
  }

  transaction<T>(fn: () => T, options: { atomicWorkerPayload?: boolean } = {}): T {
    if (this.stagedWorkerPayload) {
      this.stagedWorkerAtomicPayload ||= options.atomicWorkerPayload === true;
      return fn();
    }
    if (this.usesCommentPersistenceWorker) {
      const payload: CommentWriteSegment[] = [];
      const ackCallbacks: (() => void)[] = [];
      const rollbackCallbacks: (() => void)[] = [];
      this.stagedWorkerPayload = payload;
      this.stagedWorkerAtomicPayload = options.atomicWorkerPayload === true;
      this.stagedWorkerAnswerCommitLagStartAtMs = [];
      this.stagedWorkerAckCallbacks = ackCallbacks;
      this.stagedWorkerRollbackCallbacks = rollbackCallbacks;
      try {
        const result = fn();
        const atomicWorkerPayload = this.stagedWorkerAtomicPayload;
        const answerCommitLagStartAtMs = this.stagedWorkerAnswerCommitLagStartAtMs;
        this.stagedWorkerPayload = null;
        this.stagedWorkerAtomicPayload = false;
        this.stagedWorkerAnswerCommitLagStartAtMs = [];
        this.stagedWorkerAckCallbacks = [];
        this.stagedWorkerRollbackCallbacks = [];
        this.enqueueWorkerPayload(payload, () => ackCallbacks.forEach((callback) => callback()), {
          ...(atomicWorkerPayload ? { atomic: true } : {}),
          ...(answerCommitLagStartAtMs.length ? { answerCommitLagStartAtMs } : {}),
        });
        return result;
      } catch (error) {
        this.stagedWorkerPayload = null;
        this.stagedWorkerAtomicPayload = false;
        this.stagedWorkerAnswerCommitLagStartAtMs = [];
        this.stagedWorkerAckCallbacks = [];
        this.stagedWorkerRollbackCallbacks = [];
        for (let i = rollbackCallbacks.length - 1; i >= 0; i -= 1) rollbackCallbacks[i]!();
        throw error;
      }
    }
    return this.raw.transaction(fn).immediate();
  }

  /** Timer and reducer transitions never wait on disk, including after worker fallback. */
  transactionForTransition<T>(fn: () => T, profilePhase?: string): T {
    const transactionStartedAt = profilePhase ? performance.now() : 0;
    let callbackDurationMs = 0;
    const run = () => {
      if (!profilePhase) return fn();
      const callbackStartedAt = performance.now();
      try {
        return fn();
      } finally {
        callbackDurationMs = performance.now() - callbackStartedAt;
      }
    };
    try {
      if (this.commentPersistenceMode === 'worker' && this.usesCommentPersistenceWorker)
        return this.transaction(run, { atomicWorkerPayload: true });
      if (this.commentPersistenceMode !== 'worker') {
        if (!profilePhase) return this.transaction(run);
        let callbackStartedAt = 0;
        let callbackEndedAt = 0;
        const sqliteStartedAt = performance.now();
        try {
          return this.raw.transaction(() => {
            callbackStartedAt = performance.now();
            try {
              return run();
            } finally {
              callbackEndedAt = performance.now();
            }
          }).immediate();
        } finally {
          const sqliteEndedAt = performance.now();
          const source = new Error().stack?.split(/\r?\n/)[1]?.trim() ?? 'source=packages/persistence/src/index.ts';
          const beginMs = callbackStartedAt ? callbackStartedAt - sqliteStartedAt : sqliteEndedAt - sqliteStartedAt;
          const commitMs = callbackEndedAt ? sqliteEndedAt - callbackEndedAt : 0;
          if (beginMs > 50)
            console.log(`[bench-step] phase=${profilePhase} step=sqlite-begin durationMs=${beginMs.toFixed(2)} ${source}`);
          if (commitMs > 50)
            console.log(`[bench-step] phase=${profilePhase} step=sqlite-commit durationMs=${commitMs.toFixed(2)} ${source}`);
        }
      }
      if (this.stagedWorkerPayload) return run();
      const payload: CommentWritePayload = {};
      const ackCallbacks: (() => void)[] = [];
      const rollbackCallbacks: (() => void)[] = [];
      this.stagedWorkerPayload = payload;
      this.stagedWorkerAckCallbacks = ackCallbacks;
      this.stagedWorkerRollbackCallbacks = rollbackCallbacks;
      try {
        const result = run();
        this.stagedWorkerPayload = null;
        this.stagedWorkerAckCallbacks = [];
        this.stagedWorkerRollbackCallbacks = [];
        this.retainFallbackPayload(payload, ackCallbacks);
        return result;
      } catch (error) {
        this.stagedWorkerPayload = null;
        this.stagedWorkerAckCallbacks = [];
        this.stagedWorkerRollbackCallbacks = [];
        for (let i = rollbackCallbacks.length - 1; i >= 0; i -= 1) rollbackCallbacks[i]!();
        throw error;
      }
    } finally {
      if (profilePhase) {
        const boundaryMs = performance.now() - transactionStartedAt - callbackDurationMs;
        if (boundaryMs > 50)
          console.log(`[bench-step] phase=${profilePhase} step=transaction-boundary durationMs=${boundaryMs.toFixed(2)} source=packages/persistence/src/index.ts:368`);
      }
    }
  }

  private retainFallbackPayload(payload: CommentWritePayload, ackCallbacks: (() => void)[] = []) {
    const rowCount = Object.values(payload).reduce((count, rows) => count + (rows?.length ?? 0), 0);
    if (!rowCount) return;
    const seq = -(++this.nextFallbackWriteSeq);
    this.pendingAsyncCommentBatches.set(seq, payload);
    if (ackCallbacks.length) this.pendingFallbackAckCallbacks.set(seq, ackCallbacks);
  }

  /** Queue a state-transition write without making the timer wait for SQLite. */
  private writeOrQueue(sql: string, params: (string | number | null)[], onAck?: () => void) {
    const row: (string | number | null)[] = [sql, JSON.stringify(params)];
    if (this.stagedWorkerPayload) {
      appendCommentWriteSegment(this.stagedWorkerPayload, 'database_ops', [row]);
      if (onAck) this.stagedWorkerAckCallbacks.push(onAck);
      return;
    }
    if (this.pendingCommentBatch) {
      this.pendingCommentBatch.databaseOps.push({ row, onAck });
      return;
    }
    if (!this.usesCommentPersistenceWorker) {
      this.raw.prepare(sql).run(...params);
      return;
    }
    this.enqueueWorkerPayload({ database_ops: [row] }, onAck);
  }

  /** Prime in-memory uniqueness sets so a large adapter tick does not SELECT once per comment. */
  beginCommentBatch(input: {
    roundId: string | null;
    questionInstanceId: string | null;
    answeredPlayerIds: Set<string>;
    roundPlayerIds: Set<string>;
    characters: Map<string, string>;
  }) {
    if (this.pendingCommentBatch) throw new Error('Only one comment batch can be active per Store.');
    this.primeCommentIngestCache();
    this.commentBatchWriter?.setRoundId(input.roundId);
    const players = new Map<string, string>();
    const events = new Set<string>();

    this.cachedWorkerQuestionId = input.questionInstanceId;
    this.cachedWorkerAnsweredPlayerIds = input.answeredPlayerIds;
    this.cachedWorkerRoundId = input.roundId;
    this.cachedWorkerRoundPlayerIds = input.roundPlayerIds;
    this.cachedWorkerCharacters = input.characters;

    this.pendingCommentBatch = {
      roundId: input.roundId,
      questionInstanceId: input.questionInstanceId,
      players,
      newPlayers: [],
      events,
      newEvents: [],
      answeredPlayerIds: input.answeredPlayerIds,
      newAnswers: [],
      newAnswerCommitLagStartAtMs: [],
      roundPlayerIds: input.roundPlayerIds,
      newRoundPlayers: [],
      characters: input.characters,
      newCharacters: [],
      touches: new Map(),
      databaseOps: [],
    };
  }

  private rememberKnownPlayerId(key: string, playerId: string) {
    this.knownPlayerIds.delete(key);
    this.knownPlayerIds.set(key, playerId);
  }

  private rememberProcessedEvent(key: string, receivedAtMs: number) {
    this.processedEventIds.delete(key);
    this.processedEventIds.set(key, receivedAtMs);
    while (this.processedEventIds.size > PROCESSED_EVENT_CACHE_MAX) {
      const oldestKey = this.processedEventOldest.next().value;
      if (oldestKey === undefined) break;
      this.processedEventIds.delete(oldestKey);
    }
  }

  flushCommentBatch() {
    const batch = this.pendingCommentBatch;
    if (!batch) return;
    this.insertCommentRows('players', 'id, source, source_user_id, display_name, unique_id, first_seen_at_ms, last_seen_at_ms', 7, batch.newPlayers,
      'ON CONFLICT (source, source_user_id) DO NOTHING');
    this.insertCommentRows('processed_events', 'source, event_id, question_instance_id, received_at_ms', 4, batch.newEvents,
      'ON CONFLICT (source, event_id) DO NOTHING');
    this.insertCommentRows('answers', 'question_instance_id, round_id, player_id, option_id, received_at_ms, source_event_id', 6, batch.newAnswers,
      'ON CONFLICT (question_instance_id, player_id) DO NOTHING');
    this.insertCommentRows('round_players', 'round_id, player_id, joined_at_ms', 3, batch.newRoundPlayers,
      'ON CONFLICT (round_id, player_id) DO NOTHING');
    this.insertCommentRows('character_assignments', 'round_id, player_id, character_id, assigned_at_ms', 4, batch.newCharacters,
      'ON CONFLICT (round_id, player_id) DO NOTHING');
    this.updateCommentTouches(batch.touches);
    for (const { row, onAck } of batch.databaseOps) {
      this.raw.prepare(String(row[0])).run(...JSON.parse(String(row[1])) as (string | number | null)[]);
      onAck?.();
    }
    for (const row of batch.newPlayers)
      this.rememberKnownPlayerId(`${row[1]}\u0000${row[2]}`, String(row[0]));
    for (const row of batch.newEvents)
      this.rememberProcessedEvent(`${row[0]}\u0000${row[1]}`, Number(row[3]));
  }

  /** Commit the active hot-path batch synchronously for fixtures or through the worker in real runs. */
  commitCommentBatch(): number | null {
    const batch = this.pendingCommentBatch;
    if (!batch) return null;
    if (!this.usesCommentPersistenceWorker) {
      if (this.raw.inTransaction) this.flushCommentBatch();
      else this.transaction(() => this.flushCommentBatch());
      return null;
    }

    const payload: CommentWritePayload = {
      players: batch.newPlayers,
      processed_events: batch.newEvents,
      answers: batch.newAnswers,
      round_players: batch.newRoundPlayers,
      character_assignments: batch.newCharacters,
      touches: [...batch.touches].map(([id, touch]) => [id, touch.displayName, touch.now, touch.uniqueId]),
      database_ops: batch.databaseOps.map(({ row }) => row),
    };
    this.pendingCommentBatch = null;
    const acknowledgements = batch.databaseOps.flatMap(({ onAck }) => onAck ? [onAck] : []);
    return this.enqueueWorkerPayload(payload, acknowledgements.length ? () => {
      for (const acknowledge of acknowledgements) acknowledge();
    } : undefined, batch.newAnswerCommitLagStartAtMs.length
      ? { answerCommitLagStartAtMs: batch.newAnswerCommitLagStartAtMs }
      : undefined);
  }

  private enqueueWorkerPayload(
    payload: CommentWriteBatch,
    onAck?: () => void,
    options?: { atomic?: boolean; answerCommitLagStartAtMs?: (number | null)[] },
  ): number | null {
    if (this.stagedWorkerPayload) {
      for (const [table, rows] of commentWriteEntries(payload)) appendCommentWriteSegment(this.stagedWorkerPayload, table, rows);
      const answerRows = commentWriteRows(payload, 'answers');
      const answerStartTimes = options?.answerCommitLagStartAtMs ?? [];
      for (let index = 0; index < answerRows.length; index += 1)
        this.stagedWorkerAnswerCommitLagStartAtMs.push(answerStartTimes[index] ?? null);
      if (onAck) this.stagedWorkerAckCallbacks.push(onAck);
      return null;
    }
    const writer = this.commentBatchWriter;
    if (!writer || this.commentPersistenceFellBackToSync) return null;
    const rowCount = commentWriteRowCount(payload);
    if (!rowCount) return null;
    let seq = 0;
    seq = writer.enqueue(payload, () => {
      this.pendingAsyncCommentBatches.delete(seq);
      for (const row of commentWriteRows(payload, 'players')) {
        const key = `${row[1]}\u0000${row[2]}`;
        if (this.pendingAsyncPlayerIds.get(key)?.seq === seq) this.pendingAsyncPlayerIds.delete(key);
      }
      for (const row of commentWriteRows(payload, 'processed_events')) this.pendingAsyncEventIds.delete(`${row[0]}\u0000${row[1]}`);
      onAck?.();
    }, options);
    if (seq > 0) {
      this.pendingAsyncCommentBatches.set(seq, payload);
      for (const row of commentWriteRows(payload, 'players')) {
        const key = `${row[1]}\u0000${row[2]}`;
        const playerId = String(row[0]);
        this.pendingAsyncPlayerIds.set(key, { id: playerId, seq });
        this.rememberKnownPlayerId(key, playerId);
      }
      for (const row of commentWriteRows(payload, 'processed_events')) {
        const key = `${row[0]}\u0000${row[1]}`;
        this.pendingAsyncEventIds.add(key);
        this.rememberProcessedEvent(key, Number(row[3]));
      }
    }
    return seq;
  }

  private persistCounterEventRows(rows: (string | number | null)[][]) {
    const insertReceipt = this.raw.prepare(
      'INSERT INTO live_event_receipts (source, event_id, question_id, received_at_ms) VALUES (?, ?, ?, ?) ON CONFLICT (source, event_id) DO NOTHING',
    );
    const upsertVote = this.raw.prepare(
      `INSERT INTO counter_votes (question_id, user_id, option_index, event_seq, received_at_ms) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (question_id, user_id) DO UPDATE SET option_index = excluded.option_index,
         event_seq = excluded.event_seq, received_at_ms = excluded.received_at_ms
       WHERE excluded.event_seq > counter_votes.event_seq`,
    );
    for (const row of rows) {
      if (row.length !== 8) throw new Error('Invalid counter event row width.');
      const [source, eventId, questionId, userId, optionIndex, eventSeq, receivedAtMs, applyVote] = row;
      if (eventId !== null && insertReceipt.run(source, eventId, questionId, receivedAtMs).changes === 0) continue;
      if (Number(applyVote) === 1) upsertVote.run(questionId, userId, optionIndex, eventSeq, receivedAtMs);
    }
  }

  private writeCounterControl(sql: string, params: (string | number | null)[]) {
    if (this.usesCommentPersistenceWorker || this.stagedWorkerPayload) {
      this.transaction(() => {
        this.enqueueWorkerPayload({ database_ops: [[sql, JSON.stringify(params)]] });
      }, { atomicWorkerPayload: true });
      return;
    }
    this.raw.prepare(sql).run(...params);
  }

  createCounterQuestion(question: CounterQuestion, mode = 'CINEMA') {
    const replaySafeInsert = this.commentPersistenceMode === 'worker'
      && process.env.QUIZ_PERSIST_COALESCE === '1'
      && process.env.QUIZ_PERSIST_PIPELINE === '1'
      ? ' ON CONFLICT (id) DO NOTHING'
      : '';
    this.writeCounterControl(
      `INSERT INTO counter_questions
        (id, mode, title, options_json, allow_change, opened_at_ms, closes_at_ms, closed_at_ms, result_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, NULL, NULL)${replaySafeInsert}`,
      [question.id, mode, question.title, JSON.stringify(question.options), question.allowChange ? 1 : 0,
        Math.floor(question.openedAtMs), Math.floor(question.closesAtMs)],
    );
  }

  listOpenCounterQuestions(): Array<CounterQuestion & { mode: string }> {
    const rows = this.raw.prepare(
      `SELECT id, mode, title, options_json AS optionsJson, allow_change AS allowChange,
        opened_at_ms AS openedAtMs, closes_at_ms AS closesAtMs
       FROM counter_questions WHERE closed_at_ms IS NULL ORDER BY opened_at_ms, id`,
    ).all() as Array<{ id: string; mode: string; title: string; optionsJson: string; allowChange: number; openedAtMs: number; closesAtMs: number }>;
    return rows.map((row) => ({
      id: row.id, mode: row.mode, title: row.title,
      options: JSON.parse(row.optionsJson) as CounterQuestion['options'],
      allowChange: row.allowChange !== 0,
      openedAtMs: row.openedAtMs, closesAtMs: row.closesAtMs,
    }));
  }

  loadCounterBallots(questionId: string): CounterBallot[] {
    return this.raw.prepare(
      `SELECT user_id AS userId, option_index AS optionIndex, event_seq AS eventSeq, received_at_ms AS receivedAtMs
       FROM counter_votes WHERE question_id = ? ORDER BY user_id`,
    ).all(questionId) as CounterBallot[];
  }

  loadCounterEventIds(questionId: string): string[] {
    const rows = this.raw.prepare(
      'SELECT source, event_id AS eventId FROM live_event_receipts WHERE question_id = ?',
    ).all(questionId) as Array<{ source: string; eventId: string }>;
    return rows.map((row) => `${row.source}\u0000${row.eventId}`);
  }

  hasCounterEventReceipt(source: string, eventId: string): boolean {
    return this.raw.prepare('SELECT 1 FROM live_event_receipts WHERE source = ? AND event_id = ? LIMIT 1')
      .get(source, eventId) !== undefined;
  }

  recordCounterEvents(events: readonly CounterEvent[]) {
    if (!events.length) return;
    const rows = events.map((event) => [
      event.source, event.eventId ?? null, event.questionId, event.userId,
      event.optionIndex, event.eventSeq, Math.floor(event.receivedAtMs), event.applyVote ? 1 : 0,
    ]);
    this.transaction(() => {
      if (this.usesCommentPersistenceWorker || this.stagedWorkerPayload)
        this.enqueueWorkerPayload({ counter_events: rows });
      else
        this.persistCounterEventRows(rows);
    }, { atomicWorkerPayload: true });
  }

  closeCounterQuestion(questionId: string, closedAtMs: number, result: CommentCounterResult) {
    this.writeCounterControl(
      'UPDATE counter_questions SET closed_at_ms = ?, result_json = ? WHERE id = ? AND closed_at_ms IS NULL',
      [Math.floor(closedAtMs), JSON.stringify(result), questionId],
    );
  }

  private persistCommentPayload(payload: CommentWriteBatch) {
    for (const [table, rows] of commentWriteEntries(payload)) {
      if (!rows?.length) continue;
      switch (table) {
        case 'players':
          this.insertCommentRows('players', 'id, source, source_user_id, display_name, unique_id, first_seen_at_ms, last_seen_at_ms', 7, rows,
            'ON CONFLICT (source, source_user_id) DO NOTHING');
          break;
        case 'processed_events':
          this.insertCommentRows('processed_events', 'source, event_id, question_instance_id, received_at_ms', 4, rows,
            'ON CONFLICT (source, event_id) DO NOTHING');
          break;
        case 'answers':
          this.insertCommentRows('answers', 'question_instance_id, round_id, player_id, option_id, received_at_ms, source_event_id', 6, rows,
            'ON CONFLICT (question_instance_id, player_id) DO NOTHING');
          break;
        case 'round_players':
          this.insertCommentRows('round_players', 'round_id, player_id, joined_at_ms', 3, rows,
            'ON CONFLICT (round_id, player_id) DO NOTHING');
          break;
        case 'character_assignments':
          this.insertCommentRows('character_assignments', 'round_id, player_id, character_id, assigned_at_ms', 4, rows,
            'ON CONFLICT (round_id, player_id) DO NOTHING');
          break;
        case 'score_events':
          this.insertCommentRows('score_events', 'round_id, question_instance_id, player_id, score_reason, points, created_at_ms', 6, rows,
            'ON CONFLICT (round_id, question_instance_id, player_id, score_reason) DO NOTHING');
          break;
        case 'audience_states':
          this.insertCommentRows('audience_states', 'round_id, rotation_id, state_json, updated_at_ms', 4, rows,
            'ON CONFLICT (round_id) DO UPDATE SET rotation_id = excluded.rotation_id, state_json = excluded.state_json, updated_at_ms = excluded.updated_at_ms');
          break;
        case 'counter_events':
          this.persistCounterEventRows(rows);
          break;
        case 'round_player_scores':
          this.updateRoundPlayerScores(rows);
          break;
        case 'touches':
          this.updateCommentTouches(new Map(rows.map((row) => {
            const [id, displayName, now, uniqueId] = row as [string, string, number, string | null];
            return [id, { displayName, now, uniqueId }] as const;
          })));
          break;
        case 'heartbeats':
          for (const [id, atMs] of rows)
            this.raw.prepare('UPDATE live_sessions SET last_heartbeat_ms = MAX(COALESCE(last_heartbeat_ms, 0), ?) WHERE id = ?')
              .run(Math.floor(Number(atMs)), id);
          break;
        case 'database_ops':
          for (const [sql, paramsJson] of rows)
            this.raw.prepare(String(sql)).run(...JSON.parse(String(paramsJson)) as (string | number | null)[]);
          break;
      }
    }
  }

  endCommentBatch() {
    this.pendingCommentBatch = null;
  }

  private insertCommentRows(table: string, columns: string, width: number, rows: (string | number | null)[][], conflict: string) {
    for (let offset = 0; offset < rows.length; offset += INGEST_WRITE_BATCH_SIZE) {
      const chunk = rows.slice(offset, offset + INGEST_WRITE_BATCH_SIZE);
      this.raw.prepare(`INSERT INTO ${table} (${columns}) VALUES ${BATCH_VALUES(width, chunk.length)} ${conflict}`)
        .run(...chunk.flat() as (string | number | null)[]);
    }
  }

  private updateRoundPlayerScores(rows: (string | number | null)[][]) {
    for (let offset = 0; offset < rows.length; offset += SCORE_WRITE_BATCH_SIZE) {
      const chunk = rows.slice(offset, offset + SCORE_WRITE_BATCH_SIZE);
      const updates = chunk.map(() => '(?, ?, ?, ?, ?)').join(', ');
      this.raw.prepare(`
        WITH updates(round_id, player_id, score, correct_count, streak) AS (VALUES ${updates})
        UPDATE round_players SET
          score = (SELECT score FROM updates WHERE updates.round_id = round_players.round_id AND updates.player_id = round_players.player_id),
          correct_count = (SELECT correct_count FROM updates WHERE updates.round_id = round_players.round_id AND updates.player_id = round_players.player_id),
          streak = (SELECT streak FROM updates WHERE updates.round_id = round_players.round_id AND updates.player_id = round_players.player_id)
        WHERE EXISTS (SELECT 1 FROM updates WHERE updates.round_id = round_players.round_id AND updates.player_id = round_players.player_id)
      `).run(...chunk.flat() as (string | number | null)[]);
    }
  }

  private updateCommentTouches(touches: Map<string, { displayName: string; now: number; uniqueId: string | null }>) {
    const entries = [...touches.entries()];
    for (let offset = 0; offset < entries.length; offset += INGEST_WRITE_BATCH_SIZE) {
      const chunk = entries.slice(offset, offset + INGEST_WRITE_BATCH_SIZE);
      const updates = BATCH_VALUES(4, chunk.length);
      const values = chunk.flatMap(([id, touch]) => [id, touch.displayName, touch.now, touch.uniqueId]);
      this.raw.prepare(`
        WITH updates(id, display_name, last_seen_at_ms, unique_id) AS (VALUES ${updates})
        UPDATE players SET
          display_name = (SELECT display_name FROM updates WHERE updates.id = players.id),
          last_seen_at_ms = (SELECT last_seen_at_ms FROM updates WHERE updates.id = players.id),
          unique_id = COALESCE(NULLIF((SELECT unique_id FROM updates WHERE updates.id = players.id), ''), players.unique_id)
        WHERE id IN (SELECT id FROM updates)
      `).run(...values as (string | number | null)[]);
    }
  }

  /** Sao lưu nhất quán (dùng được khi DB đang mở). */
  async backup(destPath: string) {
    mkdirSync(dirname(destPath), { recursive: true });
    await this.raw.backup(destPath);
  }

  // --- Nội dung -------------------------------------------------------------

  /** Nạp câu hỏi fixture (đã validate). Không ghi đè câu đã tồn tại. */
  seedQuestions(pack: { id: string; name: string }, list: unknown[], now: number): number {
    const parsed = list.map((q) => QuestionSchema.parse(q));
    return this.transaction(() => {
      this.raw
        .prepare(
          `INSERT INTO theme_packs (id, name, schema_version, pack_version, manifest_json) VALUES (?, ?, 1, '0.0.0', '{}')
           ON CONFLICT (id) DO NOTHING`,
        )
        .run(pack.id, pack.name);
      const sub = this.raw.prepare(
        'INSERT INTO subtopics (id, pack_id, name) VALUES (?, ?, ?) ON CONFLICT (id) DO NOTHING',
      );
      const ins = this.raw.prepare(
        `INSERT INTO questions (id, pack_id, subtopic_id, prompt, options_json, correct_option_id, explanation,
           difficulty, tags_json, source_refs_json, verification_status, approval_status, version, media_json,
           valid_from_ms, valid_until_ms, updated_at_ms)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (id) DO NOTHING`,
      );
      let n = 0;
      for (const q of parsed) {
        sub.run(q.subtopicId, q.packId, q.subtopicId);
        n += ins.run(
          q.id,
          q.packId,
          q.subtopicId,
          q.prompt,
          JSON.stringify(q.options),
          q.correctOptionId,
          q.explanation,
          q.difficulty,
          JSON.stringify(q.tags),
          JSON.stringify(q.sourceRefs),
          q.verificationStatus,
          q.approvalStatus,
          q.version,
          q.media ? JSON.stringify(q.media) : null,
          q.validFrom,
          q.validUntil,
          now,
        ).changes;
      }
      return n;
    });
  }

  listSubtopics(packId?: string): Array<{ id: string; name: string }> {
    const rows = packId
      ? this.raw.prepare('SELECT id, name FROM subtopics WHERE pack_id = ? ORDER BY name COLLATE NOCASE, id').all(packId)
      : this.raw.prepare('SELECT id, name FROM subtopics ORDER BY name COLLATE NOCASE, id').all();
    return rows as Array<{ id: string; name: string }>;
  }

  listSubtopicsWithApprovedCounts(packId?: string): Array<{ id: string; name: string; approvedCount: number }> {
    const rows = packId
      ? this.raw.prepare(
        `SELECT s.id, s.name, COUNT(q.id) AS approvedCount
         FROM subtopics s LEFT JOIN questions q ON q.subtopic_id = s.id AND q.approval_status = 'APPROVED'
         WHERE s.pack_id = ? GROUP BY s.id, s.name ORDER BY s.name COLLATE NOCASE, s.id`,
      ).all(packId)
      : this.raw.prepare(
        `SELECT s.id, s.name, COUNT(q.id) AS approvedCount
         FROM subtopics s LEFT JOIN questions q ON q.subtopic_id = s.id AND q.approval_status = 'APPROVED'
         GROUP BY s.id, s.name ORDER BY s.name COLLATE NOCASE, s.id`,
      ).all();
    return (rows as Array<{ id: string; name: string; approvedCount: number }>).map((row) => ({
      ...row,
      approvedCount: Number(row.approvedCount),
    }));
  }

  /** Đọc một setting JSON bền; dữ liệu lỗi được trả về undefined để caller dùng default an toàn. */
  getJsonSetting(key: string): unknown {
    const row = this.raw.prepare('SELECT value_json AS valueJson FROM settings WHERE key = ?').get(key) as { valueJson: string } | undefined;
    if (!row) return undefined;
    try { return JSON.parse(row.valueJson) as unknown; } catch { return undefined; }
  }

  setJsonSetting(key: string, value: unknown, now: number): void {
    this.raw.prepare(
      'INSERT INTO settings (key, value_json, updated_at_ms) VALUES (?, ?, ?) ON CONFLICT (key) DO UPDATE SET value_json = excluded.value_json, updated_at_ms = excluded.updated_at_ms',
    ).run(key, JSON.stringify(value), Math.floor(now));
  }

  /** Persist a non-critical snapshot through the comment worker when it is available. */
  setJsonSettingThroughCommentWorker(key: string, value: unknown, now: number, onAck?: () => void): void {
    const sql = 'INSERT INTO settings (key, value_json, updated_at_ms) VALUES (?, ?, ?) ON CONFLICT (key) DO UPDATE SET value_json = excluded.value_json, updated_at_ms = excluded.updated_at_ms';
    const params = [key, JSON.stringify(value), Math.floor(now)];
    if (this.usesCommentPersistenceWorker || this.stagedWorkerPayload) {
      this.transaction(() => this.writeOrQueue(sql, params, onAck), { atomicWorkerPayload: true });
      return;
    }
    this.raw.prepare(sql).run(...params);
    onAck?.();
  }

  listQuestions(packId: string): Question[] {
    const rows = this.raw.prepare('SELECT * FROM questions WHERE pack_id = ? ORDER BY id').all(packId) as any[];
    return rows.map((r) => ({
      id: r.id,
      packId: r.pack_id,
      subtopicId: r.subtopic_id,
      prompt: r.prompt,
      options: JSON.parse(r.options_json),
      correctOptionId: r.correct_option_id,
      explanation: r.explanation,
      difficulty: r.difficulty,
      tags: JSON.parse(r.tags_json),
      sourceRefs: JSON.parse(r.source_refs_json),
      verificationStatus: r.verification_status,
      approvalStatus: r.approval_status,
      version: r.version,
      media: r.media_json ? JSON.parse(r.media_json) : null,
      validFrom: r.valid_from_ms,
      validUntil: r.valid_until_ms,
      lastUsedAt: r.last_used_at_ms,
    }));
  }

  /**
   * Người dùng duyệt / từ chối một câu hỏi (tool chỉ đề xuất — BOARD #13).
   * Duyệt → APPROVED + OPERATOR_VERIFIED (được vào phiên LIVE thật). Lưu bản chụp vào question_versions để kiểm toán.
   * @returns câu hỏi sau khi cập nhật, hoặc null nếu không tồn tại.
   */
  reviewQuestion(id: string, decision: 'APPROVE' | 'REJECT', operatorId: string, now: number): Question | null {
    return this.transaction(() => {
      const r = this.raw.prepare('SELECT pack_id AS p FROM questions WHERE id = ?').get(id) as { p: string } | undefined;
      if (!r) return null;
      if (decision === 'APPROVE')
        this.raw
          .prepare("UPDATE questions SET approval_status = 'APPROVED', verification_status = 'OPERATOR_VERIFIED', updated_at_ms = ? WHERE id = ?")
          .run(now, id);
      else this.raw.prepare("UPDATE questions SET approval_status = 'REJECTED', updated_at_ms = ? WHERE id = ?").run(now, id);
      const q = this.listQuestions(r.p).find((x) => x.id === id)!;
      this.raw
        .prepare(
          `INSERT INTO question_versions (question_id, version, snapshot_json, edited_by, created_at_ms) VALUES (?, ?, ?, ?, ?)
           ON CONFLICT (question_id, version) DO UPDATE SET snapshot_json = excluded.snapshot_json, edited_by = excluded.edited_by, created_at_ms = excluded.created_at_ms`,
        )
        .run(id, q.version, JSON.stringify(q), `${decision}:${operatorId}`, now);
      return q;
    });
  }

  // --- Khán giả (V3 §6) ------------------------------------------------------

  saveAudienceState(roundId: string, rotationId: number, state: unknown, now: number) {
    const stateJson = JSON.stringify(state);
    const stateBytes = process.env.QUIZ_BENCH_PROFILE_STEPS === '1' ? Buffer.byteLength(stateJson, 'utf8') : 0;
    if (this.usesCommentPersistenceWorker || this.stagedWorkerPayload) {
      this.enqueueWorkerPayload({ audience_states: [[roundId, rotationId, stateJson, Math.floor(now)]] });
      return stateBytes;
    }
    this.raw
      .prepare(
        `INSERT INTO audience_states (round_id, rotation_id, state_json, updated_at_ms) VALUES (?, ?, ?, ?)
         ON CONFLICT (round_id) DO UPDATE SET rotation_id = excluded.rotation_id, state_json = excluded.state_json, updated_at_ms = excluded.updated_at_ms`,
      )
      .run(roundId, rotationId, stateJson, Math.floor(now));
    return stateBytes;
  }

  loadAudienceState<T>(roundId: string): T | null {
    const r = this.raw.prepare('SELECT state_json AS s FROM audience_states WHERE round_id = ?').get(roundId) as { s: string } | undefined;
    return r ? (JSON.parse(r.s) as T) : null;
  }

  /** Gán nhân vật (lần đầu thắng — không đổi nhân vật sau đó). @returns nhân vật đang được gán. */
  assignCharacter(roundId: string, playerId: string, characterId: string, now: number): string {
    const batch = this.pendingCommentBatch;
    if (batch?.roundId === roundId) {
      const existing = batch.characters.get(playerId);
      if (existing) return existing;
      batch.characters.set(playerId, characterId);
      batch.newCharacters.push([roundId, playerId, characterId, Math.floor(now)]);
      return characterId;
    }
    if (this.usesCommentPersistenceWorker || this.stagedWorkerPayload) {
      if (this.cachedWorkerRoundId !== roundId) {
        this.cachedWorkerRoundId = roundId;
        this.cachedWorkerRoundPlayerIds = new Set<string>();
        this.cachedWorkerCharacters = new Map<string, string>();
      }
      const existing = this.cachedWorkerCharacters.get(playerId);
      if (existing) return existing;
      this.cachedWorkerCharacters.set(playerId, characterId);
      this.enqueueWorkerPayload({ character_assignments: [[roundId, playerId, characterId, Math.floor(now)]] });
      return characterId;
    }
    this.raw
      .prepare(
        `INSERT INTO character_assignments (round_id, player_id, character_id, assigned_at_ms) VALUES (?, ?, ?, ?)
         ON CONFLICT (round_id, player_id) DO NOTHING`,
      )
      .run(roundId, playerId, characterId, Math.floor(now));
    return (this.raw.prepare('SELECT character_id AS c FROM character_assignments WHERE round_id = ? AND player_id = ?').get(roundId, playerId) as {
      c: string;
    }).c;
  }

  characterAssignments(roundId: string): Map<string, string> {
    const rows = this.raw.prepare('SELECT player_id AS p, character_id AS c FROM character_assignments WHERE round_id = ?').all(roundId) as {
      p: string;
      c: string;
    }[];
    const out = new Map(rows.map((r) => [r.p, r.c]));
    if (this.cachedWorkerRoundId === roundId)
      for (const [playerId, characterId] of this.cachedWorkerCharacters) out.set(playerId, characterId);
    if (this.pendingCommentBatch?.roundId === roundId)
      for (const [playerId, characterId] of this.pendingCommentBatch.characters) out.set(playerId, characterId);
    for (const payload of this.pendingAsyncCommentBatches.values())
      for (const row of commentWriteRows(payload, 'character_assignments'))
        if (row[0] === roundId) out.set(String(row[1]), String(row[2]));
    return out;
  }

  /** Latest Quiz character for the supplied Cinema like identities; callers should pass only current top-seat players. */
  latestCharacterOf(playerIds: string[]): Map<string, string> {
    const canonicalByInput = new Map(playerIds.map((playerId) => [playerId, this.cinemaPlayerIdByLiveIdentity.get(playerId) ?? playerId]));
    const canonicalIds = [...new Set(canonicalByInput.values())];
    if (!canonicalIds.length) return new Map();
    const placeholders = canonicalIds.map(() => '?').join(', ');
    const rows = this.raw.prepare(`
      WITH ranked_assignments AS (
        SELECT player_id, character_id,
          ROW_NUMBER() OVER (PARTITION BY player_id ORDER BY assigned_at_ms DESC, round_id DESC) AS assignment_rank
        FROM character_assignments
        WHERE player_id IN (${placeholders})
      )
      SELECT player_id AS playerId, character_id AS characterId
      FROM ranked_assignments WHERE assignment_rank = 1
    `).all(...canonicalIds) as { playerId: string; characterId: string }[];
    const characterByCanonicalId = new Map(rows.map((row) => [row.playerId, row.characterId]));
    const result = new Map<string, string>();
    for (const [inputId, canonicalId] of canonicalByInput) {
      const characterId = characterByCanonicalId.get(canonicalId);
      if (characterId) result.set(inputId, characterId);
    }
    return result;
  }

  private rememberCinemaPlayer(source: string, sourceUserId: string, playerId: string) {
    const liveIdentity = source === 'TIKTOK'
      ? createHash('sha256').update(sourceUserId).digest('hex')
      : sourceUserId;
    this.cinemaPlayerIdByLiveIdentity.set(liveIdentity, playerId);
  }

  /** Accepted participants in stable first-answer order; used only as the fallback when audience history is missing. */
  roundPlayerJoinOrder(roundId: string): { playerId: string; joinedAtMs: number }[] {
    const rows = this.raw
      .prepare('SELECT player_id AS playerId, joined_at_ms AS joinedAtMs FROM round_players WHERE round_id = ? ORDER BY joined_at_ms, player_id COLLATE BINARY')
      .all(roundId) as { playerId: string; joinedAtMs: number }[];
    const byPlayer = new Map(rows.map((row) => [row.playerId, row]));
    for (const payload of this.pendingAsyncCommentBatches.values())
      for (const row of commentWriteRows(payload, 'round_players'))
        if (row[0] === roundId && !byPlayer.has(String(row[1])))
          byPlayer.set(String(row[1]), { playerId: String(row[1]), joinedAtMs: Number(row[2]) });
    return [...byPlayer.values()].sort((a, b) => a.joinedAtMs - b.joinedAtMs || a.playerId.localeCompare(b.playerId));
  }

  displayNames(playerIds: string[]): Map<string, string> {
    if (playerIds.length === 0) return new Map();
    const out = new Map<string, string>();
    const st = this.raw.prepare('SELECT display_name AS n FROM players WHERE id = ?');
    for (const id of playerIds) {
      const r = st.get(id) as { n: string } | undefined;
      if (r) out.set(id, r.n);
    }
    return out;
  }

  answersForQuestion(questionInstanceId: string): Map<string, OptionId> {
    const rows = this.raw
      .prepare('SELECT player_id AS p, option_id AS o FROM answers WHERE question_instance_id = ?')
      .all(questionInstanceId) as { p: string; o: OptionId }[];
    const out = new Map(rows.map((r) => [r.p, r.o]));
    for (const payload of this.pendingAsyncCommentBatches.values())
      for (const row of commentWriteRows(payload, 'answers'))
        if (row[0] === questionInstanceId && !out.has(String(row[2]))) out.set(String(row[2]), String(row[3]) as OptionId);
    return out;
  }

  // --- Phiên ----------------------------------------------------------------

  createSession(s: { id: string; name: string; mode: string; packId: string; config: SessionConfig; now: number }) {
    this.raw
      .prepare(
        `INSERT INTO live_sessions (id, name, mode, pack_id, status, config_json, state_version, last_heartbeat_ms, created_at_ms)
         VALUES (?, ?, ?, ?, 'OPEN', ?, 0, ?, ?)`,
      )
      .run(s.id, s.name, s.mode, s.packId, JSON.stringify(s.config), s.now, s.now);
  }

  private mapSession(r: any): SessionRow {
    return {
      id: r.id,
      name: r.name,
      mode: r.mode,
      packId: r.pack_id,
      status: r.status,
      config: JSON.parse(r.config_json),
      stateVersion: r.state_version,
      lastHeartbeatMs: r.last_heartbeat_ms,
      createdAtMs: r.created_at_ms,
      closedAtMs: r.closed_at_ms,
    };
  }

  getSession(id: string): SessionRow | null {
    const r = this.raw.prepare('SELECT * FROM live_sessions WHERE id = ?').get(id);
    return r ? this.mapSession(r) : null;
  }

  listSessions(limit = 50): SessionRow[] {
    return (
      this.raw.prepare('SELECT * FROM live_sessions ORDER BY created_at_ms DESC LIMIT ?').all(limit) as any[]
    ).map((r) => this.mapSession(r));
  }

  latestOpenSession(): SessionRow | null {
    const r = this.raw
      .prepare("SELECT * FROM live_sessions WHERE status = 'OPEN' ORDER BY created_at_ms DESC LIMIT 1")
      .get();
    return r ? this.mapSession(r) : null;
  }

  closeSession(id: string, now: number) {
    this.writeOrQueue("UPDATE live_sessions SET status = 'CLOSED', closed_at_ms = ? WHERE id = ?", [now, id]);
  }

  updateSessionConfig(id: string, config: SessionConfig) {
    this.raw.prepare('UPDATE live_sessions SET config_json = ? WHERE id = ?').run(JSON.stringify(config), id);
  }

  heartbeat(id: string, now: number) {
    if (this.usesCommentPersistenceWorker || this.stagedWorkerPayload) {
      // A worker transaction may hold SQLite's WAL write lock for seconds while
      // flushing a burst. Never let the event loop wait on that lock for liveness
      // telemetry; coalesce these writes in the same worker queue instead.
      this.enqueueWorkerPayload({ heartbeats: [[id, Math.floor(now)]] });
      return;
    }
    if (this.commentPersistenceMode === 'worker' && this.commentPersistenceFellBackToSync) {
      this.retainFallbackPayload({ heartbeats: [[id, Math.floor(now)]] });
      return;
    }
    this.stmt.heartbeat.run(now, id);
  }

  // --- Vòng -----------------------------------------------------------------

  createRound(r: {
    id: string;
    sessionId: string;
    roundNumber: number;
    seed: number;
    selectionMode: string;
    snapshots: QuestionSnapshot[];
    now: number;
  }) {
    if (this.usesCommentPersistenceWorker || this.stagedWorkerPayload) {
      this.writeOrQueue(
        `INSERT INTO rounds (id, session_id, round_number, seed, selection_mode, question_count, status, created_at_ms)
         VALUES (?, ?, ?, ?, ?, ?, 'PREPARED', ?)
         ON CONFLICT (id) DO NOTHING`,
        [r.id, r.sessionId, r.roundNumber, r.seed, r.selectionMode, r.snapshots.length, r.now],
      );
      for (const snapshot of r.snapshots) {
        this.writeOrQueue(
          `INSERT INTO round_questions (id, round_id, question_id, question_version, position, snapshot_json, correct_option_id)
           VALUES (?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT (id) DO NOTHING`,
          [snapshot.questionInstanceId, r.id, snapshot.questionId, snapshot.questionVersion, snapshot.index,
            JSON.stringify(snapshot), snapshot.correctOptionId],
        );
        this.writeOrQueue('UPDATE questions SET last_used_at_ms = ? WHERE id = ?', [r.now, snapshot.questionId]);
      }
      return;
    }
    this.raw
      .prepare(
        `INSERT INTO rounds (id, session_id, round_number, seed, selection_mode, question_count, status, created_at_ms)
         VALUES (?, ?, ?, ?, ?, ?, 'PREPARED', ?)`,
      )
      .run(r.id, r.sessionId, r.roundNumber, r.seed, r.selectionMode, r.snapshots.length, r.now);
    const ins = this.raw.prepare(
      `INSERT INTO round_questions (id, round_id, question_id, question_version, position, snapshot_json, correct_option_id)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    );
    const used = this.raw.prepare('UPDATE questions SET last_used_at_ms = ? WHERE id = ?');
    for (const s of r.snapshots) {
      ins.run(s.questionInstanceId, r.id, s.questionId, s.questionVersion, s.index, JSON.stringify(s), s.correctOptionId);
      used.run(r.now, s.questionId);
    }
  }

  nextRoundNumber(sessionId: string): number {
    const r = this.raw
      .prepare('SELECT COALESCE(MAX(round_number), 0) AS n FROM rounds WHERE session_id = ?')
      .get(sessionId) as { n: number };
    return r.n + 1;
  }

  setRoundStatus(roundId: string, status: 'RUNNING' | 'COMPLETED' | 'ABORTED', now: number) {
    if (status === 'RUNNING')
      this.writeOrQueue('UPDATE rounds SET status = ?, started_at_ms = ? WHERE id = ?', [status, now, roundId]);
    else this.writeOrQueue('UPDATE rounds SET status = ?, ended_at_ms = ? WHERE id = ?', [status, now, roundId]);
  }

  usedQuestionIdsInSession(sessionId: string): Set<string> {
    const rows = this.raw
      .prepare(
        `SELECT DISTINCT rq.question_id AS id FROM round_questions rq
         JOIN rounds r ON r.id = rq.round_id WHERE r.session_id = ?`,
      )
      .all(sessionId) as { id: string }[];
    return new Set(rows.map((x) => x.id));
  }

  roundQuestions(roundId: string): RoundQuestionRow[] {
    const rows = this.raw
      .prepare('SELECT * FROM round_questions WHERE round_id = ? ORDER BY position')
      .all(roundId) as any[];
    return rows.map((r) => ({
      id: r.id,
      roundId: r.round_id,
      position: r.position,
      snapshot: JSON.parse(r.snapshot_json),
      status: r.status,
      voidedAfterReveal: !!r.voided_after_reveal,
      openedAtMs: r.opened_at_ms ?? null,
      streamDelayMs: r.stream_delay_ms ?? null,
      closedAtMs: r.closed_at_ms ?? null,
    }));
  }

  markQuestion(id: string, status: 'OPEN' | 'CLOSED' | 'VOIDED', now: number, afterReveal = false, streamDelayMs: number | null = null) {
    if (status === 'OPEN')
      this.writeOrQueue("UPDATE round_questions SET status = 'OPEN', opened_at_ms = ?, stream_delay_ms = ? WHERE id = ?", [now, streamDelayMs, id]);
    else if (status === 'CLOSED')
      this.writeOrQueue("UPDATE round_questions SET status = 'CLOSED', closed_at_ms = ? WHERE id = ?", [now, id]);
    else
      this.writeOrQueue("UPDATE round_questions SET status = 'VOIDED', voided_at_ms = ?, voided_after_reveal = ? WHERE id = ?", [now, afterReveal ? 1 : 0, id]);
  }

  // --- Người chơi & đáp án (đường nóng) -------------------------------------

  resolvePlayer(source: string, sourceUserId: string, displayName: string, now: number, uniqueId?: string | null): string {
    const found = this.stmt.playerGet.get(source, sourceUserId) as { id: string } | undefined;
    if (found) {
      this.rememberKnownPlayerId(`${source}\u0000${sourceUserId}`, found.id);
      if (uniqueId) this.touchPlayer(found.id, displayName, now, uniqueId);
      this.rememberCinemaPlayer(source, sourceUserId, found.id);
      return found.id;
    }
    return this.createPlayer(source, sourceUserId, displayName, now, uniqueId);
  }

  /**
   * Tạo người chơi sau khi caller đã xác nhận chưa tồn tại trong cùng transaction.
   * Tránh truy vấn playerGet lần hai ở các luồng đã gọi findPlayerId trước đó.
   */
  createPlayer(source: string, sourceUserId: string, displayName: string, now: number, uniqueId?: string | null): string {
    const id = `${source}:${sourceUserId}`;
    this.stmt.playerInsert.run(id, source, sourceUserId, displayName, uniqueId?.trim() || null, now, now);
    this.rememberCinemaPlayer(source, sourceUserId, id);
    this.rememberKnownPlayerId(`${source}\u0000${sourceUserId}`, id);
    return id;
  }

  /** Insert a new player in one statement; only query the existing id on conflict. */
  createPlayerIfAbsent(
    source: string,
    sourceUserId: string,
    displayName: string,
    now: number,
    uniqueId?: string | null,
  ): { id: string; created: boolean } {
    const id = `${source}:${sourceUserId}`;
    const batch = this.pendingCommentBatch;
    if (batch) {
      const key = `${source}\u0000${sourceUserId}`;
      const existing = batch.players.get(key);
      const cached = existing ?? this.knownPlayerIds.get(key) ?? this.pendingAsyncPlayerIds.get(key)?.id;
      if (cached) {
        batch.players.set(key, cached);
        return { id: cached, created: false };
      }
      batch.players.set(key, id);
      batch.newPlayers.push([id, source, sourceUserId, displayName, uniqueId?.trim() || null, now, now]);
      return { id, created: true };
    }
    const inserted = this.stmt.playerInsertIfAbsent.run(
      id, source, sourceUserId, displayName, uniqueId?.trim() || null, now, now,
    ).changes === 1;
    if (inserted) {
      this.rememberKnownPlayerId(`${source}\u0000${sourceUserId}`, id);
      return { id, created: true };
    }
    const existing = this.stmt.playerGet.get(source, sourceUserId) as { id: string } | undefined;
    if (!existing) throw new Error(`Không thể tạo hoặc tìm người chơi ${source}:${sourceUserId}.`);
    this.rememberKnownPlayerId(`${source}\u0000${sourceUserId}`, existing.id);
    return { id: existing.id, created: false };
  }

  findPlayerId(source: string, sourceUserId: string): string | null {
    const found = this.stmt.playerGet.get(source, sourceUserId) as { id: string } | undefined;
    return found?.id ?? null;
  }

  hasPlayer(playerId: string): boolean {
    return !!this.raw.prepare('SELECT 1 AS found FROM players WHERE id = ?').get(playerId);
  }

  listPlayers(): {
    id: string;
    source: string;
    sourceUserId: string;
    displayName: string;
    firstSeenAtMs: number;
    lastSeenAtMs: number;
  }[] {
    return this.raw.prepare(
      'SELECT id, source, source_user_id AS sourceUserId, display_name AS displayName, first_seen_at_ms AS firstSeenAtMs, last_seen_at_ms AS lastSeenAtMs FROM players ORDER BY last_seen_at_ms DESC',
    ).all() as {
      id: string;
      source: string;
      sourceUserId: string;
      displayName: string;
      firstSeenAtMs: number;
      lastSeenAtMs: number;
    }[];
  }

  /** Người chơi đã gửi ít nhất một câu trả lời trong phiên, kể cả khi sai và không có điểm. */
  listPlayerIdsInSession(sessionId: string): string[] {
    return (this.raw.prepare(
      `SELECT DISTINCT a.player_id AS playerId
       FROM answers a JOIN rounds r ON r.id = a.round_id
       WHERE r.session_id = ? ORDER BY a.player_id`,
    ).all(sessionId) as { playerId: string }[]).map((row) => row.playerId);
  }

  touchPlayer(id: string, displayName: string, now: number, uniqueId?: string | null) {
    const batch = this.pendingCommentBatch;
    if (batch) {
      const safeUniqueId = uniqueId?.trim() || null;
      if (this.usesCommentPersistenceWorker) {
        const previous = batch.touches.get(id) ?? this.recentCommentTouches.get(id);
        const unchanged = previous?.displayName === displayName &&
          (!safeUniqueId || safeUniqueId === previous.uniqueId);
        if (previous && unchanged && now >= previous.now && now - previous.now < PLAYER_TOUCH_INTERVAL_MS) return;
        const touch = { displayName, now, uniqueId: safeUniqueId };
        this.recentCommentTouches.delete(id);
        this.recentCommentTouches.set(id, touch);
        if (this.recentCommentTouches.size > KNOWN_PLAYER_CACHE_MAX) {
          const oldestId = this.recentTouchOldest.next().value;
          if (oldestId !== undefined) this.recentCommentTouches.delete(oldestId);
        }
      }
      batch.touches.set(id, { displayName, now, uniqueId: safeUniqueId });
      return;
    }
    this.stmt.playerTouch.run(displayName, now, uniqueId?.trim() || null, id);
  }

  /** Kết quả top 3 từng vòng của mọi phiên; uniqueId chỉ dùng cho API quản trị. */
  listRoundWinners(): RoundWinnerRow[] {
    return this.raw.prepare(`
      WITH ranked AS (
        SELECT s.id AS sessionId, s.name AS sessionName,
               r.id AS roundId, r.round_number AS roundNumber, r.status AS roundStatus, r.ended_at_ms AS endedAtMs,
               p.source AS source, p.display_name AS displayName, p.unique_id AS uniqueId,
               p.source_user_id AS sourceUserId, rp.score AS score, rp.correct_count AS correctCount,
               ROW_NUMBER() OVER (
                 PARTITION BY r.id
                 ORDER BY rp.score DESC, rp.correct_count DESC, rp.joined_at_ms ASC, rp.player_id ASC
               ) AS rank
        FROM rounds r
        JOIN live_sessions s ON s.id = r.session_id
        JOIN round_players rp ON rp.round_id = r.id
        JOIN players p ON p.id = rp.player_id
      )
      SELECT sessionId, sessionName, roundId, roundNumber, roundStatus, endedAtMs,
             rank, source, displayName, uniqueId, sourceUserId, score, correctCount
      FROM ranked
      WHERE rank <= 3
      ORDER BY endedAtMs DESC, sessionName, roundNumber DESC, rank ASC
    `).all() as RoundWinnerRow[];
  }

  updatePlayerDisplayName(id: string, displayName: string) {
    this.raw.prepare('UPDATE players SET display_name = ? WHERE id = ?').run(displayName, id);
  }

  /** Che các bản sao tên cũ trong snapshot/outbox trước khi tên đó bị gắn cờ. */
  scrubPlayerNameHistory(id: string, candidateNames: readonly string[], replacement: string) {
    const names = new Set(candidateNames.filter(Boolean));
    const current = this.raw.prepare('SELECT display_name AS n FROM players WHERE id = ?').get(id) as { n: string } | undefined;
    if (current?.n) names.add(current.n);

    const snapshots = this.raw.prepare('SELECT id, entries_json AS json FROM leaderboard_snapshots').all() as { id: number; json: string }[];
    for (const row of snapshots) {
      try {
        const parsed: unknown = JSON.parse(row.json);
        collectPlayerNames(parsed, id, names);
      } catch {
        // Bản cũ hỏng không được làm hỏng đường nhận comment; vẫn cập nhật các dòng hợp lệ khác.
      }
    }
    const replace = (value: unknown): unknown => {
      if (typeof value === 'string') return names.has(value) ? replacement : value;
      if (Array.isArray(value)) return value.map(replace);
      if (value && typeof value === 'object')
        return Object.fromEntries(Object.entries(value).map(([key, child]) => [key, replace(child)]));
      return value;
    };

    const rankingSnapshots = this.raw.prepare('SELECT rowid AS id, entries_json AS json FROM ranking_snapshots').all() as { id: number; json: string }[];
    const updateRankingSnapshot = this.raw.prepare('UPDATE ranking_snapshots SET entries_json = ? WHERE rowid = ?');
    for (const row of rankingSnapshots) {
      try {
        const next = JSON.stringify(replace(JSON.parse(row.json)));
        if (next !== row.json) updateRankingSnapshot.run(next, row.id);
      } catch {
        // Bản snapshot lỗi không được chặn luồng đổi tên/kiểm duyệt.
      }
    }

    const updateSnapshot = this.raw.prepare('UPDATE leaderboard_snapshots SET entries_json = ? WHERE id = ?');
    for (const row of snapshots) {
      try {
        const parsed: unknown = JSON.parse(row.json);
        const next = JSON.stringify(replace(parsed));
        if (next !== row.json) updateSnapshot.run(next, row.id);
      } catch {
        // Bỏ qua dữ liệu lịch sử lỗi định dạng.
      }
    }
    const outbox = this.raw.prepare('SELECT id, payload_json AS json FROM outbox_events').all() as { id: number; json: string }[];
    const updateOutbox = this.raw.prepare('UPDATE outbox_events SET payload_json = ? WHERE id = ?');
    for (const row of outbox) {
      try {
        const parsed: unknown = JSON.parse(row.json);
        const next = JSON.stringify(replace(parsed));
        if (next !== row.json) updateOutbox.run(next, row.id);
      } catch {
        // Bỏ qua dữ liệu lịch sử lỗi định dạng.
      }
    }
  }

  /** @returns true nếu đây là đáp án ĐẦU TIÊN của người chơi cho câu này (được chấp nhận). */
  insertAnswer(a: {
    questionInstanceId: string;
    roundId: string;
    playerId: string;
    option: OptionId;
    receivedAtMs: number;
    sourceEventId: string | null;
  }): boolean {
    return this.insertAnswerWithJoin(a).inserted;
  }

  /** Also reports whether this accepted answer added the player to the round roster. */
  insertAnswerWithJoin(a: {
    questionInstanceId: string;
    roundId: string;
    playerId: string;
    option: OptionId;
    receivedAtMs: number;
    sourceEventId: string | null;
  }, ensureRoundParticipant = true, commitLagStartAtMs?: number): { inserted: boolean; participantAdded: boolean } {
    const batch = this.pendingCommentBatch;
    if (batch?.roundId === a.roundId && batch.questionInstanceId === a.questionInstanceId) {
      if (batch.answeredPlayerIds.has(a.playerId)) return { inserted: false, participantAdded: false };
      batch.answeredPlayerIds.add(a.playerId);
      batch.newAnswers.push([
        a.questionInstanceId,
        a.roundId,
        a.playerId,
        a.option,
        Math.floor(a.receivedAtMs),
        a.sourceEventId,
      ]);
      batch.newAnswerCommitLagStartAtMs.push(Number.isFinite(commitLagStartAtMs) ? commitLagStartAtMs! : null);
      if (!ensureRoundParticipant || batch.roundPlayerIds.has(a.playerId))
        return { inserted: true, participantAdded: false };
      batch.roundPlayerIds.add(a.playerId);
      batch.newRoundPlayers.push([a.roundId, a.playerId, Math.floor(a.receivedAtMs)]);
      return { inserted: true, participantAdded: true };
    }
    const res = this.stmt.answerInsert.run(
      a.questionInstanceId,
      a.roundId,
      a.playerId,
      a.option,
      Math.floor(a.receivedAtMs),
      a.sourceEventId,
    );
    if (res.changes !== 1) return { inserted: false, participantAdded: false };
    if (!ensureRoundParticipant) return { inserted: true, participantAdded: false };
    const joined = this.stmt.roundPlayerJoin.run(a.roundId, a.playerId, Math.floor(a.receivedAtMs));
    return { inserted: true, participantAdded: joined.changes === 1 };
  }

  /** Ghi nhận eventId của nguồn. @returns false nếu sự kiện này đã từng được xử lý (kể cả trước khi khởi động lại). */
  markEventProcessed(source: string, eventId: string, questionInstanceId: string, now: number): boolean {
    if (!this.commentIngestCacheReady) this.primeCommentIngestCache(now);
    const key = `${source}\u0000${eventId}`;
    const batch = this.pendingCommentBatch;
    if (batch) {
      if (batch.events.has(key) || this.processedEventIds.has(key) || this.pendingAsyncEventIds.has(key)) return false;
      batch.events.add(key);
      batch.newEvents.push([source, eventId, questionInstanceId, Math.floor(now)]);
      return true;
    }
    if (this.processedEventIds.has(key) || this.pendingAsyncEventIds.has(key)) return false;
    const inserted = this.stmt.eventMark.run(source, eventId, questionInstanceId, Math.floor(now)).changes === 1;
    if (inserted) this.rememberProcessedEvent(key, Math.floor(now));
    return inserted;
  }

  /** Dọn sự kiện cũ (mặc định giữ 7 ngày). */
  pruneProcessedEvents(beforeMs: number): number {
    const before = Math.floor(beforeMs);
    const deleted = this.raw.prepare('DELETE FROM processed_events WHERE received_at_ms < ?').run(before).changes;
    for (const [key, receivedAtMs] of this.processedEventIds) {
      if (receivedAtMs < before) this.processedEventIds.delete(key);
    }
    return deleted;
  }

  /** Ghi rồi đọc lại một dòng settings để chứng minh DB ghi được (Connection Test bước 2). */
  probeWrite(now: number): boolean {
    const key = '__probe__';
    this.raw
      .prepare('INSERT INTO settings (key, value_json, updated_at_ms) VALUES (?, ?, ?) ON CONFLICT (key) DO UPDATE SET value_json = excluded.value_json, updated_at_ms = excluded.updated_at_ms')
      .run(key, JSON.stringify(now), now);
    const r = this.raw.prepare('SELECT value_json AS v FROM settings WHERE key = ?').get(key) as { v: string } | undefined;
    return r?.v === JSON.stringify(now);
  }

  answersForRound(roundId: string): StoredAnswer[] {
    const rows = this.raw
      .prepare(
        'SELECT question_instance_id AS questionInstanceId, player_id AS playerId, option_id AS option, received_at_ms AS receivedAtMs FROM answers WHERE round_id = ? ORDER BY received_at_ms',
      )
      .all(roundId) as StoredAnswer[];
    const keys = new Set(rows.map((row) => `${row.questionInstanceId}\u0000${row.playerId}`));
    for (const payload of this.pendingAsyncCommentBatches.values())
      for (const row of commentWriteRows(payload, 'answers')) {
        const key = `${row[0]}\u0000${row[2]}`;
        if (row[1] === roundId && !keys.has(key)) {
          keys.add(key);
          rows.push({ questionInstanceId: String(row[0]), playerId: String(row[2]), option: String(row[3]) as OptionId, receivedAtMs: Number(row[4]) });
        }
      }
    return rows.sort((a, b) => a.receivedAtMs - b.receivedAtMs);
  }

  /** Mẫu độ trễ theo câu, newest-first, một thời điểm trả lời đúng đầu tiên cho mỗi câu đã đóng. */
  recentCorrectAnswerElapsedMs(sessionId: string, limit = 5): number[] {
    const rows = this.raw.prepare(
      `WITH recent_questions AS (
         SELECT rq.id, rq.opened_at_ms AS openedAtMs, rq.correct_option_id AS correctOptionId,
                r.round_number AS roundNumber, rq.position
         FROM round_questions rq
         JOIN rounds r ON r.id = rq.round_id
         WHERE r.session_id = ? AND rq.status = 'CLOSED' AND rq.voided_at_ms IS NULL
           AND rq.opened_at_ms IS NOT NULL
           AND EXISTS (
             SELECT 1 FROM answers a
             WHERE a.question_instance_id = rq.id AND a.option_id = rq.correct_option_id
           )
         ORDER BY r.round_number DESC, rq.position DESC
         LIMIT ?
       )
       SELECT openedAtMs,
              (SELECT MIN(a.received_at_ms) FROM answers a
               WHERE a.question_instance_id = recent_questions.id
                 AND a.option_id = recent_questions.correctOptionId) AS firstCorrectAtMs
       FROM recent_questions
       ORDER BY roundNumber DESC, position DESC`,
    ).all(sessionId, Math.max(1, Math.floor(limit))) as { openedAtMs: number; firstCorrectAtMs: number }[];
    return rows.map((row) => Math.max(0, row.firstCorrectAtMs - row.openedAtMs));
  }

  /** Mẫu vừa chốt của một câu; dùng để cập nhật cache mà không quét lại toàn phiên. */
  correctAnswerElapsedMsForQuestion(questionInstanceId: string): number | null {
    const row = this.raw.prepare(
      `SELECT rq.opened_at_ms AS openedAtMs, MIN(a.received_at_ms) AS firstCorrectAtMs
       FROM round_questions rq
       LEFT JOIN answers a ON a.question_instance_id = rq.id AND a.option_id = rq.correct_option_id
       WHERE rq.id = ? AND rq.status = 'CLOSED' AND rq.voided_at_ms IS NULL AND rq.opened_at_ms IS NOT NULL
       GROUP BY rq.id`,
    ).get(questionInstanceId) as { openedAtMs: number; firstCorrectAtMs: number | null } | undefined;
    return row?.firstCorrectAtMs == null
      ? null
      : Math.max(0, row.firstCorrectAtMs - row.openedAtMs);
  }

  /** Đáp án có thứ tự ID chấp nhận, chỉ dùng trong server để lập bảng đúng nhanh nhất. */
  rankingAnswersForQuestion(roundId: string, questionInstanceId: string) {
    return this.raw.prepare(
      `SELECT a.id AS answerId, a.question_instance_id AS questionInstanceId, a.player_id AS playerId,
              a.option_id AS option, a.received_at_ms AS receivedAtMs, p.display_name AS displayName
       FROM answers a JOIN players p ON p.id = a.player_id
       WHERE a.round_id = ? AND a.question_instance_id = ? ORDER BY a.id`,
    ).all(roundId, questionInstanceId) as {
      answerId: number; questionInstanceId: string; playerId: string; option: OptionId;
      receivedAtMs: number; displayName: string;
    }[];
  }

  /** Người tham gia theo câu, phục vụ hạng chặng kể cả người chỉ nhận 0 điểm. */
  rankingAnswersForRound(roundId: string) {
    return this.raw.prepare(
      `SELECT a.id AS answerId, a.question_instance_id AS questionInstanceId, a.player_id AS playerId,
              a.option_id AS option, a.received_at_ms AS receivedAtMs, p.display_name AS displayName
       FROM answers a JOIN players p ON p.id = a.player_id
       WHERE a.round_id = ? ORDER BY a.id`,
    ).all(roundId) as {
      answerId: number; questionInstanceId: string; playerId: string; option: OptionId;
      receivedAtMs: number; displayName: string;
    }[];
  }

  /** Dữ liệu hợp lệ đã nhận, kèm tên gốc nội bộ để runtime lọc trước khi snapshot/public. */
  achievementAnswersForRound(roundId: string) {
    return this.raw.prepare(
      `SELECT a.id AS answerId, a.question_instance_id AS questionInstanceId, a.player_id AS playerId,
              a.option_id AS optionId, p.display_name AS displayName
       FROM answers a JOIN players p ON p.id = a.player_id
       WHERE a.round_id = ? ORDER BY a.id`,
    ).all(roundId) as {
      answerId: number; questionInstanceId: string; playerId: string; optionId: OptionId; displayName: string;
    }[];
  }

  scoringRowsForQuestion(roundId: string, questionInstanceId: string, correctOptionId: OptionId): QuestionScoringRow[] {
    const rows = this.stmt.questionScoringRows.all(roundId, questionInstanceId, correctOptionId) as QuestionScoringRow[];
    const keys = new Set(rows.map((row) => row.playerId));
    const asyncParticipants = new Map<string, { score: number; correctCount: number; streak: number }>();
    for (const payload of this.pendingAsyncCommentBatches.values())
      for (const row of commentWriteRows(payload, 'round_players'))
        if (row[0] === roundId)
          asyncParticipants.set(String(row[1]), { score: 0, correctCount: 0, streak: 0 });
    for (const payload of this.pendingAsyncCommentBatches.values())
      for (const row of commentWriteRows(payload, 'answers')) {
        if (row[0] !== questionInstanceId || row[1] !== roundId || row[3] !== correctOptionId) continue;
        const playerId = String(row[2]);
        if (keys.has(playerId)) continue;
        const totals = asyncParticipants.get(playerId);
        if (!totals) continue;
        keys.add(playerId);
        rows.push({ questionInstanceId, playerId, option: correctOptionId, receivedAtMs: Number(row[4]), ...totals });
      }
    return rows.sort((a, b) => a.receivedAtMs - b.receivedAtMs);
  }

  optionCounts(questionInstanceId: string): Record<OptionId, number> {
    const out: Record<OptionId, number> = { A: 0, B: 0, C: 0, D: 0 };
    const rows = this.raw
      .prepare('SELECT option_id AS o, COUNT(*) AS n FROM answers WHERE question_instance_id = ? GROUP BY option_id')
      .all(questionInstanceId) as { o: OptionId; n: number }[];
    for (const r of rows) out[r.o] = r.n;
    const pending = [...this.pendingAsyncCommentBatches.values()];
    if (!pending.length) return out;
    const persistedPlayers = new Set((this.raw.prepare('SELECT player_id AS p FROM answers WHERE question_instance_id = ?').all(questionInstanceId) as { p: string }[]).map((row) => row.p));
    for (const payload of pending)
      for (const row of commentWriteRows(payload, 'answers'))
        if (row[0] === questionInstanceId && !persistedPlayers.has(String(row[2]))) {
          persistedPlayers.add(String(row[2]));
          out[String(row[3]) as OptionId] += 1;
        }
    return out;
  }

  participantCount(roundId: string): number {
    if (!this.pendingAsyncCommentBatches.size)
      return (this.raw.prepare('SELECT COUNT(*) AS n FROM round_players WHERE round_id = ?').get(roundId) as { n: number }).n;
    const ids = new Set((this.raw.prepare('SELECT player_id AS p FROM round_players WHERE round_id = ?').all(roundId) as { p: string }[]).map((row) => row.p));
    for (const payload of this.pendingAsyncCommentBatches.values())
      for (const row of commentWriteRows(payload, 'round_players'))
        if (row[0] === roundId) ids.add(String(row[1]));
    return ids.size;
  }

  // --- Sổ cái điểm -----------------------------------------------------------

  /** Ghi các dòng sổ cái còn thiếu (idempotent nhờ UNIQUE). @returns số dòng mới. */
  insertLedger(roundId: string, entries: (Omit<LedgerEntry, 'reason'> & { reason: string })[], now: number): number {
    if (this.usesCommentPersistenceWorker || this.stagedWorkerPayload) {
      this.enqueueWorkerPayload({ score_events: entries.map((entry) => [
        roundId, entry.questionInstanceId, entry.playerId, entry.reason, entry.points, now,
      ]) });
      return entries.length;
    }
    let n = 0;
    let i = 0;
    for (; i + SCORE_WRITE_BATCH_SIZE <= entries.length; i += SCORE_WRITE_BATCH_SIZE) {
      const values = entries.slice(i, i + SCORE_WRITE_BATCH_SIZE).flatMap((entry) => [
        roundId, entry.questionInstanceId, entry.playerId, entry.reason, entry.points, now,
      ]);
      n += this.stmt.ledgerInsertBatch.run(...values).changes;
    }
    for (; i < entries.length; i += 1) {
      const entry = entries[i]!;
      n += this.stmt.ledgerInsert.run(roundId, entry.questionInstanceId, entry.playerId, entry.reason, entry.points, now).changes;
    }
    return n;
  }

  /** Bút toán đảo cho câu bị void sau reveal — không sửa/xoá dòng cũ. @returns số bút toán mới. */
  insertVoidReversals(roundId: string, questionInstanceId: string, now: number): number {
    const rows = this.raw
      .prepare(
        `SELECT player_id AS playerId, score_reason AS reason, points FROM score_events
         WHERE round_id = ? AND question_instance_id = ? AND score_reason NOT LIKE 'VOID_REVERSAL:%'`,
      )
      .all(roundId, questionInstanceId) as { playerId: string; reason: string; points: number }[];
    let n = 0;
    for (const r of rows)
      n += this.stmt.ledgerInsert.run(roundId, questionInstanceId, r.playerId, `VOID_REVERSAL:${r.reason}`, -r.points, now)
        .changes;
    return n;
  }

  ledgerTotals(roundId: string): Map<string, number> {
    const rows = this.raw
      .prepare('SELECT player_id AS p, SUM(points) AS s FROM score_events WHERE round_id = ? GROUP BY player_id')
      .all(roundId) as { p: string; s: number }[];
    return new Map(rows.map((r) => [r.p, r.s]));
  }

  ledgerRows(roundId: string) {
    return this.raw
      .prepare(
        `SELECT question_instance_id AS questionInstanceId, player_id AS playerId, score_reason AS reason, points
         FROM score_events WHERE round_id = ? ORDER BY id`,
      )
      .all(roundId) as { questionInstanceId: string; playerId: string; reason: string; points: number }[];
  }

  /** Lấy snapshot mới nhất; public runtime tự thay playerId bằng opaque ID. */
  latestRankingSnapshot(
    roundId: string,
    scope: RankingScope,
    scopeId: string,
    achievementId: string,
  ): RankingSnapshot | null {
    const row = this.raw.prepare(
      `SELECT round_id AS roundId, scope, scope_id AS scopeId, achievement_id AS achievementId,
              revision, entries_json AS entriesJson, finalized_at_ms AS finalizedAtMs
       FROM ranking_snapshots
       WHERE round_id = ? AND scope = ? AND scope_id = ? AND achievement_id = ?
       ORDER BY revision DESC LIMIT 1`,
    ).get(roundId, scope, scopeId, achievementId) as {
      roundId: string; scope: RankingScope; scopeId: string; achievementId: string;
      revision: number; entriesJson: string; finalizedAtMs: number;
    } | undefined;
    if (!row) return null;
    return { ...row, ...(JSON.parse(row.entriesJson) as RankingSnapshotEntries) };
  }

  /** Các scope đã chốt, mỗi scope chỉ trả revision mới nhất. */
  rankingSnapshotsForRound(roundId: string, scope: RankingScope, achievementId: string): RankingSnapshot[] {
    const rows = this.raw.prepare(
      `SELECT r.round_id AS roundId, r.scope, r.scope_id AS scopeId, r.achievement_id AS achievementId,
              r.revision, r.entries_json AS entriesJson, r.finalized_at_ms AS finalizedAtMs
       FROM ranking_snapshots r
       WHERE r.round_id = ? AND r.scope = ? AND r.achievement_id = ?
         AND r.revision = (
           SELECT MAX(latest.revision) FROM ranking_snapshots latest
           WHERE latest.round_id = r.round_id AND latest.scope = r.scope
             AND latest.scope_id = r.scope_id AND latest.achievement_id = r.achievement_id
         )
       ORDER BY r.scope_id`,
    ).all(roundId, scope, achievementId) as {
      roundId: string; scope: RankingScope; scopeId: string; achievementId: string;
      revision: number; entriesJson: string; finalizedAtMs: number;
    }[];
    return rows.map((row) => ({ ...row, ...(JSON.parse(row.entriesJson) as RankingSnapshotEntries) }));
  }

  /**
   * Ghi bất biến theo revision. Gọi lại sau recovery với cùng metric/entries là no-op;
   * void/regrade chỉ tăng revision khi nội dung thực sự đổi.
   */
  saveRankingSnapshot(input: Omit<RankingSnapshot, 'revision'>, cachedLatest?: RankingSnapshot | null): RankingSnapshot {
    const latest = cachedLatest === undefined
      ? this.latestRankingSnapshot(input.roundId, input.scope, input.scopeId, input.achievementId)
      : cachedLatest;
    const payload: RankingSnapshotEntries = {
      metricKey: input.metricKey,
      entries: input.entries,
      totalQualified: input.totalQualified,
      tiedOverflowCount: input.tiedOverflowCount,
      ...(input.aggregateCount === undefined ? {} : { aggregateCount: input.aggregateCount }),
      ...(input.awardPlayerIds === undefined ? {} : { awardPlayerIds: [...new Set(input.awardPlayerIds)].sort() }),
      ...(input.awardGroups === undefined ? {} : { awardGroups: input.awardGroups.map((group) => ({
        rank: group.rank,
        metricValue: group.metricValue,
        tied: group.tied,
        playerIds: [...new Set(group.playerIds)].sort(),
      })) }),
    };
    if (latest) {
      const base = (snapshot: RankingSnapshotEntries) => ({
        metricKey: snapshot.metricKey,
        entries: snapshot.entries,
        totalQualified: snapshot.totalQualified,
        tiedOverflowCount: snapshot.tiedOverflowCount,
        ...(snapshot.aggregateCount === undefined ? {} : { aggregateCount: snapshot.aggregateCount }),
      });
      const latestAwardIds = latest.awardGroups
        ? latest.awardGroups.flatMap((group) => group.playerIds).sort()
        : latest.awardPlayerIds;
      const payloadAwardIds = payload.awardGroups
        ? payload.awardGroups.flatMap((group) => group.playerIds).sort()
        : payload.awardPlayerIds;
      const sameAwards = latest.awardGroups
        ? JSON.stringify(latest.awardGroups) === JSON.stringify(payload.awardGroups)
        : JSON.stringify(latestAwardIds) === JSON.stringify(payloadAwardIds);
      if (JSON.stringify(base(latest)) === JSON.stringify(base(payload)) && sameAwards) return latest;
    }

    const revision = (latest?.revision ?? 0) + 1;
    this.writeOrQueue(
      `INSERT INTO ranking_snapshots
         (round_id, scope, scope_id, achievement_id, revision, entries_json, finalized_at_ms)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (round_id, achievement_id, scope_id, revision) DO NOTHING`,
      [input.roundId, input.scope, input.scopeId, input.achievementId, revision, JSON.stringify(payload), input.finalizedAtMs],
    );
    return {
      roundId: input.roundId,
      scope: input.scope,
      scopeId: input.scopeId,
      achievementId: input.achievementId,
      revision,
      finalizedAtMs: input.finalizedAtMs,
      ...payload,
    };
  }

  /** Lưu danh hiệu cùng bảng idempotent theo round/achievement/scope/player trong một transaction. */
  saveAchievementSnapshot(
    input: Omit<RankingSnapshot, 'revision'>,
    awardEntries: readonly RankedEntry[] = input.entries,
    cachedLatest?: RankingSnapshot | null,
  ): RankingSnapshot {
    return this.transaction(() => {
      const groupsByRankAndMetric = new Map<string, {
        rank: number; metricValue: number; tied: boolean; playerIds: string[];
      }>();
      for (const entry of awardEntries) {
        const key = `${entry.rank}\u0000${entry.metricValue}`;
        const group = groupsByRankAndMetric.get(key) ?? {
          rank: entry.rank, metricValue: entry.metricValue, tied: entry.tied, playerIds: [],
        };
        group.tied ||= entry.tied;
        group.playerIds.push(entry.playerId);
        groupsByRankAndMetric.set(key, group);
      }
      const awardGroups = [...groupsByRankAndMetric.values()]
        .sort((a, b) => a.rank - b.rank || b.metricValue - a.metricValue)
        .map((group) => ({ ...group, playerIds: [...new Set(group.playerIds)].sort() }));
      const saved = this.saveRankingSnapshot({ ...input, awardGroups }, cachedLatest);
      // Keep full tie membership compactly in entries_json while the table
      // remains a bounded projection of the visible Top N rows.
      const uniqueAwardEntries = [...new Map(input.entries.map((entry) => [entry.playerId, entry])).values()];
      for (const entry of uniqueAwardEntries) {
        this.writeOrQueue(
          `INSERT INTO achievement_awards
             (round_id, scope, scope_id, achievement_id, player_id, revision, metric_key, metric_value, rank, tied, updated_at_ms)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT (round_id, achievement_id, scope_id, player_id) DO UPDATE SET
             scope = excluded.scope, revision = excluded.revision, metric_key = excluded.metric_key,
             metric_value = excluded.metric_value, rank = excluded.rank, tied = excluded.tied,
             updated_at_ms = excluded.updated_at_ms`,
          [input.roundId, input.scope, input.scopeId, input.achievementId, entry.playerId,
            saved.revision, input.metricKey, entry.metricValue, entry.rank, entry.tied ? 1 : 0, input.finalizedAtMs],
        );
      }
      this.writeOrQueue(
        `DELETE FROM achievement_awards
         WHERE round_id = ? AND scope = ? AND scope_id = ? AND achievement_id = ? AND revision <> ?`,
        [input.roundId, input.scope, input.scopeId, input.achievementId, saved.revision],
      );
      return saved;
    });
  }

  /** Projection hiện hành; ranking_snapshots vẫn giữ lịch sử revision để kiểm tra/recovery. */
  currentAchievementAwards(roundId: string, scope: RankingScope, scopeId: string, achievementId: string) {
    const snapshot = this.latestRankingSnapshot(roundId, scope, scopeId, achievementId);
    if (snapshot?.awardGroups !== undefined) {
      return snapshot.awardGroups.flatMap((group) => group.playerIds.map((playerId) => ({
        playerId,
        revision: snapshot.revision,
        metricKey: snapshot.metricKey,
        metricValue: group.metricValue,
        rank: group.rank,
        tied: group.tied ? 1 : 0,
        updatedAtMs: snapshot.finalizedAtMs,
      }))).sort((a, b) => a.rank - b.rank || (a.playerId < b.playerId ? -1 : a.playerId > b.playerId ? 1 : 0));
    }
    return this.raw.prepare(
      `SELECT player_id AS playerId, revision, metric_key AS metricKey, metric_value AS metricValue,
              rank, tied, updated_at_ms AS updatedAtMs
       FROM achievement_awards
       WHERE round_id = ? AND scope = ? AND scope_id = ? AND achievement_id = ?
       ORDER BY rank, player_id COLLATE BINARY`,
    ).all(roundId, scope, scopeId, achievementId) as {
      playerId: string; revision: number; metricKey: string; metricValue: number;
      rank: number; tied: number; updatedAtMs: number;
    }[];
  }

  saveRoundPlayers(roundId: string, totals: Iterable<PlayerTotals>, now: number) {
    const entries = [...totals];
    if (this.usesCommentPersistenceWorker || this.stagedWorkerPayload) {
      this.enqueueWorkerPayload({ round_player_scores: entries.map((total) => [
        roundId, total.playerId, total.score, total.correctCount, total.streak,
      ]) });
      return;
    }
    let i = 0;
    for (; i + SCORE_WRITE_BATCH_SIZE <= entries.length; i += SCORE_WRITE_BATCH_SIZE) {
      const values = entries.slice(i, i + SCORE_WRITE_BATCH_SIZE).flatMap((total) => [
        roundId, total.playerId, total.score, total.correctCount, total.streak, now,
      ]);
      this.stmt.roundPlayerUpsertBatch.run(...values);
    }
    for (; i < entries.length; i += 1) {
      const total = entries[i]!;
      this.stmt.roundPlayerUpsert.run(roundId, total.playerId, total.score, total.correctCount, total.streak, now);
    }
  }

  standings(roundId: string): { playerId: string; displayName: string; score: number; correctCount: number }[] {
    return this.raw
      .prepare(
        `SELECT rp.player_id AS playerId, p.display_name AS displayName, rp.score AS score, rp.correct_count AS correctCount
         FROM round_players rp JOIN players p ON p.id = rp.player_id WHERE rp.round_id = ?`,
      )
      .all(roundId) as any[];
  }

  rankedStandings(roundId: string): { playerId: string; displayName: string; score: number; correctCount: number; streak: number }[] {
    return this.raw
      .prepare(
        `SELECT rp.player_id AS playerId, p.display_name AS displayName, rp.score AS score, rp.correct_count AS correctCount, rp.streak AS streak
         FROM round_players rp JOIN players p ON p.id = rp.player_id WHERE rp.round_id = ?
         ORDER BY rp.score DESC, rp.correct_count DESC, rp.player_id COLLATE BINARY ASC`,
      )
      .all(roundId) as any[];
  }

  saveLeaderboardSnapshot(s: {
    roundId: string;
    questionInstanceId: string | null;
    kind: 'AFTER_QUESTION' | 'AFTER_VOID' | 'FINAL';
    entries: LeaderboardEntry[];
    participantCount: number;
    now: number;
  }) {
    const entriesJson = JSON.stringify(s.entries);
    this.writeOrQueue(
      `INSERT INTO leaderboard_snapshots (round_id, question_instance_id, kind, entries_json, participant_count, created_at_ms)
       SELECT ?, ?, ?, ?, ?, ?
       WHERE NOT EXISTS (
         SELECT 1 FROM leaderboard_snapshots
         WHERE round_id = ? AND question_instance_id IS ? AND kind = ? AND entries_json = ?
           AND participant_count = ? AND created_at_ms = ?
       )`,
      [s.roundId, s.questionInstanceId, s.kind, entriesJson, s.participantCount, s.now,
        s.roundId, s.questionInstanceId, s.kind, entriesJson, s.participantCount, s.now],
    );
  }

  /** Bảng xếp hạng sau từng câu (theo thứ tự ghi) — để tính chuỗi Top 1. */
  leaderboardHistory(roundId: string): { questionInstanceId: string | null; entries: LeaderboardEntry[] }[] {
    const rows = this.raw
      .prepare(
        "SELECT question_instance_id AS q, entries_json AS e FROM leaderboard_snapshots WHERE round_id = ? AND kind IN ('AFTER_QUESTION', 'AFTER_VOID') ORDER BY id",
      )
      .all(roundId) as { q: string | null; e: string }[];
    return rows.map((r) => ({ questionInstanceId: r.q, entries: JSON.parse(r.e) as LeaderboardEntry[] }));
  }

  // --- Snapshot / kiểm toán / outbox ----------------------------------------

  saveGameSnapshot(engine: EngineState, scene: string, remainingMs: number | null, now: number) {
    this.writeOrQueue(
      `INSERT INTO game_snapshots (session_id, state_version, state, scene, remaining_ms, engine_json, created_at_ms)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (session_id, state_version) DO UPDATE SET engine_json = excluded.engine_json,
         state = excluded.state, remaining_ms = excluded.remaining_ms`,
      [engine.sessionId, engine.stateVersion, engine.state, scene, remainingMs, JSON.stringify(engine), now],
    );
    this.writeOrQueue('UPDATE live_sessions SET state_version = ?, last_heartbeat_ms = ? WHERE id = ?',
      [engine.stateVersion, now, engine.sessionId]);
  }
  latestGameSnapshot(sessionId: string): EngineState | null {
    const r = this.raw
      .prepare('SELECT engine_json FROM game_snapshots WHERE session_id = ? ORDER BY state_version DESC LIMIT 1')
      .get(sessionId) as { engine_json: string } | undefined;
    return r ? (JSON.parse(r.engine_json) as EngineState) : null;
  }

  findAction(commandId: string): { resultJson: string } | null {
    const pendingResult = this.pendingActionResults.get(commandId);
    if (pendingResult !== undefined) return { resultJson: pendingResult };
    const r = this.raw.prepare('SELECT result_json AS resultJson FROM operator_actions WHERE id = ?').get(commandId);
    return (r as { resultJson: string } | undefined) ?? null;
  }

  recordAction(a: {
    commandId: string;
    sessionId: string;
    operatorId: string;
    commandType: string;
    reason: string | null;
    expectedStateVersion: number;
    resultStateVersion: number;
    accepted: boolean;
    resultJson: string;
    requestedAtMs: number;
    now: number;
  }) {
    if (this.usesCommentPersistenceWorker || this.stagedWorkerPayload) {
      const previous = this.pendingActionResults.get(a.commandId);
      this.pendingActionResults.set(a.commandId, a.resultJson);
      const rollback = () => {
        if (previous === undefined) this.pendingActionResults.delete(a.commandId);
        else this.pendingActionResults.set(a.commandId, previous);
      };
      if (this.stagedWorkerPayload) this.stagedWorkerRollbackCallbacks.push(rollback);
      this.writeOrQueue(
        `INSERT INTO operator_actions (id, session_id, operator_id, command_type, reason, expected_state_version,
           result_state_version, accepted, result_json, requested_at_ms, created_at_ms)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (id) DO NOTHING`,
        [a.commandId, a.sessionId, a.operatorId, a.commandType, a.reason, a.expectedStateVersion,
          a.resultStateVersion, a.accepted ? 1 : 0, a.resultJson, Math.floor(a.requestedAtMs), a.now],
        () => {
          if (this.pendingActionResults.get(a.commandId) === a.resultJson) this.pendingActionResults.delete(a.commandId);
        },
      );
      return;
    }
    this.raw
      .prepare(
        `INSERT INTO operator_actions (id, session_id, operator_id, command_type, reason, expected_state_version,
           result_state_version, accepted, result_json, requested_at_ms, created_at_ms)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        a.commandId,
        a.sessionId,
        a.operatorId,
        a.commandType,
        a.reason,
        a.expectedStateVersion,
        a.resultStateVersion,
        a.accepted ? 1 : 0,
        a.resultJson,
        Math.floor(a.requestedAtMs),
        a.now,
      );
  }

  addOutbox(sessionId: string, stateVersion: number, type: string, payload: unknown, now: number) {
    if (this.usesCommentPersistenceWorker || this.stagedWorkerPayload) {
      const payloadJson = JSON.stringify(payload);
      const key = JSON.stringify([sessionId, stateVersion, type, payloadJson, now]);
      if (this.pendingOutboxKeys.has(key)) return;
      const id = this.nextPendingOutboxId--;
      this.pendingOutbox.set(id, { sessionId, stateVersion, type, payload, payloadJson, createdAtMs: now, publishedAtMs: null });
      this.pendingOutboxKeys.set(key, id);
      if (this.stagedWorkerPayload) this.stagedWorkerRollbackCallbacks.push(() => {
        this.pendingOutbox.delete(id);
        this.pendingOutboxKeys.delete(key);
      });
      this.writeOrQueue(
        `INSERT INTO outbox_events (session_id, state_version, type, payload_json, created_at_ms)
         SELECT ?, ?, ?, ?, ?
         WHERE NOT EXISTS (
           SELECT 1 FROM outbox_events
           WHERE session_id = ? AND state_version = ? AND type = ? AND payload_json = ? AND created_at_ms = ?
         )`,
        [sessionId, stateVersion, type, payloadJson, now, sessionId, stateVersion, type, payloadJson, now],
      );
      return;
    }
    this.raw
      .prepare('INSERT INTO outbox_events (session_id, state_version, type, payload_json, created_at_ms) VALUES (?, ?, ?, ?, ?)')
      .run(sessionId, stateVersion, type, JSON.stringify(payload), now);
  }

  takeUnpublished(sessionId: string): { id: number; stateVersion: number; type: string; payload: unknown }[] {
    const rows = this.raw
      .prepare(
        'SELECT id, state_version AS stateVersion, type, payload_json AS p, created_at_ms AS createdAtMs FROM outbox_events WHERE session_id = ? AND published_at_ms IS NULL ORDER BY id',
      )
      .all(sessionId) as any[];
    const persisted = rows
      .filter((row) => !this.pendingOutboxKeys.has(JSON.stringify([sessionId, row.stateVersion, row.type, row.p, row.createdAtMs])))
      .map((r) => ({ id: r.id, stateVersion: r.stateVersion, type: r.type, payload: JSON.parse(r.p) }));
    if (process.env.QUIZ_BENCH_PROFILE_STEPS === '1')
      console.log(`[bench-outbox] sessionRows=${rows.length} pendingRows=${this.pendingOutbox.size} pendingKeys=${this.pendingOutboxKeys.size}`);
    if (this.commentPersistenceMode !== 'worker') return persisted;
    const pending = [...this.pendingOutbox.entries()]
      .filter(([, row]) => row.sessionId === sessionId && row.publishedAtMs === null)
      .map(([id, row]) => ({ id, stateVersion: row.stateVersion, type: row.type, payload: row.payload }));
    const all = [...persisted, ...pending];
    all.sort((a, b) => a.stateVersion - b.stateVersion || (a.id < 0 && b.id < 0 ? b.id - a.id : a.id - b.id));
    return all;
  }

  markPublished(ids: number[], now: number) {
    if (this.usesCommentPersistenceWorker || this.stagedWorkerPayload || ids.some((id) => id < 0 && this.pendingOutbox.has(id))) {
      for (const id of ids) {
        if (id < 0) {
          const pending = this.pendingOutbox.get(id);
          if (!pending) continue;
          pending.publishedAtMs = now;
          const key = JSON.stringify([pending.sessionId, pending.stateVersion, pending.type, pending.payloadJson, pending.createdAtMs]);
          this.writeOrQueue(
            `UPDATE outbox_events SET published_at_ms = ?
             WHERE session_id = ? AND state_version = ? AND type = ? AND payload_json = ? AND created_at_ms = ?
               AND published_at_ms IS NULL`,
            [now, pending.sessionId, pending.stateVersion, pending.type, pending.payloadJson, pending.createdAtMs],
            () => {
              this.pendingOutbox.delete(id);
              this.pendingOutboxKeys.delete(key);
            },
          );
        } else this.writeOrQueue('UPDATE outbox_events SET published_at_ms = ? WHERE id = ?', [now, id]);
      }
      return;
    }
    const st = this.raw.prepare('UPDATE outbox_events SET published_at_ms = ? WHERE id = ?');
    for (const id of ids) st.run(now, id);
  }

  recordConnectionEvent(sessionId: string | null, source: string, status: string, detail: string | null, now: number) {
    this.raw
      .prepare('INSERT INTO connection_events (session_id, source, status, detail, created_at_ms) VALUES (?, ?, ?, ?, ?)')
      .run(sessionId, source, status, detail, now);
  }

  history(sessionId: string) {
    const roundsRows = this.raw
      .prepare(
        `SELECT id, round_number AS roundNumber, seed, question_count AS questionCount, status,
                started_at_ms AS startedAtMs, ended_at_ms AS endedAtMs FROM rounds WHERE session_id = ? ORDER BY round_number`,
      )
      .all(sessionId) as any[];
    const finals = this.raw.prepare(
      "SELECT entries_json AS e, participant_count AS n FROM leaderboard_snapshots WHERE round_id = ? AND kind = 'FINAL' ORDER BY id DESC LIMIT 1",
    );
    const actions = this.raw
      .prepare(
        `SELECT id AS commandId, operator_id AS operatorId, command_type AS commandType, reason, accepted,
                expected_state_version AS expectedStateVersion, result_state_version AS resultStateVersion,
                created_at_ms AS createdAtMs FROM operator_actions WHERE session_id = ? ORDER BY created_at_ms, rowid`,
      )
      .all(sessionId) as any[];
    return {
      rounds: roundsRows.map((r) => {
        const f = finals.get(r.id) as { e: string; n: number } | undefined;
        return { ...r, finalTop10: f ? (JSON.parse(f.e) as LeaderboardEntry[]) : null, participantCount: f?.n ?? null };
      }),
      actions: actions.map((a) => ({ ...a, accepted: !!a.accepted })),
    };
  }
}
