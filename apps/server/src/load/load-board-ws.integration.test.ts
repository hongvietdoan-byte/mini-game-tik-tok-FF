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
});
