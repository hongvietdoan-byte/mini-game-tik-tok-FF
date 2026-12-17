import { describe, expect, it, vi } from 'vitest';
import { MockAdapter, ManualScheduler, type LiveAdapter, type LiveLike } from '@quiz/live-adapters';
import { CinemaMockLikeLoad } from './mock-like-load';

function makeLoad(overrides: Partial<{
  sessionOpen: boolean;
  cinemaMode: boolean;
  adapter: MockAdapter | null;
}> = {}) {
  const scheduler = new ManualScheduler(10_000);
  const adapter = overrides.adapter === undefined ? new MockAdapter() : overrides.adapter;
  const state = { sessionOpen: overrides.sessionOpen ?? true, cinemaMode: overrides.cinemaMode ?? true };
  const load = new CinemaMockLikeLoad({
    now: () => scheduler.now(),
    setTimeout: (fn, delayMs) => scheduler.setTimeout(fn, delayMs),
    clearTimeout: (handle) => scheduler.clearTimeout(handle),
    adapter: () => adapter,
    sessionOpen: () => state.sessionOpen,
    cinemaMode: () => state.cinemaMode,
  });
  return { load, adapter, scheduler, state };
}

describe('CinemaMockLikeLoad', () => {
  it('emits deterministic heavy-tail batches through the connected MockAdapter and stops at duration', async () => {
    const { load, adapter, scheduler } = makeLoad();
    await adapter!.connect();
    const delivered: LiveLike[] = [];
    adapter!.onLike((like) => delivered.push(like));

    expect(load.start({ viewers: 500, likesPerSecond: 100, durationSec: 1, seed: 41 })).toMatchObject({ ok: true, state: { active: true, totalEmitted: 0 } });
    scheduler.advance(1_000);

    expect(delivered).toHaveLength(100);
    expect(new Set(delivered.map((like) => like.playerId)).size).toBeLessThan(80);
    expect(delivered.every((like) => like.displayName === `Mock Viewer ${Number(like.playerId.slice('mock-viewer-'.length)) + 1}`)).toBe(true);
    expect(load.snapshot()).toMatchObject({ active: false, totalEmitted: 100, stoppedAtMs: 11_000, stopReason: 'duration-complete' });
    expect(scheduler.pending).toBe(0);
  });

  it('emits the full requested count when decimal clock reads cross the duration boundary during a tick', async () => {
    const startedAtMs = 1_733_300_000_123.4567;
    const endsAtMs = startedAtMs + 120_000;
    const nowReads = [startedAtMs, startedAtMs, endsAtMs - 0.001, endsAtMs, endsAtMs, endsAtMs];
    const now = () => nowReads.shift() ?? endsAtMs;
    let nextTick: (() => void) | undefined;
    const adapter = new MockAdapter();
    await adapter.connect();
    const load = new CinemaMockLikeLoad({
      now,
      setTimeout: (fn) => { nextTick = fn; return fn; },
      clearTimeout: (handle) => { if (nextTick === handle) nextTick = undefined; },
      adapter: () => adapter,
      sessionOpen: () => true,
      cinemaMode: () => true,
    });

    expect(load.start({ viewers: 20_000, likesPerSecond: 2_000, durationSec: 120, seed: 77 })).toMatchObject({
      ok: true,
      state: { startedAtMs: Math.floor(startedAtMs), endsAtMs: Math.floor(endsAtMs), stoppedAtMs: null },
    });
    const firstTick = nextTick;
    expect(firstTick).toBeDefined();
    firstTick!();

    expect(load.snapshot()).toMatchObject({ active: true, totalEmitted: 239_999 });
    const endingTick = nextTick;
    expect(endingTick).toBeDefined();
    endingTick!();

    expect(load.snapshot()).toMatchObject({
      active: false, totalEmitted: 240_000, stoppedAtMs: Math.floor(endsAtMs), stopReason: 'duration-complete',
    });
  });

  it('rejects missing sessions, non-Cinema mode, and disconnected adapters without scheduling timers', async () => {
    const noSession = makeLoad({ sessionOpen: false });
    expect(noSession.load.start({ viewers: 500, likesPerSecond: 1, durationSec: 1 })).toMatchObject({ ok: false, code: 'SESSION_NOT_OPEN' });

    const quizMode = makeLoad({ cinemaMode: false });
    await quizMode.adapter!.connect();
    expect(quizMode.load.start({ viewers: 500, likesPerSecond: 1, durationSec: 1 })).toMatchObject({ ok: false, code: 'APP_MODE_NOT_CINEMA' });

    const disconnected = makeLoad();
    expect(disconnected.load.start({ viewers: 500, likesPerSecond: 1, durationSec: 1 })).toMatchObject({ ok: false, code: 'MOCK_ADAPTER_NOT_CONNECTED' });
    expect(noSession.scheduler.pending + quizMode.scheduler.pending + disconnected.scheduler.pending).toBe(0);

    const scheduler = new ManualScheduler(10_000);
    const tiktokAdapter = { source: 'TIKTOK', status: () => 'BLOCKED' } as unknown as LiveAdapter;
    const tiktokLoad = new CinemaMockLikeLoad({
      now: () => scheduler.now(), setTimeout: (fn, delayMs) => scheduler.setTimeout(fn, delayMs),
      clearTimeout: (handle) => scheduler.clearTimeout(handle), adapter: () => tiktokAdapter,
      sessionOpen: () => true, cinemaMode: () => true,
    });
    expect(tiktokLoad.start({ viewers: 500, likesPerSecond: 1, durationSec: 1 })).toMatchObject({ ok: false, code: 'SESSION_NOT_MOCK' });
    expect(scheduler.pending).toBe(0);
  });

  it('manual stop freezes emitted likes and clears the pending tick', async () => {
    const { load, adapter, scheduler } = makeLoad();
    await adapter!.connect();
    const delivered = vi.fn();
    adapter!.onLike(delivered);
    expect(load.start({ viewers: 500, likesPerSecond: 8, durationSec: 60, seed: 7 }).ok).toBe(true);
    scheduler.advance(500);
    expect(load.snapshot().totalEmitted).toBe(4);
    expect(load.stop()).toBe(true);
    expect(load.stop()).toBe(false);
    scheduler.advance(5_000);
    expect(delivered).toHaveBeenCalledTimes(4);
    expect(load.snapshot()).toMatchObject({ active: false, totalEmitted: 4, stopReason: 'manual' });
    expect(scheduler.pending).toBe(0);
  });

  it('stops automatically when the session closes or the adapter disconnects', async () => {
    const session = makeLoad();
    await session.adapter!.connect();
    expect(session.load.start({ viewers: 500, likesPerSecond: 8, durationSec: 60 }).ok).toBe(true);
    session.state.sessionOpen = false;
    session.scheduler.advance(250);
    expect(session.load.snapshot()).toMatchObject({ active: false, stopReason: 'SESSION_NOT_OPEN' });

    const disconnected = makeLoad();
    await disconnected.adapter!.connect();
    expect(disconnected.load.start({ viewers: 500, likesPerSecond: 8, durationSec: 60 }).ok).toBe(true);
    await disconnected.adapter!.disconnect();
    disconnected.scheduler.advance(250);
    expect(disconnected.load.snapshot()).toMatchObject({ active: false, stopReason: 'MOCK_ADAPTER_NOT_CONNECTED' });
  });
});
