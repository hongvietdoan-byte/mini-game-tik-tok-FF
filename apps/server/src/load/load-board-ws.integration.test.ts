import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import WebSocket from 'ws';
import { describe, expect, it, vi } from 'vitest';
import { LoadBoardSnapshotSchema } from '@quiz/contracts';
import { ManualScheduler } from '@quiz/live-adapters';
import { Store } from '@quiz/persistence';
import { removeTestTempRootAsync, testTempRootAsync } from '../../../../tests/support/repoTemp';
import { buildApp } from '../app';

const TOKEN = 'load-board-ws-integration-token';
type WsRecord = { type?: string; payload?: unknown };

function nextType(socket: WebSocket, type: string): Promise<WsRecord> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => { cleanup(); reject(new Error(`Timeout waiting for ${type}.`)); }, 3_000);
    const onMessage = (data: WebSocket.RawData) => {
      let message: WsRecord;
      try { message = JSON.parse(String(data)) as WsRecord; }
      catch { return; }
      if (message.type !== type) return;
      cleanup();
      resolve(message);
    };
    const onError = (error: Error) => { cleanup(); reject(error); };
    function cleanup() {
      clearTimeout(timer);
      socket.off('message', onMessage);
      socket.off('error', onError);
    }
    socket.on('message', onMessage);
    socket.on('error', onError);
  });
}

async function closeSocket(socket: WebSocket | null): Promise<void> {
  if (!socket || socket.readyState === WebSocket.CLOSED) return;
  await new Promise<void>((resolve) => { socket.once('close', () => resolve()); socket.close(); });
}

