import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import WebSocket from 'ws';
import { describe, expect, it, vi } from 'vitest';
import { CinemaAdminPushPayloadSchema, CinemaStatePushPayloadSchema, LoadBoardSnapshotSchema } from '@quiz/contracts';
import { ManualScheduler } from '@quiz/live-adapters';
import { Store } from '@quiz/persistence';
import { removeTestTempRootAsync, testTempRootAsync } from '../support/repoTemp';
import { buildApp } from '../../apps/server/src/app';

const TOKEN = 'cinema-ws-push-integration-token';
type WsRecord = { type?: string; payload?: Record<string, unknown>; serverTimeMs?: number };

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

function deepKeyPaths(value: unknown, prefix = ''): string[] {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return [];
  return Object.entries(value).flatMap(([key, child]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    return [path, ...deepKeyPaths(child, path)];
  }).sort();
}

async function closeSocket(socket: WebSocket | null): Promise<void> {
  if (!socket || socket.readyState === WebSocket.CLOSED) return;
  await new Promise<void>((resolve) => {
    const timer = setTimeout(() => {
      socket.terminate();
      resolve();
    }, 1_000);
    socket.once('close', () => {
      clearTimeout(timer);
      resolve();
    });
    socket.close();
  });
}

describe('Cinema WebSocket push', () => {
  it('sends full public state to both roles, admin data only to admin, and advances both revisions', async () => {
    vi.stubEnv('QUIZ_CINEMA_WS_PUSH', '1');
    const root = await testTempRootAsync('quiz-cinema-ws-push-');
    const store = new Store(join(root, 'data', 'quiz.db'));
    const scheduler = new ManualScheduler(10_000);
    scheduler.advance(0.5);
    const quiz = await buildApp({ store, scheduler, adminToken: TOKEN, cinemaEnabled: true });
    let overlay: WebSocket | null = null;
    let admin: WebSocket | null = null;
    try {
      await quiz.app.listen({ host: '127.0.0.1', port: 0 });
      const port = (quiz.app.server.address() as AddressInfo).port;
      const httpState = (await quiz.app.inject('/api/cinema/state')).json();
      overlay = new WebSocket(`ws://127.0.0.1:${port}/ws`);
      admin = new WebSocket(`ws://127.0.0.1:${port}/ws`);
      await Promise.all([overlay, admin].map((socket) => new Promise<void>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('Timed out opening Cinema WebSocket.')), 5_000);
        socket.once('open', () => { clearTimeout(timer); resolve(); });
        socket.once('error', (error) => { clearTimeout(timer); reject(error); });
      })));

      const overlayTypes: string[] = [];
      overlay.on('message', (data) => {
        try { overlayTypes.push((JSON.parse(String(data)) as WsRecord).type ?? ''); }
        catch { overlayTypes.push('invalid-json'); }
      });
      const overlayStatePromise = nextType(overlay, 'CINEMA_STATE');
      const appStatePromise = nextType(admin, 'app-state');
      const adminStatePromise = nextType(admin, 'CINEMA_STATE');
      const adminDataPromise = nextType(admin, 'CINEMA_ADMIN');
      const loadBoardPromise = nextType(admin, 'LOAD_BOARD');
      overlay.send(JSON.stringify({ type: 'HELLO', role: 'overlay' }));
      admin.send(JSON.stringify({ type: 'HELLO', role: 'admin', token: TOKEN }));
      const [overlayState, appState, adminState, adminData, loadBoard] = await Promise.all([
        overlayStatePromise, appStatePromise, adminStatePromise, adminDataPromise, loadBoardPromise,
      ]);

      const { revision: _revision, serverTimeMs: _serverTimeMs, ...expectedPublicState } = httpState;
      expect(deepKeyPaths(overlayState.payload?.state)).toEqual(deepKeyPaths(expectedPublicState));
      expect(deepKeyPaths(adminState.payload?.state)).toEqual(deepKeyPaths(expectedPublicState));
      expect(overlayState.payload?.revision).toBe(httpState.revision);
      expect(CinemaStatePushPayloadSchema.safeParse(overlayState.payload).success).toBe(true);
      expect(CinemaStatePushPayloadSchema.safeParse(adminState.payload).success).toBe(true);
      expect(CinemaAdminPushPayloadSchema.safeParse(adminData.payload).success).toBe(true);
      expect(LoadBoardSnapshotSchema.safeParse(loadBoard.payload).success).toBe(true);
      expect(Number.isInteger(overlayState.serverTimeMs)).toBe(true);
      expect(Number.isInteger(adminState.serverTimeMs)).toBe(true);
      expect(Number.isInteger(adminData.serverTimeMs)).toBe(true);
      expect(Number.isInteger(loadBoard.serverTimeMs)).toBe(true);
      expect(Number.isInteger(appState.serverTimeMs)).toBe(true);
      expect(adminData.payload).toMatchObject({ media: [], jobs: [], likes: { leaders: [], approximate: true } });
      expect(Number(adminData.payload?.revision)).toBeGreaterThan(0);
      await new Promise((resolve) => setTimeout(resolve, 25));
      expect(overlayTypes).not.toContain('CINEMA_ADMIN');

      const changedState = nextType(overlay, 'CINEMA_STATE');
      const changedAdmin = nextType(admin, 'CINEMA_ADMIN');
      const changeRequestedAt = scheduler.now();
      const changed = await quiz.app.inject({
        method: 'POST', url: '/api/mc/visibility',
        headers: { authorization: `Bearer ${TOKEN}` },
        payload: { mode: 'MANUAL_SHOW' },
      });
      expect(changed.statusCode).toBe(200);
      scheduler.advance(50);
      const [stateMessage, adminMessage] = await Promise.all([changedState, changedAdmin]);
      expect(Number(stateMessage.payload?.revision)).toBeGreaterThan(Number(overlayState.payload?.revision));
      const pushedState = stateMessage.payload?.state as { cinema?: { mc?: { visible?: boolean } } } | undefined;
      expect(pushedState?.cinema?.mc?.visible).toBe(true);
      expect(Number(adminMessage.payload?.revision)).toBeGreaterThan(Number(adminData.payload?.revision));
      expect(stateMessage.serverTimeMs).toBeLessThanOrEqual(changeRequestedAt + 50);
    } finally {
      await closeSocket(overlay);
      await closeSocket(admin);
      await quiz.close();
      store.close();
      await removeTestTempRootAsync(root);
      vi.unstubAllEnvs();
    }
  }, 60_000);
});
