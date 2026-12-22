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

async function waitForImmediateTurns(count = 2): Promise<void> {
  for (let index = 0; index < count; index += 1) await new Promise<void>((resolve) => setImmediate(resolve));
}

describe('app-owned LiveSession without a Quiz runtime', () => {
  it('maps proto v3 likes/chats to seated opaque IDs, rejects ordinary chat, and survives reconnect replay', async () => {
    const root = await testTempRootAsync('quiz-live-session-hype-v3-');
    const store = new Store(join(root, 'data', 'quiz.db'));
    const scheduler = new ManualScheduler(10_000);
    const connections: FakeTikTokConnection[] = [];
    const adapter = new TikTokLiveAdapter({
      username: '@fake_v3_hype_room', scheduler, reconnect: { baseMs: 1_000, maxMs: 5_000 },
      createConnection: () => {
        const connection = new FakeTikTokConnection();
        connections.push(connection);
        return connection;
      },
    });
    const quiz = await buildApp({ store, scheduler, adminToken: TOKEN, cinemaEnabled: true, adapterFactory: () => adapter });
    const rawIds = {
      A: 'private-tiktok-hype-user-A', B: 'private-tiktok-hype-user-B', C: 'private-tiktok-hype-user-C',
      D: 'private-tiktok-hype-user-D', E: 'private-tiktok-hype-user-E',
    } as const;
    const playerIds = Object.fromEntries(Object.entries(rawIds).map(([name, id]) => [name, hashTikTokUserId(id)])) as Record<keyof typeof rawIds, string>;
    const activeConnection = () => connections.at(-1) ?? (() => { throw new Error('TikTok fake connection was not created.'); })();
    const like = (name: keyof typeof rawIds, msgId: string, count: number) => activeConnection().emit('like', {
      common: { msgId, createTime: String(scheduler.now()) },
      count, total: '5300', user: { id: rawIds[name], nickname: `Viewer ${name}` },
    });
    const chat = (name: keyof typeof rawIds, msgId: string, content: string) => activeConnection().emit('chat', {
      common: { msgId, createTime: String(scheduler.now()) },
      content, user: { id: rawIds[name], nickname: `Viewer ${name}` },
    });
    try {
      const connected = await quiz.app.inject({ method: 'POST', url: '/api/live/connect', headers: AUTH, payload: {
        config: { mode: 'TIKTOK', tiktokUsername: '@fake_v3_hype_room', packId: 'cinema-hype-v3' },
      } });
      expect(connected.statusCode, connected.body).toBe(200);
      expect((await quiz.app.inject('/api/cinema/state')).json().liveConnection).toEqual({
        status: 'CONNECTED', username: '@fake_v3_hype_room',
      });
      const initial = await quiz.app.inject('/api/cinema/state');
      const mode = await quiz.app.inject({ method: 'PATCH', url: '/api/cinema/mode', headers: AUTH, payload: {
        commandId: 'hype-v3-mode', expectedRevision: initial.json().modeEpoch, appMode: 'CINEMA',
      } });
      expect(mode.statusCode, mode.body).toBe(200);
      const beforeHype = await quiz.app.inject('/api/cinema/state');
      const enabled = await quiz.app.inject({ method: 'POST', url: '/api/cinema/hype', headers: AUTH, payload: {
        commandId: 'hype-v3-enable', expectedRevision: beforeHype.json().revision, enabled: true,
      } });
      expect(enabled.statusCode, enabled.body).toBe(200);

      like('A', 'hype-v3-like-A', 50);
      like('B', 'hype-v3-like-B', 60);
      like('C', 'hype-v3-like-C', 60);
      for (let index = 0; index < 12; index += 1) {
        const id = `private-tiktok-hype-filler-${String(index).padStart(2, '0')}`;
        activeConnection().emit('like', {
          common: { msgId: `hype-v3-like-filler-${index}`, createTime: String(scheduler.now()) },
          count: 60, total: '5300', user: { id, nickname: `Filler ${index}` },
        });
      }
      scheduler.advance(5_000);
      let state = await quiz.app.inject('/api/cinema/state');
      const initialSlots = state.json().cinema.audience.slots;
      for (const name of ['A', 'B', 'C'] as const) {
        expect(initialSlots, name).toContainEqual(expect.objectContaining({ playerId: playerIds[name] }));
      }

      chat('A', 'hype-v3-chat-A-den-first', 'đèn');
      scheduler.advance(1_000);
      chat('A', 'hype-v3-chat-A-quay-second', 'quẩy');
      chat('B', 'hype-v3-chat-B-quay-first', 'quẩy');
      scheduler.advance(1_000);
      chat('B', 'hype-v3-chat-B-den-second', 'đèn');
      chat('C', 'hype-v3-chat-C-ordinary', 'mới đến');
      chat('D', 'hype-v3-chat-D-unseated', 'quẩy');
      await waitForImmediateTurns();
      state = await quiz.app.inject('/api/cinema/state');
      const initialHype = state.json().cinema.hype;
      const sortedActions = initialHype.actions
        .map(({ playerId, kind }: { playerId: string; kind: string }) => ({ playerId, kind }))
        .sort((a: { playerId: string; kind: string }, b: { playerId: string; kind: string }) => `${a.playerId}:${a.kind}`.localeCompare(`${b.playerId}:${b.kind}`));
      expect(sortedActions).toEqual([
        { playerId: playerIds.A, kind: 'DEN' }, { playerId: playerIds.A, kind: 'QUAY' },
        { playerId: playerIds.B, kind: 'DEN' }, { playerId: playerIds.B, kind: 'QUAY' },
      ].sort((a, b) => `${a.playerId}:${a.kind}`.localeCompare(`${b.playerId}:${b.kind}`)));
      const actionsA = initialHype.actions.filter(({ playerId }: { playerId: string }) => playerId === playerIds.A);
      const actionsB = initialHype.actions.filter(({ playerId }: { playerId: string }) => playerId === playerIds.B);
      expect(actionsA.map(({ kind }: { kind: string }) => kind).sort()).toEqual(['DEN', 'QUAY']);
      expect(actionsB.map(({ kind }: { kind: string }) => kind).sort()).toEqual(['DEN', 'QUAY']);
      expect(new Set(actionsA.map(({ untilMs }: { untilMs: number }) => untilMs)).size).toBe(1);
      expect(new Set(actionsB.map(({ untilMs }: { untilMs: number }) => untilMs)).size).toBe(1);
      expect(initialHype.actions.every(({ playerId }: { playerId: string }) => initialSlots.some(({ playerId: seatedId }: { playerId: string }) => seatedId === playerId))).toBe(true);
      expect(initialHype.energy).toBe(60); // A, B và D; C chỉ gõ câu thường (5 người tối thiểu).
      const originalActions = initialHype.actions.map((action: { playerId: string; kind: string; untilMs: number }) => ({ ...action }));
      expect(JSON.stringify(state.json())).not.toContain('private-tiktok-hype-user-');

      activeConnection().emit('disconnected', { exception: new Error('websocket closed') });
      expect(adapter.status()).toBe('RECONNECTING');
      expect((await quiz.app.inject('/api/cinema/state')).json().liveConnection).toEqual({
        status: 'RECONNECTING', username: '@fake_v3_hype_room',
      });
      scheduler.advance(1_000);
      await vi.waitFor(() => {
        expect(connections).toHaveLength(2);
        expect(adapter.status()).toBe('CONNECTED');
      });
      expect((await quiz.app.inject('/api/cinema/state')).json().liveConnection).toEqual({
        status: 'CONNECTED', username: '@fake_v3_hype_room',
      });
      chat('A', 'hype-v3-chat-A-den-first', 'đèn'); // Replayed proto-v3 msgId after reconnect.
      await waitForImmediateTurns();
      state = await quiz.app.inject('/api/cinema/state');
      expect(state.json().cinema.hype.energy).toBe(60);
      expect(state.json().cinema.hype.actions).toEqual(originalActions);

      scheduler.advance(9_000); // Let the original 10-second movement expire, then clear A's seat through the operator route.
      state = await quiz.app.inject('/api/cinema/state');
      const reset = await quiz.app.inject({ method: 'POST', url: '/api/cinema/likes/reset', headers: AUTH, payload: {
        commandId: 'hype-v3-seat-reset', expectedRevision: state.json().revision,
      } });
      expect(reset.statusCode, reset.body).toBe(200);
      state = await quiz.app.inject('/api/cinema/state');
      expect(state.json().cinema.audience.slots).toHaveLength(0);
      chat('A', 'hype-v3-chat-A-after-seat-loss', 'đèn');
      await waitForImmediateTurns();
      expect((await quiz.app.inject('/api/cinema/state')).json().cinema.hype.actions).toEqual([]);

      like('E', 'hype-v3-like-E', 60);
      scheduler.advance(5_000);
      state = await quiz.app.inject('/api/cinema/state');
      const rotatedSlots = state.json().cinema.audience.slots;
      // A's valid Hype comment now contributes ten likes through the same
      // Cinema pipeline, so a post-reset comment can qualify A again.
      expect(rotatedSlots).toContainEqual(expect.objectContaining({ playerId: playerIds.A, likeCount: 10 }));
      expect(rotatedSlots).toContainEqual(expect.objectContaining({ playerId: playerIds.E }));
      chat('E', 'hype-v3-chat-E-after-seat-gain', 'quẩy');
      await waitForImmediateTurns();
      state = await quiz.app.inject('/api/cinema/state');
      expect(state.json().cinema.hype.actions.map(({ playerId, kind }: { playerId: string; kind: string }) => ({ playerId, kind })))
        .toEqual([{ playerId: playerIds.E, kind: 'QUAY' }, { playerId: playerIds.E, kind: 'DEN' }]);
    } finally {
      await quiz.close();
      store.close();
      await removeTestTempRootAsync(root);
    }
  }, 10_000);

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
            expect(await pushedState).toBe(20);
          } else {
            let energy = 0;
            while (performance.now() - startedAt <= 1_500) {
              const polled = await quiz.app.inject('/api/cinema/state');
              energy = polled.json().cinema.hype.energy;
              if (energy > 0) break;
              await new Promise((resolve) => setTimeout(resolve, 25));
            }
            expect(energy).toBe(20);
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
