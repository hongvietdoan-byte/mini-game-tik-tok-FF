import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AddressInfo } from 'node:net';
import WebSocket from 'ws';
import { ManualScheduler, MockAdapter, TikTokAdapterBlocked } from '@quiz/live-adapters';
import { CINEMA_LAYOUT } from '@quiz/cinema-core';
import { Store } from '@quiz/persistence';
import { buildApp } from '../app';
import type { Outgoing } from '../runtime';
import { AUTH, command, createSession, makeQuestions, TOKEN } from '../../../../tests/integration/helpers';
import { CinemaRuntime } from './cinema-runtime';
import { CinemaMediaLibrary } from './media-library';

type WsRecord = { type?: string; payload?: unknown };

function nextType(socket: WebSocket, type: string): Promise<WsRecord> {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => { cleanup(); reject(new Error(`Timeout waiting for ${type}.`)); }, 3_000);
    const onMessage = (data: WebSocket.RawData) => {
      let message: WsRecord;
      try { message = JSON.parse(String(data)) as WsRecord; } catch { return; }
      if (message.type !== type) return;
      cleanup();
      resolve(message);
    };
    const onError = (error: Error) => { cleanup(); reject(error); };
    function cleanup() {
      clearTimeout(timeout);
      socket.off('message', onMessage);
      socket.off('error', onError);
    }
    socket.on('message', onMessage);
    socket.on('error', onError);
  });
}

async function closeSocket(socket: WebSocket | null): Promise<void> {
  if (!socket || socket.readyState === WebSocket.CLOSED) return;
  await new Promise<void>((resolve) => { socket.once('close', resolve); socket.close(); });
}

async function bootCinema(questions = 40) {
  const scheduler = new ManualScheduler();
  const store = new Store(':memory:');
  store.seedQuestions({ id: 'demo', name: 'Demo' }, makeQuestions(questions), scheduler.now());
  const adapter = new MockAdapter();
  const quiz = await buildApp({
    store, scheduler, adminToken: TOKEN, adapterFactory: () => adapter, cinemaEnabled: true,
  });
  return { scheduler, store, adapter, quiz };
}