describe('LOAD_BOARD WebSocket', () => {
  it.each([false, true])('sends only to admins at 1 Hz in %s mode without the Cinema push flag', async (cinemaEnabled) => {
    vi.stubEnv('QUIZ_CINEMA_WS_PUSH', '0');
    vi.stubEnv('QUIZ_LOAD_LEVELS_ENABLED', '0');
    const root = await testTempRootAsync('quiz-load-board-ws-');
    const store = new Store(join(root, 'data', 'quiz.db'));
    const scheduler = new ManualScheduler(10_000);
    const quiz = await buildApp({ store, scheduler, adminToken: TOKEN, cinemaEnabled });
    let overlay: WebSocket | null = null;
    let admin: WebSocket | null = null;
    try {
      await quiz.app.listen({ host: '127.0.0.1', port: 0 });
      const port = (quiz.app.server.address() as AddressInfo).port;
      overlay = new WebSocket(`ws://127.0.0.1:${port}/ws`);
      admin = new WebSocket(`ws://127.0.0.1:${port}/ws`);
      await Promise.all([overlay, admin].map((socket) => new Promise<void>((resolve, reject) => {
        socket.once('open', resolve);
        socket.once('error', reject);
      })));

      const overlayTypes: string[] = [];
      const adminMessages: WsRecord[] = [];
      overlay.on('message', (data) => {
        try { overlayTypes.push((JSON.parse(String(data)) as WsRecord).type ?? ''); }
        catch { overlayTypes.push('invalid-json'); }
      });
      admin.on('message', (data) => {
        try { adminMessages.push(JSON.parse(String(data)) as WsRecord); }
        catch { adminMessages.push({ type: 'invalid-json' }); }
      });

      const initialPromise = nextType(admin, 'LOAD_BOARD');
      overlay.send(JSON.stringify({ type: 'HELLO', role: 'overlay' }));
      admin.send(JSON.stringify({ type: 'HELLO', role: 'admin', token: TOKEN }));
      const initial = await initialPromise;
      const initialCount = adminMessages.filter((message) => message.type === 'LOAD_BOARD').length;
      const initialPayload = LoadBoardSnapshotSchema.parse(initial.payload);
      expect(initialPayload).toMatchObject({ level: 'L0', forcedLevel: null });
      expect(initialPayload.history.length).toBe(1);

      for (let second = 0; second < 10; second++) {
        scheduler.advance(1_000);
        await new Promise((resolve) => setTimeout(resolve, 5));
      }

      const boardMessages = adminMessages.filter((message) => message.type === 'LOAD_BOARD');
      const intervalMessages = boardMessages.length - initialCount;
      expect(intervalMessages).toBeGreaterThanOrEqual(9);
      expect(intervalMessages).toBeLessThanOrEqual(11);
      const latest = LoadBoardSnapshotSchema.parse(boardMessages.at(-1)?.payload);
      expect(latest.history.map((point) => point.atMs)).toEqual([10_000, 15_000, 20_000]);
      expect(overlayTypes).not.toContain('LOAD_BOARD');
      expect(overlayTypes).not.toContain('CINEMA_STATE');
    } finally {
      await closeSocket(overlay);
      await closeSocket(admin);
      await quiz.close();
      store.close();
      await removeTestTempRootAsync(root);
      vi.unstubAllEnvs();
    }
  });

  it('requires admin auth, validates a forced level, and publishes manual changes only when enabled', async () => {
    vi.stubEnv('QUIZ_LOAD_LEVELS_ENABLED', '1');
    vi.stubEnv('QUIZ_LOAD_L3_RSS_MB', '16384');
    const root = await testTempRootAsync('quiz-load-level-api-');
    const store = new Store(join(root, 'data', 'quiz.db'));
    const quiz = await buildApp({ store, scheduler: new ManualScheduler(10_000), adminToken: TOKEN, cinemaEnabled: true });
    try {
      const missingAuth = await quiz.app.inject({ method: 'PUT', url: '/api/admin/load-level', payload: { forcedLevel: 'L2' } });
      expect(missingAuth.statusCode).toBe(401);
      const invalid = await quiz.app.inject({ method: 'PUT', url: '/api/admin/load-level', headers: { authorization: `Bearer ${TOKEN}` }, payload: { forcedLevel: 'AUTO' } });
      expect(invalid.statusCode).toBe(422);
      const forced = await quiz.app.inject({ method: 'PUT', url: '/api/admin/load-level', headers: { authorization: `Bearer ${TOKEN}` }, payload: { forcedLevel: 'L2' } });
      expect(forced.statusCode).toBe(200);
      expect(forced.json()).toEqual({ ok: true, level: 'L2', forcedLevel: 'L2' });
      const automatic = await quiz.app.inject({ method: 'PUT', url: '/api/admin/load-level', headers: { authorization: `Bearer ${TOKEN}` }, payload: { forcedLevel: null } });
      expect(automatic.statusCode).toBe(200);
      expect(automatic.json()).toEqual({ ok: true, level: 'L0', forcedLevel: null });
    } finally {
      await quiz.close();
      store.close();
      await removeTestTempRootAsync(root);
      vi.unstubAllEnvs();
    }
  });

  it('logs and publishes one metric snapshot for each effective level transition', async () => {
    vi.stubEnv('QUIZ_LOAD_LEVELS_ENABLED', '1');
    vi.stubEnv('QUIZ_LOAD_L3_RSS_MB', '16384');
    const root = await testTempRootAsync('quiz-load-level-transition-');
    const store = new Store(join(root, 'data', 'quiz.db'));
    const quiz = await buildApp({ store, scheduler: new ManualScheduler(10_000), adminToken: TOKEN, cinemaEnabled: true });
    const info = vi.spyOn(console, 'info').mockImplementation(() => {});
    let admin: WebSocket | null = null;
    try {
      await quiz.app.listen({ host: '127.0.0.1', port: 0 });
      const port = (quiz.app.server.address() as AddressInfo).port;
      admin = new WebSocket(`ws://127.0.0.1:${port}/ws`);
      await new Promise<void>((resolve, reject) => {
        admin!.once('open', resolve);
        admin!.once('error', reject);
      });
      const initialPromise = nextType(admin, 'LOAD_BOARD');
      admin.send(JSON.stringify({ type: 'HELLO', role: 'admin', token: TOKEN }));
      const initial = LoadBoardSnapshotSchema.parse((await initialPromise).payload);
      expect(initial.levelTransition).toBeNull();

      const l2Promise = nextType(admin, 'LOAD_BOARD');
      const l2 = await quiz.app.inject({
        method: 'PUT', url: '/api/admin/load-level',
        headers: { authorization: `Bearer ${TOKEN}` }, payload: { forcedLevel: 'L2' },
      });
      expect(l2.statusCode).toBe(200);
      expect(LoadBoardSnapshotSchema.parse((await l2Promise).payload).levelTransition).toMatchObject({
        level: 'L2', reason: 'admin forced L2',
      });

      const l0Promise = nextType(admin, 'LOAD_BOARD');
      const l0 = await quiz.app.inject({
        method: 'PUT', url: '/api/admin/load-level',
        headers: { authorization: `Bearer ${TOKEN}` }, payload: { forcedLevel: null },
      });
      expect(l0.statusCode).toBe(200);
      expect(LoadBoardSnapshotSchema.parse((await l0Promise).payload).levelTransition).toMatchObject({
        level: 'L0', reason: 'admin removed forced level',
      });
      const logs = info.mock.calls.map(([line]) => String(line));
      expect(logs.filter((line) => line.startsWith('[load-level] '))).toHaveLength(2);
      const windowLogs = logs.filter((line) => line.startsWith('[load-window] '));
      expect(windowLogs).toHaveLength(3);
      const firstWindow = JSON.parse(windowLogs[0]!.slice('[load-window] '.length)) as Record<string, unknown>;
      expect(firstWindow).toEqual(expect.objectContaining({
        t: expect.any(Number), level: 'L0', queueLag: null, rss: expect.any(Number),
      }));
      expect(firstWindow).toHaveProperty('p99');
      expect(firstWindow).toHaveProperty('max');
    } finally {
      await closeSocket(admin);
      await quiz.close();
      store.close();
      await removeTestTempRootAsync(root);
      info.mockRestore();
      vi.unstubAllEnvs();
    }
  });

  it('keeps the load-level API disabled by default until benchmarks authorize activation', async () => {
    vi.stubEnv('QUIZ_LOAD_LEVELS_ENABLED', '0');
    const root = await testTempRootAsync('quiz-load-level-disabled-');
    const store = new Store(join(root, 'data', 'quiz.db'));
    const quiz = await buildApp({ store, scheduler: new ManualScheduler(10_000), adminToken: TOKEN, cinemaEnabled: true });
    try {
      const response = await quiz.app.inject({ method: 'PUT', url: '/api/admin/load-level', headers: { authorization: `Bearer ${TOKEN}` }, payload: { forcedLevel: 'L1' } });
      expect(response.statusCode).toBe(503);
      expect(response.json()).toMatchObject({ code: 'LOAD_LEVELS_DISABLED' });
    } finally {
      await quiz.close();
      store.close();
      await removeTestTempRootAsync(root);
      vi.unstubAllEnvs();
    }
  });
});
