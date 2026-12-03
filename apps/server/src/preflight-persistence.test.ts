import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { ManualScheduler } from '@quiz/live-adapters';
import { Store } from '@quiz/persistence';
import { testTempRootAsync } from '../../../tests/support/tempRoot';
import { buildApp, type QuizApp } from './app';

const TOKEN = 'persistence-preflight-test-token';
const opened: { root: string; store: Store; quiz: QuizApp }[] = [];

afterEach(async () => {
  for (const entry of opened.splice(0)) {
    await entry.quiz.close().catch(() => {});
    await entry.store.closeAsync();
    await rm(entry.root, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  }
});

describe('preflight comment persistence', () => {
  it('keeps startup worker failure as one WARN and continues with sync', async () => {
    const root = await testTempRootAsync('quiz-persistence-preflight-');
    const warnings: string[] = [];
    const store = new Store(join(root, 'data', 'quiz.db'), {
      commentPersistenceMode: 'worker',
      warn: (message) => warnings.push(message),
    });
    const writer = (store as unknown as {
      commentBatchWriter: { terminateWorkerForTest(): Promise<number> };
    }).commentBatchWriter;
    await writer.terminateWorkerForTest();
    await store.awaitCommentPersistenceReady();
    const quiz = await buildApp({
      store,
      scheduler: new ManualScheduler(),
      adminToken: TOKEN,
      repositoryRoot: process.cwd(),
    });
    opened.push({ root, store, quiz });

    const response = await quiz.app.inject({
      method: 'GET',
      url: '/api/preflight',
      headers: { authorization: `Bearer ${TOKEN}` },
    });
    const body = response.json() as { checks: { id: string; status: string; reason: string }[] };
    const persistenceChecks = body.checks.filter((check) => check.id === 'commentPersistence');
    expect(response.statusCode).toBe(200);
    expect(persistenceChecks).toHaveLength(1);
    expect(persistenceChecks[0]).toMatchObject({ status: 'WARN' });
    expect(persistenceChecks[0]?.reason).toContain('đang tiếp tục bằng ghi đồng bộ');
    expect(store.usesCommentPersistenceWorker).toBe(false);
    expect(warnings).toHaveLength(1);
  });
});
