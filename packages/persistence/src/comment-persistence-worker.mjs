import { parentPort, workerData } from 'node:worker_threads';
import { statSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import Database from 'better-sqlite3';

if (!parentPort) throw new Error('Comment persistence worker requires a parent port.');

const db = new Database(workerData.path);
// Keep each multi-row INSERT below SQLite's default variable limit (4k * 7).
const SQLITE_WRITE_CHUNK_ROWS = 2_000;
const WAL_PASSIVE_THRESHOLD_BYTES = 128 * 1024;
const WAL_TRUNCATE_PHYSICAL_THRESHOLD_BYTES = 256 * 1024;
const WAL_EMERGENCY_PASSIVE_BYTES = 8 * 1024 * 1024;
const WAL_PASSIVE_IDLE_MS = 5_000;
const WORKER_BUSY_WINDOW_MS = 1_000;
const minimalBenchLogs = process.env.QUIZ_BENCH_LOG_MODE === 'minimal';
let passiveCheckpointTimer = null;
const traceCheckpoints = workerData.traceCheckpoints === true;
const traceWalPayloads = workerData.traceWalPayloads === true;
const diagnosticActivity = workerData.diagnosticActivity === true;
let checkpointSafeWindow = workerData.checkpointSafeWindow === true;
let lastQuestionInstanceId = null;
let activeAckSeq = null;
let halted = false;
const walPageBytes = Number(db.pragma('page_size', { simple: true }));
const checkpointSamples = [];
let workerBusyProfileOriginMs = null;
let nextWorkerBusyWindowIndex = 0;
const workerBusyWindows = new Map();

function recordCheckpointSample(mode, durationMs, walBytesBefore, walBytesAfter) {
  checkpointSamples.push({ mode, durationMs, walBytesBefore, walBytesAfter });
}

function checkpointSummary() {
  const byMode = {};
  for (const mode of new Set(checkpointSamples.map((sample) => sample.mode))) {
    const durations = checkpointSamples.filter((sample) => sample.mode === mode)
      .map((sample) => sample.durationMs).sort((left, right) => left - right);
    byMode[mode] = {
      count: durations.length,
      p99Ms: durations[Math.min(durations.length - 1, Math.ceil(durations.length * 0.99) - 1)] ?? 0,
      maxMs: durations.at(-1) ?? 0,
    };
  }
  return {
    count: checkpointSamples.length,
    walPhysicalMaxBytes: checkpointSamples.reduce(
      (max, sample) => Math.max(max, sample.walBytesBefore, sample.walBytesAfter), 0,
    ),
    byMode,
  };
}

function monotonicMs() {
  return Number(process.hrtime.bigint()) / 1_000_000;
}

function recordWorkerTransactionBusy(startedAtMs, endedAtMs, rowsSubmitted) {
  if (workerBusyProfileOriginMs === null) workerBusyProfileOriginMs = startedAtMs;
  const durationMs = endedAtMs - startedAtMs;
  if (durationMs <= 0) return;
  const firstWindowIndex = Math.floor((startedAtMs - workerBusyProfileOriginMs) / WORKER_BUSY_WINDOW_MS);
  const lastWindowIndex = Math.max(firstWindowIndex,
    Math.ceil((endedAtMs - workerBusyProfileOriginMs) / WORKER_BUSY_WINDOW_MS) - 1);
  for (let index = firstWindowIndex; index <= lastWindowIndex; index += 1) {
    const windowStartedAtMs = workerBusyProfileOriginMs + index * WORKER_BUSY_WINDOW_MS;
    const windowEndedAtMs = windowStartedAtMs + WORKER_BUSY_WINDOW_MS;
    const overlapMs = Math.max(0, Math.min(endedAtMs, windowEndedAtMs) - Math.max(startedAtMs, windowStartedAtMs));
    if (overlapMs <= 0) continue;
    const window = workerBusyWindows.get(index) ?? { busyMs: 0, rowsSubmitted: 0 };
    window.busyMs += overlapMs;
    window.rowsSubmitted += rowsSubmitted * overlapMs / durationMs;
    workerBusyWindows.set(index, window);
  }
}

function takeCompletedWorkerBusyWindows(nowMs) {
  if (workerBusyProfileOriginMs === null) return [];
  const completedWindowCount = Math.floor((nowMs - workerBusyProfileOriginMs) / WORKER_BUSY_WINDOW_MS);
  const completed = [];
  while (nextWorkerBusyWindowIndex < completedWindowCount) {
    const window = workerBusyWindows.get(nextWorkerBusyWindowIndex) ?? { busyMs: 0, rowsSubmitted: 0 };
    completed.push({
      durationMs: WORKER_BUSY_WINDOW_MS,
      busyMs: Number(window.busyMs.toFixed(2)),
      rowsSubmitted: Number(window.rowsSubmitted.toFixed(2)),
    });
    workerBusyWindows.delete(nextWorkerBusyWindowIndex);
    nextWorkerBusyWindowIndex += 1;
  }
  return completed;
}

function reportCheckpoint(label, startMs, endMs) {
  if (traceCheckpoints) parentPort.postMessage({ type: 'checkpoint-span', label, startMs, endMs });
}

function reportWorkerActivity(phase, operation) {
  if (diagnosticActivity)
    parentPort.postMessage({ type: 'worker-activity', phase, operation, seq: activeAckSeq, atMs: Date.now() });
}

function withWorkerActivity(operation, run) {
  reportWorkerActivity('start', operation);
  try { return run(); }
  finally { reportWorkerActivity('end', operation); }
}
db.pragma('journal_mode = WAL');
db.pragma('journal_size_limit = 1048576');
db.pragma('synchronous = NORMAL');
db.pragma('foreign_keys = ON');
db.pragma('busy_timeout = 5000');
if (Number.isInteger(workerData.walAutoCheckpointPages) && workerData.walAutoCheckpointPages >= 0)
  db.pragma(`wal_autocheckpoint = ${workerData.walAutoCheckpointPages}`);
if (workerData.profilePragmas && !minimalBenchLogs) {
  console.log(`[sqlite-pragmas] connection=comment-worker journal_mode=${db.pragma('journal_mode', { simple: true })}` +
    ` journal_size_limit=${db.pragma('journal_size_limit', { simple: true })}` +
    ` synchronous=${db.pragma('synchronous', { simple: true })}` +
    ` wal_autocheckpoint=${db.pragma('wal_autocheckpoint', { simple: true })}`);
}

const specs = {
  players: {
    columns: 'id, source, source_user_id, display_name, unique_id, first_seen_at_ms, last_seen_at_ms',
    conflict: 'ON CONFLICT (source, source_user_id) DO NOTHING',
  },
  processed_events: {
    columns: 'source, event_id, question_instance_id, received_at_ms',
    conflict: 'ON CONFLICT (source, event_id) DO NOTHING',
  },
  answers: {
    columns: 'question_instance_id, round_id, player_id, option_id, received_at_ms, source_event_id',
    conflict: 'ON CONFLICT (question_instance_id, player_id) DO NOTHING',
  },
  round_players: {
    columns: 'round_id, player_id, joined_at_ms',
    conflict: 'ON CONFLICT (round_id, player_id) DO NOTHING',
  },
  character_assignments: {
    columns: 'round_id, player_id, character_id, assigned_at_ms',
    conflict: 'ON CONFLICT (round_id, player_id) DO NOTHING',
  },
  audience_states: {
    columns: 'round_id, rotation_id, state_json, updated_at_ms',
    conflict: 'ON CONFLICT (round_id) DO UPDATE SET rotation_id = excluded.rotation_id, state_json = excluded.state_json, updated_at_ms = excluded.updated_at_ms',
  },
  score_events: {
    columns: 'round_id, question_instance_id, player_id, score_reason, points, created_at_ms',
    conflict: 'ON CONFLICT (round_id, question_instance_id, player_id, score_reason) DO NOTHING',
  },
};

const insertCounterReceipt = db.prepare(
  'INSERT INTO live_event_receipts (source, event_id, question_id, received_at_ms) VALUES (?, ?, ?, ?) ON CONFLICT (source, event_id) DO NOTHING',
);
const upsertCounterVote = db.prepare(
  `INSERT INTO counter_votes (question_id, user_id, option_index, event_seq, received_at_ms) VALUES (?, ?, ?, ?, ?)
   ON CONFLICT (question_id, user_id) DO UPDATE SET
     option_index = excluded.option_index,
     event_seq = excluded.event_seq,
     received_at_ms = excluded.received_at_ms
   WHERE excluded.event_seq > counter_votes.event_seq`,
);

function statementLabel(table, rows) {
  const sql = table === 'touches' ? 'UPDATE players FROM updates'
    : table === 'round_player_scores' ? 'UPDATE round_players FROM updates'
      : table === 'heartbeats' ? 'UPDATE live_sessions'
        : table === 'database_ops' ? 'database_ops statements'
          : `INSERT INTO ${table}`;
  return `${sql} (${rows.length} rows)`;
}

const applyRows = ({ table, rows }) => withWorkerActivity(statementLabel(table, rows), () => applyRowsBody({ table, rows }));

const applyRowsBody = ({ table, rows }) => {
  if (rows.length > SQLITE_WRITE_CHUNK_ROWS) {
    for (let offset = 0; offset < rows.length; offset += SQLITE_WRITE_CHUNK_ROWS)
      applyRows({ table, rows: rows.slice(offset, offset + SQLITE_WRITE_CHUNK_ROWS) });
    return;
  }

  if (table === 'database_ops') {
    for (const [sql, paramsJson] of rows) db.prepare(String(sql)).run(...JSON.parse(String(paramsJson)));
    return;
  }

  if (table === 'counter_events') {
    for (const [source, eventId, questionId, userId, optionIndex, eventSeq, receivedAtMs, applyVote] of rows) {
      if (eventId !== null && insertCounterReceipt.run(source, eventId, questionId, receivedAtMs).changes === 0) continue;
      if (Number(applyVote) === 1) upsertCounterVote.run(questionId, userId, optionIndex, eventSeq, receivedAtMs);
    }
    return;
  }

  if (table === 'heartbeats') {
    const latestBySession = new Map();
    for (const [id, atMs] of rows) {
      const timestamp = Math.floor(Number(atMs));
      latestBySession.set(id, Math.max(latestBySession.get(id) ?? 0, timestamp));
    }
    const update = db.prepare('UPDATE live_sessions SET last_heartbeat_ms = MAX(COALESCE(last_heartbeat_ms, 0), ?) WHERE id = ?');
    for (const [id, atMs] of latestBySession) update.run(atMs, id);
    return;
  }

  if (table === 'touches') {
    // Several comments in one worker transaction can touch the same player.
    // Collapse them before building the VALUES list so repeated answers do not
    // execute duplicate scalar subqueries for one player.
    const latestByPlayer = new Map();
    for (const [id, displayName, atMs, uniqueId] of rows) {
      const previous = latestByPlayer.get(id);
      const numericAt = Number(atMs);
      latestByPlayer.set(id, [
        id,
        !previous || numericAt >= previous[2] ? displayName : previous[1],
        previous ? Math.max(previous[2], numericAt) : numericAt,
        uniqueId || previous?.[3] || null,
      ]);
    }
    const mergedRows = [...latestByPlayer.values()];
    const values = mergedRows.map(() => '(?, ?, ?, ?)').join(', ');
    const flat = mergedRows.flat();
    db.prepare(`
      WITH updates(id, display_name, last_seen_at_ms, unique_id) AS (VALUES ${values})
      UPDATE players SET
        display_name = CASE WHEN updates.last_seen_at_ms >= players.last_seen_at_ms
          THEN updates.display_name ELSE players.display_name END,
        last_seen_at_ms = MAX(players.last_seen_at_ms, updates.last_seen_at_ms),
        unique_id = COALESCE(NULLIF(updates.unique_id, ''), players.unique_id)
      FROM updates WHERE players.id = updates.id
    `).run(...flat);
    return;
  }

  if (table === 'round_player_scores') {
    const values = rows.map(() => '(?, ?, ?, ?, ?)').join(', ');
    db.prepare(`
      WITH updates(round_id, player_id, score, correct_count, streak) AS (VALUES ${values})
      UPDATE round_players SET
        score = updates.score,
        correct_count = updates.correct_count,
        streak = updates.streak
      FROM updates
      WHERE updates.round_id = round_players.round_id AND updates.player_id = round_players.player_id
    `).run(...rows.flat());
    return;
  }

  const spec = specs[table];
  if (!spec) throw new Error(`Unknown comment persistence table: ${table}`);
  const width = rows[0]?.length ?? 0;
  if (!width || rows.some((row) => row.length !== width)) throw new Error(`Invalid ${table} row width.`);
  const placeholders = rows.map(() => `(${Array.from({ length: width }, () => '?').join(', ')})`).join(', ');
  db.prepare(`INSERT INTO ${table} (${spec.columns}) VALUES ${placeholders} ${spec.conflict}`).run(...rows.flat());
};
const insertRowsTransaction = db.transaction((items) => {
  db.pragma('defer_foreign_keys = ON');
  for (const item of items) applyRows(item);
});

function insertRowsTransactionMeasured(items, timing) {
  const startedAtMs = performance.now();
  if (timing && timing.receiveToTransactionStartMs === null)
    timing.receiveToTransactionStartMs = startedAtMs - timing.receivedAtPerformanceMs;
  insertRowsTransaction(items);
  if (timing) {
    const endedAtMs = performance.now();
    const durationMs = endedAtMs - startedAtMs;
    const rowsSubmitted = items.reduce((total, item) => total + item.rows.length, 0);
    recordWorkerTransactionBusy(startedAtMs, endedAtMs, rowsSubmitted);
    timing.transactions.push({
      durationMs: Number(durationMs.toFixed(2)),
      rowsSubmitted,
      rowsPerSecond: Number((durationMs > 0 ? rowsSubmitted * 1_000 / durationMs : 0).toFixed(2)),
    });
  }
}

function insertRows(items, timing) {
  const ledgerItems = items.filter((item) => item.table === 'score_events');
  if (!ledgerItems.some((item) => item.rows.length > SQLITE_WRITE_CHUNK_ROWS)) {
    insertRowsTransactionMeasured(items, timing);
    return;
  }

  // Persist FK parents and the rest of the transition first, then split the
  // idempotent score ledger. This keeps large rounds from building one huge WAL
  // transaction when their round/question parents arrive in the same payload.
  const otherItems = items.filter((item) => item.table !== 'score_events');
  if (otherItems.length) insertRowsTransactionMeasured(otherItems, timing);

  for (const item of ledgerItems) {
    for (let offset = 0; offset < item.rows.length; offset += SQLITE_WRITE_CHUNK_ROWS) {
      insertRowsTransactionMeasured(
        [{ table: item.table, rows: item.rows.slice(offset, offset + SQLITE_WRITE_CHUNK_ROWS) }], timing,
      );
      maybePassiveCheckpoint();
    }
  }
}

function checkpointWal(mode) {
  const startedAt = performance.now();
  const checkpointStartMs = monotonicMs();
  let checkpointMode = mode;
  const walBytesBefore = physicalWalBytes();
  let activeOperation = `PRAGMA wal_checkpoint(${checkpointMode})`;
  reportWorkerActivity('start', activeOperation);
  try {
    let checkpoint;
    if (checkpointMode === 'TRUNCATE') db.pragma('busy_timeout = 0');
    try {
      checkpoint = db.pragma(`wal_checkpoint(${checkpointMode})`);
    } finally {
      if (checkpointMode === 'TRUNCATE') db.pragma('busy_timeout = 5000');
    }
    const checkpointBusy = Array.isArray(checkpoint) ? Number(checkpoint[0]?.busy ?? 0) : Number(checkpoint?.busy ?? 0);
    if (checkpointMode === 'TRUNCATE' && checkpointBusy > 0) {
      reportWorkerActivity('end', activeOperation);
      checkpointMode = 'PASSIVE';
      activeOperation = `PRAGMA wal_checkpoint(${checkpointMode})`;
      reportWorkerActivity('start', activeOperation);
      checkpoint = db.pragma('wal_checkpoint(PASSIVE)');
    }
    const checkpointEndMs = monotonicMs();
    const durationMs = Number((performance.now() - startedAt).toFixed(2));
    let walBytesAfter = 0;
    try { walBytesAfter = statSync(`${workerData.path}-wal`).size; } catch { /* File may disappear after checkpoint. */ }
    recordCheckpointSample(checkpointMode, durationMs, walBytesBefore, walBytesAfter);
    reportCheckpoint(`worker.wal-checkpoint.${checkpointMode}`, checkpointStartMs, checkpointEndMs);
    const frameCount = Array.isArray(checkpoint) ? Number(checkpoint[0]?.log ?? 0) : Number(checkpoint?.log ?? 0);
    if (!minimalBenchLogs) {
      console.log(`[wal-checkpoint] question=${lastQuestionInstanceId ?? 'none'} mode=${checkpointMode}` +
        ` walBytesAfter=${walBytesAfter} walFrameBytes=${frameCount * walPageBytes}` +
        ` durationMs=${durationMs} result=${JSON.stringify(checkpoint)}`);
    }
  } catch (error) {
    console.warn(`[quiz] SQLite worker WAL checkpoint lỗi: ${error instanceof Error ? error.message : String(error)}`);
  } finally {
    reportWorkerActivity('end', activeOperation);
  }
}

function checkpointAtSafeWindowBoundary() {
  const pendingBytes = uncheckpointedWalBytes();
  const physicalBytes = physicalWalBytes();
  // PASSIVE copies frames but preserves the allocation on disk. Reclaim that
  // space during a quiet state transition so sustained traffic cannot leave a
  // multi-megabyte WAL behind after its contents were already checkpointed.
  if (pendingBytes > 0 || physicalBytes > WAL_TRUNCATE_PHYSICAL_THRESHOLD_BYTES) checkpointWal('TRUNCATE');
}

function uncheckpointedWalBytes() {
  try {
    const progress = db.pragma('wal_checkpoint(NOOP)');
    const row = Array.isArray(progress) ? progress[0] : progress;
    const frames = Math.max(0, Number(row?.log ?? 0) - Number(row?.checkpointed ?? 0));
    return frames * walPageBytes;
  } catch {
    try { return statSync(`${workerData.path}-wal`).size; }
    catch { return 0; }
  }
}

function physicalWalBytes() {
  try { return statSync(`${workerData.path}-wal`).size; }
  catch { return 0; }
}

function maybePassiveCheckpoint() {
  const pendingBytes = uncheckpointedWalBytes();
  if (checkpointSafeWindow) {
    if (pendingBytes >= WAL_PASSIVE_THRESHOLD_BYTES) checkpointWal('TRUNCATE');
    return;
  }
  // Keep checkpoint I/O out of live-answer phases. PASSIVE is the emergency
  // guardrail when an unsafe window would otherwise let the WAL grow too far.
  if (pendingBytes >= WAL_EMERGENCY_PASSIVE_BYTES) checkpointWal('PASSIVE');
}

function schedulePassiveCheckpoint() {
  if (passiveCheckpointTimer) clearTimeout(passiveCheckpointTimer);
  passiveCheckpointTimer = setTimeout(() => {
    passiveCheckpointTimer = null;
    maybePassiveCheckpoint();
  }, WAL_PASSIVE_IDLE_MS);
}

parentPort.on('message', (message) => {
  if (halted) return;

  if (message?.type === 'checkpoint-window') {
    const previous = checkpointSafeWindow;
    checkpointSafeWindow = message.safe === true;
    if (!previous && checkpointSafeWindow) checkpointAtSafeWindowBoundary();
    return;
  }

  if (message?.type === 'checkpoint') {
    if (passiveCheckpointTimer) clearTimeout(passiveCheckpointTimer);
    passiveCheckpointTimer = null;
    try {
      const mode = message.mode === 'PASSIVE' ? 'PASSIVE' : 'TRUNCATE';
      const activeOperation = `PRAGMA wal_checkpoint(${mode})`;
      reportWorkerActivity('start', activeOperation);
      const startedAt = performance.now();
      const checkpointStartMs = monotonicMs();
      const walBytesBefore = physicalWalBytes();
      const result = db.pragma(`wal_checkpoint(${mode})`);
      const checkpointEndMs = monotonicMs();
      const durationMs = Number((performance.now() - startedAt).toFixed(2));
      let walBytesAfter = 0;
      try { walBytesAfter = statSync(`${workerData.path}-wal`).size; } catch { /* WAL may disappear after checkpoint. */ }
      recordCheckpointSample(mode, durationMs, walBytesBefore, walBytesAfter);
      reportCheckpoint(`worker.wal-checkpoint.${mode}`, checkpointStartMs, checkpointEndMs);
      reportWorkerActivity('end', activeOperation);
      parentPort.postMessage({ type: 'checkpoint', requestId: message.requestId, durationMs, result });
    } catch (error) {
      parentPort.postMessage({
        type: 'checkpoint-error',
        requestId: message.requestId,
        message: error instanceof Error ? error.message : String(error),
      });
    }
    return;
  }

  if (message?.type === 'benchmark-summary') {
    parentPort.postMessage({ type: 'benchmark-summary', summary: checkpointSummary() });
    return;
  }

  const receivedAtPerformanceMs = performance.now();
  const { items, ackSeq } = message ?? {};
  activeAckSeq = Number.isInteger(ackSeq) ? ackSeq : null;
  try {
    let walBytesBefore = 0;
    try { walBytesBefore = statSync(`${workerData.path}-wal`).size; } catch { /* WAL is created by first write. */ }
    for (const item of items) {
      const row = item.rows[0];
      if (!row?.length) continue;
      if (item.table === 'answers') lastQuestionInstanceId = String(row[0]);
      else if (item.table === 'processed_events') lastQuestionInstanceId = String(row[2]);
      else if (item.table === 'score_events') lastQuestionInstanceId = String(row[1]);
    }
    const timing = workerData.profilePragmas ? {
      receivedAtPerformanceMs,
      receiveToTransactionStartMs: null,
      transactions: [],
    } : null;
    insertRows(items, timing);
    const busyWindows = timing ? takeCompletedWorkerBusyWindows(performance.now()) : [];
    if (traceWalPayloads && !minimalBenchLogs) {
      let walBytesAfter = 0;
      try { walBytesAfter = statSync(`${workerData.path}-wal`).size; } catch { /* A checkpoint may remove an empty WAL. */ }
      const tables = {};
      let questionInstanceId = null;
      for (const item of items) {
        const payloadBytes = Buffer.byteLength(JSON.stringify(item.rows), 'utf8');
        const summary = tables[item.table] ??= { rows: 0, payloadBytes: 0 };
        summary.rows += item.rows.length;
        summary.payloadBytes += payloadBytes;
        if (!questionInstanceId && item.table === 'answers' && item.rows.length)
          questionInstanceId = String(item.rows[0][0]);
        if (!questionInstanceId && item.table === 'processed_events' && item.rows.length)
          questionInstanceId = String(item.rows[0][2]);
        if (!questionInstanceId && item.table === 'score_events' && item.rows.length)
          questionInstanceId = String(item.rows[0][1]);
      }
      console.log(`[bench-wal-payload] question=${questionInstanceId ?? 'none'}` +
        ` walBeforeBytes=${walBytesBefore} walAfterBytes=${walBytesAfter}` +
        ` walDeltaBytes=${Math.max(0, walBytesAfter - walBytesBefore)} tables=${JSON.stringify(tables)}`);
    }
    const batchTiming = timing ? {
      receiveToTransactionStartMs: Number((timing.receiveToTransactionStartMs ?? 0).toFixed(2)),
      transactions: timing.transactions,
      busyWindows,
    } : undefined;
    parentPort.postMessage({
      type: 'ack',
      seq: ackSeq,
      ...(batchTiming ? { timing: batchTiming } : {}),
      ...(traceCheckpoints ? { ackSentAtMs: monotonicMs() } : {}),
    });
    maybePassiveCheckpoint();
    schedulePassiveCheckpoint();
  } catch (error) {
    // Do not let a later queued batch commit after this sequence failed. The
    // parent terminates this worker and replays every unacknowledged sequence.
    halted = true;
    parentPort.postMessage({
      type: 'error',
      seq: ackSeq,
      tables: [...new Set(items.map((item) => item.table))],
      message: error instanceof Error ? error.message : String(error),
    });
    process.exitCode = 1;
    setImmediate(() => process.exit(1));
  } finally {
    activeAckSeq = null;
  }
});

parentPort.on('close', () => {
  try { db.close(); } catch { /* Worker is already exiting. */ }
});

parentPort.postMessage({ type: 'ready' });
