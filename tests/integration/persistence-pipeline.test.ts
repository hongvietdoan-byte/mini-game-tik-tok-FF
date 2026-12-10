import type { Worker } from 'node:worker_threads';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Store } from '@quiz/persistence';
import { CommentBatchWriter, type CommentWritePayload } from '../../packages/persistence/src/comment-batch-writer';
import { removeTestTempRoot, testTempRoot } from '../support/repoTemp';

const tempRoots: string[] = [];
type CapturedBatch = { items: { table: string; rows: (string | number | null)[][] }[]; ackSeq: number };

function createStore() {
  const root = testTempRoot('persist-pipeline-integration-');
  tempRoots.push(root);
  const store = new Store(`${root}/quiz.db`, { commentPersistenceMode: 'worker', warn: () => {} });
  store.raw.exec(`
    INSERT INTO theme_packs (id, name, schema_version, pack_version, manifest_json) VALUES ('pack', 'pack', 1, '1', '{}');
    INSERT INTO subtopics (id, pack_id, name) VALUES ('topic', 'pack', 'topic');
    INSERT INTO questions (id, pack_id, subtopic_id, prompt, options_json, correct_option_id, difficulty, verification_status, approval_status)
      VALUES ('question', 'pack', 'topic', 'prompt', '[]', 'A', 'EASY', 'OPERATOR_VERIFIED', 'APPROVED');
    INSERT INTO live_sessions (id, name, mode, pack_id, config_json, created_at_ms) VALUES ('session', 'session', 'MOCK', 'pack', '{}', 1);
  `);
  return store;
}

function players(prefix: string, count: number): CommentWritePayload {
  return { players: Array.from({ length: count }, (_, index) => {
    const id = `${prefix}-${index}`;
    return [`MOCK:${id}`, 'MOCK', id, `Player ${id}`, null, 10, 10];
  }) };
}

function writerFor(store: Store) {
  return (store as unknown as { commentBatchWriter: CommentBatchWriter }).commentBatchWriter;
}

afterEach(() => {
  vi.unstubAllEnvs();
  for (const root of tempRoots.splice(0)) removeTestTempRoot(root);
});

describe('persistence pipeline Store integration', () => {
  it('keeps the legacy 4k message and sequence order when the pipeline flag is off', async () => {
    vi.stubEnv('QUIZ_PERSIST_COALESCE', '0');
    vi.stubEnv('QUIZ_PERSIST_PIPELINE', '1');
    const store = createStore();
    const writer = writerFor(store);
    try {
      await writer.waitUntilReady();
      writer.pauseDispatchForTest();
      const worker = (writer as unknown as { worker: Worker | null }).worker;
      if (!worker) throw new Error('SQLite worker did not start.');
      const postSpy = vi.spyOn(worker, 'postMessage');
      writer.enqueue(players('legacy', 8_000));
      writer.resumeDispatchForTest();
      expect(await writer.flush(30_000)).toBe(true);

      const batches = postSpy.mock.calls.map(([message]) => message as Partial<CapturedBatch>)
        .filter((message): message is CapturedBatch => Array.isArray(message.items) && Number.isInteger(message.ackSeq));
      expect(batches.map((batch) => batch.ackSeq)).toEqual([1, 2]);
      expect(batches.map((batch) => batch.items.reduce((sum, item) => sum + item.rows.length, 0))).toEqual([4_000, 4_000]);
      expect(writer.diagnostics()).not.toHaveProperty('inFlightBatchCount');
      expect((store.raw.prepare('SELECT COUNT(*) AS n FROM players').get() as { n: number }).n).toBe(8_000);
    } finally {
      await store.closeAsync();
    }
  }, 60_000);

  it('uses two in-flight 16k batches only when both opt-in flags are set', async () => {
    vi.stubEnv('QUIZ_PERSIST_COALESCE', '1');
    vi.stubEnv('QUIZ_PERSIST_PIPELINE', '1');
    const store = createStore();
    const writer = writerFor(store);
    try {
      await writer.waitUntilReady();
      writer.pauseDispatchForTest();
      const worker = (writer as unknown as { worker: Worker | null }).worker;
      if (!worker) throw new Error('SQLite worker did not start.');
      const postSpy = vi.spyOn(worker, 'postMessage');
      for (let segment = 0; segment < 8; segment += 1)
        writer.enqueue(players(`pipeline-${segment}`, 4_000), undefined, { atomic: true });
      writer.resumeDispatchForTest();
      await vi.waitFor(() => expect(writer.diagnostics().inFlightBatchCount).toBe(2), { timeout: 2_000 });

      const batches = postSpy.mock.calls.map(([message]) => message as Partial<CapturedBatch>)
        .filter((message): message is CapturedBatch => Array.isArray(message.items) && Number.isInteger(message.ackSeq));
      expect(batches).toHaveLength(2);
      expect(batches[0]!.ackSeq).toBeLessThan(batches[1]!.ackSeq);
      expect(batches.map((batch) => batch.items.reduce((sum, item) => sum + item.rows.length, 0))).toEqual([16_000, 16_000]);
      expect(await writer.flush(30_000)).toBe(true);
      expect(writer.diagnostics().inFlightBatchCount).toBe(0);
      expect((store.raw.prepare('SELECT COUNT(*) AS n FROM players').get() as { n: number }).n).toBe(32_000);
    } finally {
      await store.closeAsync();
    }
  }, 60_000);
});
