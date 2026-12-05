import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { ManualScheduler, MockAdapter } from '@quiz/live-adapters';
import { Store } from '@quiz/persistence';
import { removeTestTempRootAsync, testTempRootAsync } from '../../../../tests/support/repoTemp';
import { buildApp } from '../app';

const TOKEN = 'cinema-feature-flag-test-token';
const AUTH = { authorization: `Bearer ${TOKEN}` };

describe('Cinema feature flag', () => {
  it('keeps the Quiz snapshot, routes and likes listener disabled without changing a stored Cinema mode', async () => {
    const root = await testTempRootAsync('quiz-cinema-flag-off-');
    const store = new Store(join(root, 'data', 'quiz.db'));
    store.setJsonSetting('app_mode', 'CINEMA', 1_000);
    store.setJsonSetting('mode_epoch', 9, 1_000);
    const adapter = new MockAdapter();
    const listenForLikes = vi.spyOn(adapter, 'onLike');
    const listenForLikeBatches = vi.spyOn(adapter, 'onLikeBatch');
    const quiz = await buildApp({
      store, scheduler: new ManualScheduler(1_000), adminToken: TOKEN,
      adapterFactory: () => adapter,
    });
    try {
      expect((await quiz.app.inject('/api/cinema/state')).statusCode).toBe(404);
      expect((await quiz.app.inject({ method: 'PATCH', url: '/api/cinema/mode', headers: AUTH, payload: {} })).statusCode).toBe(404);
      expect(store.getJsonSetting('app_mode')).toBe('CINEMA');

      const created = await quiz.app.inject({
        method: 'POST', url: '/api/sessions', headers: AUTH,
        payload: { name: 'Cinema feature disabled', config: { mode: 'MOCK', packId: 'flag-off', allowDemoQuestions: true } },
      });
      expect(created.statusCode).toBe(201);
      const { sessionId } = created.json() as { sessionId: string };
      const snapshot = await quiz.app.inject({ method: 'GET', url: `/api/sessions/${sessionId}/state`, headers: AUTH });
      expect(snapshot.statusCode).toBe(200);
      expect(snapshot.json().public).toMatchObject({ appMode: 'QUIZ', cinema: null, features: { cinema: false } });
      expect(listenForLikes).not.toHaveBeenCalled();
      expect(listenForLikeBatches).not.toHaveBeenCalled();
      expect(store.getJsonSetting('app_mode')).toBe('CINEMA');
      expect(store.getJsonSetting('mode_epoch')).toBe(9);
    } finally {
      await quiz.close();
      store.close();
      await removeTestTempRootAsync(root);
    }
  });

  it('exposes Cinema routes, snapshots and likes only when explicitly enabled', async () => {
    const root = await testTempRootAsync('quiz-cinema-flag-on-');
    const store = new Store(join(root, 'data', 'quiz.db'));
    const adapter = new MockAdapter();
    const listenForLikes = vi.spyOn(adapter, 'onLike');
    const listenForLikeBatches = vi.spyOn(adapter, 'onLikeBatch');
    const quiz = await buildApp({
      store, scheduler: new ManualScheduler(1_000), adminToken: TOKEN, cinemaEnabled: true,
      adapterFactory: () => adapter,
    });
    try {
      expect((await quiz.app.inject('/api/cinema/state')).statusCode).toBe(200);
      const created = await quiz.app.inject({
        method: 'POST', url: '/api/sessions', headers: AUTH,
        payload: { name: 'Cinema feature enabled', config: { mode: 'MOCK', packId: 'flag-on', allowDemoQuestions: true } },
      });
      expect(created.statusCode).toBe(201);
      expect(created.json().snapshot.public).toMatchObject({ appMode: 'QUIZ', features: { cinema: true } });
      expect(listenForLikes).not.toHaveBeenCalled();
      expect(listenForLikeBatches).toHaveBeenCalledTimes(1);
    } finally {
      await quiz.close();
      store.close();
      await removeTestTempRootAsync(root);
    }
  });
});
