import { parentPort, workerData } from 'node:worker_threads';
import { statSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import Database from 'better-sqlite3';

if (!parentPort) throw new Error('Comment persistence worker requires a parent port.');

const db = new Database(workerData.path);
const SQLITE_WRITE_CHUNK_ROWS = 2_000;
const WAL_PASSIVE_THRESHOLD_BYTES = 64 * 1024 * 1024;
const WAL_PASSIVE_MIN_INTERVAL_MS = 5_000;
const WAL_PASSIVE_IDLE_MS = 5_000;
let lastPassiveCheckpointAtMs = 0;
let passiveCheckpointTimer = null;
const traceCheckpoints = workerData.traceCheckpoints === true;

function monotonicMs() {
  return Number(process.hrtime.bigint()) / 1_000_000;
}

function reportCheckpoint(label, startMs, endMs) {
  if (traceCheckpoints) parentPort.postMessage({ type: 'checkpoint-span', label, startMs, endMs });
}
db.pragma('journal_mode = WAL');
db.pragma('journal_size_limit = 67108864');
db.pragma('synchronous = NORMAL');
db.pragma('foreign_keys = ON');
db.pragma('busy_timeout = 5000');
if (Number.isInteger(workerData.walAutoCheckpointPages) && workerData.walAutoCheckpointPages >= 0)
  db.pragma(`wal_autocheckpoint = ${workerData.walAutoCheckpointPages}`);
if (workerData.profilePragmas) {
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

const applyRows = ({ table, rows }) => {
  if (rows.length > SQLITE_WRITE_CHUNK_ROWS) {
    for (let offset = 0; offset < rows.length; offset += SQLITE_WRITE_CHUNK_ROWS)
      applyRows({ table, rows: rows.slice(offset, offset + SQLITE_WRITE_CHUNK_ROWS) });
    return;
  }

  if (table === 'database_ops') {
    for (const [sql, paramsJson] of rows) db.prepare(String(sql)).run(...JSON.parse(String(paramsJson)));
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

  if (table === 'round_player_streak_resets') {
    const resetMisses = db.prepare(`
      UPDATE round_players SET streak = 0
      WHERE round_id = ? AND streak <> 0 AND player_id NOT IN (
        SELECT player_id FROM answers
        WHERE round_id = ? AND question_instance_id = ? AND option_id = ?
      )
    `);
    for (const [roundId, questionInstanceId, correctOptionId] of rows)
      resetMisses.run(roundId, roundId, questionInstanceId, correctOptionId);
    return;
  }

  const spec = specs[table];
  if (!spec) throw new Error(`Unknown comment persistence table: ${table}`);
  const width = rows[0]?.length ?? 0;
  if (!width || rows.some((row) => row.length !== width)) throw new Error(`Invalid ${table} row width.`);
  const placeholders = rows.map(() => `(${Array.from({ length: width }, () => '?').join(', ')})`).join(', ');
  db.prepare(`INSERT INTO ${table} (${spec.columns}) VALUES ${placeholders} ${spec.conflict}`).run(...rows.flat());
};
const insertRows = db.transaction((items) => {
  db.pragma('defer_foreign_keys = ON');
  for (const item of items) applyRows(item);
});

function maybePassiveCheckpoint() {
  let walBytes = 0;
  try { walBytes = statSync(`${workerData.path}-wal`).size; }
  catch { return; }
  const now = Date.now();
  if (walBytes < WAL_PASSIVE_THRESHOLD_BYTES || now - lastPassiveCheckpointAtMs < WAL_PASSIVE_MIN_INTERVAL_MS) return;
  lastPassiveCheckpointAtMs = now;
  const startedAt = performance.now();
  const checkpointStartMs = monotonicMs();
  try {
    const checkpoint = db.pragma('wal_checkpoint(PASSIVE)');
    const checkpointEndMs = monotonicMs();
    reportCheckpoint('worker.wal-checkpoint.PASSIVE', checkpointStartMs, checkpointEndMs);
    const durationMs = Number((performance.now() - startedAt).toFixed(2));
    let walBytesAfter = walBytes;
    try { walBytesAfter = statSync(`${workerData.path}-wal`).size; } catch { /* File may disappear after checkpoint. */ }
    console.log(`[wal-checkpoint] mode=PASSIVE triggerBytes=${walBytes} walBytesAfter=${walBytesAfter}` +
      ` durationMs=${durationMs} result=${JSON.stringify(checkpoint)}`);
  } catch (error) {
    console.warn(`[quiz] SQLite worker PASSIVE checkpoint WAL lỗi: ${error instanceof Error ? error.message : String(error)}`);
  }
}

function schedulePassiveCheckpoint() {
  if (passiveCheckpointTimer) clearTimeout(passiveCheckpointTimer);
  passiveCheckpointTimer = setTimeout(() => {
    passiveCheckpointTimer = null;
    maybePassiveCheckpoint();
  }, WAL_PASSIVE_IDLE_MS);
}

parentPort.on('message', (message) => {
  if (message?.type === 'checkpoint') {
    if (passiveCheckpointTimer) clearTimeout(passiveCheckpointTimer);
    passiveCheckpointTimer = null;
    try {
      const mode = message.mode === 'PASSIVE' ? 'PASSIVE' : 'TRUNCATE';
      const startedAt = performance.now();
      const checkpointStartMs = monotonicMs();
      const result = db.pragma(`wal_checkpoint(${mode})`);
      const checkpointEndMs = monotonicMs();
      reportCheckpoint(`worker.wal-checkpoint.${mode}`, checkpointStartMs, checkpointEndMs);
      const durationMs = Number((performance.now() - startedAt).toFixed(2));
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

  const { items, ackSeq } = message ?? {};
  try {
    insertRows(items);
    // Sustained TikTok traffic may never leave a 5-second idle gap. Check the
    // size threshold after each worker transaction so WAL stays bounded.
    maybePassiveCheckpoint();
    schedulePassiveCheckpoint();
    parentPort.postMessage({ type: 'ack', seq: ackSeq });
  } catch (error) {
    parentPort.postMessage({
      type: 'error',
      seq: ackSeq,
      tables: [...new Set(items.map((item) => item.table))],
      message: error instanceof Error ? error.message : String(error),
    });
    process.exitCode = 1;
    setImmediate(() => process.exit(1));
  }
});

parentPort.on('close', () => {
  try { db.close(); } catch { /* Worker is already exiting. */ }
});

parentPort.postMessage({ type: 'ready' });