describe('Cinema mock likes integration', () => {
  let close: (() => Promise<void>) | undefined;
  afterEach(async () => { await close?.(); close = undefined; vi.unstubAllEnvs(); });

  it('does not send Quiz overlay snapshots while Cinema likes are pushed for five seconds', async () => {
    vi.stubEnv('QUIZ_CINEMA_WS_PUSH', '1');
    const h = await bootCinema(10);
    close = async () => { await h.quiz.close(); h.store.close(); };
    await createSession(h);
    let overlay: WebSocket | null = null;
    try {
      await h.quiz.app.listen({ host: '127.0.0.1', port: 0 });
      const port = (h.quiz.app.server.address() as AddressInfo).port;
      overlay = new WebSocket(`ws://127.0.0.1:${port}/ws`);
      await new Promise<void>((resolve, reject) => {
        overlay!.once('open', resolve);
        overlay!.once('error', reject);
      });

      const types: string[] = [];
      overlay.on('message', (data) => {
        try { types.push((JSON.parse(String(data)) as WsRecord).type ?? ''); }
        catch { types.push('invalid-json'); }
      });
      const initialSnapshot = nextType(overlay, 'STATE_SNAPSHOT');
      overlay.send(JSON.stringify({ type: 'HELLO', role: 'overlay' }));
      await initialSnapshot;

      const initial = await h.quiz.app.inject({ url: '/api/cinema/state' });
      const modeSnapshot = nextType(overlay, 'STATE_SNAPSHOT');
      const mode = await h.quiz.app.inject({ method: 'PATCH', url: '/api/cinema/mode', headers: AUTH, payload: {
        commandId: 'mock-like-no-quiz-snapshot-mode', expectedRevision: initial.json().modeEpoch, appMode: 'CINEMA',
      } });
      expect(mode.statusCode).toBe(200);
      await modeSnapshot;
      await new Promise((resolve) => setTimeout(resolve, 10));
      types.length = 0;

      const started = await h.quiz.app.inject({ method: 'POST', url: '/api/cinema/mock/likes', headers: AUTH, payload: {
        viewers: 500, likesPerSecond: 10, durationSec: 5, seed: 82_101,
      } });
      expect(started.statusCode).toBe(202);
      h.scheduler.advance(5_000);
      await new Promise((resolve) => setTimeout(resolve, 20));

      expect(types.filter((type) => type === 'STATE_SNAPSHOT')).toHaveLength(0);
    } finally {
      await closeSocket(overlay);
      await h.quiz.close();
      h.store.close();
      close = undefined;
      vi.unstubAllEnvs();
    }
  });

  it('passes a one-shot MC voice snapshot in Cinema while blocking ordinary public session events', async () => {
    const h = await bootCinema(10);
    close = async () => { await h.quiz.close(); h.store.close(); };
    await createSession(h);
    let overlay: WebSocket | null = null;
    try {
      await h.quiz.app.listen({ host: '127.0.0.1', port: 0 });
      const port = (h.quiz.app.server.address() as AddressInfo).port;
      const connectOverlay = async () => {
        const socket = new WebSocket(`ws://127.0.0.1:${port}/ws`);
        await new Promise<void>((resolve, reject) => {
          socket.once('open', resolve);
          socket.once('error', reject);
        });
        const initial = nextType(socket, 'STATE_SNAPSHOT');
        socket.send(JSON.stringify({ type: 'HELLO', role: 'overlay' }));
        return { socket, initial: await initial };
      };
      const connected = await connectOverlay();
      overlay = connected.socket;
      expect((connected.initial.payload as { mcVoiceCue?: unknown }).mcVoiceCue).toBeNull();

      const cinemaState = await h.quiz.app.inject({ url: '/api/cinema/state' });
      const mode = await h.quiz.app.inject({ method: 'PATCH', url: '/api/cinema/mode', headers: AUTH, payload: {
        commandId: 'mc-voice-one-shot-cinema', expectedRevision: cinemaState.json().modeEpoch, appMode: 'CINEMA',
      } });
      expect(mode.statusCode).toBe(200);
      await new Promise((resolve) => setTimeout(resolve, 20));

      const messages: WsRecord[] = [];
      overlay.on('message', (data) => {
        try { messages.push(JSON.parse(String(data)) as WsRecord); }
        catch { messages.push({ type: 'invalid-json' }); }
      });
      const runtime = h.quiz.runtime();
      if (!runtime) throw new Error('Thiếu SessionRuntime cho kiểm tra Cinema voice WebSocket.');
      const cue = {
        cueId: 'd62300f6-80a2-4d1e-bc8a-cc6c438d4cf5', eventType: 'OPERATOR_CHAT' as const,
        assetUrl: `/api/mc-voice/assets/${'a'.repeat(64)}`, durationMs: 1_200, startsAtServerMs: h.scheduler.now(),
      };
      const publicSnapshot = runtime.publicSnapshot();
      const ordinarySnapshot = runtime.wrap('STATE_SNAPSHOT', { ...publicSnapshot, mcVoiceCue: null });
      const ordinaryEvent = runtime.wrap('SCENE_CHANGED', { scene: publicSnapshot.scene, state: publicSnapshot.state });
      const voiceSnapshot = runtime.wrap('STATE_SNAPSHOT', { ...publicSnapshot, mcVoiceCue: cue });
      (runtime as unknown as { emit(batch: Outgoing[]): void }).emit([
        { audience: 'public', message: ordinarySnapshot },
        { audience: 'public', message: ordinaryEvent },
        { audience: 'public', message: voiceSnapshot },
      ]);
      await new Promise((resolve) => setTimeout(resolve, 20));
      expect(messages.map((message) => message.type)).toEqual(['STATE_SNAPSHOT']);
      expect(messages[0]?.payload).toMatchObject({ mcVoiceCue: { cueId: cue.cueId } });

      await closeSocket(overlay);
      overlay = null;
      const reconnected = await connectOverlay();
      overlay = reconnected.socket;
      expect((reconnected.initial.payload as { mcVoiceCue?: unknown }).mcVoiceCue).toBeNull();
    } finally {
      await closeSocket(overlay);
      await h.quiz.close();
      h.store.close();
      close = undefined;
    }
  });

  it('routes generated likes through Cinema and freezes them on manual stop or mode switch while Quiz stays available', async () => {
    const h = await bootCinema(10);
    close = async () => { await h.quiz.close(); h.store.close(); };
    const session = await createSession(h);
    const initialState = await h.quiz.app.inject({ url: '/api/cinema/state' });
    const mode = await h.quiz.app.inject({ method: 'PATCH', url: '/api/cinema/mode', headers: AUTH, payload: {
      commandId: 'mock-like-integration-cinema', expectedRevision: initialState.json().modeEpoch, appMode: 'CINEMA',
    } });
    expect(mode.statusCode).toBe(200);

    const started = await h.quiz.app.inject({ method: 'POST', url: '/api/cinema/mock/likes', headers: AUTH, payload: {
      viewers: 500, likesPerSecond: 1_000, durationSec: 60, seed: 57,
    } });
    expect(started.statusCode).toBe(202);
    h.scheduler.advance(25_000);
    const beforeStop = (await h.quiz.app.inject({ url: '/api/cinema/state' })).json();
    expect(beforeStop.mockLikes.totalEmitted).toBe(25_000);
    expect(beforeStop.cinema.audience.slots.length).toBeGreaterThan(0);

    const stopped = await h.quiz.app.inject({ method: 'POST', url: '/api/cinema/mock/likes/stop', headers: AUTH });
    expect(stopped.statusCode).toBe(200);
    h.scheduler.advance(5_000);
    const afterStop = (await h.quiz.app.inject({ url: '/api/cinema/state' })).json();
    expect(afterStop.mockLikes.totalEmitted).toBe(beforeStop.mockLikes.totalEmitted);
    h.scheduler.advance(10_000);
    const stableAfterStop = (await h.quiz.app.inject({ url: '/api/cinema/state' })).json();
    expect(stableAfterStop.mockLikes.totalEmitted).toBe(beforeStop.mockLikes.totalEmitted);
    expect(stableAfterStop.cinema.audience.slots).toEqual(afterStop.cinema.audience.slots);

    const restarted = await h.quiz.app.inject({ method: 'POST', url: '/api/cinema/mock/likes', headers: AUTH, payload: {
      viewers: 500, likesPerSecond: 100, durationSec: 60, seed: 58,
    } });
    expect(restarted.statusCode).toBe(202);
    const switched = await h.quiz.app.inject({ method: 'PATCH', url: '/api/cinema/mode', headers: AUTH, payload: {
      commandId: 'mock-like-integration-quiz', expectedRevision: stableAfterStop.modeEpoch, appMode: 'QUIZ',
    } });
    expect(switched.statusCode).toBe(200);
    h.scheduler.advance(1_000);
    const quizState = (await h.quiz.app.inject({ url: '/api/cinema/state' })).json();
    expect(quizState.appMode).toBe('QUIZ');
    expect(quizState.mockLikes).toMatchObject({ active: false, totalEmitted: 0, stopReason: 'mode-switch' });
    expect((await command(session, { type: 'OPEN_LOBBY' })).status).toBe(200);
    expect(h.quiz.runtime()?.engine.state).toBe('LOBBY');
  });

  it('returns 409 for an open TIKTOK session and for no open session without scheduling a load', async () => {
    const scheduler = new ManualScheduler(20_000);
    const store = new Store(':memory:');
    const quiz = await buildApp({ store, scheduler, adminToken: TOKEN, adapterFactory: () => new TikTokAdapterBlocked(), cinemaEnabled: true });
    close = async () => { await quiz.close(); store.close(); };
    const initialState = await quiz.app.inject({ url: '/api/cinema/state' });
    const cinema = await quiz.app.inject({ method: 'PATCH', url: '/api/cinema/mode', headers: AUTH, payload: {
      commandId: 'mock-like-tiktok-cinema', expectedRevision: initialState.json().modeEpoch, appMode: 'CINEMA',
    } });
    expect(cinema.statusCode).toBe(200);
    const pendingBefore = scheduler.pending;
    const noSession = await quiz.app.inject({ method: 'POST', url: '/api/cinema/mock/likes', headers: AUTH, payload: {
      viewers: 500, likesPerSecond: 1, durationSec: 1,
    } });
    expect(noSession.statusCode).toBe(409);
    expect(noSession.json()).toMatchObject({ ok: false, code: 'SESSION_NOT_OPEN' });
    expect(scheduler.pending).toBe(pendingBefore);

    const created = await quiz.app.inject({ method: 'POST', url: '/api/sessions', headers: AUTH, payload: {
      name: 'Phiên TIKTOK giả lập cho test', config: { mode: 'TIKTOK', tiktokUsername: '@offlinetest', packId: 'demo', questionsPerRound: 10 },
    } });
    expect(created.statusCode, created.body).toBe(201);
    const pendingWithSession = scheduler.pending;
    const tiktok = await quiz.app.inject({ method: 'POST', url: '/api/cinema/mock/likes', headers: AUTH, payload: {
      viewers: 500, likesPerSecond: 1, durationSec: 1,
    } });
    expect(tiktok.statusCode).toBe(409);
    expect(tiktok.json()).toMatchObject({ ok: false, code: 'SESSION_NOT_MOCK' });
    expect((await quiz.app.inject({ url: '/api/cinema/state' })).json().mockLikes.active).toBe(false);
    expect(scheduler.pending).toBe(pendingWithSession);
  });

  it('keeps Cinema likes flowing after the Quiz session stops in Cinema mode', async () => {
    const h = await bootCinema(10);
    close = async () => { await h.quiz.close(); h.store.close(); };
    const session = await createSession(h);
    const state = await h.quiz.app.inject({ url: '/api/cinema/state' });
    const cinema = await h.quiz.app.inject({ method: 'PATCH', url: '/api/cinema/mode', headers: AUTH, payload: {
      commandId: 'mock-like-stop-session-cinema', expectedRevision: state.json().modeEpoch, appMode: 'CINEMA',
    } });
    expect(cinema.statusCode).toBe(200);
    const started = await h.quiz.app.inject({ method: 'POST', url: '/api/cinema/mock/likes', headers: AUTH, payload: {
      viewers: 500, likesPerSecond: 100, durationSec: 60, seed: 59,
    } });
    expect(started.statusCode).toBe(202);
    expect((await command(session, { type: 'STOP', reason: 'Dừng Quiz nhưng giữ Cinema LIVE.' })).status).toBe(200);
    expect((await h.quiz.app.inject({ url: '/api/cinema/state' })).json().mockLikes).toMatchObject({ active: true });
    h.scheduler.advance(1_000);
    const afterStop = (await h.quiz.app.inject({ url: '/api/cinema/state' })).json();
    expect(afterStop.mockLikes.totalEmitted).toBeGreaterThan(0);
    h.adapter.emitLike({ playerId: 'cinema-after-quiz-stop', displayName: 'Cinema Viewer', likeCount: 60, receivedAtMs: h.scheduler.now(), eventId: 'cinema-after-quiz-stop-1' });
    h.scheduler.advance(5_000);
    h.adapter.emitLike({ playerId: 'cinema-after-quiz-stop', displayName: 'Cinema Viewer', likeCount: 60, receivedAtMs: h.scheduler.now(), eventId: 'cinema-after-quiz-stop-2' });
    h.scheduler.advance(5_000);
    h.adapter.emitLike({ playerId: 'cinema-after-quiz-stop', displayName: 'Cinema Viewer', likeCount: 60, receivedAtMs: h.scheduler.now(), eventId: 'cinema-after-quiz-stop-3' });
    h.scheduler.advance(10_000);
    const top = await h.quiz.app.inject({ url: '/api/cinema/likes/top', headers: AUTH });
    expect(top.json().leaders).toContainEqual(expect.objectContaining({ safeDisplayName: 'Cinema Viewer', likeCount: 120 }));
  });

  it('matches Cinema core VIP assignments at 60s and 120s and keeps qualified VIP seats full', async () => {
    const h = await bootCinema(10);
    const coreStore = new Store(':memory:');
    let coreRuntime: CinemaRuntime | null = null;
    const occupiedVipChecks: number[] = [];
    let unsubscribe: () => void = () => {};
    close = async () => {
      unsubscribe();
      coreRuntime?.dispose();
      await h.quiz.close();
      coreStore.close();
      h.store.close();
    };
    await createSession(h);
    const initial = await h.quiz.app.inject({ url: '/api/cinema/state' });
    const cinema = await h.quiz.app.inject({ method: 'PATCH', url: '/api/cinema/mode', headers: AUTH, payload: {
      commandId: 'mock-like-vip-cinema', expectedRevision: initial.json().modeEpoch, appMode: 'CINEMA',
    } });
    expect(cinema.statusCode).toBe(200);
    const liveCinemaState = (await h.quiz.app.inject({ url: '/api/cinema/state' })).json();
    const coreNow = () => h.scheduler.now();
    coreStore.setJsonSetting('app_mode', 'CINEMA', coreNow());
    coreStore.setJsonSetting('mode_epoch', liveCinemaState.modeEpoch, coreNow());
    coreStore.setJsonSetting('cinema_seat_pace', liveCinemaState.seatPace, coreNow());
    coreRuntime = new CinemaRuntime(
      coreStore,
      new CinemaMediaLibrary(coreStore, 'unused', coreNow),
      coreNow,
      () => null,
      (name) => name,
      () => {
        if (!coreRuntime) return;
        const coreState = coreRuntime.snapshot();
        const vipSeats = coreState.audience.slots.filter((seat) => {
          const index = Number(seat.slotId.replace('cinema-seat-', '')) - 1;
          const row = CINEMA_LAYOUT.seats[index]?.row;
          return row === 4 || row === 5;
        });
        const qualifiedCandidates = coreRuntime.topLikes(100)
          .filter((leader) => leader.likeCount >= coreState.likeRules.audienceThreshold).length;
        if (qualifiedCandidates >= 15) {
          occupiedVipChecks.push(vipSeats.length);
          expect(vipSeats).toHaveLength(15);
        }
      },
      (fn, delayMs) => h.scheduler.setTimeout(fn, delayMs),
      (handle) => h.scheduler.clearTimeout(handle),
    );
    unsubscribe = h.adapter.onLike((like) => { coreRuntime?.ingestLike(like); });
    const started = await h.quiz.app.inject({ method: 'POST', url: '/api/cinema/mock/likes', headers: AUTH, payload: {
      viewers: 20_000, likesPerSecond: 2_000, durationSec: 120, seed: 77,
    } });
    expect(started.statusCode).toBe(202);
    h.scheduler.advance(60_000);
    const compareVipAssignments = async (elapsedSec: number) => {
      const state = (await h.quiz.app.inject({ url: '/api/cinema/state' })).json() as {
        mockLikes: { totalEmitted: number };
        cinema: { audience: { slots: Array<{ slotId: string; playerId: string }> } };
      };
      const actualVip = state.cinema.audience.slots.filter((seat) => {
        const index = Number(seat.slotId.replace('cinema-seat-', '')) - 1;
        const row = CINEMA_LAYOUT.seats[index]?.row;
        return row === 4 || row === 5;
      }).map((seat) => ({ slotId: seat.slotId, playerId: seat.playerId }))
        .sort((a, b) => a.slotId.localeCompare(b.slotId, undefined, { numeric: true }));
      const expectedVip = coreRuntime!.snapshot().audience.slots.filter((seat) => {
        const index = Number(seat.slotId.replace('cinema-seat-', '')) - 1;
        const row = CINEMA_LAYOUT.seats[index]?.row;
        return row === 4 || row === 5;
      }).map((seat) => ({ slotId: seat.slotId, playerId: seat.playerId }))
        .sort((a, b) => a.slotId.localeCompare(b.slotId, undefined, { numeric: true }));
      expect(state.mockLikes.totalEmitted).toBe(2_000 * elapsedSec);
      expect(actualVip).toHaveLength(15);
      expect(expectedVip).toHaveLength(15);
      expect(actualVip).toEqual(expectedVip);
      console.log(`C-0571 Cinema-core VIP comparison ${JSON.stringify({ elapsedSec, actualVip: actualVip.length, expectedVip: expectedVip.length, matched: actualVip.filter((seat, index) => seat.playerId === expectedVip[index]?.playerId).length })}`);
    };
    await compareVipAssignments(60);
    h.scheduler.advance(60_000);
    await compareVipAssignments(120);
    const final = (await h.quiz.app.inject({ url: '/api/cinema/state' })).json();
    expect(final.mockLikes).toMatchObject({ active: false, totalEmitted: 240_000, stopReason: 'duration-complete' });
    expect(occupiedVipChecks.length).toBeGreaterThan(0);
    expect(occupiedVipChecks.every((filled) => filled === 15)).toBe(true);
  });
});
