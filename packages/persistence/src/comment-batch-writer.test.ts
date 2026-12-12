import { mkdtempSync, rmSync, statSync } from 'node:fs';
import { monitorEventLoopDelay, performance } from 'node:perf_hooks';
import { join } from 'node:path';
import { Worker } from 'node:worker_threads';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CommentBatchWriter, parsePipelineMaxInFlight, type CommentWritePayload } from './comment-batch-writer';
import { Store } from './index';

const directories: string[] = [];
type CapturedWorkerBatch = {
  items: { table: string; rows: (string | number | null)[][] }[];
  ackSeq: number;
};
type GoldenDispatchBatch = {
  ackSeq: number;
  items: { table: string; rows: number; first: string | null; last: string | null }[];
};

// Captured by running the same deterministic enqueue stream with the writer
// and worker extracted from b127f08e; keep this as the legacy protocol golden.
const legacyFlagOffGolden: Record<'coalesce0' | 'coalesce1', GoldenDispatchBatch[]> = {
  coalesce0: [
    { ackSeq: 1, items: [
      { table: 'database_ops', rows: 2, first: 'INSERT INTO rounds (id, session_id, round_number, seed, selection_mode, question_count) VALUES (?, ?, ?, ?, ?, ?)', last: 'INSERT INTO round_questions (id, round_id, question_id, question_version, position, snapshot_json, correct_option_id) VALUES (?, ?, ?, ?, ?, ?, ?)' },
      { table: 'players', rows: 1, first: 'MOCK:u-next', last: 'MOCK:u-next' },
      { table: 'round_players', rows: 1, first: 'round-next', last: 'round-next' },
    ] },
    { ackSeq: 2, items: [{ table: 'players', rows: 2_500, first: 'MOCK:atomic-coalesce-a-0', last: 'MOCK:atomic-coalesce-a-2499' }] },
    { ackSeq: 3, items: [{ table: 'players', rows: 1_000, first: 'MOCK:atomic-coalesce-b-0', last: 'MOCK:atomic-coalesce-b-999' }] },
    { ackSeq: 4, items: [{ table: 'players', rows: 4_000, first: 'MOCK:segment-players-0', last: 'MOCK:segment-players-3999' }] },
    { ackSeq: 5, items: [{ table: 'players', rows: 500, first: 'MOCK:segment-players-4000', last: 'MOCK:segment-players-4499' }] },
    { ackSeq: 6, items: [{ table: 'score_events', rows: 4_000, first: 'MOCK:score-0', last: 'MOCK:score-3999' }] },
    { ackSeq: 7, items: [{ table: 'score_events', rows: 500, first: 'MOCK:score-4000', last: 'MOCK:score-4499' }] },
  ],
  coalesce1: [
    { ackSeq: 3, items: [
      { table: 'database_ops', rows: 2, first: 'INSERT INTO rounds (id, session_id, round_number, seed, selection_mode, question_count) VALUES (?, ?, ?, ?, ?, ?)', last: 'INSERT INTO round_questions (id, round_id, question_id, question_version, position, snapshot_json, correct_option_id) VALUES (?, ?, ?, ?, ?, ?, ?)' },
      { table: 'players', rows: 1, first: 'MOCK:u-next', last: 'MOCK:u-next' },
      { table: 'round_players', rows: 1, first: 'round-next', last: 'round-next' },
      { table: 'players', rows: 3_500, first: 'MOCK:atomic-coalesce-a-0', last: 'MOCK:atomic-coalesce-b-999' },
    ] },
    { ackSeq: 4, items: [{ table: 'players', rows: 4_000, first: 'MOCK:segment-players-0', last: 'MOCK:segment-players-3999' }] },
    { ackSeq: 5, items: [{ table: 'players', rows: 500, first: 'MOCK:segment-players-4000', last: 'MOCK:segment-players-4499' }] },
    { ackSeq: 6, items: [{ table: 'score_events', rows: 4_000, first: 'MOCK:score-0', last: 'MOCK:score-3999' }] },
    { ackSeq: 7, items: [{ table: 'score_events', rows: 500, first: 'MOCK:score-4000', last: 'MOCK:score-4499' }] },
  ],
};

function fixture() {
  const directory = mkdtempSync(join(process.cwd(), '.tmp-comment-worker-'));
  directories.push(directory);
  const store = new Store(join(directory, 'quiz.db'));
  store.raw.exec(`
    INSERT INTO theme_packs (id, name, schema_version, pack_version, manifest_json) VALUES ('pack', 'pack', 1, '1', '{}');
    INSERT INTO subtopics (id, pack_id, name) VALUES ('topic', 'pack', 'topic');
    INSERT INTO questions (id, pack_id, subtopic_id, prompt, options_json, correct_option_id, difficulty, verification_status, approval_status)
      VALUES ('question', 'pack', 'topic', 'prompt', '[]', 'A', 'EASY', 'OPERATOR_VERIFIED', 'APPROVED');
    INSERT INTO live_sessions (id, name, mode, pack_id, config_json, created_at_ms) VALUES ('session', 'session', 'MOCK', 'pack', '{}', 1);
    INSERT INTO rounds (id, session_id, round_number, seed, selection_mode, question_count) VALUES ('round', 'session', 1, 1, 'RANDOM', 1);
    INSERT INTO round_questions (id, round_id, question_id, question_version, position, snapshot_json, correct_option_id)
      VALUES ('qid', 'round', 'question', 1, 0, '{}', 'A');
  `);
  return { directory, store };
}

function oneAnswerBatch(): CommentWritePayload {
  return {
    players: [['MOCK:u1', 'MOCK', 'u1', 'Player 1', null, 10, 10]],
    processed_events: [['MOCK', 'event-1', 'qid', 10]],
    answers: [['qid', 'round', 'MOCK:u1', 'A', 10, 'event-1']],
    round_players: [['round', 'MOCK:u1', 10]],
    character_assignments: [['round', 'MOCK:u1', 'chibi-1', 10]],
  };
}

function roundAndPlayerPayload(): CommentWritePayload {
  return {
    database_ops: [
      [
        'INSERT INTO rounds (id, session_id, round_number, seed, selection_mode, question_count) VALUES (?, ?, ?, ?, ?, ?)',
        JSON.stringify(['round-next', 'session', 2, 2, 'RANDOM', 1]),
      ],
      [
        'INSERT INTO round_questions (id, round_id, question_id, question_version, position, snapshot_json, correct_option_id) VALUES (?, ?, ?, ?, ?, ?, ?)',
        JSON.stringify(['qid-next', 'round-next', 'question', 1, 0, '{}', 'A']),
      ],
    ],
    players: [['MOCK:u-next', 'MOCK', 'u-next', 'Next Player', null, 10, 10]],
    round_players: [['round-next', 'MOCK:u-next', 10]],
  };
}

function characterAndScorePayload(): CommentWritePayload {
  return {
    character_assignments: [['round-next', 'MOCK:u-next', 'chibi-2', 20]],
    score_events: [['round-next', 'qid-next', 'MOCK:u-next', 'CORRECT', 1_000, 20]],
  };
}

function playersBatch(prefix: string, count = 4_000, displayName = 'Player'): CommentWritePayload {
  return {
    players: Array.from({ length: count }, (_, index) => {
      const id = `${prefix}-${index}`;
      return [`MOCK:${id}`, 'MOCK', id, displayName, null, 10, 10];
    }),
  };
}

async function captureDisabledPipelineTrace(coalesce: boolean): Promise<GoldenDispatchBatch[]> {
  vi.stubEnv('QUIZ_PERSIST_PIPELINE', '0');
  vi.stubEnv('QUIZ_PERSIST_COALESCE', coalesce ? '1' : '0');
  const { store } = fixture();
  const writer = new CommentBatchWriter(store.path, { warn: () => {} });
  try {
    await writer.waitUntilReady();
    writer.pauseDispatchForTest();
    const worker = (writer as unknown as { worker: Worker | null }).worker;
    if (!worker) throw new Error('SQLite worker did not start.');
    const trace: GoldenDispatchBatch[] = [];
    vi.spyOn(worker, 'postMessage').mockImplementation((message: unknown) => {
      if (!message || typeof message !== 'object' || !('items' in message) || !Array.isArray(message.items)) return;
      const batch = message as CapturedWorkerBatch;
      trace.push({
        ackSeq: batch.ackSeq,
        items: batch.items.map(({ table, rows }) => ({
          table,
          rows: rows.length,
          first: rows.length ? String(rows[0]![table === 'score_events' ? 2 : 0] ?? '') : null,
          last: rows.length ? String(rows.at(-1)![table === 'score_events' ? 2 : 0] ?? '') : null,
        })),
      });
      queueMicrotask(() => worker.emit('message', { type: 'ack', seq: batch.ackSeq }));
    });

    const parentAndPlayer = roundAndPlayerPayload();
    writer.enqueue([
      { table: 'database_ops', rows: parentAndPlayer.database_ops! },
      { table: 'players', rows: parentAndPlayer.players! },
      { table: 'round_players', rows: parentAndPlayer.round_players! },
    ], undefined, { atomic: true });
    writer.enqueue(playersBatch('atomic-coalesce-a', 2_500), undefined, { atomic: true });
    writer.enqueue(playersBatch('atomic-coalesce-b', 1_000), undefined, { atomic: true });
    writer.enqueue([
      { table: 'players', rows: playersBatch('segment-players', 4_500).players! },
      { table: 'score_events', rows: Array.from({ length: 4_500 }, (_, index) =>
        ['round-golden', 'qid-golden', `MOCK:score-${index}`, 'CORRECT', 1, index]) },
    ]);
    writer.resumeDispatchForTest();
    expect(await writer.flush(30_000)).toBe(true);
    return trace;
  } finally {
    await writer.close();
    store.close();
  }
}

afterEach(() => {
  vi.unstubAllEnvs();
  for (const directory of directories.splice(0)) rmSync(directory, { recursive: true, force: true });
});

