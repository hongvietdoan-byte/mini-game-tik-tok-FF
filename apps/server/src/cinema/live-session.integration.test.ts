import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { performance } from 'node:perf_hooks';
import WebSocket from 'ws';
import { describe, expect, it, vi } from 'vitest';
import { hashTikTokUserId, ManualScheduler, MockAdapter, RealScheduler, TikTokLiveAdapter, type TikTokConnectionLike } from '@quiz/live-adapters';
import { Store } from '@quiz/persistence';
import { removeTestTempRootAsync, testTempRootAsync } from '../../../../tests/support/repoTemp';
import { buildApp } from '../app';

const TOKEN = 'cinema-live-session-integration-token';
const AUTH = { authorization: `Bearer ${TOKEN}` };

class FakeTikTokConnection implements TikTokConnectionLike {
  private handlers = new Map<string, Array<(data: any) => void>>();
  async connect() { return { roomId: 'fake-v3-room' }; }
  async disconnect() {}
  on(event: string, callback: (data: any) => void) {
    this.handlers.set(event, [...(this.handlers.get(event) ?? []), callback]);
  }
  removeAllListeners(event?: string) {
    if (event) this.handlers.delete(event);
    else this.handlers.clear();
  }
  emit(event: string, data: unknown) {
    for (const callback of this.handlers.get(event) ?? []) callback(data);
  }
}

function nextAppState(socket: WebSocket): Promise<{ type: string; payload: { appMode: string; modeEpoch: number; features: { cinema: boolean; liveConnected: boolean } } }> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => { cleanup(); reject(new Error('Timeout waiting for app-state.')); }, 3_000);
    const onMessage = (data: WebSocket.RawData) => {
      const message = JSON.parse(String(data)) as { type?: string; payload?: unknown };
      if (message.type !== 'app-state') return;
      cleanup();
      resolve(message as { type: string; payload: { appMode: string; modeEpoch: number; features: { cinema: boolean; liveConnected: boolean } } });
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

function nextPositiveCinemaHypeState(socket: WebSocket, timeoutMs: number): Promise<number> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => { cleanup(); reject(new Error(`Timeout waiting for positive Hype state after ${timeoutMs} ms.`)); }, timeoutMs);
    const onMessage = (data: WebSocket.RawData) => {
      let message: unknown;
      try { message = JSON.parse(String(data)); } catch { return; }
      if (!message || typeof message !== 'object') return;
      const value = message as { type?: unknown; payload?: { state?: { cinema?: { hype?: { energy?: unknown } } } } };
      if (value.type !== 'CINEMA_STATE' || typeof value.payload?.state?.cinema?.hype?.energy !== 'number') return;
      const energy = value.payload.state.cinema.hype.energy;
      if (energy <= 0) return;
      cleanup();
      resolve(energy);
    };
    function cleanup() {
      clearTimeout(timer);
      socket.off('message', onMessage);
    }
    socket.on('message', onMessage);
  });
}