describe('CommentBatchWriter', () => {
  it('parses the pipeline in-flight limit only for integer values from one through four', () => {
    for (const value of [undefined, '', '0', '5', 'abc'])
      expect(parsePipelineMaxInFlight(value)).toBeNull();
    for (const value of ['1', '2', '3', '4'])
      expect(parsePipelineMaxInFlight(value)).toBe(Number(value));
  });

  it('pipelines two 16,000-row batches, ACKs them in order, and flush waits for both', async () => {
    vi.stubEnv('QUIZ_PERSIST_COALESCE', '1');
    vi.stubEnv('QUIZ_PERSIST_PIPELINE', '1');
    const { store } = fixture();
    const writer = new CommentBatchWriter(store.path, { warn: () => {}, profilePragmas: true });
    try {
      await writer.waitUntilReady();
      writer.pauseDispatchForTest();
      const worker = (writer as unknown as { worker: Worker | null }).worker;
      if (!worker) throw new Error('SQLite worker did not start.');
      const postSpy = vi.spyOn(worker, 'postMessage');
      for (let segment = 0; segment < 12; segment += 1)
        writer.enqueue(playersBatch(`pipeline-${segment}`, 4_000), undefined, { atomic: true });

      writer.resumeDispatchForTest();
      await vi.waitFor(() => expect(writer.diagnostics().inFlightBatchCount).toBe(2), { timeout: 2_000 });
      const batches = postSpy.mock.calls
        .map(([message]) => message as Partial<CapturedWorkerBatch>)
        .filter((message): message is CapturedWorkerBatch => Array.isArray(message.items) && Number.isInteger(message.ackSeq));
      expect(batches).toHaveLength(2);
      expect(batches[0]!.ackSeq).toBeLessThan(batches[1]!.ackSeq);
      expect(batches.map((batch) => batch.items.reduce((sum, item) => sum + item.rows.length, 0))).toEqual([16_000, 16_000]);

      expect(await writer.flush(30_000)).toBe(true);
      expect(writer.diagnostics().inFlightBatchCount).toBe(0);
      expect((store.raw.prepare('SELECT COUNT(*) AS n FROM players').get() as { n: number }).n).toBe(48_000);
      const benchmarkLog = vi.spyOn(console, 'log').mockImplementation(() => {});
      writer.reportBenchmarkSummary(0, true);
      const summaryLine = String(benchmarkLog.mock.calls[0]?.[0] ?? '');
      const summary = JSON.parse(summaryLine.replace('[bench-persistence-summary] ', ''));
      expect(summary.commitLagStages.dispatchWaitForPriorBatchMs.count).toBeGreaterThan(0);
      expect(summary.commitLagStages.workerBusyBySecond).toMatchObject({ windowMs: 1_000 });
      // Short unit runs may finish before the first complete one-second worker window.
      expect(Number.isInteger(summary.commitLagStages.workerBusyBySecond.count)).toBe(true);
      expect(Number.isFinite(summary.commitLagStages.workerBusyBySecond.averageBusyPercent)).toBe(true);
      expect(Number.isFinite(summary.commitLagStages.workerBusyBySecond.maxRowsPerSecond)).toBe(true);
    } finally {
      await writer.close();
      store.close();
    }
  }, 40_000);

  it('reports commit lag from mock chunk emission without changing persisted answer timestamps', async () => {
    vi.stubEnv('QUIZ_PERSIST_PIPELINE', '0');
    const { store } = fixture();
    const writer = new CommentBatchWriter(store.path, { warn: () => {}, profilePragmas: true });
    const benchmarkLog = vi.spyOn(console, 'log').mockImplementation(() => {});
    const emitAtMs = Date.now() - 100;
    try {
      await writer.waitUntilReady();
      writer.enqueue(oneAnswerBatch(), undefined, { answerCommitLagStartAtMs: [emitAtMs] });
      expect(await writer.flush(10_000)).toBe(true);
      expect((store.raw.prepare('SELECT received_at_ms AS receivedAtMs FROM answers WHERE question_instance_id = ?').get('qid') as { receivedAtMs: number }).receivedAtMs).toBe(10);

      writer.reportBenchmarkSummary(0, true);
      const summaryLine = String(benchmarkLog.mock.calls.at(-1)?.[0] ?? '');
      const summary = JSON.parse(summaryLine.replace('[bench-persistence-summary] ', ''));
      expect(summary.commitLagMs.count).toBe(1);
      expect(summary.commitLagFromMockEmitMs.count).toBe(1);
      expect(summary.commitLagFromMockEmitMs.max).toBeGreaterThanOrEqual(100);
    } finally {
      await writer.close();
      store.close();
    }
  });

  it('carries per-answer mock emit timestamps through Store comment batches', async () => {
    const { directory, store: initialStore } = fixture();
    initialStore.close();
    const store = new Store(join(directory, 'quiz.db'), { commentPersistenceMode: 'worker', profilePragmas: true });
    const benchmarkLog = vi.spyOn(console, 'log').mockImplementation(() => {});
    let closed = false;
    try {
      await store.awaitCommentPersistenceReady();
      store.raw.prepare(`INSERT INTO players (id, source, source_user_id, display_name, first_seen_at_ms, last_seen_at_ms)
        VALUES (?, 'MOCK', ?, 'Player 1', 10, 10)`).run('MOCK:u1', 'u1');
      const emitAtMs = Date.now() - 100;
      store.beginCommentBatch({
        roundId: 'round', questionInstanceId: 'qid',
        answeredPlayerIds: new Set(), roundPlayerIds: new Set(), characters: new Map(),
      });
      expect(store.insertAnswerWithJoin({
        questionInstanceId: 'qid', roundId: 'round', playerId: 'MOCK:u1', option: 'A',
        receivedAtMs: 10, sourceEventId: 'event-1',
      }, true, emitAtMs)).toMatchObject({ inserted: true, participantAdded: true });
      store.commitCommentBatch();
      store.endCommentBatch();
      expect(await store.flushCommentPersistence(10_000, false, 'test')).toBe(true);
      expect((store.raw.prepare('SELECT received_at_ms AS receivedAtMs FROM answers WHERE question_instance_id = ?').get('qid') as { receivedAtMs: number }).receivedAtMs).toBe(10);
      await store.closeAsync();
      closed = true;

      const summaryLine = benchmarkLog.mock.calls.map(([line]) => String(line))
        .find((line) => line.startsWith('[bench-persistence-summary] '));
      expect(summaryLine).toBeDefined();
      const summary = JSON.parse(summaryLine!.replace('[bench-persistence-summary] ', ''));
      expect(summary.commitLagFromMockEmitMs.count).toBe(1);
      expect(summary.commitLagFromMockEmitMs.max).toBeGreaterThanOrEqual(100);
    } finally {
      if (!closed) await store.closeAsync();
    }
  });

  it('drains three in-flight pipeline batches in ACK order without losing or duplicating rows', async () => {
    vi.stubEnv('QUIZ_PERSIST_COALESCE', '1');
    vi.stubEnv('QUIZ_PERSIST_PIPELINE', '1');
    vi.stubEnv('QUIZ_PERSIST_MAX_IN_FLIGHT', '3');
    const { store } = fixture();
    const writer = new CommentBatchWriter(store.path, { warn: () => {} });
    try {
      await writer.waitUntilReady();
      writer.pauseDispatchForTest();
      const worker = (writer as unknown as { worker: Worker | null }).worker;
      if (!worker) throw new Error('SQLite worker did not start.');
      const acknowledgements: number[] = [];
      worker.on('message', (message: { type?: string; seq?: number }) => {
        if (message.type === 'ack' && typeof message.seq === 'number') acknowledgements.push(message.seq);
      });
      const postSpy = vi.spyOn(worker, 'postMessage');
      for (let segment = 0; segment < 12; segment += 1)
        writer.enqueue(playersBatch(`pipeline-close-${segment}`, 4_000), undefined, { atomic: true });
      writer.resumeDispatchForTest();
      await vi.waitFor(() => expect(writer.diagnostics().inFlightBatchCount).toBe(3), { timeout: 2_000 });
      const batches = postSpy.mock.calls
        .map(([message]) => message as Partial<CapturedWorkerBatch>)
        .filter((message): message is CapturedWorkerBatch => Array.isArray(message.items) && Number.isInteger(message.ackSeq));
      expect(batches).toHaveLength(3);
      expect(batches.map((batch) => batch.ackSeq)).toEqual([...batches.map((batch) => batch.ackSeq)].sort((a, b) => a - b));
      expect(batches.map((batch) => batch.items.reduce((sum, item) => sum + item.rows.length, 0)))
        .toEqual([16_000, 16_000, 16_000]);

      await writer.close();
      expect(writer.diagnostics().inFlightBatchCount).toBe(0);
      expect(acknowledgements).toEqual(batches.map((batch) => batch.ackSeq));
      const counts = store.raw.prepare('SELECT COUNT(*) AS total, COUNT(DISTINCT id) AS distinctRows FROM players').get() as {
        total: number; distinctRows: number;
      };
      expect(counts).toEqual({ total: 48_000, distinctRows: 48_000 });
    } finally {
      await writer.close();
      store.close();
    }
  }, 40_000);

  it('rejects a later ACK while retaining both batches for ordered replay', async () => {
    vi.stubEnv('QUIZ_PERSIST_COALESCE', '1');
    vi.stubEnv('QUIZ_PERSIST_PIPELINE', '1');
    const { store } = fixture();
    const warnings: string[] = [];
    const writer = new CommentBatchWriter(store.path, { warn: (message) => warnings.push(message) });
    try {
      await writer.waitUntilReady();
      writer.pauseDispatchForTest();
      const worker = (writer as unknown as { worker: Worker | null }).worker;
      if (!worker) throw new Error('SQLite worker did not start.');
      vi.spyOn(worker, 'postMessage').mockImplementation(() => {});
      for (let segment = 0; segment < 8; segment += 1)
        writer.enqueue(playersBatch(`out-of-order-${segment}`, 4_000), undefined, { atomic: true });
      writer.resumeDispatchForTest();
      await vi.waitFor(() => expect(writer.diagnostics().inFlightBatchCount).toBe(2), { timeout: 2_000 });
      const inFlightSeqs = [...(writer as unknown as { inFlightBatches: Map<number, unknown> }).inFlightBatches.keys()];

      worker.emit('message', { type: 'ack', seq: inFlightSeqs[1] });
      expect(warnings.some((message) => message.includes('ACK không theo thứ tự'))).toBe(true);
      expect(writer.diagnostics().queuedRows).toBe(32_000);

      expect(await writer.flush(30_000)).toBe(true);
      expect((store.raw.prepare('SELECT COUNT(*) AS n FROM players').get() as { n: number }).n).toBe(32_000);
    } finally {
      await writer.close();
      store.close();
    }
  }, 40_000);

  it('replays both in-flight batches after worker death without losing rows', async () => {
    vi.stubEnv('QUIZ_PERSIST_COALESCE', '1');
    vi.stubEnv('QUIZ_PERSIST_PIPELINE', '1');
    const { store } = fixture();
    const writer = new CommentBatchWriter(store.path, { warn: () => {} });
    try {
      await writer.waitUntilReady();
      writer.pauseDispatchForTest();
      const worker = (writer as unknown as { worker: Worker | null }).worker;
      if (!worker) throw new Error('SQLite worker did not start.');
      vi.spyOn(worker, 'postMessage').mockImplementation(() => {});
      for (let segment = 0; segment < 8; segment += 1)
        writer.enqueue(playersBatch(`worker-crash-${segment}`, 4_000), undefined, { atomic: true });
      writer.resumeDispatchForTest();
      await vi.waitFor(() => expect(writer.diagnostics().inFlightBatchCount).toBe(2), { timeout: 2_000 });

      await writer.terminateWorkerForTest();
      expect(await writer.flush(30_000)).toBe(true);
      expect((store.raw.prepare('SELECT COUNT(*) AS n FROM players').get() as { n: number }).n).toBe(32_000);
      expect(writer.diagnostics().queuedRows).toBe(0);
    } finally {
      await writer.close();
      store.close();
    }
  }, 40_000);

  it('halts queued writes after a worker error and replays the failed and later batches in order', async () => {
    const { store } = fixture();
    let worker: Worker | null = null;
    try {
      const messages: { type: string; seq?: number }[] = [];
      let exitCode: number | null = null;
      worker = new Worker(new URL('./comment-persistence-worker.mjs', import.meta.url), {
        workerData: { path: store.path },
      });
      worker.on('message', (message: { type: string; seq?: number }) => messages.push(message));
      worker.once('exit', (code) => { exitCode = code; });
      await vi.waitFor(() => expect(messages.some((message) => message.type === 'ready')).toBe(true), { timeout: 3_000 });

      worker.postMessage({
        ackSeq: 1,
        items: [{ table: 'database_ops', rows: [['INSERT INTO missing_c0693_table(id) VALUES (?)', '["first"]']] }],
      });
      worker.postMessage({
        ackSeq: 2,
        items: [{ table: 'players', rows: [['MOCK:c0693-later', 'MOCK', 'c0693-later', 'Later', null, 10, 10]] }],
      });
      await vi.waitFor(() => expect(messages.some((message) => message.type === 'error' && message.seq === 1)).toBe(true), { timeout: 3_000 });
      await vi.waitFor(() => expect(exitCode).not.toBeNull(), { timeout: 3_000 });
      expect(messages).not.toContainEqual(expect.objectContaining({ type: 'ack', seq: 2 }));
      expect((store.raw.prepare('SELECT COUNT(*) AS n FROM players WHERE id = ?').get('MOCK:c0693-later') as { n: number }).n)
        .toBe(0);

      messages.length = 0;
      worker = new Worker(new URL('./comment-persistence-worker.mjs', import.meta.url), {
        workerData: { path: store.path },
      });
      worker.on('message', (message: { type: string; seq?: number }) => messages.push(message));
      await vi.waitFor(() => expect(messages.some((message) => message.type === 'ready')).toBe(true), { timeout: 3_000 });
      worker.postMessage({
        ackSeq: 1,
        items: [{ table: 'players', rows: [['MOCK:c0693-first', 'MOCK', 'c0693-first', 'First', null, 10, 10]] }],
      });
      worker.postMessage({
        ackSeq: 2,
        items: [{ table: 'players', rows: [['MOCK:c0693-later', 'MOCK', 'c0693-later', 'Later', null, 10, 10]] }],
      });
      await vi.waitFor(() => expect(messages.filter((message) => message.type === 'ack').map((message) => message.seq)).toEqual([1, 2]), { timeout: 3_000 });
      expect((store.raw.prepare("SELECT id FROM players WHERE id IN ('MOCK:c0693-first', 'MOCK:c0693-later') ORDER BY rowid")
        .all() as { id: string }[]).map((row) => row.id)).toEqual(['MOCK:c0693-first', 'MOCK:c0693-later']);
    } finally {
      await worker?.terminate();
      store.close();
    }
  }, 20_000);

  it('keeps a committed-but-unacknowledged answer payload idempotent when replayed', async () => {
    vi.stubEnv('QUIZ_PERSIST_COALESCE', '1');
    vi.stubEnv('QUIZ_PERSIST_PIPELINE', '1');
    const { store } = fixture();
    const writer = new CommentBatchWriter(store.path, { warn: () => {} });
    try {
      await writer.waitUntilReady();
      (store as unknown as { persistCommentPayload(payload: CommentWritePayload): void })
        .persistCommentPayload(oneAnswerBatch()); // Simulates commit success followed by a lost ACK.
      writer.enqueue(oneAnswerBatch(), undefined, { atomic: true });
      expect(await writer.flush(10_000)).toBe(true);

      for (const table of ['players', 'processed_events', 'answers', 'round_players', 'character_assignments'])
        expect((store.raw.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n).toBe(1);
    } finally {
      await writer.close();
      store.close();
    }
  }, 20_000);

  it('makes the pipeline-only counter-question insert safe to replay after commit', async () => {
    vi.stubEnv('QUIZ_PERSIST_COALESCE', '1');
    vi.stubEnv('QUIZ_PERSIST_PIPELINE', '1');
    const { store } = fixture();
    const question = {
      id: 'counter-replay', title: 'Replay?', options: [{ index: 0, label: 'Yes' }],
      allowChange: false, openedAtMs: 10, closesAtMs: 1_000,
    } as const;
    store.createCounterQuestion(question);
    const databasePath = store.path;
    store.close();
    const workerStore = new Store(databasePath, { commentPersistenceMode: 'worker', warn: () => {} });
    const writer = (workerStore as unknown as { commentBatchWriter: CommentBatchWriter }).commentBatchWriter;
    try {
      await writer.waitUntilReady();
      workerStore.createCounterQuestion(question);
      expect(await writer.flush(10_000)).toBe(true);
      expect((workerStore.raw.prepare('SELECT COUNT(*) AS n FROM counter_questions WHERE id = ?')
        .get(question.id) as { n: number }).n).toBe(1);
    } finally {
      await workerStore.closeAsync();
    }
  }, 20_000);

  it('keeps the pipeline opt-in unless coalescing is also enabled', async () => {
    vi.stubEnv('QUIZ_PERSIST_PIPELINE', '1');
    vi.stubEnv('QUIZ_PERSIST_COALESCE', '0');
    vi.stubEnv('QUIZ_PERSIST_MAX_IN_FLIGHT', '3');
    const { store } = fixture();
    const writer = new CommentBatchWriter(store.path, { warn: () => {} });
    try {
      await writer.waitUntilReady();
      expect((writer as unknown as { maxInFlightBatches: number }).maxInFlightBatches).toBe(1);
      writer.pauseDispatchForTest();
      const worker = (writer as unknown as { worker: Worker | null }).worker;
      if (!worker) throw new Error('SQLite worker did not start.');
      const postSpy = vi.spyOn(worker, 'postMessage');
      writer.enqueue(playersBatch('pipeline-disabled', 8_000));
      writer.resumeDispatchForTest();
      await expect(writer.flush(10_000)).resolves.toBe(true);
      const batches = postSpy.mock.calls
        .map(([message]) => message as Partial<CapturedWorkerBatch>)
        .filter((message): message is CapturedWorkerBatch => Array.isArray(message.items) && Number.isInteger(message.ackSeq));
      const legacyRows = playersBatch('pipeline-disabled', 8_000).players!;
      expect(batches).toEqual([0, 1].map((batchIndex) => ({
        items: [{ table: 'players', rows: legacyRows.slice(batchIndex * 4_000, (batchIndex + 1) * 4_000) }],
        ackSeq: batchIndex + 1,
      })));
      expect(writer.diagnostics()).not.toHaveProperty('inFlightBatchCount');
      expect((store.raw.prepare('SELECT COUNT(*) AS n FROM players').get() as { n: number }).n).toBe(8_000);
    } finally {
      await writer.close();
      store.close();
    }
  }, 20_000);

  it('preserves the b127f08e dispatch golden with PIPELINE=0 and either coalesce flag', async () => {
    for (const coalesce of [false, true]) {
      expect(await captureDisabledPipelineTrace(coalesce)).toEqual(legacyFlagOffGolden[coalesce ? 'coalesce1' : 'coalesce0']);
    }
  }, 40_000);

  it('coalesces adjacent atomic payloads up to 4,000 rows and ACKs the highest sequence', async () => {
    vi.stubEnv('QUIZ_PERSIST_COALESCE', '1');
    vi.stubEnv('QUIZ_PERSIST_PIPELINE', '0');
    const { store } = fixture();
    const writer = new CommentBatchWriter(store.path, { warn: () => {} });
    const acknowledgements: number[] = [];
    try {
      await writer.waitUntilReady();
      writer.pauseDispatchForTest();
      const worker = (writer as unknown as { worker: Worker | null }).worker;
      if (!worker) throw new Error('SQLite worker did not start.');
      const postSpy = vi.spyOn(worker, 'postMessage');

      for (let segment = 0; segment < 50; segment += 1)
        writer.enqueue(playersBatch(`coalesce-${segment}`, 100), () => acknowledgements.push(segment), { atomic: true });

      writer.resumeDispatchForTest();
      expect(await writer.flush(10_000)).toBe(true);

      const batches = postSpy.mock.calls
        .map(([message]) => message as Partial<CapturedWorkerBatch>)
        .filter((message): message is CapturedWorkerBatch =>
          Array.isArray(message.items) && typeof message.ackSeq === 'number');
      expect(batches.map((batch) => batch.ackSeq)).toEqual([40, 50]);
      expect(batches.map((batch) => batch.items.reduce((total, item) => total + item.rows.length, 0)))
        .toEqual([4_000, 1_000]);
      const playerIds = batches.flatMap((batch) => batch.items
        .filter((item) => item.table === 'players')
        .flatMap((item) => item.rows.map((row) => String(row[0]))));
      expect(playerIds).toEqual(Array.from({ length: 50 }, (_, segment) =>
        Array.from({ length: 100 }, (_, row) => `MOCK:coalesce-${segment}-${row}`)).flat());
      expect(acknowledgements).toEqual(Array.from({ length: 50 }, (_, index) => index));
      expect((store.raw.prepare('SELECT COUNT(*) AS count FROM players').get() as { count: number }).count).toBe(5_000);
    } finally {
      await writer.close();
      store.close();
    }
  }, 15_000);

  it('sends an oversized atomic segment alone before later atomic work', async () => {
    vi.stubEnv('QUIZ_PERSIST_COALESCE', '1');
    vi.stubEnv('QUIZ_PERSIST_PIPELINE', '0');
    const { store } = fixture();
    const writer = new CommentBatchWriter(store.path, { warn: () => {} });
    try {
      await writer.waitUntilReady();
      writer.pauseDispatchForTest();
      const worker = (writer as unknown as { worker: Worker | null }).worker;
      if (!worker) throw new Error('SQLite worker did not start.');
      const postSpy = vi.spyOn(worker, 'postMessage');
      writer.enqueue(playersBatch('coalesce-oversized', 4_001), undefined, { atomic: true });
      writer.enqueue(playersBatch('coalesce-after-oversized', 1), undefined, { atomic: true });

      writer.resumeDispatchForTest();
      expect(await writer.flush(10_000)).toBe(true);

      const batches = postSpy.mock.calls
        .map(([message]) => message as Partial<CapturedWorkerBatch>)
        .filter((message): message is CapturedWorkerBatch =>
          Array.isArray(message.items) && typeof message.ackSeq === 'number');
      expect(batches.map((batch) => batch.ackSeq)).toEqual([1, 2]);
      expect(batches.map((batch) => batch.items.reduce((total, item) => total + item.rows.length, 0)))
        .toEqual([4_001, 1]);
      expect((store.raw.prepare('SELECT COUNT(*) AS count FROM players').get() as { count: number }).count).toBe(4_002);
    } finally {
      await writer.close();
      store.close();
    }
  }, 15_000);

  it('keeps flag 0 behavior: adjacent atomic payloads use separate messages', async () => {
    vi.stubEnv('QUIZ_PERSIST_COALESCE', '0');
    const { store } = fixture();
    const writer = new CommentBatchWriter(store.path, { warn: () => {} });
    try {
      await writer.waitUntilReady();
      writer.pauseDispatchForTest();
      const worker = (writer as unknown as { worker: Worker | null }).worker;
      if (!worker) throw new Error('SQLite worker did not start.');
      const postSpy = vi.spyOn(worker, 'postMessage');
      writer.enqueue(playersBatch('coalesce-off-a', 1), undefined, { atomic: true });
      writer.enqueue(playersBatch('coalesce-off-b', 1), undefined, { atomic: true });

      writer.resumeDispatchForTest();
      expect(await writer.flush(10_000)).toBe(true);

      const batches = postSpy.mock.calls
        .map(([message]) => message as Partial<CapturedWorkerBatch>)
        .filter((message): message is CapturedWorkerBatch =>
          Array.isArray(message.items) && typeof message.ackSeq === 'number');
      expect(batches.map((batch) => batch.ackSeq)).toEqual([1, 2]);
    } finally {
      await writer.close();
      store.close();
    }
  }, 15_000);

  it('rolls back a coalesced worker transaction and persists every queued row via fallback', async () => {
    vi.stubEnv('QUIZ_PERSIST_COALESCE', '1');
    const { store: syncStore } = fixture();
    let workerStore!: Store;
    const warnings: string[] = [];
    let observedRollback = false;
    let repairedParent = false;
    workerStore = new Store(syncStore.path, {
      commentPersistenceMode: 'worker',
      warn: (message) => {
        warnings.push(message);
        if (!repairedParent && message.includes('SQLite worker gặp sự cố')) {
          const playerCount = (workerStore.raw.prepare('SELECT COUNT(*) AS count FROM players WHERE id = ?')
            .get('MOCK:coalesce-failure-0') as { count: number }).count;
          observedRollback = playerCount === 0;
          workerStore.raw.prepare(
            'INSERT INTO rounds (id, session_id, round_number, seed, selection_mode, question_count) VALUES (?, ?, ?, ?, ?, ?)',
          ).run('round-next', 'session', 2, 2, 'RANDOM', 1);
          repairedParent = true;
        }
      },
    });
    syncStore.close();
    const writer = (workerStore as unknown as { commentBatchWriter: CommentBatchWriter }).commentBatchWriter;
    try {
      await writer.waitUntilReady();
      writer.pauseDispatchForTest();
      const worker = (writer as unknown as { worker: Worker | null }).worker;
      if (!worker) throw new Error('SQLite worker did not start.');
      const postSpy = vi.spyOn(worker, 'postMessage');
      const enqueue = (workerStore as unknown as {
        enqueueWorkerPayload(
          payload: CommentWritePayload,
          onAck?: () => void,
          options?: { atomic?: boolean },
        ): number | null;
      }).enqueueWorkerPayload.bind(workerStore);
      enqueue(playersBatch('coalesce-failure', 1), undefined, { atomic: true });
      enqueue({ round_players: [['round-next', 'MOCK:coalesce-failure-0', 10]] }, undefined, { atomic: true });

      writer.resumeDispatchForTest();
      await vi.waitFor(() => expect(repairedParent).toBe(true), { timeout: 5_000 });
      const batches = postSpy.mock.calls
        .map(([message]) => message as Partial<CapturedWorkerBatch>)
        .filter((message): message is CapturedWorkerBatch =>
          Array.isArray(message.items) && typeof message.ackSeq === 'number');
      expect(batches.map((batch) => batch.ackSeq)).toEqual([2]);
      expect(observedRollback).toBe(true);
      expect(await workerStore.fallbackCommentPersistenceToSync()).toBe(true);
      expect(workerStore.hasPendingCommentPersistence).toBe(false);
      expect((workerStore.raw.prepare('SELECT COUNT(*) AS count FROM players WHERE id = ?')
        .get('MOCK:coalesce-failure-0') as { count: number }).count).toBe(1);
      expect((workerStore.raw.prepare('SELECT COUNT(*) AS count FROM round_players WHERE round_id = ? AND player_id = ?')
        .get('round-next', 'MOCK:coalesce-failure-0') as { count: number }).count).toBe(1);
      expect(warnings.some((message) => message.includes('chuyển sang ghi đồng bộ'))).toBe(true);
    } finally {
      await workerStore.closeAsync();
    }
  }, 20_000);

  it('keeps FIFO order while merging only adjacent tables in one dispatch', async () => {
    const { store: syncStore } = fixture();
    const workerStore = new Store(syncStore.path, { commentPersistenceMode: 'worker' });
    syncStore.close();
    const writer = (workerStore as unknown as { commentBatchWriter: CommentBatchWriter }).commentBatchWriter;
    try {
      await writer.waitUntilReady();
      writer.pauseDispatchForTest();
      writer.enqueue(roundAndPlayerPayload());
      writer.enqueue(characterAndScorePayload());
      writer.resumeDispatchForTest();

      expect(await writer.flush(4_000)).toBe(true);
      expect(workerStore.raw.prepare('SELECT id FROM rounds WHERE id = ?').get('round-next')).toEqual({ id: 'round-next' });
      expect(workerStore.raw.prepare('SELECT player_id AS id FROM round_players WHERE round_id = ?').get('round-next'))
        .toEqual({ id: 'MOCK:u-next' });
      expect(workerStore.raw.prepare('SELECT character_id AS id FROM character_assignments WHERE round_id = ?').get('round-next'))
        .toEqual({ id: 'chibi-2' });
      expect(workerStore.raw.prepare('SELECT points FROM score_events WHERE round_id = ?').get('round-next'))
        .toEqual({ points: 1_000 });
    } finally {
      await workerStore.closeAsync();
    }
  }, 10_000);

  it('preserves interleaved table segments staged by one store transaction', async () => {
    const { store: syncStore } = fixture();
    const workerStore = new Store(syncStore.path, { commentPersistenceMode: 'worker' });
    syncStore.close();
    const writer = (workerStore as unknown as { commentBatchWriter: CommentBatchWriter }).commentBatchWriter;
    const enqueueStaged = workerStore as unknown as {
      enqueueWorkerPayload(payload: CommentWritePayload): number | null;
    };
    try {
      await writer.waitUntilReady();
      writer.pauseDispatchForTest();
      workerStore.transaction(() => {
        enqueueStaged.enqueueWorkerPayload({
          character_assignments: [['round-next', 'MOCK:staged-early', 'chibi-2', 20]],
        });
        enqueueStaged.enqueueWorkerPayload({
          database_ops: [[
            'INSERT INTO rounds (id, session_id, round_number, seed, selection_mode, question_count) VALUES (?, ?, ?, ?, ?, ?)',
            JSON.stringify(['round-next', 'session', 2, 2, 'RANDOM', 1]),
          ]],
          players: [
            ['MOCK:staged-early', 'MOCK', 'staged-early', 'Staged early', null, 10, 10],
            ['MOCK:staged-late', 'MOCK', 'staged-late', 'Staged late', null, 10, 10],
          ],
          round_players: [
            ['round-next', 'MOCK:staged-early', 10],
            ['round-next', 'MOCK:staged-late', 10],
          ],
        });
        enqueueStaged.enqueueWorkerPayload({
          character_assignments: [['round-next', 'MOCK:staged-late', 'chibi-2', 20]],
        });
      });

      const queuedTables = (writer as unknown as { queue: { table: string }[] }).queue.map((item) => item.table);
      expect(queuedTables).toEqual([
        'character_assignments', 'database_ops', 'players', 'round_players', 'character_assignments',
      ]);
      writer.resumeDispatchForTest();

      expect(await writer.flush(8_000)).toBe(true);
      expect(workerStore.raw.prepare('SELECT COUNT(*) AS count FROM character_assignments WHERE round_id = ?').get('round-next'))
        .toEqual({ count: 2 });
    } finally {
      await workerStore.closeAsync();
    }
  }, 15_000);

  it('stages round creation before character assignment in one transition worker message', async () => {
    const { store: syncStore } = fixture();
    const workerStore = new Store(syncStore.path, { commentPersistenceMode: 'worker' });
    syncStore.close();
    const writer = (workerStore as unknown as { commentBatchWriter: CommentBatchWriter }).commentBatchWriter;
    try {
      await writer.waitUntilReady();
      writer.pauseDispatchForTest();
      workerStore.raw.prepare(
        'INSERT INTO players (id, source, source_user_id, display_name, first_seen_at_ms, last_seen_at_ms) VALUES (?, ?, ?, ?, ?, ?)',
      ).run('MOCK:u-new', 'MOCK', 'u-new', 'New Player', 1, 1);

      workerStore.transactionForTransition(() => {
        workerStore.createRound({
          id: 'round-next', sessionId: 'session', roundNumber: 2, seed: 2,
          selectionMode: 'RANDOM', snapshots: [], now: 10,
        });
        expect(workerStore.assignCharacter('round-next', 'MOCK:u-new', 'chibi-2', 11)).toBe('chibi-2');
      });

      const queue = (writer as unknown as {
        queue: { seq: number; table: string; rows: (string | number | null)[][] }[];
      }).queue;
      const roundWrite = queue.find((item) => item.table === 'database_ops'
        && String(item.rows[0]?.[0]).includes('INSERT INTO rounds'));
      const characterWrite = queue.find((item) => item.table === 'character_assignments');
      expect(roundWrite).toBeDefined();
      expect(characterWrite).toBeDefined();
      expect(roundWrite!.seq).toBeLessThanOrEqual(characterWrite!.seq);
      expect(queue.indexOf(roundWrite!)).toBeLessThan(queue.indexOf(characterWrite!));

      writer.resumeDispatchForTest();
      expect(await writer.flush(4_000)).toBe(true);
      expect(workerStore.raw.prepare('SELECT id FROM rounds WHERE id = ?').get('round-next'))
        .toEqual({ id: 'round-next' });
      expect(workerStore.raw.prepare('SELECT round_id, player_id, character_id FROM character_assignments WHERE round_id = ?')
        .get('round-next')).toEqual({ round_id: 'round-next', player_id: 'MOCK:u-new', character_id: 'chibi-2' });
    } finally {
      await workerStore.closeAsync();
    }
  }, 10_000);

  it('allows dependent writes before parents when the same worker message contains both', async () => {
    const { store: syncStore } = fixture();
    const workerStore = new Store(syncStore.path, { commentPersistenceMode: 'worker' });
    syncStore.close();
    const writer = (workerStore as unknown as { commentBatchWriter: CommentBatchWriter }).commentBatchWriter;
    try {
      await writer.waitUntilReady();
      writer.pauseDispatchForTest();
      writer.enqueue(characterAndScorePayload());
      writer.enqueue(roundAndPlayerPayload());
      writer.resumeDispatchForTest();

      expect(await writer.flush(4_000)).toBe(true);
      expect(workerStore.raw.prepare('SELECT character_id AS id FROM character_assignments WHERE round_id = ?').get('round-next'))
        .toEqual({ id: 'chibi-2' });
      expect(workerStore.raw.prepare('SELECT points FROM score_events WHERE round_id = ?').get('round-next'))
        .toEqual({ points: 1_000 });
    } finally {
      await workerStore.closeAsync();
    }
  }, 10_000);

  it('keeps foreign keys enforced across separate worker messages', async () => {
    const { store: syncStore } = fixture();
    const warnings: string[] = [];
    syncStore.close();
    const childWriter = new CommentBatchWriter(syncStore.path, { warn: (message) => warnings.push(message) });
    try {
      await childWriter.waitUntilReady();
      childWriter.enqueue(characterAndScorePayload());

      expect(await childWriter.flush(1_000, false)).toBe(false);
      const foreignKeyWarning = warnings.find((message) =>
        message.includes('SQLite worker lỗi') && message.includes('FOREIGN KEY constraint failed'));
      expect(foreignKeyWarning).toContain('seq=');
      expect(foreignKeyWarning).toContain('tables=character_assignments,score_events');
      await childWriter.stopForSynchronousFallback();
      childWriter.acknowledgeSynchronousFallback();
    } finally {
      await childWriter.close();
    }

    const parentStore = new Store(syncStore.path, { commentPersistenceMode: 'worker' });
    const parentWriter = (parentStore as unknown as { commentBatchWriter: CommentBatchWriter }).commentBatchWriter;
    try {
      await parentWriter.waitUntilReady();
      parentWriter.enqueue(roundAndPlayerPayload());
      expect(await parentWriter.flush(4_000)).toBe(true);
      expect(parentStore.raw.prepare('SELECT id FROM rounds WHERE id = ?').get('round-next')).toEqual({ id: 'round-next' });
      expect(parentStore.raw.prepare('SELECT COUNT(*) AS count FROM character_assignments WHERE round_id = ?').get('round-next'))
        .toEqual({ count: 0 });
      expect(parentStore.raw.prepare('SELECT COUNT(*) AS count FROM score_events WHERE round_id = ?').get('round-next'))
        .toEqual({ count: 0 });
    } finally {
      await parentStore.closeAsync();
    }
  }, 10_000);

  it('persists the latest audience snapshot through the worker', async () => {
    const { store: syncStore } = fixture();
    const workerStore = new Store(syncStore.path, { commentPersistenceMode: 'worker' });
    syncStore.close();
    try {
      workerStore.saveAudienceState('round', 1, { queue: ['u1'] }, 10);
      workerStore.saveAudienceState('round', 2, { queue: ['u1', 'u2'] }, 20);
      expect(await workerStore.flushCommentPersistence(4_000)).toBe(true);
      expect(workerStore.loadAudienceState('round')).toEqual({ queue: ['u1', 'u2'] });
    } finally {
      await workerStore.closeAsync();
    }
  }, 10_000);

  it('runs the explicit WAL checkpoint through the comment worker', async () => {
    const { store: syncStore } = fixture();
    const workerStore = new Store(syncStore.path, { commentPersistenceMode: 'worker', walAutoCheckpointPages: 0 });
    syncStore.close();
    try {
      workerStore.saveAudienceState('round', 1, { queue: ['u1'] }, 10);
      expect(await workerStore.flushCommentPersistence(4_000)).toBe(true);
      const checkpoint = await workerStore.checkpointCommentPersistence(4_000);
      expect(checkpoint).not.toBeNull();
      expect(checkpoint?.durationMs).toBeGreaterThanOrEqual(0);
      expect(checkpoint?.result).toBeDefined();
    } finally {
      await workerStore.closeAsync();
    }
  }, 10_000);

  it('runs soft WAL checkpoints on entry to a safe window, not when leaving it', async () => {
    const { store: syncStore } = fixture();
    const checkpointSpans: string[] = [];
    let resolveFirstCheckpoint: (() => void) | undefined;
    let firstCheckpoint = new Promise<void>((resolve) => { resolveFirstCheckpoint = resolve; });
    const workerStore = new Store(syncStore.path, {
      commentPersistenceMode: 'worker',
      walAutoCheckpointPages: 0,
      benchSpanRecorder: (label) => {
        if (!label.startsWith('worker.wal-checkpoint.')) return;
        checkpointSpans.push(label);
        resolveFirstCheckpoint?.();
        resolveFirstCheckpoint = undefined;
      },
    });
    syncStore.close();
    try {
      workerStore.saveAudienceState('round', 0, { queue: [] }, 1);
      expect(await workerStore.flushCommentPersistence(4_000)).toBe(true);
      expect(await workerStore.checkpointCommentPersistence(4_000)).not.toBeNull();
      checkpointSpans.length = 0;
      firstCheckpoint = new Promise<void>((resolve) => { resolveFirstCheckpoint = resolve; });
      workerStore.saveAudienceState('round', 1, { queue: ['u1'] }, 10);
      expect(await workerStore.flushCommentPersistence(4_000)).toBe(true);
      expect(checkpointSpans).toEqual([]);

      workerStore.setCommentPersistenceCheckpointWindow(true);
      await Promise.race([
        firstCheckpoint,
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error('safe-window checkpoint timed out')), 4_000)),
      ]);
      expect(checkpointSpans).toEqual(['worker.wal-checkpoint.TRUNCATE']);

      workerStore.saveAudienceState('round', 2, { queue: ['u1', 'u2'] }, 20);
      expect(await workerStore.flushCommentPersistence(4_000)).toBe(true);
      workerStore.setCommentPersistenceCheckpointWindow(false);
      await new Promise((resolve) => setTimeout(resolve, 25));
      expect(checkpointSpans).toEqual(['worker.wal-checkpoint.TRUNCATE']);
    } finally {
      await workerStore.closeAsync();
    }
  }, 10_000);

  it('does not checkpoint during ten 4,000-row batches outside a safe window', async () => {
    const { store: syncStore } = fixture();
    const checkpointSpans: string[] = [];
    const workerStore = new Store(syncStore.path, {
      commentPersistenceMode: 'worker',
      walAutoCheckpointPages: 0,
      benchSpanRecorder: (label) => {
        if (label.startsWith('worker.wal-checkpoint.')) checkpointSpans.push(label);
      },
    });
    syncStore.close();
    const writer = (workerStore as unknown as { commentBatchWriter: CommentBatchWriter }).commentBatchWriter;
    let acknowledgedBatches = 0;
    try {
      await writer.waitUntilReady();
      for (let batch = 0; batch < 10; batch += 1) {
        writer.enqueue(playersBatch(`unsafe-${batch}`), () => { acknowledgedBatches += 1; });
        expect(await writer.flush(20_000)).toBe(true);
      }

      expect(acknowledgedBatches).toBe(10);
      expect(checkpointSpans).toEqual([]);
    } finally {
      await workerStore.closeAsync();
    }
  }, 60_000);

  it('runs one TRUNCATE at the safe-window boundary and reduces the WAL to 256 KiB or less', async () => {
    const { store: syncStore } = fixture();
    const checkpointSpans: string[] = [];
    let resolveCheckpoint: (() => void) | undefined;
    let firstCheckpoint = new Promise<void>((resolve) => { resolveCheckpoint = resolve; });
    const workerStore = new Store(syncStore.path, {
      commentPersistenceMode: 'worker',
      walAutoCheckpointPages: 0,
      benchSpanRecorder: (label) => {
        if (!label.startsWith('worker.wal-checkpoint.')) return;
        checkpointSpans.push(label);
        resolveCheckpoint?.();
        resolveCheckpoint = undefined;
      },
    });
    syncStore.close();
    const writer = (workerStore as unknown as { commentBatchWriter: CommentBatchWriter }).commentBatchWriter;
    try {
      await writer.waitUntilReady();
      writer.enqueue(playersBatch('safe-boundary'));
      expect(await writer.flush(20_000)).toBe(true);
      expect(checkpointSpans).toEqual([]);

      firstCheckpoint = new Promise<void>((resolve) => { resolveCheckpoint = resolve; });
      workerStore.setCommentPersistenceCheckpointWindow(true);
      await Promise.race([
        firstCheckpoint,
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error('safe-window checkpoint timed out')), 10_000)),
      ]);

      expect(checkpointSpans).toEqual(['worker.wal-checkpoint.TRUNCATE']);
      let walBytes = 0;
      try { walBytes = statSync(`${syncStore.path}-wal`).size; } catch { /* TRUNCATE may remove an empty WAL. */ }
      expect(walBytes).toBeLessThanOrEqual(256 * 1024);
    } finally {
      await workerStore.closeAsync();
    }
  }, 40_000);

  it('runs emergency PASSIVE only after the batch ACK is sent', async () => {
    const { store: syncStore } = fixture();
    vi.stubEnv('QUIZ_BENCH_LOG_MODE', 'minimal');
    const checkpointSpans: { label: string; startMs: number; endMs: number }[] = [];
    let resolveCheckpoint: (() => void) | undefined;
    let firstCheckpoint = new Promise<void>((resolve) => { resolveCheckpoint = resolve; });
    const workerStore = new Store(syncStore.path, {
      commentPersistenceMode: 'worker',
      walAutoCheckpointPages: 0,
      benchSpanRecorder: (label, startMs, endMs) => {
        if (!label.startsWith('worker.wal-checkpoint.')) return;
        checkpointSpans.push({ label, startMs, endMs });
        resolveCheckpoint?.();
        resolveCheckpoint = undefined;
      },
    });
    syncStore.close();
    const writer = (workerStore as unknown as { commentBatchWriter: CommentBatchWriter }).commentBatchWriter;
    let resolveAckTimestamp: ((atMs: number) => void) | undefined;
    const ackTimestamp = new Promise<number>((resolve) => { resolveAckTimestamp = resolve; });
    const workerMessageOrder: string[] = [];
    try {
      await writer.waitUntilReady();
      const worker = (writer as unknown as { worker: Worker | null }).worker;
      if (!worker) throw new Error('Comment persistence worker was not started.');
      worker.on('message', (message: unknown) => {
        const typedMessage = message as { type?: string; ackSentAtMs?: number };
        if (typedMessage.type === 'ack') {
          workerMessageOrder.push('ack');
        } else if (typedMessage.type === 'checkpoint-span') {
          workerMessageOrder.push('checkpoint-span');
        }
        if (typedMessage.type === 'ack' && Number.isFinite(typedMessage.ackSentAtMs))
          resolveAckTimestamp?.(typedMessage.ackSentAtMs!);
      });

      writer.enqueue(playersBatch('emergency', 1, 'x'.repeat(9 * 1024 * 1024)));
      expect(await writer.flush(30_000)).toBe(true);
      await Promise.race([
        firstCheckpoint,
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error('emergency checkpoint timed out')), 10_000)),
      ]);

      expect(checkpointSpans).toHaveLength(1);
      expect(checkpointSpans[0]?.label).toBe('worker.wal-checkpoint.PASSIVE');
      expect(workerMessageOrder).toEqual(['ack', 'checkpoint-span']);
      expect(await ackTimestamp).toBeLessThanOrEqual(checkpointSpans[0]!.startMs);
    } finally {
      await workerStore.closeAsync();
      vi.unstubAllEnvs();
    }
  }, 40_000);

  it('persists a large score transition as one atomic worker payload matching sync rows', async () => {
    const syncFixture = fixture();
    const workerFixture = fixture();
    const workerStore = new Store(workerFixture.store.path, { commentPersistenceMode: 'worker' });
    workerFixture.store.close();
    const syncStore = syncFixture.store;
    const playerCount = 6_000;
    const seed = (store: Store) => {
      const insertPlayer = store.raw.prepare(
        'INSERT INTO players (id, source, source_user_id, display_name, first_seen_at_ms, last_seen_at_ms) VALUES (?, ?, ?, ?, ?, ?)',
      );
      const insertRoundPlayer = store.raw.prepare(
        'INSERT INTO round_players (round_id, player_id, joined_at_ms) VALUES (?, ?, ?)',
      );
      store.raw.transaction(() => {
        for (let index = 0; index < playerCount; index += 1) {
          const id = `MOCK:u${index}`;
          insertPlayer.run(id, 'MOCK', `u${index}`, `Player ${index}`, 1, 1);
          insertRoundPlayer.run('round', id, 1);
        }
      }).immediate();
    };
    seed(syncStore);
    seed(workerStore);
    const ledger = Array.from({ length: playerCount }, (_, index) => ({
      questionInstanceId: 'qid', playerId: `MOCK:u${index}`, reason: 'CORRECT', points: 500 + index % 501,
    }));
    const totals = Array.from({ length: playerCount }, (_, index) => ({
      playerId: `MOCK:u${index}`, score: 500 + index % 501, correctCount: 1, streak: index % 4,
    }));
    const award = {
      playerId: 'MOCK:u0', safeDisplayName: 'Player 0', rank: 1, metricValue: 1,
      metricUnit: 'questions' as const, tied: false,
    };
    const applyTransition = (store: Store) => store.transactionForTransition(() => {
      expect(store.insertLedger('round', ledger, 50)).toBe(playerCount);
      store.saveRoundPlayers('round', totals, 50);
      store.saveLeaderboardSnapshot({
        roundId: 'round', questionInstanceId: 'qid', kind: 'AFTER_QUESTION', entries: [], participantCount: playerCount, now: 50,
      });
      store.saveRankingSnapshot({
        roundId: 'round', scope: 'QUESTION', scopeId: 'qid', achievementId: 'FASTEST_CORRECT',
        metricKey: 'responseMs', entries: [award], totalQualified: 1, tiedOverflowCount: 0, finalizedAtMs: 50,
      }, null);
      store.saveAchievementSnapshot({
        roundId: 'round', scope: 'ROUND', scopeId: 'round', achievementId: 'MOST_CORRECT',
        metricKey: 'correctCount', entries: [award], totalQualified: 1, tiedOverflowCount: 0, finalizedAtMs: 50,
      }, [award], null);
    });
    const queryRows = (store: Store, sql: string) => store.raw.prepare(sql).all();
    const resultRows = (store: Store) => ({
      ledger: queryRows(store, 'SELECT round_id, question_instance_id, player_id, score_reason, points, created_at_ms FROM score_events ORDER BY player_id'),
      roundPlayers: queryRows(store,
        'SELECT round_id, player_id, joined_at_ms, score, correct_count, streak FROM round_players ORDER BY player_id'),
      leaderboard: queryRows(store, 'SELECT round_id, question_instance_id, kind, entries_json, participant_count, created_at_ms FROM leaderboard_snapshots'),
      rankings: queryRows(store, 'SELECT round_id, scope, scope_id, achievement_id, revision, entries_json, finalized_at_ms FROM ranking_snapshots ORDER BY scope, achievement_id'),
      awards: queryRows(store,
        'SELECT round_id, scope, scope_id, achievement_id, player_id, revision, metric_key, metric_value, rank, tied, updated_at_ms FROM achievement_awards'),
    });
    const writer = (workerStore as unknown as { commentBatchWriter: CommentBatchWriter }).commentBatchWriter;
    try {
      await writer.waitUntilReady();
      writer.pauseDispatchForTest();
      applyTransition(syncStore);
      workerStore.transaction(() => applyTransition(workerStore));
      const queued = (writer as unknown as { queue: { seq: number; atomic?: boolean }[] }).queue;
      expect(queued.length).toBeGreaterThan(1);
      expect(new Set(queued.map((item) => item.seq)).size).toBe(1);
      expect(queued.every((item) => item.atomic)).toBe(true);
      expect(await writer.terminateWorkerForTest()).toBe(queued[0]!.seq);
      writer.resumeDispatchForTest();
      expect(await workerStore.flushCommentPersistence(10_000)).toBe(true);
      expect(resultRows(workerStore)).toEqual(resultRows(syncStore));
    } finally {
      await workerStore.closeAsync();
      syncStore.close();
    }
  }, 45_000);

  it('keeps an audience snapshot for synchronous fallback while the worker is paused', async () => {
    const { store: syncStore } = fixture();
    const workerStore = new Store(syncStore.path, { commentPersistenceMode: 'worker' });
    syncStore.close();
    const writer = (workerStore as unknown as { commentBatchWriter: CommentBatchWriter }).commentBatchWriter;
    try {
      await writer.waitUntilReady();
      writer.pauseDispatchForTest();
      workerStore.saveAudienceState('round', 1, { queue: ['u1'] }, 10);
      expect(workerStore.hasPendingCommentPersistence).toBe(true);
      expect(await workerStore.fallbackCommentPersistenceToSync()).toBe(true);
      expect(workerStore.loadAudienceState('round')).toEqual({ queue: ['u1'] });
    } finally {
      await workerStore.closeAsync();
    }
  }, 10_000);

  it('yields to the event loop while synchronously draining a large retained queue', async () => {
    const { store: syncStore } = fixture();
    const workerStore = new Store(syncStore.path, { commentPersistenceMode: 'worker' });
    syncStore.close();
    const writer = (workerStore as unknown as { commentBatchWriter: CommentBatchWriter }).commentBatchWriter;
    writer.pauseDispatchForTest();
    let timerTicks = 0;
    let timer: ReturnType<typeof setInterval> | null = null;
    try {
      for (let index = 0; index < 12_000; index += 1)
        workerStore.saveAudienceState('round', index, { queue: [`u${index}`] }, index);
      timer = setInterval(() => { timerTicks += 1; }, 0);
      expect(await workerStore.fallbackCommentPersistenceToSync()).toBe(true);
      expect(timerTicks).toBeGreaterThan(0);
      expect(workerStore.loadAudienceState('round')).toEqual({ queue: ['u11999'] });
    } finally {
      if (timer) clearInterval(timer);
      await workerStore.closeAsync();
    }
  }, 20_000);

  it('queues session heartbeats without waiting for a SQLite write lock', async () => {
    const { store: syncStore } = fixture();
    const workerStore = new Store(syncStore.path, { commentPersistenceMode: 'worker' });
    syncStore.close();
    try {
      workerStore.raw.prepare('INSERT INTO players (id, source, source_user_id, display_name, first_seen_at_ms, last_seen_at_ms) VALUES (?, ?, ?, ?, ?, ?)')
        .run('MOCK:u1', 'MOCK', 'u1', 'Player 1', 1, 1);
      workerStore.raw.exec('BEGIN IMMEDIATE');
      const startedAt = performance.now();
      workerStore.heartbeat('session', 123);
      expect(workerStore.assignCharacter('round', 'MOCK:u1', 'chibi-1', 124)).toBe('chibi-1');
      expect(performance.now() - startedAt).toBeLessThan(50);
      workerStore.raw.exec('ROLLBACK');

      expect(await workerStore.flushCommentPersistence(4_000)).toBe(true);
      expect((workerStore.raw.prepare('SELECT last_heartbeat_ms AS atMs FROM live_sessions WHERE id = ?').get('session') as { atMs: number }).atMs).toBe(123);
      expect((workerStore.raw.prepare('SELECT character_id AS id FROM character_assignments WHERE round_id = ? AND player_id = ?')
        .get('round', 'MOCK:u1') as { id: string }).id).toBe('chibi-1');
    } finally {
      await workerStore.closeAsync();
    }
  }, 10_000);

  it('applies timer-state writes in RAM while SQLite is locked, then persists the whole transition', async () => {
    const { store: syncStore } = fixture();
    const workerStore = new Store(syncStore.path, { commentPersistenceMode: 'worker' });
    syncStore.close();
    const writer = (workerStore as unknown as { commentBatchWriter: CommentBatchWriter }).commentBatchWriter;
    try {
      await writer.waitUntilReady();
      workerStore.raw.exec('BEGIN IMMEDIATE');
      const startedAt = performance.now();
      workerStore.transaction(() => {
        workerStore.setRoundStatus('round', 'RUNNING', 20);
        workerStore.markQuestion('qid', 'OPEN', 20, false, 1_000);
        workerStore.saveAudienceState('round', 1, { queue: ['u1'] }, 20);
        workerStore.saveLeaderboardSnapshot({
          roundId: 'round', questionInstanceId: 'qid', kind: 'AFTER_QUESTION', entries: [], participantCount: 0, now: 20,
        });
        workerStore.recordAction({
          commandId: 'command-1', sessionId: 'session', operatorId: 'operator', commandType: 'NEXT', reason: null,
          expectedStateVersion: 1, resultStateVersion: 2, accepted: true, resultJson: '{"ok":true}', requestedAtMs: 20, now: 20,
        });
        workerStore.addOutbox('session', 2, 'STATE_CHANGED', { state: 'ACCEPTING' }, 20);
        const unpublished = workerStore.takeUnpublished('session');
        expect(unpublished).toMatchObject([{ id: expect.any(Number), stateVersion: 2, type: 'STATE_CHANGED' }]);
        workerStore.markPublished(unpublished.map((event) => event.id), 21);
      });
      expect(performance.now() - startedAt).toBeLessThan(50);
      expect(workerStore.findAction('command-1')).toEqual({ resultJson: '{"ok":true}' });

      const release = setTimeout(() => workerStore.raw.exec('ROLLBACK'), 120);
      expect(await workerStore.flushCommentPersistence(4_000)).toBe(true);
      clearTimeout(release);
      expect((workerStore.raw.prepare('SELECT status FROM rounds WHERE id = ?').get('round') as { status: string }).status).toBe('RUNNING');
      expect(workerStore.roundQuestions('round')[0]).toMatchObject({ status: 'OPEN', openedAtMs: 20, streamDelayMs: 1_000 });
      expect(workerStore.loadAudienceState('round')).toEqual({ queue: ['u1'] });
      expect((workerStore.raw.prepare('SELECT COUNT(*) AS n FROM leaderboard_snapshots WHERE round_id = ?').get('round') as { n: number }).n).toBe(1);
      expect((workerStore.raw.prepare('SELECT result_json FROM operator_actions WHERE id = ?').get('command-1') as { result_json: string }).result_json).toBe('{"ok":true}');
      expect((workerStore.raw.prepare('SELECT published_at_ms AS atMs FROM outbox_events WHERE session_id = ?').get('session') as { atMs: number }).atMs).toBe(21);

      expect(await workerStore.fallbackCommentPersistenceToSync()).toBe(true);
      workerStore.raw.exec('BEGIN IMMEDIATE');
      const fallbackStartedAt = performance.now();
      workerStore.transactionForTransition(() => {
        workerStore.setRoundStatus('round', 'COMPLETED', 30);
        workerStore.markQuestion('qid', 'CLOSED', 30);
        workerStore.saveAudienceState('round', 2, { queue: ['u1', 'u2'] }, 30);
      });
      expect(performance.now() - fallbackStartedAt).toBeLessThan(50);
      workerStore.raw.exec('ROLLBACK');
      expect(await workerStore.fallbackCommentPersistenceToSync()).toBe(true);
      expect((workerStore.raw.prepare('SELECT status FROM rounds WHERE id = ?').get('round') as { status: string }).status).toBe('COMPLETED');
      expect(workerStore.roundQuestions('round')[0]).toMatchObject({ status: 'CLOSED', closedAtMs: 30 });
      expect(workerStore.loadAudienceState('round')).toEqual({ queue: ['u1', 'u2'] });
    } finally {
      if (workerStore.raw.inTransaction) workerStore.raw.exec('ROLLBACK');
      await workerStore.closeAsync();
    }
  }, 10_000);

  it('replays an unacked ANSWER after the worker is terminated', async () => {
    const { store } = fixture();
    const writer = new CommentBatchWriter(store.path, { warn: () => {} });
    try {
      await writer.waitUntilReady();
      const payload = oneAnswerBatch();
      payload.players = Array.from({ length: 2_000 }, (_, index) => [
        `MOCK:u${index}`, 'MOCK', `u${index}`, `Player ${index}`, null, 10, 10,
      ]);
      payload.processed_events = Array.from({ length: 2_000 }, (_, index) => ['MOCK', `event-${index}`, 'qid', 10]);
      writer.enqueue(payload);
      await writer.terminateWorkerForTest();
      expect(await writer.flush(10_000)).toBe(true);
      expect((store.raw.prepare('SELECT COUNT(*) AS n FROM answers').get() as { n: number }).n).toBe(1);
      expect((store.raw.prepare('SELECT COUNT(*) AS n FROM players').get() as { n: number }).n).toBe(2_000);
      expect((store.raw.prepare('SELECT COUNT(*) AS n FROM processed_events').get() as { n: number }).n).toBe(2_000);
    } finally {
      await writer.close();
      store.close();
    }
  }, 20_000);

  it('retries a temporarily locked SQLite database without blocking the main thread', async () => {
    const { store } = fixture();
    const warnings: string[] = [];
    const writer = new CommentBatchWriter(store.path, { warn: (message) => warnings.push(message) });
    try {
      await writer.waitUntilReady();
      store.raw.exec('BEGIN IMMEDIATE');
      const release = setTimeout(() => store.raw.exec('ROLLBACK'), 150);
      writer.enqueue(oneAnswerBatch());
      expect(await writer.flush(4_000)).toBe(true);
      clearTimeout(release);
      expect((store.raw.prepare('SELECT COUNT(*) AS n FROM answers').get() as { n: number }).n).toBe(1);
      expect(warnings).toEqual([]);
    } finally {
      if (store.raw.inTransaction) store.raw.exec('ROLLBACK');
      await writer.close();
      store.close();
    }
  }, 10_000);

  it('drains pending rows on shutdown and keeps acknowledged data after reopening', async () => {
    const { directory, store } = fixture();
    const writer = new CommentBatchWriter(store.path, { warn: () => {} });
    await writer.waitUntilReady();
    writer.enqueue(oneAnswerBatch());
    await writer.close();
    store.close();

    const reopened = new Store(join(directory, 'quiz.db'));
    try {
      expect((reopened.raw.prepare('SELECT COUNT(*) AS n FROM answers').get() as { n: number }).n).toBe(1);
      expect((reopened.raw.prepare('SELECT COUNT(*) AS n FROM round_players').get() as { n: number }).n).toBe(1);
    } finally {
      reopened.close();
    }
  }, 10_000);

  it('restarts a terminated worker while draining on shutdown', async () => {
    const { store } = fixture();
    const writer = new CommentBatchWriter(store.path, { warn: () => {} });
    await writer.waitUntilReady();
    writer.enqueue(oneAnswerBatch());
    await writer.terminateWorkerForTest();
    await writer.close();
    expect((store.raw.prepare('SELECT COUNT(*) AS n FROM answers').get() as { n: number }).n).toBe(1);
    store.close();
  }, 15_000);

  it('replays every accepted ANSWER after the worker dies and stays in sync through round completion', async () => {
    const { store } = fixture();
    const warnings: string[] = [];
    const workerStore = new Store(store.path, {
      commentPersistenceMode: 'worker',
      warn: (message) => warnings.push(message),
    });
    store.close();
    const writer = (workerStore as unknown as { commentBatchWriter: CommentBatchWriter }).commentBatchWriter;
    try {
      workerStore.beginCommentPersistenceRound('round-1');
      await writer.waitUntilReady();
      const worker = (writer as unknown as { worker: import('node:worker_threads').Worker | null }).worker;
      if (!worker) throw new Error('SQLite worker did not start.');
      vi.spyOn(worker, 'postMessage').mockImplementation(() => {});
      const answeredPlayerIds = new Set<string>();
      const roundPlayerIds = new Set<string>();
      const characters = new Map<string, string>();
      const accepted = 20;
      workerStore.beginCommentBatch({
        roundId: 'round', questionInstanceId: 'qid', answeredPlayerIds, roundPlayerIds, characters,
      });
      for (let index = 0; index < accepted; index += 1) {
        const sourceUserId = `fallback-${index}`;
        const playerId = workerStore.createPlayer('MOCK', sourceUserId, `Player ${index}`, 100 + index);
        expect(workerStore.markEventProcessed('MOCK', `answer-${index}`, 'qid', 100 + index)).toBe(true);
        expect(workerStore.insertAnswer({
          questionInstanceId: 'qid', roundId: 'round', playerId, option: 'A',
          receivedAtMs: 100 + index, sourceEventId: `answer-${index}`,
        })).toBe(true);
      }
      workerStore.commitCommentBatch();
      workerStore.endCommentBatch();
      expect(writer.diagnostics().queuedRows).toBeGreaterThan(0);
      await vi.waitFor(() => expect(writer.diagnostics().inFlight).toBe(true), { timeout: 2_000 });
      await writer.terminateWorkerForTest();
      await workerStore.awaitCommentPersistenceReady();
      expect(workerStore.usesCommentPersistenceWorker).toBe(false);
      expect((workerStore.raw.prepare('SELECT COUNT(*) AS n FROM answers WHERE round_id = ?').get('round') as { n: number }).n).toBe(accepted);
      expect((workerStore.raw.prepare('SELECT COUNT(*) AS n FROM processed_events WHERE question_instance_id = ?').get('qid') as { n: number }).n).toBe(accepted);
      expect(writer.diagnostics().queuedRows).toBe(0);
      expect(warnings).toHaveLength(1);
      expect(warnings[0]).toContain('worker thoát');

      workerStore.beginCommentPersistenceRound('round-2');
      expect(workerStore.usesCommentPersistenceWorker).toBe(false);
      workerStore.transaction(() => workerStore.setRoundStatus('round', 'COMPLETED', 200));
      expect((workerStore.raw.prepare('SELECT status FROM rounds WHERE id = ?').get('round') as { status: string }).status).toBe('COMPLETED');
    } finally {
      await workerStore.closeAsync();
    }
  }, 15_000);

  it('coalesces unchanged player touches to at most once per minute and persists changed identity', async () => {
    const { store: seedStore } = fixture();
    seedStore.raw.prepare(
      'INSERT INTO players (id, source, source_user_id, display_name, unique_id, first_seen_at_ms, last_seen_at_ms) VALUES (?, ?, ?, ?, ?, ?, ?)',
    ).run('MOCK:viewer', 'MOCK', 'viewer', 'Viewer', 'viewer-id', 1, 1);
    const workerStore = new Store(seedStore.path, { commentPersistenceMode: 'worker', warn: () => {} });
    seedStore.close();
    const writer = (workerStore as unknown as { commentBatchWriter: CommentBatchWriter }).commentBatchWriter;
    const enqueue = vi.spyOn(writer, 'enqueue');
    const touchInBatch = (displayName: string, now: number, uniqueId: string | null = 'viewer-id') => {
      workerStore.beginCommentBatch({
        roundId: 'round', questionInstanceId: 'qid',
        answeredPlayerIds: new Set(), roundPlayerIds: new Set(), characters: new Map(),
      });
      workerStore.touchPlayer('MOCK:viewer', displayName, now, uniqueId);
      workerStore.commitCommentBatch();
    };
    try {
      await workerStore.awaitCommentPersistenceReady();
      touchInBatch('Viewer', 10_000);
      await workerStore.flushCommentPersistence(5_000, false, 'initial-player-touch');
      expect(enqueue).toHaveBeenCalledTimes(1);
      expect((enqueue.mock.calls[0]?.[0] as CommentWritePayload | undefined)?.touches).toHaveLength(1);

      touchInBatch('Viewer', 11_000);
      touchInBatch('Viewer', 69_999);
      expect(enqueue).toHaveBeenCalledTimes(1);
      expect((workerStore.raw.prepare('SELECT last_seen_at_ms FROM players WHERE id = ?').get('MOCK:viewer') as { last_seen_at_ms: number }).last_seen_at_ms)
        .toBe(10_000);

      touchInBatch('Viewer', 70_000);
      await workerStore.flushCommentPersistence(5_000, false, 'minute-player-touch');
      expect(enqueue).toHaveBeenCalledTimes(2);
      expect((enqueue.mock.calls[1]?.[0] as CommentWritePayload | undefined)?.touches).toHaveLength(1);
      expect((workerStore.raw.prepare('SELECT last_seen_at_ms FROM players WHERE id = ?').get('MOCK:viewer') as { last_seen_at_ms: number }).last_seen_at_ms)
        .toBe(70_000);

      touchInBatch('Viewer renamed', 70_100, 'viewer-id-new');
      await workerStore.flushCommentPersistence(5_000, false, 'changed-player-identity');
      expect(enqueue).toHaveBeenCalledTimes(3);
      expect((enqueue.mock.calls[2]?.[0] as CommentWritePayload | undefined)?.touches).toHaveLength(1);
      expect(workerStore.raw.prepare('SELECT display_name, unique_id, last_seen_at_ms FROM players WHERE id = ?').get('MOCK:viewer'))
        .toEqual({ display_name: 'Viewer renamed', unique_id: 'viewer-id-new', last_seen_at_ms: 70_100 });
    } finally {
      await workerStore.closeAsync();
    }

    const reopenedStore = new Store(seedStore.path);
    try {
      expect(reopenedStore.raw.prepare('SELECT display_name, unique_id, last_seen_at_ms FROM players WHERE id = ?').get('MOCK:viewer'))
        .toEqual({ display_name: 'Viewer renamed', unique_id: 'viewer-id-new', last_seen_at_ms: 70_100 });
    } finally {
      reopenedStore.close();
    }
  }, 15_000);

  it('falls back after a 10-second missing ACK without a long event-loop stall', async () => {
    vi.stubEnv('QUIZ_PERSIST_PIPELINE', '0');
    const { store } = fixture();
    const warnings: string[] = [];
    const workerStore = new Store(store.path, {
      commentPersistenceMode: 'worker',
      warn: (message) => warnings.push(message),
    });
    store.close();
    const writer = (workerStore as unknown as { commentBatchWriter: CommentBatchWriter }).commentBatchWriter;
    const loopDelay = monitorEventLoopDelay({ resolution: 10 });
    loopDelay.enable();
    let eventLoopMaxMs = 0;
    try {
      await writer.waitUntilReady();
      const worker = (writer as unknown as { worker: import('node:worker_threads').Worker | null }).worker;
      if (!worker) throw new Error('SQLite worker did not start.');
      vi.spyOn(worker, 'postMessage').mockImplementation(() => {});
      workerStore.saveAudienceState('round', 1, { queue: ['u1'] }, 10);
      await vi.waitFor(() => expect(writer.diagnostics().inFlight).toBe(true), { timeout: 2_000 });
      await vi.waitFor(() => expect(workerStore.usesCommentPersistenceWorker).toBe(false), {
        timeout: 12_000,
        interval: 25,
      });
      await workerStore.awaitCommentPersistenceReady();
      expect(workerStore.loadAudienceState('round')).toEqual({ queue: ['u1'] });
      expect(writer.diagnostics().queuedRows).toBe(0);
      expect(warnings).toHaveLength(1);
      expect(warnings[0]).toContain('không có ACK sau 10000 ms');
    } finally {
      loopDelay.disable();
      eventLoopMaxMs = Number((loopDelay.max / 1_000_000).toFixed(2));
      await workerStore.closeAsync();
    }
    expect(eventLoopMaxMs).toBeLessThan(250);
  }, 20_000);
});