describe('app-owned LiveSession without a Quiz runtime', () => {
  it('ingests TikTok proto v3 count deltas once in Cinema and reads roomUser.total as viewers', async () => {
    const root = await testTempRootAsync('quiz-live-session-tiktok-v3-');
    const store = new Store(join(root, 'data', 'quiz.db'));
    const scheduler = new ManualScheduler(10_000);
    const connection = new FakeTikTokConnection();
    const adapter = new TikTokLiveAdapter({ username: '@fake_v3_room', scheduler, createConnection: () => connection });
    let viewerCount: number | null = null;
    adapter.onViewerCount((count) => { viewerCount = count; });
    const quiz = await buildApp({
      store, scheduler, adminToken: TOKEN, cinemaEnabled: true, adapterFactory: () => adapter,
    });
    try {
      const connected = await quiz.app.inject({ method: 'POST', url: '/api/live/connect', headers: AUTH, payload: {
        config: { mode: 'TIKTOK', tiktokUsername: '@fake_v3_room', packId: 'cinema-v3' },
      } });
      expect(connected.statusCode, connected.body).toBe(200);
      const initial = await quiz.app.inject('/api/cinema/state');
      const mode = await quiz.app.inject({ method: 'PATCH', url: '/api/cinema/mode', headers: AUTH, payload: {
        commandId: 'v3-like-count-to-cinema', expectedRevision: initial.json().modeEpoch, appMode: 'CINEMA',
      } });
      expect(mode.statusCode, mode.body).toBe(200);

      const repeated = {
        common: { msgId: 'v3-same-msg', createTime: '1800000000000' },
        count: 15, total: '5300', user: { id: 'private-tiktok-user-105', nickname: 'Viewer V3', displayId: 'viewer_v3' },
      };
      for (let index = 0; index < 7; index++) {
        if (index > 0) scheduler.advance(2_500);
        connection.emit('like', { ...repeated, common: { ...repeated.common, msgId: `v3-like-${index}` } });
        if (index === 0) connection.emit('like', { ...repeated, common: { ...repeated.common, msgId: 'v3-like-0' } });
      }
      connection.emit('roomUser', { common: {}, ranks: [], total: '282', popularity: 0, totalUser: 654, anonymous: 63 });
      expect(viewerCount).toBe(282);

      scheduler.advance(5_000);
      const leaders = await quiz.app.inject({ url: '/api/cinema/likes/top', headers: AUTH });
      expect(leaders.json().leaders).toContainEqual(expect.objectContaining({ safeDisplayName: 'Viewer V3', likeCount: 105, countedLikes: 105 }));
      const state = await quiz.app.inject('/api/cinema/state');
      expect(state.json().cinema.audience.slots).toContainEqual(expect.objectContaining({
        playerId: hashTikTokUserId('private-tiktok-user-105'),
      }));
    } finally {
      await quiz.close();
      store.close();
      await removeTestTempRootAsync(root);
    }
  });

  it('connects once, emits app-state, dedupes Cinema likes, and is reused by a matching Quiz session', async () => {
    const root = await testTempRootAsync('quiz-live-session-app-');
    const store = new Store(join(root, 'data', 'quiz.db'));
    const scheduler = new ManualScheduler(10_000);
    const adapter = new MockAdapter();
    const factory = vi.fn(() => adapter);
    const connect = vi.spyOn(adapter, 'connect');
    const listenLikes = vi.spyOn(adapter, 'onLike');
    const listenLikeBatches = vi.spyOn(adapter, 'onLikeBatch');
    const quiz = await buildApp({
      store, scheduler, adminToken: TOKEN, cinemaEnabled: true, adapterFactory: factory,
    });
    let socket: WebSocket | null = null;
    try {
      await quiz.app.listen({ host: '127.0.0.1', port: 0 });
      const port = (quiz.app.server.address() as AddressInfo).port;
      socket = new WebSocket(`ws://127.0.0.1:${port}/ws`);
      await new Promise<void>((resolve, reject) => {
        socket!.once('open', resolve);
        socket!.once('error', reject);
      });
      const initialState = nextAppState(socket);
      socket.send(JSON.stringify({ type: 'HELLO', role: 'overlay' }));
      expect((await initialState).payload).toEqual({
        appMode: 'QUIZ', modeEpoch: 0, features: { cinema: true, liveConnected: false },
      });

      const config = { mode: 'MOCK', packId: 'cinema-live-session', allowDemoQuestions: true };
      const connectedState = nextAppState(socket);
      const connected = await quiz.app.inject({ method: 'POST', url: '/api/live/connect', headers: AUTH, payload: { config } });
      expect(connected.statusCode).toBe(200);
      expect(await connectedState).toMatchObject({ payload: { features: { cinema: true, liveConnected: true } } });
      expect(quiz.runtime()).toBeNull();
      expect(factory).toHaveBeenCalledTimes(1);
      expect(connect).toHaveBeenCalledTimes(1);
      expect(listenLikes).not.toHaveBeenCalled();
      expect(listenLikeBatches).toHaveBeenCalledTimes(1);

      const cinemaState = await quiz.app.inject('/api/cinema/state');
      const modeState = nextAppState(socket);
      const switched = await quiz.app.inject({ method: 'PATCH', url: '/api/cinema/mode', headers: AUTH, payload: {
        commandId: 'switch-to-cinema', expectedRevision: cinemaState.json().modeEpoch, appMode: 'CINEMA',
      } });
      expect(switched.statusCode).toBe(200);
      expect(await modeState).toMatchObject({ payload: { appMode: 'CINEMA', modeEpoch: 1 } });

      const like = { playerId: 'opaque-player-1', displayName: 'Viewer 1', likeCount: 60, receivedAtMs: scheduler.now(), eventId: 'provider-like-1' };
      adapter.emitLike(like);
      adapter.emitLike(like);
      scheduler.advance(5_000);
      adapter.emitLike({ ...like, receivedAtMs: scheduler.now(), eventId: 'provider-like-2' });
      scheduler.advance(5_000);
      adapter.emitLike({ ...like, receivedAtMs: scheduler.now(), eventId: 'provider-like-3' });
      scheduler.advance(10_000);
      const top = await quiz.app.inject({ url: '/api/cinema/likes/top', headers: AUTH });
      expect(top.json().leaders).toContainEqual(expect.objectContaining({ likeCount: 120 }));
      expect((await quiz.app.inject('/api/cinema/state')).json().cinema.audience.slots)
        .toContainEqual(expect.objectContaining({ playerId: 'opaque-player-1' }));

      const mismatch = await quiz.app.inject({ method: 'POST', url: '/api/live/connect', headers: AUTH, payload: {
        config: { mode: 'TIKTOK', tiktokUsername: '@differentroom', packId: 'cinema-live-session', questionsPerRound: 10 },
      } });
      expect(mismatch.statusCode, mismatch.body).toBe(409);
      expect(adapter.status()).toBe('CONNECTED');
      expect(factory).toHaveBeenCalledTimes(1);

      const mismatchedQuiz = await quiz.app.inject({ method: 'POST', url: '/api/sessions', headers: AUTH, payload: {
        name: 'Do not replace Cinema source', config: {
          mode: 'TIKTOK', tiktokUsername: '@differentroom', packId: 'cinema-live-session', questionsPerRound: 10,
        },
      } });
      expect(mismatchedQuiz.statusCode, mismatchedQuiz.body).toBe(409);
      expect(mismatchedQuiz.json()).toMatchObject({ code: 'LIVE_SOURCE_IN_USE' });
      expect(adapter.status()).toBe('CONNECTED');
      expect(factory).toHaveBeenCalledTimes(1);

      const createdQuiz = await quiz.app.inject({ method: 'POST', url: '/api/sessions', headers: AUTH, payload: {
        name: 'Quiz shares the Cinema source', config,
      } });
      expect(createdQuiz.statusCode, createdQuiz.body).toBe(201);
      expect(quiz.runtime()).not.toBeNull();
      expect(factory).toHaveBeenCalledTimes(1);
      expect(connect).toHaveBeenCalledTimes(1);
    } finally {
      if (socket && socket.readyState !== WebSocket.CLOSED) {
        await new Promise<void>((resolve) => { socket!.once('close', resolve); socket!.close(); });
      }
      await quiz.close();
      store.close();
      await removeTestTempRootAsync(root);
    }
  });

  it('delivers a Hype comment to HTTP-polled and WebSocket-pushed overlay state within 1.5 seconds', async () => {
    const root = await testTempRootAsync('quiz-cinema-hype-delivery-');
    try {
      for (const pushEnabled of [false, true]) {
        vi.stubEnv('QUIZ_CINEMA_WS_PUSH', pushEnabled ? '1' : '0');
        const store = new Store(join(root, `quiz-${pushEnabled ? 'push' : 'poll'}.db`));
        const adapter = new MockAdapter();
        const quiz = await buildApp({
          store, scheduler: new RealScheduler(), adminToken: TOKEN, cinemaEnabled: true, adapterFactory: () => adapter,
        });
        let socket: WebSocket | null = null;
        try {
          if (pushEnabled) {
            await quiz.app.listen({ host: '127.0.0.1', port: 0 });
            const port = (quiz.app.server.address() as AddressInfo).port;
            socket = new WebSocket(`ws://127.0.0.1:${port}/ws`);
            await new Promise<void>((resolve, reject) => {
              socket!.once('open', resolve);
              socket!.once('error', reject);
            });
            const ready = nextAppState(socket);
            socket.send(JSON.stringify({ type: 'HELLO', role: 'overlay' }));
            await ready;
          }

          const connected = await quiz.app.inject({ method: 'POST', url: '/api/live/connect', headers: AUTH, payload: {
            config: { mode: 'MOCK', packId: `cinema-hype-${pushEnabled ? 'push' : 'poll'}`, allowDemoQuestions: true },
          } });
          expect(connected.statusCode, connected.body).toBe(200);
          const initial = await quiz.app.inject('/api/cinema/state');
          const switched = await quiz.app.inject({ method: 'PATCH', url: '/api/cinema/mode', headers: AUTH, payload: {
            commandId: `hype-delivery-mode-${pushEnabled}`, expectedRevision: initial.json().modeEpoch, appMode: 'CINEMA',
          } });
          expect(switched.statusCode, switched.body).toBe(200);
          const beforeHype = await quiz.app.inject('/api/cinema/state');
          const enabled = await quiz.app.inject({ method: 'POST', url: '/api/cinema/hype', headers: AUTH, payload: {
            commandId: `hype-delivery-enable-${pushEnabled}`, expectedRevision: beforeHype.json().revision, enabled: true,
          } });
          expect(enabled.statusCode, enabled.body).toBe(200);

          const startedAt = performance.now();
          const pushedState = pushEnabled ? nextPositiveCinemaHypeState(socket!, 1_500) : null;
          adapter.emit({ userId: 'viewer-hype-delivery', displayName: 'Viewer', text: 'đèn', eventId: `hype-delivery-${pushEnabled}` });
          if (pushedState) {
            expect(await pushedState).toBe(10);
          } else {
            let energy = 0;
            while (performance.now() - startedAt <= 1_500) {
              const polled = await quiz.app.inject('/api/cinema/state');
              energy = polled.json().cinema.hype.energy;
              if (energy > 0) break;
              await new Promise((resolve) => setTimeout(resolve, 25));
            }
            expect(energy).toBe(10);
          }
          const elapsedMs = performance.now() - startedAt;
          expect(elapsedMs).toBeLessThanOrEqual(1_500);
          console.info(`cinema-hype overlay delivery push=${pushEnabled ? 1 : 0} elapsed=${elapsedMs.toFixed(0)}ms`);
        } finally {
          if (socket && socket.readyState !== WebSocket.CLOSED) {
            await new Promise<void>((resolve) => { socket!.once('close', resolve); socket!.close(); });
          }
          await quiz.close();
          store.close();
        }
      }
    } finally {
      vi.unstubAllEnvs();
      await removeTestTempRootAsync(root);
    }
  }, 10_000);
});
