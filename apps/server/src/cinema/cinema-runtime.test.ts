import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { monitorEventLoopDelay, performance } from 'node:perf_hooks';
import { describe, expect, it, vi } from 'vitest';
import { Store } from '@quiz/persistence';
import { CinemaSnapshotSchema, DEFAULT_CINEMA_FX, DEFAULT_CINEMA_HYPE_LED, type ConnectionStatus, type RawComment } from '@quiz/contracts';
import { CINEMA_LAYOUT, DEFAULT_CINEMA_SEAT_PACE, type CinemaLikePlayer, type CinemaLikeSeat } from '@quiz/cinema-core';
import { hashTikTokUserId, mapTikTokChat, mapTikTokLike, ManualScheduler, MockAdapter, type LiveAdapter, type LiveLike } from '@quiz/live-adapters';
import { CinemaRuntime, updateCinemaTopTiers } from './cinema-runtime';
import { CinemaMediaLibrary } from './media-library';
import { LiveSession } from '../live/live-session';
import { installRunLogging, RunLogger } from '../run-log';

function createTikTokTestAdapter() {
  const comments = new Set<(comment: RawComment) => void>();
  const likes = new Set<(like: LiveLike) => void>();
  const statuses = new Set<(status: ConnectionStatus) => void>();
  let currentStatus: ConnectionStatus = 'DISCONNECTED';
  const adapter: LiveAdapter = {
    source: 'TIKTOK',
    async connect() { currentStatus = 'CONNECTED'; for (const listener of statuses) listener(currentStatus); },
    async disconnect() { currentStatus = 'DISCONNECTED'; for (const listener of statuses) listener(currentStatus); },
    status() { return currentStatus; },
    onComment(listener) { comments.add(listener); return () => comments.delete(listener); },
    onLike(listener) { likes.add(listener); return () => likes.delete(listener); },
    onStatus(listener) { statuses.add(listener); return () => statuses.delete(listener); },
    async healthCheck() { return { ok: currentStatus === 'CONNECTED', detail: currentStatus }; },
  };
  return {
    adapter,
    emitComment(comment: RawComment) { for (const listener of comments) listener(comment); },
    emitLike(like: LiveLike) { for (const listener of likes) listener(like); },
  };
}

async function waitForImmediateTurns(count: number): Promise<void> {
  for (let index = 0; index < count; index += 1) {
    await new Promise<void>((resolve) => setImmediate(resolve));
  }
}

function hypeTestComment(eventId: string, userId: string, text: string): RawComment {
  const mapped = mapTikTokChat({ common: { msgId: eventId }, user: { id: userId, nickname: `private-name-${userId}` }, content: text });
  if (!mapped) throw new Error('TikTok chat mapping failed.');
  const { createTimeMs: _createTimeMs, ...comment } = mapped;
  return { source: 'TIKTOK', ...comment };
}

describe('Cinema Hype journal', () => {
  it('counts every Hype comment reason exactly and keeps private comment data out of the summary', () => {
    const store = new Store(':memory:');
    const scheduler = new ManualScheduler(1_000);
    const library = new CinemaMediaLibrary(store, 'unused');
    const logs: unknown[][] = [];
    const info = vi.spyOn(console, 'log').mockImplementation((...args) => { logs.push(args); });
    const runtime = new CinemaRuntime(store, library, () => scheduler.now(), () => null,
      undefined, undefined, (fn, delayMs) => scheduler.setTimeout(fn, delayMs), (handle) => scheduler.clearTimeout(handle));
    try {
      type RuntimeInternals = {
        recordHypeCommentOutcome(reason: string, amount?: number): void;
        ingestPollComment(event: { sequence: number; value: RawComment; duplicate: boolean }): void;
        ingestHypeComment(comment: RawComment, kind?: 'QUAY' | 'DEN'): void;
        enqueueHypeComment(pending: { comment: RawComment; kind?: 'QUAY' | 'DEN' }): void;
        pendingHypeComments: Array<{ comment: RawComment; kind?: 'QUAY' | 'DEN' }>;
        likeSeats: { A: CinemaLikeSeat[] };
        hype: { actions: Array<{ playerId: string; kind: 'QUAY' | 'DEN'; untilMs: number }> };
        scheduleHypeRefresh(): void;
      };
      const internals = runtime as unknown as RuntimeInternals;
      runtime.changeMode({ commandId: 'journal-mode', expectedRevision: runtime.modeEpoch, appMode: 'CINEMA' });

      internals.ingestPollComment({ sequence: 1, value: hypeTestComment('journal-disabled', 'private-disabled-id', 'quẩy'), duplicate: false });
      runtime.setHype({ commandId: 'journal-enabled', expectedRevision: runtime.revision, enabled: true });
      internals.ingestPollComment({ sequence: 2, value: hypeTestComment('journal-wrong', 'private-wrong-id', 'chào rạp'), duplicate: false });
      internals.ingestPollComment({ sequence: 3, value: hypeTestComment('journal-duplicate', 'private-duplicate-id', 'đèn'), duplicate: true });

      internals.ingestHypeComment(hypeTestComment('journal-no-seat', 'private-no-seat-id', 'quẩy'), 'QUAY');
      internals.ingestHypeComment(hypeTestComment('journal-cooldown', 'private-no-seat-id', 'đèn'), 'DEN');
      internals.likeSeats.A = [{ playerId: 'opaque-seat', seatIndex: 0, assignedAtMs: scheduler.now() }];
      internals.ingestHypeComment(hypeTestComment('journal-substitute', 'private-substitute-id', 'đèn'), 'DEN');

      const fullQueueComment = hypeTestComment('journal-queue-full', 'private-queue-id', 'quẩy');
      internals.pendingHypeComments = Array.from({ length: 5_000 }, () => ({ comment: fullQueueComment, kind: 'QUAY' as const }));
      internals.enqueueHypeComment({ comment: fullQueueComment, kind: 'QUAY' });
      internals.hype.actions = [{ playerId: 'opaque-seat', kind: 'QUAY', untilMs: scheduler.now() }];
      internals.scheduleHypeRefresh();

      scheduler.advance(60_000);
      const summaries = logs.filter((args) => args[0] === '[cinema-hype]' && String(args[1]).includes('comment-summary'));
      expect(summaries).toHaveLength(1);
      expect(summaries[0]?.[1]).toContain('"received":3');
      expect(summaries[0]?.[1]).toContain('"wrong_phrase":1');
      expect(summaries[0]?.[1]).toContain('"disabled":1');
      expect(summaries[0]?.[1]).toContain('"duplicate":1');
      expect(summaries[0]?.[1]).toContain('"cooldown":1');
      expect(summaries[0]?.[1]).toContain('"no_seat":1');
      expect(summaries[0]?.[1]).toContain('"substituted":1');
      expect(summaries[0]?.[1]).toContain('"queue_full":1');
      expect(summaries[0]?.[1]).toContain('"expired":2');
      expect(String(summaries[0]?.[1])).not.toMatch(/private-(?:name|disabled|wrong|duplicate|no-seat|substitute|queue)-/u);
    } finally {
      runtime.dispose();
      info.mockRestore();
      store.close();
    }
  });

  it('coalesces 1,000 Hype comment outcomes into one summary line per minute', () => {
    const store = new Store(':memory:');
    const scheduler = new ManualScheduler(1_000);
    const library = new CinemaMediaLibrary(store, 'unused');
    const logs: unknown[][] = [];
    const info = vi.spyOn(console, 'log').mockImplementation((...args) => { logs.push(args); });
    const runtime = new CinemaRuntime(store, library, () => scheduler.now(), () => null,
      undefined, undefined, (fn, delayMs) => scheduler.setTimeout(fn, delayMs), (handle) => scheduler.clearTimeout(handle));
    try {
      const internals = runtime as unknown as { recordHypeCommentOutcome(reason: string, amount?: number): void };
      for (let index = 0; index < 1_000; index += 1) internals.recordHypeCommentOutcome('received');
      scheduler.advance(60_000);
      const summaries = logs.filter((args) => args[0] === '[cinema-hype]' && String(args[1]).includes('comment-summary'));
      expect(summaries).toHaveLength(1);
      expect(summaries[0]?.[1]).toContain('"received":1000');
    } finally {
      runtime.dispose();
      info.mockRestore();
      store.close();
    }
  });

  it('logs Hype toggle, LED old-to-new settings, manual party start, and party end', () => {
    const store = new Store(':memory:');
    const scheduler = new ManualScheduler(1_000);
    const library = new CinemaMediaLibrary(store, 'unused');
    const logs: unknown[][] = [];
    const info = vi.spyOn(console, 'log').mockImplementation((...args) => { logs.push(args); });
    const runtime = new CinemaRuntime(store, library, () => scheduler.now(), () => null,
      undefined, undefined, (fn, delayMs) => scheduler.setTimeout(fn, delayMs), (handle) => scheduler.clearTimeout(handle));
    try {
      runtime.changeMode({ commandId: 'journal-event-mode', expectedRevision: runtime.modeEpoch, appMode: 'CINEMA' });
      runtime.setHype({ commandId: 'journal-event-on', expectedRevision: runtime.revision, enabled: true });
      runtime.setHypeLed({ commandId: 'journal-event-led', expectedRevision: runtime.revision, brightnessPercent: 73 });
      runtime.startHypeParty({ commandId: 'journal-event-party', expectedRevision: runtime.revision });
      scheduler.advance(10_000);
      const lines = logs.map((args) => String(args[1]));
      expect(lines.some((line) => line.includes('"event":"toggle"') && line.includes('"from":false') && line.includes('"to":true'))).toBe(true);
      expect(lines.some((line) => line.includes('"event":"led-settings"') && line.includes('"brightnessPercent":100') && line.includes('"brightnessPercent":73'))).toBe(true);
      expect(lines.some((line) => line.includes('"event":"party-start"') && line.includes('"source":"manual"'))).toBe(true);
      expect(lines.some((line) => line.includes('"event":"party-end"'))).toBe(true);
      expect(lines.join('\n')).not.toContain('journal-event-party');
    } finally {
      runtime.dispose();
      info.mockRestore();
      store.close();
    }
  });

  it('writes the Hype event through installRunLogging to the real run log without redacting its JSON', async () => {
    const dataDir = await mkdtemp(join(tmpdir(), 'cinema-hype-run-log-'));
    const store = new Store(':memory:');
    const library = new CinemaMediaLibrary(store, 'unused');
    const logger = new RunLogger({ dataDir, now: () => new Date(2026, 11, 24, 8, 0, 0) });
    const originalLog = console.log;
    const originalWarn = console.warn;
    const originalError = console.error;
    const runtime = new CinemaRuntime(store, library, () => 1_000, () => null);
    try {
      await logger.readyForLogging();
      console.log = () => undefined;
      console.warn = () => undefined;
      console.error = () => undefined;
      installRunLogging(logger);
      runtime.changeMode({ commandId: 'journal-file-mode', expectedRevision: runtime.modeEpoch, appMode: 'CINEMA' });
      runtime.setHype({ commandId: 'journal-file-on', expectedRevision: runtime.revision, enabled: true });
      await logger.flush();

      const path = await logger.getFilePath();
      if (!path) throw new Error('RunLogger did not create its log file.');
      const contents = await readFile(path, 'utf8');
      const json = contents.match(/\[INFO\] \[cinema-hype\] (\{[^\n]+\})/u)?.[1];
      expect(json).toBeDefined();
      expect(JSON.parse(json!)).toEqual({ atMs: 1_000, event: 'toggle', from: false, to: true });
      expect(contents).not.toContain('journal-file-on');
      expect(contents).not.toContain('private');
    } finally {
      runtime.dispose();
      console.log = originalLog;
      console.warn = originalWarn;
      console.error = originalError;
      await logger.flush();
      store.close();
      await rm(dataDir, { recursive: true, force: true });
    }
  });

  it('keeps an event-only privacy-safe journal and Hype working when the logger throws', () => {
    const store = new Store(':memory:');
    const scheduler = new ManualScheduler(1_000);
    const library = new CinemaMediaLibrary(store, 'unused');
    const info = vi.spyOn(console, 'log').mockImplementation(() => { throw new Error('logger unavailable'); });
    const runtime = new CinemaRuntime(store, library, () => scheduler.now(), () => null,
      undefined, undefined, (fn, delayMs) => scheduler.setTimeout(fn, delayMs), (handle) => scheduler.clearTimeout(handle));
    try {
      runtime.changeMode({ commandId: 'journal-error-mode', expectedRevision: runtime.modeEpoch, appMode: 'CINEMA' });
      expect(() => runtime.setHype({ commandId: 'journal-error-on', expectedRevision: runtime.revision, enabled: true })).not.toThrow();
      expect(runtime.snapshot().hype.enabled).toBe(true);
      expect(() => runtime.setHypeLed({ commandId: 'journal-error-led', expectedRevision: runtime.revision, brightnessPercent: 73 })).not.toThrow();
      expect(runtime.snapshot().hypeLed.brightnessPercent).toBe(73);
      expect(() => runtime.startHypeParty({ commandId: 'journal-error-party', expectedRevision: runtime.revision })).not.toThrow();
      expect(runtime.snapshot().hype.partyUntilMs).toBeGreaterThan(scheduler.now());
    } finally {
      runtime.dispose();
      info.mockRestore();
      store.close();
    }
  });
});

describe('Cinema runtime mode epochs and media ACKs', () => {
  it('persists the loop setting, defaults it off, and checks command revisions', () => {
    const store = new Store(':memory:');
    const library = new CinemaMediaLibrary(store, 'unused');
    const runtime = new CinemaRuntime(store, library, () => 1_000, () => null);
    try {
      expect(runtime.snapshot().loop).toBe(false);
      expect(store.getJsonSetting('cinema_loop')).toBe(false);
      const command = { commandId: 'loop-on', expectedRevision: runtime.revision, loop: true };
      expect(runtime.setLoop(command)).toMatchObject({ ok: true, duplicate: false, revision: 1 });
      expect(runtime.snapshot().loop).toBe(true);
      expect(store.getJsonSetting('cinema_loop')).toBe(true);
      expect(runtime.setLoop(command)).toMatchObject({ ok: true, duplicate: true, revision: 1 });
      expect(runtime.setLoop({ commandId: 'loop-stale', expectedRevision: 0, loop: false }))
        .toMatchObject({ ok: false, code: 'STALE_REVISION', revision: 1 });
      const restored = new CinemaRuntime(store, library, () => 1_000, () => null);
      try { expect(restored.snapshot().loop).toBe(true); }
      finally { restored.dispose(); }
    } finally { runtime.dispose(); store.close(); }
  });

  it('restarts three loops at zero without RESULT, pauses normally, then waits after a disabled end', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'cinema-runtime-loop-'));
    const store = new Store(':memory:');
    const scheduler = new ManualScheduler(1_000);
    const library = new CinemaMediaLibrary(store, directory, () => scheduler.now(),
      async () => ({ durationMs: 2_000, videoCodec: 'h264', audioCodec: 'aac' }));
    const media = await library.addFromStream('loop.mp4', Readable.from([Buffer.from('video')]));
    const changes: Array<'likes' | 'state'> = [];
    const runtime = new CinemaRuntime(store, library, () => scheduler.now(), () => null, undefined,
      (change) => changes.push(change), (fn, delayMs) => scheduler.setTimeout(fn, delayMs),
      (handle) => scheduler.clearTimeout(handle));
    try {
      runtime.changeMode({ commandId: 'loop-mode', expectedRevision: runtime.modeEpoch, appMode: 'CINEMA' });
      expect(runtime.setLoop({ commandId: 'loop-enable', expectedRevision: runtime.revision, loop: true }).ok).toBe(true);
      await runtime.changeMedia({ commandId: 'loop-select', expectedRevision: runtime.revision, type: 'SELECT', mediaId: media.id });
      await runtime.changeMedia({ commandId: 'loop-play', expectedRevision: runtime.revision, type: 'PLAY', startsAtServerMs: scheduler.now() });
      changes.length = 0;

      for (let cycle = 0; cycle < 3; cycle += 1) {
        scheduler.advance(2_050);
        await vi.waitFor(() => expect(runtime.snapshot()).toMatchObject({
          media: { state: 'PLAYING', positionMs: 0, startsAtServerMs: scheduler.now() }, lighting: 'PLAYING',
        }));
      }
      expect(changes.filter((change) => change === 'state')).toHaveLength(3);
      expect(runtime.snapshot()).toMatchObject({ poll: { state: 'IDLE' }, mc: { visible: false } });

      scheduler.advance(100);
      await runtime.changeMedia({ commandId: 'loop-pause', expectedRevision: runtime.revision, type: 'PAUSE', positionMs: 100 });
      scheduler.advance(10_000);
      expect(runtime.snapshot().media).toMatchObject({ state: 'PAUSED', positionMs: 100 });

      expect(runtime.setLoop({ commandId: 'loop-disable', expectedRevision: runtime.revision, loop: false }).ok).toBe(true);
      await runtime.changeMedia({ commandId: 'loop-resume', expectedRevision: runtime.revision, type: 'PLAY' });
      scheduler.advance(1_950);
      await vi.waitFor(() => expect(runtime.snapshot()).toMatchObject({ media: { state: 'ENDED' }, lighting: 'RESULT' }));

      expect(runtime.setLoop({ commandId: 'loop-enable-after-ended', expectedRevision: runtime.revision, loop: true }).ok).toBe(true);
      scheduler.advance(5_000);
      expect(runtime.snapshot()).toMatchObject({ media: { state: 'ENDED' }, lighting: 'RESULT', loop: true });
    } finally {
      runtime.dispose();
      store.close();
      await rm(directory, { recursive: true, force: true });
    }
  });

  it('gates Hype with command revisions and turns it off when leaving Cinema or rebuilding the runtime', () => {
    const store = new Store(':memory:');
    const library = new CinemaMediaLibrary(store, 'unused');
    const runtime = new CinemaRuntime(store, library, () => 1_000, () => null);
    try {
      expect(runtime.setHype({ commandId: 'hype-before-cinema', expectedRevision: 0, enabled: true }))
        .toMatchObject({ ok: false, code: 'APP_MODE_NOT_CINEMA' });
      runtime.changeMode({ commandId: 'hype-mode-on', expectedRevision: runtime.modeEpoch, appMode: 'CINEMA' });
      const enabled = runtime.setHype({ commandId: 'hype-enable', expectedRevision: runtime.revision, enabled: true });
      expect(enabled).toMatchObject({ ok: true, revision: 1 });
      expect(runtime.setHype({ commandId: 'hype-enable', expectedRevision: 0, enabled: true }))
        .toMatchObject({ ok: true, duplicate: true, revision: 1 });
      expect(runtime.snapshot().hype).toEqual({ enabled: true, energy: 0, partyUntilMs: null, restUntilMs: null, actions: [] });
      runtime.changeMode({ commandId: 'hype-mode-off', expectedRevision: runtime.modeEpoch, appMode: 'QUIZ' });
      expect(runtime.snapshot().hype.enabled).toBe(false);

      const restarted = new CinemaRuntime(store, library, () => 1_000, () => null);
      expect(restarted.snapshot().hype).toEqual({ enabled: false, energy: 0, partyUntilMs: null, restUntilMs: null, actions: [] });
      restarted.dispose();
    } finally { runtime.dispose(); store.close(); }
  });

  it('persists Hype LED settings across Hype toggles and resets TAP rhythm on restart', () => {
    const store = new Store(':memory:');
    const library = new CinemaMediaLibrary(store, 'unused');
    store.setJsonSetting('cinema_hype_led', { ...DEFAULT_CINEMA_HYPE_LED, colorA: '#FF2F9A', invalid: true }, 1_000);
    const runtime = new CinemaRuntime(store, library, () => 1_000, () => null);
    try {
      expect(runtime.snapshot().hypeLed).toEqual(DEFAULT_CINEMA_HYPE_LED);
      expect(store.getJsonSetting('cinema_hype_led')).toEqual(DEFAULT_CINEMA_HYPE_LED);
      const configured = {
        ...DEFAULT_CINEMA_HYPE_LED,
        colorMode: 'PER_PERSON' as const,
        colorA: '#abcdef',
        pattern: 'WAVE' as const,
        speed: 'TAP' as const,
        brightnessPercent: 73,
        tap: { periodMs: 900, anchorServerMs: 1_000 },
      };
      expect(runtime.setHypeLed({ commandId: 'hype-led-store', expectedRevision: runtime.revision,
        colorMode: configured.colorMode, colorA: configured.colorA, pattern: configured.pattern,
        speed: configured.speed, brightnessPercent: configured.brightnessPercent, tap: configured.tap,
      })).toMatchObject({ ok: true, revision: 1 });
      expect(runtime.snapshot().hypeLed).toEqual(configured);
      expect(store.getJsonSetting('cinema_hype_led')).toEqual(configured);

      runtime.changeMode({ commandId: 'hype-led-mode', expectedRevision: runtime.modeEpoch, appMode: 'CINEMA' });
      runtime.setHype({ commandId: 'hype-led-on', expectedRevision: runtime.revision, enabled: true });
      runtime.setHype({ commandId: 'hype-led-off', expectedRevision: runtime.revision, enabled: false });
      expect(runtime.snapshot().hypeLed).toEqual(configured);
    } finally {
      runtime.dispose();
    }

    const restarted = new CinemaRuntime(store, library, () => 2_000, () => null);
    try {
      expect(restarted.snapshot().hypeLed).toEqual({ ...DEFAULT_CINEMA_HYPE_LED, ...{
        colorMode: 'PER_PERSON', colorA: '#abcdef', pattern: 'WAVE', brightnessPercent: 73,
        speed: 'NORMAL', tap: null,
      } });
      expect(store.getJsonSetting('cinema_hype_led')).toEqual(restarted.snapshot().hypeLed);
      expect(restarted.setHypeLed({ commandId: 'hype-led-normal-with-tap', expectedRevision: restarted.revision,
        speed: 'NORMAL', tap: { periodMs: 800, anchorServerMs: 2_000 }, })).toMatchObject({ ok: true });
    } finally {
      restarted.dispose();
    }

    const restartedAgain = new CinemaRuntime(store, library, () => 3_000, () => null);
    try {
      expect(restartedAgain.snapshot().hypeLed).toMatchObject({ speed: 'NORMAL', tap: null });
      expect(store.getJsonSetting('cinema_hype_led')).toEqual(restartedAgain.snapshot().hypeLed);
    } finally {
      restartedAgain.dispose();
      store.close();
    }
  });

  it('uses the opaque TikTok ID for Hype comments and feeds their like credits through the normal path', async () => {
    const store = new Store(':memory:');
    const scheduler = new ManualScheduler(1_000);
    const adapter = createTikTokTestAdapter();
    const live = new LiveSession(adapter.adapter, { now: () => scheduler.now() });
    const library = new CinemaMediaLibrary(store, 'unused');
    const runtime = new CinemaRuntime(store, library, () => scheduler.now(), () => null,
      undefined, undefined, (fn, delayMs) => scheduler.setTimeout(fn, delayMs), (handle) => scheduler.clearTimeout(handle));
    const rawUserId = 'provider-user-private-0908';
    try {
      await live.connect();
      runtime.attachLiveSession(live);
      runtime.changeMode({ commandId: 'hype-tiktok-mode', expectedRevision: runtime.modeEpoch, appMode: 'CINEMA' });
      const mappedLike = mapTikTokLike({ user: { id: rawUserId, nickname: 'Người xem' }, likeCount: 100 }, scheduler.now());
      if (!mappedLike) throw new Error('TikTok like mapping failed.');
      adapter.emitLike(mappedLike);
      scheduler.advance(5_000);
      const playerId = hashTikTokUserId(rawUserId);
      expect(runtime.snapshot().audience.slots.some((slot) => slot.playerId === playerId)).toBe(true);

      runtime.setHype({ commandId: 'hype-tiktok-enable', expectedRevision: runtime.revision, enabled: true });
      const likePlayers = (runtime as unknown as { likePlayers: Map<string, CinemaLikePlayer> }).likePlayers;
      const hypeMemory = (runtime as unknown as { hypeMemory: { recentPeople: Map<string, number> } }).hypeMemory;
      const sendHypeComment = async (eventId: string) => {
        const mapped = mapTikTokChat({
          common: { msgId: eventId },
          user: { id: rawUserId, nickname: 'Người xem' }, content: 'quẩy',
        });
        if (!mapped) throw new Error('TikTok comment mapping failed.');
        const { createTimeMs: _createTimeMs, ...comment } = mapped;
        adapter.emitComment({ source: 'TIKTOK', ...comment });
        await waitForImmediateTurns(1);
      };
      const baseLikes = likePlayers.get(playerId)?.countedLikes ?? 0;
      await sendHypeComment('hype-tiktok-comment');
      await waitForImmediateTurns(1);
      const hype = runtime.snapshot().hype;
      expect(hype.actions).toEqual([
        { playerId, kind: 'QUAY', untilMs: scheduler.now() + 10_000 },
        { playerId, kind: 'DEN', untilMs: scheduler.now() + 10_000 },
      ]);
      expect(likePlayers.get(playerId)?.countedLikes).toBe(baseLikes + 10);
      expect(likePlayers.get(playerId)?.lastLikeAtMs).toBe(scheduler.now());

      // LiveSession marks repeated source/event IDs as duplicate before runtime ingestion.
      await sendHypeComment('hype-tiktok-comment');
      expect(likePlayers.get(playerId)?.countedLikes).toBe(baseLikes + 10);

      scheduler.advance(6_000);
      await sendHypeComment('hype-tiktok-comment-cooldown');
      expect(likePlayers.get(playerId)?.countedLikes).toBe(baseLikes + 10);
      expect(likePlayers.get(playerId)?.lastLikeAtMs).toBe(scheduler.now());

      // A real like extends both actions and refreshes this user's Hype window.
      scheduler.advance(1_000);
      const mappedRealLike = mapTikTokLike({ user: { id: rawUserId, nickname: 'Người xem' }, likeCount: 1 }, scheduler.now());
      if (!mappedRealLike) throw new Error('TikTok like mapping failed.');
      adapter.emitLike(mappedRealLike);
      expect(likePlayers.get(playerId)?.countedLikes).toBe(baseLikes + 11);
      expect(runtime.snapshot().hype.actions).toEqual([
        { playerId, kind: 'QUAY', untilMs: scheduler.now() + 10_000 },
        { playerId, kind: 'DEN', untilMs: scheduler.now() + 10_000 },
      ]);
      expect(hypeMemory.recentPeople.get(playerId)).toBe(scheduler.now());

      // A like without a Hype comment never creates actions or energy membership.
      const otherRawUserId = 'provider-user-private-0910';
      const otherId = hashTikTokUserId(otherRawUserId);
      const mappedOtherLike = mapTikTokLike({ user: { id: otherRawUserId, nickname: 'Người khác' }, likeCount: 1 }, scheduler.now());
      if (!mappedOtherLike) throw new Error('Second TikTok like mapping failed.');
      adapter.emitLike(mappedOtherLike);
      expect(runtime.snapshot().hype.actions.every((action) => action.playerId === playerId)).toBe(true);
      expect(hypeMemory.recentPeople.has(otherId)).toBe(false);

      // The separate ten-second credit window allows another comment credit later.
      scheduler.advance(5_000);
      await sendHypeComment('hype-tiktok-comment-after-credit-window');
      expect(likePlayers.get(playerId)?.countedLikes).toBe(baseLikes + 21);

      runtime.setHype({ commandId: 'hype-tiktok-disable', expectedRevision: runtime.revision, enabled: false });
      const beforeDisabledComment = likePlayers.get(playerId)?.countedLikes;
      await sendHypeComment('hype-tiktok-comment-while-disabled');
      expect(likePlayers.get(playerId)?.countedLikes).toBe(beforeDisabledComment);
      expect(runtime.snapshot().hype.actions).toEqual([]);
      expect(JSON.stringify(hype)).not.toContain(rawUserId);
    } finally {
      runtime.dispose();
      await live.dispose();
      store.close();
    }
  });

  it('uses a seated character for an outside Hype comment without changing the seat owner', async () => {
    const store = new Store(':memory:');
    const scheduler = new ManualScheduler(1_000);
    const adapter = createTikTokTestAdapter();
    const live = new LiveSession(adapter.adapter, { now: () => scheduler.now() });
    const runtime = new CinemaRuntime(store, new CinemaMediaLibrary(store, 'unused'), () => scheduler.now(), () => null,
      undefined, undefined, (fn, delayMs) => scheduler.setTimeout(fn, delayMs), (handle) => scheduler.clearTimeout(handle));
    const ownerRawId = 'provider-owner-for-substitute';
    const outsideRawId = 'provider-outside-for-substitute';
    const ownerId = hashTikTokUserId(ownerRawId);
    const outsideId = hashTikTokUserId(outsideRawId);
    try {
      await live.connect();
      runtime.attachLiveSession(live);
      runtime.changeMode({ commandId: 'substitute-mode', expectedRevision: runtime.modeEpoch, appMode: 'CINEMA' });
      const ownerLike = mapTikTokLike({ user: { id: ownerRawId, nickname: 'Seat owner' }, likeCount: 100 }, scheduler.now());
      if (!ownerLike) throw new Error('TikTok owner like mapping failed.');
      adapter.emitLike(ownerLike);
      scheduler.advance(5_000);
      const likePlayers = (runtime as unknown as { likePlayers: Map<string, CinemaLikePlayer> }).likePlayers;
      const ownerBefore = likePlayers.get(ownerId);
      if (!ownerBefore) throw new Error('Seat owner was not tracked.');
      expect(runtime.snapshot().audience.slots.some((slot) => slot.playerId === ownerId)).toBe(true);

      runtime.setHype({ commandId: 'substitute-enable', expectedRevision: runtime.revision, enabled: true });
      const outsideComment = mapTikTokChat({
        common: { msgId: 'outside-hype-substitute' },
        user: { id: outsideRawId, nickname: 'Outside viewer' }, content: 'quẩy',
      });
      if (!outsideComment) throw new Error('TikTok substitute comment mapping failed.');
      const { createTimeMs: _createTimeMs, ...comment } = outsideComment;
      adapter.emitComment({ source: 'TIKTOK', ...comment });
      await waitForImmediateTurns(1);

      expect(runtime.snapshot().hype.actions).toEqual([
        { playerId: ownerId, kind: 'QUAY', untilMs: scheduler.now() + 6_000 },
        { playerId: ownerId, kind: 'DEN', untilMs: scheduler.now() + 6_000 },
      ]);
      expect(likePlayers.get(ownerId)).toEqual(ownerBefore);
      expect(likePlayers.get(outsideId)?.countedLikes).toBe(10);
      const hypeMemory = (runtime as unknown as { hypeMemory: {
        recentPeople: Map<string, number>;
        substituteActorByCommenter: Map<string, string>;
        substituteCommenterByActor: Map<string, string>;
      } }).hypeMemory;
      expect(hypeMemory.recentPeople.has(outsideId)).toBe(true);
      expect(hypeMemory.recentPeople.has(ownerId)).toBe(false);

      runtime.setLoadLevel('L3');
      expect(runtime.snapshot().hype.actions).toEqual([]);
      expect(hypeMemory.substituteActorByCommenter.size).toBe(0);
      expect(hypeMemory.substituteCommenterByActor.size).toBe(0);
    } finally {
      runtime.dispose();
      await live.dispose();
      store.close();
    }
  });

  it('keeps the Hype scheduler alive for a queued party when recent people are empty', () => {
    const store = new Store(':memory:');
    const scheduler = new ManualScheduler(20_000);
    const runtime = new CinemaRuntime(store, new CinemaMediaLibrary(store, 'unused'), () => scheduler.now(), () => null,
      undefined, undefined, (fn, delayMs) => scheduler.setTimeout(fn, delayMs), (handle) => scheduler.clearTimeout(handle));
    try {
      runtime.changeMode({ commandId: 'queued-party-mode', expectedRevision: runtime.modeEpoch, appMode: 'CINEMA' });
      runtime.setHype({ commandId: 'queued-party-enable', expectedRevision: runtime.revision, enabled: true });
      const internals = runtime as unknown as {
        hype: { enabled: boolean; energy: number; partyUntilMs: number | null; restUntilMs: number | null; actions: [] };
        hypeMemory: { partyQueued: boolean; partyCooldownUntilMs: number; recentPeople: Map<string, number> };
        lastHypeSnapshotAtMs: number | null;
        scheduleHypeRefresh: () => void;
        hypeRefreshHandle: unknown;
      };
      internals.hype = { enabled: true, energy: 100, partyUntilMs: null, restUntilMs: 50_000, actions: [] };
      internals.hypeMemory.partyQueued = true;
      internals.hypeMemory.partyCooldownUntilMs = 50_000;
      internals.hypeMemory.recentPeople.clear();
      internals.lastHypeSnapshotAtMs = scheduler.now();
      internals.scheduleHypeRefresh();

      scheduler.advance(0);
      expect(internals.hypeMemory.recentPeople.size).toBe(0);
      expect(internals.hypeMemory.partyQueued).toBe(true);
      expect(internals.hypeRefreshHandle).not.toBeNull();
    } finally {
      runtime.dispose();
      store.close();
    }
  });

  it('keeps Hype-only words out of an open poll while Hype is on and preserves Other voting when off', async () => {
    const store = new Store(':memory:');
    const scheduler = new ManualScheduler(10_000);
    const adapter = new MockAdapter();
    const live = new LiveSession(adapter, { now: () => scheduler.now() });
    const library = new CinemaMediaLibrary(store, 'unused');
    const runtime = new CinemaRuntime(store, library, () => scheduler.now(), () => null,
      undefined, undefined, (fn, delayMs) => scheduler.setTimeout(fn, delayMs), (handle) => scheduler.clearTimeout(handle));
    try {
      await live.connect();
      runtime.attachLiveSession(live);
      runtime.changeMode({ commandId: 'hype-poll-mode', expectedRevision: runtime.modeEpoch, appMode: 'CINEMA' });
      const opened = runtime.openPoll({ title: 'Chọn đội', options: ['A', 'B'], durationSec: 60, allowChange: true, display: 'FULL' });
      if (!opened.ok || opened.poll.state !== 'OPEN') throw new Error('poll did not open');
      runtime.setHype({ commandId: 'hype-poll-enable', expectedRevision: runtime.revision, enabled: true });

      adapter.emit({ userId: 'mock-viewer-1', displayName: 'Viewer 1', text: 'quẩy', eventId: 'hype-poll-on' });
      await waitForImmediateTurns(1);
      expect(runtime.snapshot().hype.energy).toBe(20);
      expect(store.loadCounterBallots(opened.poll.questionId)).toHaveLength(0);

      runtime.setHype({ commandId: 'hype-poll-disable', expectedRevision: runtime.revision, enabled: false });
      adapter.emit({ userId: 'mock-viewer-2', displayName: 'Viewer 2', text: 'đèn nha', eventId: 'hype-poll-off' });
      const ballots = store.loadCounterBallots(opened.poll.questionId);
      expect(ballots).toHaveLength(1);
      expect(ballots[0]?.optionIndex).toBeNull();
    } finally {
      runtime.dispose();
      await live.dispose();
      store.close();
    }
  });

  it('does not let ordinary comments fill the bounded Hype queue while the poll is closed', async () => {
    const store = new Store(':memory:');
    const scheduler = new ManualScheduler(10_000);
    const adapter = new MockAdapter();
    const live = new LiveSession(adapter, { now: () => scheduler.now() });
    const library = new CinemaMediaLibrary(store, 'unused');
    const runtime = new CinemaRuntime(store, library, () => scheduler.now(), () => null);
    try {
      await live.connect();
      runtime.attachLiveSession(live);
      runtime.changeMode({ commandId: 'hype-closed-queue-mode', expectedRevision: runtime.modeEpoch, appMode: 'CINEMA' });
      runtime.setHype({ commandId: 'hype-closed-queue-enable', expectedRevision: runtime.revision, enabled: true });

      for (let index = 0; index < 5_000; index += 1) {
        adapter.emit({ userId: `ordinary-${index}`, displayName: 'Viewer', text: 'bình luận thường', eventId: `ordinary-${index}` });
      }
      adapter.emit({ userId: 'hype-after-ordinary', displayName: 'Viewer', text: 'đèn', eventId: 'hype-after-ordinary' });
      await vi.waitFor(() => expect(runtime.snapshot().hype.energy).toBe(20), { timeout: 1_000 });
    } finally {
      runtime.dispose();
      await live.dispose();
      store.close();
    }
  });

  it('coalesces a burst of 5,000 Hype comments to one like-channel snapshot per second', async () => {
    const store = new Store(':memory:');
    const scheduler = new ManualScheduler(10_000);
    const adapter = new MockAdapter();
    const live = new LiveSession(adapter, { now: () => scheduler.now() });
    const library = new CinemaMediaLibrary(store, 'unused');
    const publish = vi.fn();
    const runtime = new CinemaRuntime(store, library, () => scheduler.now(), () => null,
      undefined, publish, (fn, delayMs) => scheduler.setTimeout(fn, delayMs), (handle) => scheduler.clearTimeout(handle));
    try {
      await live.connect();
      runtime.attachLiveSession(live);
      runtime.changeMode({ commandId: 'hype-burst-mode', expectedRevision: runtime.modeEpoch, appMode: 'CINEMA' });
      runtime.setHype({ commandId: 'hype-burst-enable', expectedRevision: runtime.revision, enabled: true });
      publish.mockClear();
      for (let index = 0; index < 5_000; index += 1) {
        adapter.emit({ userId: `mock-viewer-${index}`, displayName: 'Viewer', text: 'quẩy', eventId: `burst-${index}` });
      }
      await waitForImmediateTurns(60);
      expect(publish).not.toHaveBeenCalled();
      scheduler.advance(0);
      expect(runtime.snapshot().hype.energy).toBe(100);
      expect(publish).toHaveBeenCalledTimes(1);
      expect(publish).toHaveBeenCalledWith('likes');
      scheduler.advance(1_000);
      expect(publish).toHaveBeenCalledTimes(1);
    } finally {
      runtime.dispose();
      await live.dispose();
      store.close();
    }
  });

  it.skipIf(process.env.QUIZ_BENCH_CINEMA_HYPE !== '1')('measures Hype overhead under a 5,000-comment burst and 200 comments/s for 20 seconds', async () => {
    const store = new Store(':memory:');
    const scheduler = new ManualScheduler(20_000);
    const adapter = new MockAdapter();
    const live = new LiveSession(adapter, { now: () => scheduler.now() });
    const library = new CinemaMediaLibrary(store, 'unused');
    const runtime = new CinemaRuntime(store, library, () => scheduler.now(), () => null,
      undefined, undefined, (fn, delayMs) => scheduler.setTimeout(fn, delayMs), (handle) => scheduler.clearTimeout(handle));
    const burstSamples = { off: [] as number[], on: [] as number[] };
    try {
      await live.connect();
      runtime.attachLiveSession(live);
      runtime.changeMode({ commandId: 'hype-loop-bench-mode', expectedRevision: runtime.modeEpoch, appMode: 'CINEMA' });
      const measureBurst = async (enabled: boolean, round: number) => {
        runtime.setHype({
          commandId: `hype-loop-bench-${enabled ? 'on' : 'off'}-${round}`,
          expectedRevision: runtime.revision,
          enabled,
        });
        const startedAt = performance.now();
        for (let index = 0; index < 5_000; index += 1) {
          const id = `${enabled ? 'on' : 'off'}-${round}-${index}`;
          // Reuse 500 identities to model ten comments per viewer; every comment still reaches the parser.
          adapter.emit({ userId: `bench-${enabled ? 'on' : 'off'}-${round}-${Math.floor(index / 10)}`, displayName: 'Viewer', text: 'quẩy', eventId: id });
        }
        await waitForImmediateTurns(4);
        const elapsedMs = performance.now() - startedAt;
        expect(runtime.snapshot().hype.energy).toBe(enabled ? 100 : 0);
        return elapsedMs;
      };
      for (let round = 0; round < 5; round += 1) {
        burstSamples.off.push(await measureBurst(false, round));
        burstSamples.on.push(await measureBurst(true, round));
      }
      const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]!;
      const medianOff = median(burstSamples.off);
      const medianOn = median(burstSamples.on);
      const burstDeltaMs = Math.abs(medianOn - medianOff);

      const measureSustained = async (enabled: boolean) => {
        runtime.setHype({
          commandId: `hype-loop-sustained-${enabled ? 'on' : 'off'}`,
          expectedRevision: runtime.revision,
          enabled,
        });
        const eventLoop = monitorEventLoopDelay({ resolution: 10 });
        let count = 0;
        const startedAt = performance.now();
        eventLoop.enable();
        await new Promise<void>((resolve) => {
          const emitDueComments = () => {
            const elapsedMs = Math.min(performance.now() - startedAt, 20_000);
            const due = Math.floor(elapsedMs * 0.2); // 200 comments/s, paced against monotonic elapsed time.
            while (count < due) {
              const index = count++;
              adapter.emit({
                userId: `sustained-${enabled ? 'on' : 'off'}-${index}`,
                displayName: 'Viewer',
                text: index % 2 === 0 ? 'quẩy' : 'đèn',
                eventId: `sustained-${enabled ? 'on' : 'off'}-${index}`,
              });
            }
            if (elapsedMs >= 20_000) resolve();
            else setTimeout(emitDueComments, 5);
          };
          setTimeout(emitDueComments, 5);
        });
        await waitForImmediateTurns(4);
        eventLoop.disable();
        return { count, p99Ms: eventLoop.percentile(99) / 1e6 };
      };
      const sustainedOff = await measureSustained(false);
      const sustainedOn = await measureSustained(true);
      const p99IncreaseMs = sustainedOn.p99Ms - sustainedOff.p99Ms;
      console.info(
        `cinema-hype C-0915 burst5k off=${burstSamples.off.map((value) => value.toFixed(2)).join(',')}ms ` +
        `on=${burstSamples.on.map((value) => value.toFixed(2)).join(',')}ms ` +
        `medianOff=${medianOff.toFixed(2)}ms medianOn=${medianOn.toFixed(2)}ms absDelta=${burstDeltaMs.toFixed(2)}ms; ` +
        `sustained200/s offCount=${sustainedOff.count} offP99=${sustainedOff.p99Ms.toFixed(2)}ms ` +
        `onCount=${sustainedOn.count} onP99=${sustainedOn.p99Ms.toFixed(2)}ms increase=${p99IncreaseMs.toFixed(2)}ms`,
      );
      expect(burstDeltaMs).toBeLessThanOrEqual(15);
      expect(sustainedOff.count).toBe(4_000);
      expect(sustainedOn.count).toBe(4_000);
      expect(p99IncreaseMs).toBeLessThanOrEqual(2);
    } finally {
      runtime.dispose();
      await live.dispose();
      store.close();
    }
  }, 60_000);

  it('keeps remote playback LOADING until the same-origin player reports READY, then ends from server time', async () => {
    const store = new Store(':memory:');
    let now = 1_000;
    const library = new CinemaMediaLibrary(store, 'unused', () => now);
    const media = library.addRemote('YOUTUBE', 'abcdefghijk');
    const runtime = new CinemaRuntime(store, library, () => now, () => null);
    try {
      runtime.changeMode({ commandId: 'remote-mode', expectedRevision: runtime.modeEpoch, appMode: 'CINEMA' });
      const selected = await runtime.changeMedia({ commandId: 'remote-select', expectedRevision: runtime.revision, type: 'SELECT', mediaId: media.id });
      expect(selected.ok).toBe(true);
      expect(runtime.snapshot().media).toMatchObject({ state: 'LOADING', kind: 'YOUTUBE', remoteId: 'abcdefghijk' });
      expect(await runtime.changeMedia({ commandId: 'remote-play-before-ready', expectedRevision: runtime.revision, type: 'PLAY' }))
        .toMatchObject({ ok: false, code: 'CINEMA_MEDIA_NOT_READY' });
      expect(await runtime.changeMedia({ commandId: 'remote-seek-before-ready', expectedRevision: runtime.revision, type: 'SEEK', positionMs: 1 }))
        .toMatchObject({ ok: false, code: 'CINEMA_MEDIA_NOT_READY' });
      expect(runtime.reportRemoteMediaReady(media.id, 1_000)).toBe(true);
      expect(runtime.snapshot().media).toMatchObject({ state: 'READY', durationMs: 1_000, kind: 'YOUTUBE', remoteId: 'abcdefghijk' });
      expect(runtime.reportRemoteMediaReady(media.id, 1_000)).toBe(false);
      expect(await runtime.changeMedia({ commandId: 'remote-play', expectedRevision: runtime.revision, type: 'PLAY', startsAtServerMs: now }))
        .toMatchObject({ ok: true });
      now += 1_001;
      await runtime.reconcileMediaFile();
      expect(runtime.snapshot().media.state).toBe('ENDED');
    } finally { runtime.dispose(); store.close(); }
  });

  it('ends local playback from its scheduled server time and broadcasts RESULT without a state request', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'cinema-runtime-scheduled-end-'));
    const store = new Store(':memory:');
    const scheduler = new ManualScheduler(50_000);
    const library = new CinemaMediaLibrary(store, directory, () => scheduler.now(),
      async () => ({ durationMs: 2_000, videoCodec: 'h264', audioCodec: 'aac' }));
    const media = await library.addFromStream('short.mp4', Readable.from([Buffer.from('video')]));
    const changes: Array<'likes' | 'state'> = [];
    const runtime = new CinemaRuntime(store, library, () => scheduler.now(), () => null, undefined,
      (change) => changes.push(change), (fn, delayMs) => scheduler.setTimeout(fn, delayMs),
      (handle) => scheduler.clearTimeout(handle));
    const stopHypeViewerCountTracking = vi.spyOn(
      runtime as unknown as { stopHypeViewerCountTracking: () => void }, 'stopHypeViewerCountTracking',
    );
    try {
      runtime.changeMode({ commandId: 'scheduled-end-mode', expectedRevision: runtime.modeEpoch, appMode: 'CINEMA' });
      runtime.setHype({ commandId: 'scheduled-end-hype', expectedRevision: runtime.revision, enabled: true });
      stopHypeViewerCountTracking.mockClear();
      await runtime.changeMedia({ commandId: 'scheduled-end-select', expectedRevision: runtime.revision, type: 'SELECT', mediaId: media.id });
      await runtime.changeMedia({ commandId: 'scheduled-end-play', expectedRevision: runtime.revision, type: 'PLAY', startsAtServerMs: scheduler.now() });
      const poll = runtime.openPoll({ title: 'Bình chọn đang mở', options: ['A', 'B'], durationSec: 60, allowChange: true, display: 'FULL' });
      expect(poll.ok).toBe(true);
      changes.length = 0;

      scheduler.advance(2_049);
      expect(runtime.snapshot().media.state).toBe('PLAYING');
      scheduler.advance(1);
      await vi.waitFor(() => expect(runtime.snapshot()).toMatchObject({ media: { state: 'ENDED' }, lighting: 'RESULT' }));

      expect(changes).toEqual(['state']);
      expect(runtime.snapshot().media.positionMs).toBe(2_000);
      expect(runtime.snapshot().poll.state).toBe('OPEN');
      expect(runtime.snapshot().hype.enabled).toBe(true);
      expect(stopHypeViewerCountTracking).not.toHaveBeenCalled();
    } finally {
      runtime.dispose();
      store.close();
      await rm(directory, { recursive: true, force: true });
    }
  });

  it('C-0955 keeps Hype enabled across consecutive ended videos and only clears it on an explicit dashboard off', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'cinema-runtime-hype-consecutive-'));
    const store = new Store(':memory:');
    const scheduler = new ManualScheduler(50_000);
    const adapter = createTikTokTestAdapter();
    const live = new LiveSession(adapter.adapter, { now: () => scheduler.now() });
    const library = new CinemaMediaLibrary(store, directory, () => scheduler.now(),
      async () => ({ durationMs: 2_000, videoCodec: 'h264', audioCodec: 'aac' }));
    const first = await library.addFromStream('first.mp4', Readable.from([Buffer.from('first')]));
    const second = await library.addFromStream('second.mp4', Readable.from([Buffer.from('second')]));
    const runtime = new CinemaRuntime(store, library, () => scheduler.now(), () => null,
      undefined, undefined, (fn, delayMs) => scheduler.setTimeout(fn, delayMs), (handle) => scheduler.clearTimeout(handle));
    const rawUserId = 'consecutive-video-seated-viewer';
    const playerId = hashTikTokUserId(rawUserId);
    const addSeat = async (id: string, nickname: string) => {
      const like = mapTikTokLike({ user: { id, nickname }, likeCount: 100 }, scheduler.now());
      if (!like) throw new Error('TikTok like mapping failed.');
      adapter.emitLike(like);
      scheduler.advance(5_000);
      await waitForImmediateTurns(1);
      expect(runtime.snapshot().audience.slots.some((slot) => slot.playerId === hashTikTokUserId(id))).toBe(true);
    };
    const sendComment = async (eventId: string, id: string, text: string) => {
      const mapped = mapTikTokChat({ common: { msgId: eventId }, user: { id, nickname: id }, content: text });
      if (!mapped) throw new Error('TikTok chat mapping failed.');
      const { createTimeMs: _createTimeMs, ...comment } = mapped;
      adapter.emitComment({ source: 'TIKTOK', ...comment });
      await waitForImmediateTurns(1);
    };
    try {
      await live.connect();
      runtime.attachLiveSession(live);
      runtime.changeMode({ commandId: 'c0955-mode', expectedRevision: runtime.modeEpoch, appMode: 'CINEMA' });
      await addSeat(rawUserId, 'Người có ghế');
      runtime.setHype({ commandId: 'c0955-hype-on', expectedRevision: runtime.revision, enabled: true });

      await runtime.changeMedia({ commandId: 'c0955-select-first', expectedRevision: runtime.revision, type: 'SELECT', mediaId: first.id });
      await runtime.changeMedia({ commandId: 'c0955-play-first', expectedRevision: runtime.revision, type: 'PLAY', startsAtServerMs: scheduler.now() });
      await sendComment('c0955-a-quay', rawUserId, 'quẩy');
      await sendComment('c0955-a-den', rawUserId, 'Đèn');
      expect(runtime.snapshot().hype.actions).toEqual([
        { playerId, kind: 'QUAY', untilMs: scheduler.now() + 10_000 },
        { playerId, kind: 'DEN', untilMs: scheduler.now() + 10_000 },
      ]);

      const energyBeforeUnseatedComment = runtime.snapshot().hype.energy;
      await sendComment('c0955-b-unseated', 'consecutive-unseated-viewer', 'đèn');
      expect(runtime.snapshot().audience.slots.some((slot) => slot.playerId === hashTikTokUserId('consecutive-unseated-viewer'))).toBe(false);
      expect(runtime.snapshot().hype.actions).toHaveLength(2);
      expect(runtime.snapshot().hype.energy).toBeGreaterThan(energyBeforeUnseatedComment);

      scheduler.advance(2_050);
      await vi.waitFor(() => expect(runtime.snapshot().media.state).toBe('ENDED'));
      expect(runtime.snapshot().hype).toMatchObject({ enabled: true, energy: expect.any(Number) });
      expect(runtime.snapshot().hype.actions).toHaveLength(2);
      scheduler.advance(7_950);
      expect(runtime.snapshot().hype.actions).toEqual([]);

      await runtime.changeMedia({ commandId: 'c0955-select-second', expectedRevision: runtime.revision, type: 'SELECT', mediaId: second.id });
      await runtime.changeMedia({ commandId: 'c0955-play-second', expectedRevision: runtime.revision, type: 'PLAY', startsAtServerMs: scheduler.now() });
      expect(runtime.snapshot().hype.enabled).toBe(true);
      await sendComment('c0955-c-second-video', rawUserId, 'quẩy');
      expect(runtime.snapshot().hype.actions).toEqual([
        { playerId, kind: 'QUAY', untilMs: scheduler.now() + 10_000 },
        { playerId, kind: 'DEN', untilMs: scheduler.now() + 10_000 },
      ]);

      scheduler.advance(2_050);
      await vi.waitFor(() => expect(runtime.snapshot().media.state).toBe('ENDED'));
      const actionsBeforeSharedCooldown = runtime.snapshot().hype.actions;
      await sendComment('c0955-d-too-soon', rawUserId, 'đèn');
      expect(runtime.snapshot().hype.actions).toEqual(actionsBeforeSharedCooldown);
      scheduler.advance(3_000);
      await sendComment('c0955-d-after-ended', rawUserId, 'đèn');
      expect(runtime.snapshot().hype.enabled).toBe(true);
      expect(runtime.snapshot().hype.actions).toEqual([
        { playerId, kind: 'QUAY', untilMs: scheduler.now() + 10_000 },
        { playerId, kind: 'DEN', untilMs: scheduler.now() + 10_000 },
      ]);

      scheduler.advance(10_000);
      const seatedActionCountBeforeParty = runtime.snapshot().hype.actions.length;
      expect(seatedActionCountBeforeParty).toBe(0);
      for (let index = 0; index < 10; index += 1) {
        await sendComment(`c0955-e-unseated-${index}`, `unseated-party-${index}`, index % 2 ? 'quẩy' : 'đèn');
      }
      expect(runtime.snapshot().hype.enabled).toBe(true);
      expect(runtime.snapshot().hype.partyUntilMs).toBeGreaterThan(scheduler.now());
      expect(runtime.snapshot().hype.actions.length).toBeLessThanOrEqual(48);

      runtime.resetLikes({ commandId: 'c0955-f-reset-seats', expectedRevision: runtime.revision });
      await sendComment('c0955-f-lost-seat', rawUserId, 'quẩy');
      expect(runtime.snapshot().audience.slots.some((slot) => slot.playerId === playerId)).toBe(false);
      expect(runtime.snapshot().hype.actions).toEqual([]);
      expect(runtime.snapshot().hype.energy).toBeGreaterThan(0);
      const newlySeatedId = 'c0955-newly-seated-viewer';
      await addSeat(newlySeatedId, 'Người vừa lên ghế');
      await sendComment('c0955-f-new-seat-action', newlySeatedId, 'đèn');
      expect(runtime.snapshot().hype.actions).toEqual([
        { playerId: hashTikTokUserId(newlySeatedId), kind: 'QUAY', untilMs: scheduler.now() + 10_000 },
        { playerId: hashTikTokUserId(newlySeatedId), kind: 'DEN', untilMs: scheduler.now() + 10_000 },
      ]);

      await runtime.changeMedia({ commandId: 'c0955-replay-second', expectedRevision: runtime.revision, type: 'PLAY', startsAtServerMs: scheduler.now() });
      expect(runtime.snapshot().media.state).toBe('PLAYING');
      runtime.setHype({ commandId: 'c0955-manual-off', expectedRevision: runtime.revision, enabled: false });
      expect(runtime.snapshot().hype).toEqual({ enabled: false, energy: 0, partyUntilMs: null, restUntilMs: null, actions: [] });
    } finally {
      runtime.dispose();
      await live.dispose();
      store.close();
      await rm(directory, { recursive: true, force: true });
    }
  });

  it('cancels and reschedules the media end timer for pause, seek, selection, next, clear, and disposal', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'cinema-runtime-end-timer-controls-'));
    const store = new Store(':memory:');
    const scheduler = new ManualScheduler(1_000);
    const library = new CinemaMediaLibrary(store, directory, () => scheduler.now(),
      async () => ({ durationMs: 10_000, videoCodec: 'h264', audioCodec: 'aac' }));
    const first = await library.addFromStream('first.mp4', Readable.from([Buffer.from('first')]));
    const second = await library.addFromStream('second.mp4', Readable.from([Buffer.from('second')]));
    const delays = new Map<unknown, number>();
    const cancelled = new Set<unknown>();
    const runtime = new CinemaRuntime(store, library, () => scheduler.now(), () => null, undefined, undefined,
      (fn, delayMs) => {
        const handle = scheduler.setTimeout(fn, delayMs);
        delays.set(handle, delayMs);
        return handle;
      },
      (handle) => { cancelled.add(handle); scheduler.clearTimeout(handle); });
    const latestTimer = () => [...delays.entries()].filter(([handle]) => !cancelled.has(handle)).at(-1);
    try {
      runtime.changeMode({ commandId: 'end-timer-mode', expectedRevision: runtime.modeEpoch, appMode: 'CINEMA' });
      await runtime.changeMedia({ commandId: 'end-timer-select-first', expectedRevision: runtime.revision, type: 'SELECT', mediaId: first.id });
      await runtime.changeMedia({ commandId: 'end-timer-play-first', expectedRevision: runtime.revision, type: 'PLAY' });
      const firstPlayTimer = latestTimer();
      expect(firstPlayTimer?.[1]).toBe(10_050);

      await runtime.changeMedia({ commandId: 'end-timer-pause', expectedRevision: runtime.revision, type: 'PAUSE' });
      expect(cancelled.has(firstPlayTimer?.[0])).toBe(true);
      await runtime.changeMedia({ commandId: 'end-timer-resume', expectedRevision: runtime.revision, type: 'PLAY' });
      const resumedTimer = latestTimer();
      expect(resumedTimer?.[1]).toBe(10_050);

      scheduler.advance(500);
      await runtime.changeMedia({ commandId: 'end-timer-seek', expectedRevision: runtime.revision, type: 'SEEK', positionMs: 9_000 });
      expect(cancelled.has(resumedTimer?.[0])).toBe(true);
      expect(latestTimer()?.[1]).toBe(1_050);
      const seekTimer = latestTimer();

      await runtime.changeMedia({ commandId: 'end-timer-select-second', expectedRevision: runtime.revision, type: 'SELECT', mediaId: second.id });
      expect(cancelled.has(seekTimer?.[0])).toBe(true);
      await runtime.changeMedia({ commandId: 'end-timer-play-second', expectedRevision: runtime.revision, type: 'PLAY' });
      const secondPlayTimer = latestTimer();
      expect(secondPlayTimer?.[1]).toBe(10_050);
      await runtime.changeMedia({ commandId: 'end-timer-next', expectedRevision: runtime.revision, type: 'NEXT' });
      expect(cancelled.has(secondPlayTimer?.[0])).toBe(true);

      await runtime.changeMedia({ commandId: 'end-timer-play-next', expectedRevision: runtime.revision, type: 'PLAY' });
      const nextPlayTimer = latestTimer();
      await runtime.changeMedia({ commandId: 'end-timer-pause-before-clear', expectedRevision: runtime.revision, type: 'PAUSE' });
      expect(cancelled.has(nextPlayTimer?.[0])).toBe(true);
      const selectedMediaId = runtime.snapshot().media.mediaId;
      if (!selectedMediaId) throw new Error('Expected selected media before clearing it.');
      await runtime.deleteMedia(selectedMediaId);
      expect(runtime.snapshot().media.state).toBe('EMPTY');

      const remaining = (await library.list())[0];
      if (!remaining) throw new Error('Expected one remaining media item before disposal.');
      await runtime.changeMedia({ commandId: 'end-timer-select-first-again', expectedRevision: runtime.revision, type: 'SELECT', mediaId: remaining.id });
      await runtime.changeMedia({ commandId: 'end-timer-play-before-clear', expectedRevision: runtime.revision, type: 'PLAY' });
      const clearTimer = latestTimer();
      await library.delete(remaining.id);
      await runtime.changeMedia({ commandId: 'end-timer-clear-via-next', expectedRevision: runtime.revision, type: 'NEXT' });
      expect(cancelled.has(clearTimer?.[0])).toBe(true);
      expect(runtime.snapshot().media.state).toBe('EMPTY');

      const last = await library.addFromStream('last.mp4', Readable.from([Buffer.from('last')]));
      await runtime.changeMedia({ commandId: 'end-timer-select-before-dispose', expectedRevision: runtime.revision, type: 'SELECT', mediaId: last.id });
      await runtime.changeMedia({ commandId: 'end-timer-play-before-dispose', expectedRevision: runtime.revision, type: 'PLAY' });
      const disposalTimer = latestTimer();
      runtime.dispose();
      expect(cancelled.has(disposalTimer?.[0])).toBe(true);
    } finally {
      runtime.dispose();
      store.close();
      await rm(directory, { recursive: true, force: true });
    }
  });

  it('publishes the current poll tally when the refresh timer fires just before the counter snapshot gate', async () => {
    const store = new Store(':memory:');
    const scheduler = new ManualScheduler(10_000);
    const adapter = new MockAdapter();
    const live = new LiveSession(adapter, { now: () => scheduler.now() });
    const library = new CinemaMediaLibrary(store, 'unused');
    let runtime: CinemaRuntime;
    const onLikeSnapshot = vi.fn(() => runtime.snapshot());
    runtime = new CinemaRuntime(
      store, library, () => scheduler.now(), () => null, undefined, onLikeSnapshot,
      (fn, delayMs) => scheduler.setTimeout(fn, delayMs === 1_000 ? 999 : delayMs),
      (handle) => scheduler.clearTimeout(handle),
    );
    try {
      await live.connect();
      runtime.attachLiveSession(live);
      runtime.changeMode({ commandId: 'poll-mode-early-timer', expectedRevision: runtime.modeEpoch, appMode: 'CINEMA' });
      const opened = runtime.openPoll({ title: 'Chọn đội', options: ['A', 'B'], durationSec: 10, allowChange: true, display: 'FULL' });
      expect(opened.ok).toBe(true);
      onLikeSnapshot.mockClear();

      adapter.emit({ userId: 'p1', displayName: 'One', text: '1', eventId: 'poll-early-e1' });
      scheduler.advance(999);

      expect(onLikeSnapshot).toHaveBeenCalledExactlyOnceWith('state');
      expect(runtime.snapshot().poll).toMatchObject({ state: 'OPEN', tally: {
        options: [{ index: 0, votes: 1, percent: 100 }, { index: 1, votes: 0, percent: 0 }],
        validVotes: 1,
        otherCount: 0,
      } });
    } finally {
      runtime.dispose();
      await live.dispose();
      store.close();
    }
  });

  it('opens a persisted poll, tallies comments from LiveSession, restores dedupe state, and closes to results', async () => {
    const store = new Store(':memory:');
    const scheduler = new ManualScheduler(10_000);
    const adapter = new MockAdapter();
    const live = new LiveSession(adapter, { now: () => scheduler.now() });
    const library = new CinemaMediaLibrary(store, 'unused');
    const runtime = new CinemaRuntime(store, library, () => scheduler.now(), () => null, undefined, undefined,
      (fn, delayMs) => scheduler.setTimeout(fn, delayMs), (handle) => scheduler.clearTimeout(handle));
    try {
      await live.connect();
      runtime.attachLiveSession(live);
      runtime.changeMode({ commandId: 'poll-mode', expectedRevision: runtime.modeEpoch, appMode: 'CINEMA' });
      const opened = runtime.openPoll({ title: 'Chọn đội', options: ['A', 'B'], durationSec: 10, allowChange: true, display: 'FULL' });
      expect(opened.ok).toBe(true);
      if (!opened.ok) throw new Error('poll did not open');
      expect(opened.poll).toMatchObject({ state: 'OPEN', tally: {
        options: [{ index: 0, votes: 0, percent: 0 }, { index: 1, votes: 0, percent: 0 }],
        validVotes: 0, otherCount: 0, otherPercent: 0,
      } });
      const questionId = opened.poll.state === 'OPEN' ? opened.poll.questionId : '';

      adapter.emit({ userId: 'p1', displayName: 'One', text: '1', eventId: 'poll-e1' });
      adapter.emit({ userId: 'p2', displayName: 'Two', text: 'khác', eventId: 'poll-e2' });
      expect(store.loadCounterBallots(questionId)).toHaveLength(2);

      runtime.attachLiveSession(null);
      const restored = new CinemaRuntime(store, library, () => scheduler.now(), () => null, undefined, undefined,
        (fn, delayMs) => scheduler.setTimeout(fn, delayMs), (handle) => scheduler.clearTimeout(handle));
      restored.attachLiveSession(live);
      expect(restored.snapshot().poll).toMatchObject({ state: 'OPEN', questionId, title: 'Chọn đội' });
      adapter.emit({ userId: 'p1', displayName: 'One', text: '2', eventId: 'poll-e1' });
      adapter.emit({ userId: 'p3', displayName: 'Three', text: 'A' });
      expect(restored.snapshot().poll).toMatchObject({ state: 'OPEN', tally: { validVotes: 1, otherCount: 1 } });
      scheduler.advance(1_000);
      expect(restored.snapshot().poll).toMatchObject({ state: 'OPEN', tally: {
        options: [{ index: 0, votes: 2, percent: 67 }, { index: 1, votes: 0, percent: 0 }],
        validVotes: 2, otherCount: 1, otherPercent: 33,
      } });

      const closed = restored.closePoll();
      expect(closed).toMatchObject({ ok: true, poll: {
        state: 'RESULT', questionId, validVotes: 2, otherCount: 1,
        options: [{ index: 0, votes: 2, percent: 67 }, { index: 1, votes: 0, percent: 0 }], otherPercent: 33,
      } });
      expect(store.loadCounterBallots(questionId)).toHaveLength(3);
      restored.dispose();
    } finally {
      runtime.dispose();
      await live.dispose();
      store.close();
    }
  });

  it('restores an expired persisted poll without throwing and closes it exactly once', () => {
    const store = new Store(':memory:');
    const now = 30_000;
    const library = new CinemaMediaLibrary(store, 'unused');
    store.createCounterQuestion({
      id: 'expired-cinema-poll', title: 'Chọn đội', options: [{ index: 0, label: 'A' }, { index: 1, label: 'B' }],
      allowChange: true, openedAtMs: 10_000, closesAtMs: 20_000,
    }, 'CINEMA');
    const closeQuestion = vi.spyOn(store, 'closeCounterQuestion');
    let runtimeReady = false;
    try {
      // An injected zero-delay scheduler can run during construction. The server's
      // callbacks are not ready until after CinemaRuntime is assigned.
      const runtime = new CinemaRuntime(store, library, () => now, () => null, undefined, () => {
        if (!runtimeReady) throw new Error('snapshot callback ran before server startup completed');
      }, (fn, delayMs) => {
        if (delayMs <= 0) fn();
        return 1;
      }, () => undefined);
      runtimeReady = true;
      expect(runtime.snapshot().poll).toMatchObject({ state: 'RESULT', questionId: 'expired-cinema-poll', closedAtMs: 20_000 });
      expect(closeQuestion).toHaveBeenCalledTimes(1);
      expect(store.listOpenCounterQuestions()).toEqual([]);
      expect(closeQuestion).toHaveBeenCalledTimes(1);
      runtime.dispose();
    } finally {
      store.close();
    }
  });

  it('deduplicates poll event IDs in memory without a per-comment SQLite receipt lookup', async () => {
    const store = new Store(':memory:');
    const scheduler = new ManualScheduler(10_000);
    const adapter = new MockAdapter();
    const live = new LiveSession(adapter, { now: () => scheduler.now() });
    const library = new CinemaMediaLibrary(store, 'unused');
    const runtime = new CinemaRuntime(store, library, () => scheduler.now(), () => null);
    const receiptLookup = vi.spyOn(store, 'hasCounterEventReceipt').mockImplementation(() => {
      throw new Error('Cinema comment hot path must not query SQLite for dedupe.');
    });
    try {
      await live.connect();
      runtime.attachLiveSession(live);
      runtime.changeMode({ commandId: 'poll-memory-dedupe', expectedRevision: runtime.modeEpoch, appMode: 'CINEMA' });
      const opened = runtime.openPoll({ title: 'Chọn đội', options: ['A', 'B'], durationSec: 10, allowChange: true, display: 'FULL' });
      if (!opened.ok) throw new Error('poll did not open');
      const activePoll = runtime.snapshot().poll;
      if (activePoll.state !== 'OPEN') throw new Error('poll snapshot is not open');

      const comment = { userId: 'p1', displayName: 'One', text: '1', eventId: 'poll-memory-duplicate' };
      adapter.emit(comment);
      adapter.emit({ ...comment, text: '2' });
      scheduler.advance(1_000);

      expect(receiptLookup).not.toHaveBeenCalled();
      expect(runtime.snapshot().poll).toMatchObject({ state: 'OPEN', tally: { validVotes: 1, otherCount: 0 } });
      expect(store.loadCounterEventIds(activePoll.questionId)).toHaveLength(1);
    } finally {
      runtime.dispose();
      await live.dispose();
      store.close();
    }
  });

  it('persists Cinema poll receipts only when a ballot changes and restores the same tally', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'cinema-poll-changed-ballots-'));
    const store = new Store(join(directory, 'quiz.db'), { commentPersistenceMode: 'worker', warn: () => {} });
    const scheduler = new ManualScheduler(10_000);
    const adapter = new MockAdapter();
    const live = new LiveSession(adapter, { now: () => scheduler.now() });
    const library = new CinemaMediaLibrary(store, directory);
    let cinema = new CinemaRuntime(store, library, () => scheduler.now(), () => null,
      undefined, undefined, (fn, delayMs) => scheduler.setTimeout(fn, delayMs), (handle) => scheduler.clearTimeout(handle));
    let restored: CinemaRuntime | null = null;
    let questionId = '';
    try {
      await store.awaitCommentPersistenceReady();
      await live.connect();
      cinema.attachLiveSession(live);
      cinema.changeMode({ commandId: 'ballot-write-mode', expectedRevision: cinema.modeEpoch, appMode: 'CINEMA' });
      const opened = cinema.openPoll({ title: 'A or B?', options: ['A', 'B'], durationSec: 60, allowChange: true, display: 'FULL' });
      if (!opened.ok || opened.poll.state !== 'OPEN') throw new Error('Cinema poll did not open.');
      questionId = opened.poll.questionId;

      for (let index = 0; index < 17; index += 1)
        adapter.emit({ userId: 'repeat-user', displayName: 'Repeat', text: 'A', eventId: 'repeat-' + index });
      await store.flushCommentPersistence(30_000, false, 'same-choice-repeats');
      expect(store.loadCounterEventIds(questionId)).toHaveLength(1);
      expect((store.raw.prepare('SELECT COUNT(*) AS n FROM counter_votes WHERE question_id = ?').get(questionId) as { n: number }).n).toBe(1);

      for (const [index, text] of ['A', 'B', 'A'].entries())
        adapter.emit({ userId: 'changing-user', displayName: 'Change', text, eventId: 'change-' + index });
      await store.flushCommentPersistence(30_000, false, 'changed-ballot');
      scheduler.advance(1_000);

      const before = cinema.snapshot().poll;
      if (before.state !== 'OPEN') throw new Error('Cinema poll unexpectedly closed before restart.');
      expect(before.tally).toMatchObject({
        validVotes: 2, otherCount: 0,
        options: [{ index: 0, votes: 2 }, { index: 1, votes: 0 }],
      });
      const changedReceipts = store.raw.prepare(
        'SELECT COUNT(*) AS n FROM live_event_receipts WHERE question_id = ? AND event_id LIKE ?',
      ).get(questionId, 'change-%') as { n: number };
      expect(changedReceipts.n).toBe(3);
      expect(store.raw.prepare(
        'SELECT option_index AS optionIndex FROM counter_votes WHERE question_id = ? AND user_id = ?',
      ).get(questionId, 'changing-user')).toMatchObject({ optionIndex: 0 });

      cinema.dispose();
      cinema = new CinemaRuntime(store, library, () => scheduler.now(), () => null,
        undefined, undefined, (fn, delayMs) => scheduler.setTimeout(fn, delayMs), (handle) => scheduler.clearTimeout(handle));
      restored = cinema;
      expect(cinema.snapshot().poll).toMatchObject({ state: 'OPEN', questionId, tally: before.tally });

      cinema.attachLiveSession(live);
      adapter.emit({ userId: 'repeat-user', displayName: 'Repeat', text: 'A', eventId: 'repeat-16' });
      await store.flushCommentPersistence(30_000, false, 'same-choice-after-restart');
      expect(cinema.snapshot().poll).toMatchObject({ state: 'OPEN', questionId, tally: before.tally });
      expect(store.loadCounterEventIds(questionId)).toHaveLength(4);
      expect(store.loadCounterEventIds(questionId)).not.toContain('MOCK\u0000repeat-16');
    } finally {
      restored?.dispose();
      cinema.dispose();
      await live.dispose();
      await store.closeAsync();
      await rm(directory, { recursive: true, force: true });
    }
  });

  it('counts 100 producer-style POLL A comments as valid votes', async () => {
    const store = new Store(':memory:');
    const scheduler = new ManualScheduler(10_000);
    const adapter = new MockAdapter();
    const live = new LiveSession(adapter, { now: () => scheduler.now() });
    const library = new CinemaMediaLibrary(store, 'unused');
    const runtime = new CinemaRuntime(store, library, () => scheduler.now(), () => null, undefined, undefined,
      (fn, delayMs) => scheduler.setTimeout(fn, delayMs), (handle) => scheduler.clearTimeout(handle));
    try {
      await live.connect();
      runtime.attachLiveSession(live);
      runtime.changeMode({ commandId: 'producer-poll-mode', expectedRevision: runtime.modeEpoch, appMode: 'CINEMA' });
      const opened = runtime.openPoll({ title: 'Chọn đội', options: ['POLL A', 'POLL B', 'POLL C', 'POLL D'], durationSec: 60, allowChange: false, display: 'FULL' });
      if (!opened.ok || opened.poll.state !== 'OPEN') throw new Error('Không mở được poll Cinema trong kiểm thử.');

      for (let index = 0; index < 100; index += 1) {
        const userId = `bench-${String(index + 1).padStart(5, '0')}`;
        adapter.emit({ userId, displayName: `Khán giả ${index + 1}`, text: 'POLL A', eventId: `bench-cinema-poll-${userId}` });
      }

      const closed = runtime.closePoll();
      expect(closed).toMatchObject({ ok: true, poll: {
        state: 'RESULT', validVotes: 100, otherCount: 0,
        options: [
          { index: 0, label: 'POLL A', votes: 100 },
          { index: 1, label: 'POLL B', votes: 0 },
          { index: 2, label: 'POLL C', votes: 0 },
          { index: 3, label: 'POLL D', votes: 0 },
        ],
      } });
      expect(store.loadCounterBallots(opened.poll.questionId)).toHaveLength(100);
    } finally {
      runtime.dispose();
      await live.dispose();
      store.close();
    }
  });

  it('keeps L3 poll votes exact while publishing the tally only every four seconds', async () => {
    const store = new Store(':memory:');
    const scheduler = new ManualScheduler(0);
    const adapter = new MockAdapter();
    const live = new LiveSession(adapter, { now: () => scheduler.now() });
    const library = new CinemaMediaLibrary(store, 'unused');
    const cinema = new CinemaRuntime(store, library, () => scheduler.now(), () => null, undefined, undefined,
      (fn, delayMs) => scheduler.setTimeout(fn, delayMs), (handle) => scheduler.clearTimeout(handle));
    try {
      await live.connect();
      cinema.attachLiveSession(live);
      cinema.changeMode({ commandId: 'load-poll-mode', expectedRevision: cinema.modeEpoch, appMode: 'CINEMA' });
      const opened = cinema.openPoll({ title: 'Chọn A?', options: ['A', 'B'], durationSec: 10, allowChange: false, display: 'FULL' });
      if (!opened.ok || opened.poll.state !== 'OPEN') throw new Error('Không mở được poll Cinema trong kiểm thử.');
      const questionId = opened.poll.questionId;
      cinema.setLoadLevel('L3');
      adapter.emit({ userId: 'p1', displayName: 'One', text: 'A', eventId: 'l3-poll-vote' });
      expect(store.loadCounterBallots(questionId)).toHaveLength(1);
      expect(cinema.snapshot().poll).toMatchObject({ state: 'OPEN', tally: { validVotes: 0 } });
      scheduler.advance(3_999);
      expect(cinema.snapshot().poll).toMatchObject({ state: 'OPEN', tally: { validVotes: 0 } });
      scheduler.advance(1);
      expect(cinema.snapshot().poll).toMatchObject({ state: 'OPEN', tally: { validVotes: 1 } });
    } finally {
      cinema.dispose();
      await live.dispose();
      store.close();
    }
  });

  it('persists validated FX settings, merges partial commands, remembers duplicates, and rejects stale revisions', () => {
    const store = new Store(':memory:');
    const library = new CinemaMediaLibrary(store, 'unused');
    const log = vi.spyOn(console, 'info').mockImplementation(() => undefined);
    const cinema = new CinemaRuntime(store, library, () => 1000, () => null);
    try {
      expect(cinema.snapshot().fx).toEqual(DEFAULT_CINEMA_FX);
      const command = { commandId: 'fx-1', expectedRevision: 0, lightsMode: 'MANUAL', manualLightsOn: false, sparkleEnabled: true } as const;
      expect(cinema.setFx(command)).toMatchObject({ ok: true, duplicate: false, revision: 1 });
      expect(cinema.snapshot().fx).toEqual({ ...DEFAULT_CINEMA_FX, lightsMode: 'MANUAL', manualLightsOn: false, sparkleEnabled: true });
      expect(store.getJsonSetting('cinema_fx')).toEqual(cinema.snapshot().fx);
      expect(cinema.setFx(command)).toMatchObject({ ok: true, duplicate: true, revision: 1 });
      expect(cinema.setFx({ commandId: 'fx-stale', expectedRevision: 0, dimPercent: 60 })).toMatchObject({ ok: false, code: 'STALE_REVISION', revision: 1 });
      expect(cinema.snapshot().fx.dimPercent).toBe(DEFAULT_CINEMA_FX.dimPercent);
      expect(log).toHaveBeenCalledTimes(1);
      expect(log).toHaveBeenCalledWith('cinema fx changed', JSON.stringify({ lightsMode: 'MANUAL', manualLightsOn: false, sparkleEnabled: true }));

      const reloaded = new CinemaRuntime(store, library, () => 1000, () => null);
      expect(reloaded.snapshot().fx).toEqual(cinema.snapshot().fx);
      reloaded.dispose();
    } finally {
      log.mockRestore();
      cinema.dispose();
      store.close();
    }
  });

  it('persists Cinema background selection, rejects stale or missing media, and clears it when media is deleted', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'cinema-background-runtime-'));
    const store = new Store(':memory:');
    const library = new CinemaMediaLibrary(store, directory, () => 1000,
      async () => ({ durationMs: 8_500, videoCodec: 'h264', audioCodec: 'aac' }));
    const media = await library.addFromStream('background.mp4', Readable.from([Buffer.from('fake-video')]), undefined, 'FILE', undefined, undefined, 'BACKGROUND');
    const playback = await library.addFromStream('playback.mp4', Readable.from([Buffer.from('fake-video')]));
    store.setJsonSetting('cinema_background', { mediaId: 'missing-media' }, 1000);
    const cinema = new CinemaRuntime(store, library, () => 1000, () => null);
    try {
      expect(cinema.snapshot().background).toEqual({ mediaId: null });
      expect(store.getJsonSetting('cinema_background')).toEqual({ mediaId: null });
      cinema.changeMode({ commandId: 'background-cinema-mode', expectedRevision: 0, appMode: 'CINEMA' });
      expect(await cinema.changeMedia({ commandId: 'select-background-as-program', expectedRevision: cinema.revision, type: 'SELECT', mediaId: media.id }))
        .toMatchObject({ ok: false, code: 'CINEMA_MEDIA_BACKGROUND_ONLY', message: 'Video này thuộc mục video nền' });
      expect(cinema.setBackground({ commandId: 'background-missing', expectedRevision: 0, mediaId: 'missing-media' }))
        .toMatchObject({ ok: false, code: 'CINEMA_MEDIA_NOT_FOUND', revision: 0 });
      expect(cinema.setBackground({ commandId: 'playback-as-background', expectedRevision: 0, mediaId: playback.id }))
        .toMatchObject({ ok: false, code: 'CINEMA_MEDIA_NOT_BACKGROUND' });
      const command = { commandId: 'background-select', expectedRevision: 0, mediaId: media.id };
      expect(cinema.setBackground(command)).toMatchObject({ ok: true, duplicate: false, revision: 1 });
      expect(cinema.snapshot().background).toEqual({ mediaId: media.id });
      expect(store.getJsonSetting('cinema_background')).toEqual({ mediaId: media.id });
      expect(cinema.setBackground(command)).toMatchObject({ ok: true, duplicate: true, revision: 1 });
      expect(cinema.setBackground({ commandId: 'background-stale', expectedRevision: 0, mediaId: null }))
        .toMatchObject({ ok: false, code: 'STALE_REVISION', revision: 1 });

      const reloaded = new CinemaRuntime(store, library, () => 1000, () => null);
      expect(reloaded.snapshot().background).toEqual({ mediaId: media.id });
      await cinema.deleteMedia(media.id);
      expect(cinema.snapshot().background).toEqual({ mediaId: null });
      expect(store.getJsonSetting('cinema_background')).toEqual({ mediaId: null });
      expect(cinema.revision).toBe(2);
      reloaded.dispose();
    } finally {
      cinema.dispose();
      store.close();
      await rm(directory, { recursive: true, force: true });
    }
  });

  it('NEXT wraps through playback only and skips local files with unknown duration', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'cinema-next-playback-'));
    const store = new Store(':memory:');
    let createdAt = 1;
    const library = new CinemaMediaLibrary(store, directory, () => createdAt++,
      async () => ({ durationMs: 8_500, videoCodec: 'h264', audioCodec: 'aac' }));
    const first = await library.addFromStream('first.mp4', Readable.from([Buffer.from('fake-video')]));
    await library.addFromStream('background.mp4', Readable.from([Buffer.from('fake-video')]), undefined, 'FILE', undefined, undefined, 'BACKGROUND');
    const unknown = await library.addFromStream('unknown.mp4', Readable.from([Buffer.from('fake-video')]));
    store.raw.prepare('UPDATE cinema_media SET duration_ms = NULL WHERE id = ?').run(unknown.id);
    const second = await library.addFromStream('second.mp4', Readable.from([Buffer.from('fake-video')]));
    const cinema = new CinemaRuntime(store, library, () => 1000, () => null);
    try {
      cinema.changeMode({ commandId: 'next-cinema-mode', expectedRevision: 0, appMode: 'CINEMA' });
      expect(await cinema.changeMedia({ commandId: 'next-select-first', expectedRevision: cinema.revision, type: 'SELECT', mediaId: first.id }))
        .toMatchObject({ ok: true });
      store.raw.prepare("UPDATE cinema_media SET usage = 'BACKGROUND' WHERE id = ?").run(first.id);
      expect(await cinema.changeMedia({ commandId: 'play-background-only', expectedRevision: cinema.revision, type: 'PLAY' }))
        .toMatchObject({ ok: false, code: 'CINEMA_MEDIA_BACKGROUND_ONLY', message: 'Video này thuộc mục video nền' });
      store.raw.prepare("UPDATE cinema_media SET usage = 'PLAYBACK' WHERE id = ?").run(first.id);
      expect(await cinema.changeMedia({ commandId: 'next-to-second', expectedRevision: cinema.revision, type: 'NEXT' })).toMatchObject({ ok: true });
      expect(cinema.snapshot().media.mediaId).toBe(second.id);
      expect(await cinema.changeMedia({ commandId: 'next-wrap-first', expectedRevision: cinema.revision, type: 'NEXT' })).toMatchObject({ ok: true });
      expect(cinema.snapshot().media.mediaId).toBe(first.id);
    } finally {
      cinema.dispose();
      store.close();
      await rm(directory, { recursive: true, force: true });
    }
  });

  it('uses defaults when persisted Cinema FX settings fail schema validation', () => {
    const store = new Store(':memory:');
    const library = new CinemaMediaLibrary(store, 'unused');
    store.setJsonSetting('cinema_fx', { ...DEFAULT_CINEMA_FX, dimPercent: 61 }, 1000);
    const cinema = new CinemaRuntime(store, library, () => 1000, () => null);
    try {
      expect(cinema.snapshot().fx).toEqual(DEFAULT_CINEMA_FX);
    } finally {
      cinema.dispose();
      store.close();
    }
  });

  it('fills waiting-music defaults when loading a pre-audio Cinema FX record', () => {
    const store = new Store(':memory:');
    const library = new CinemaMediaLibrary(store, 'unused');
    store.setJsonSetting('cinema_fx', {
      lightsMode: 'AUTO', manualLightsOn: true, dimPercent: 35, transition: 'NORMAL', sparkleEnabled: false, videoSpillEnabled: false,
    }, 1000);
    const cinema = new CinemaRuntime(store, library, () => 1000, () => null);
    try {
      expect(cinema.snapshot().fx).toEqual(DEFAULT_CINEMA_FX);
      expect(store.getJsonSetting('cinema_fx')).not.toHaveProperty('waitingMusicEnabled');
      expect(store.getJsonSetting('cinema_fx')).not.toHaveProperty('mainVideoVolumePercent');
    } finally { cinema.dispose(); store.close(); }
  });

  it('persists main video volume across runtime reload without changing the mode epoch', () => {
    const store = new Store(':memory:');
    const library = new CinemaMediaLibrary(store, 'unused');
    const cinema = new CinemaRuntime(store, library, () => 1000, () => null);
    const initialModeEpoch = cinema.modeEpoch;
    try {
      expect(cinema.setFx({ commandId: 'video-volume-40', expectedRevision: 0, mainVideoVolumePercent: 40 }))
        .toMatchObject({ ok: true, revision: 1 });
      expect(cinema.snapshot().fx.mainVideoVolumePercent).toBe(40);
      expect((store.getJsonSetting('cinema_fx') as Record<string, unknown>).mainVideoVolumePercent).toBe(40);
      const reloaded = new CinemaRuntime(store, library, () => 2000, () => null);
      try {
        expect(reloaded.snapshot().fx.mainVideoVolumePercent).toBe(40);
        expect(reloaded.modeEpoch).toBe(initialModeEpoch);
      } finally { reloaded.dispose(); }
    } finally { cinema.dispose(); store.close(); }
  });

  it('increments audio command sequence once and keeps it monotonic after runtime reload', () => {
    const store = new Store(':memory:');
    const library = new CinemaMediaLibrary(store, 'unused');
    const cinema = new CinemaRuntime(store, library, () => 1000, () => null);
    try {
      expect(cinema.changeMode({ commandId: 'audio-mode', expectedRevision: 0, appMode: 'CINEMA' }).ok).toBe(true);
      const command = { commandId: 'audio-next', expectedRevision: cinema.revision, type: 'NEXT' } as const;
      expect(cinema.commandAudio(command)).toMatchObject({ ok: true, duplicate: false });
      expect(cinema.snapshot().audio.seq).toBe(1);
      expect(cinema.commandAudio(command)).toMatchObject({ ok: true, duplicate: true });
      expect(cinema.snapshot().audio.seq).toBe(1);
      cinema.reportAudioPlayback({ state: 'PLAYING', trackId: 'cinema-waiting-2', positionMs: 800, durationMs: 5_000 }, 1000);
      expect(cinema.snapshot().audio.playback).toMatchObject({ state: 'PLAYING', trackId: 'cinema-waiting-2', updatedAtMs: 1000 });
      const reloaded = new CinemaRuntime(store, library, () => 2000, () => null);
      expect(reloaded.snapshot().audio.seq).toBe(1);
      expect(reloaded.commandAudio({ commandId: 'audio-prev', expectedRevision: 0, type: 'PREVIOUS' })).toMatchObject({ ok: true });
      expect(reloaded.snapshot().audio.seq).toBe(2);
      expect(store.getJsonSetting('cinema_audio_command_seq')).toBe(2);
      reloaded.dispose();
    } finally { cinema.dispose(); store.close(); }
  });

  it('switches modes 20 times, executes duplicate commands once, and rejects stale revisions', () => {
    const store = new Store(':memory:');
    const library = new CinemaMediaLibrary(store, 'unused');
    const cinema = new CinemaRuntime(store, library, () => 1000, () => null);
    try {
      for (let index = 0; index < 20; index += 1) {
        const appMode = index % 2 === 0 ? 'CINEMA' : 'QUIZ';
        const command = { commandId: `mode-${index}`, expectedRevision: cinema.modeEpoch, appMode } as const;
        const ack = cinema.changeMode(command);
        expect(ack.ok).toBe(true);
        expect(cinema.changeMode(command).duplicate).toBe(true);
      }
      expect(cinema.modeEpoch).toBe(20);
      expect(cinema.changeMode({ commandId: 'stale', expectedRevision: 0, appMode: 'CINEMA' })).toMatchObject({ ok: false, code: 'STALE_REVISION' });
    } finally {
      store.close();
    }
  });

  it('locks switching while a quiz round is active and provides the round number', () => {
    const store = new Store(':memory:');
    const cinema = new CinemaRuntime(store, new CinemaMediaLibrary(store, 'unused'), () => 0, () => ({ state: 'ACCEPTING', roundNumber: 3 }));
    try {
      expect(cinema.changeMode({ commandId: 'locked', expectedRevision: 0, appMode: 'CINEMA' })).toMatchObject({
        ok: false, code: 'QUIZ_ROUND_RUNNING', message: 'Đang chạy vòng 3 — kết thúc vòng để chuyển.',
      });
    } finally {
      store.close();
    }
  });

  it('marks a deleted video ERROR and gives RESULT its own lighting window before ENDED', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'cinema-runtime-missing-'));
    const store = new Store(':memory:');
    const library = new CinemaMediaLibrary(store, directory, () => 1000, async () => ({ durationMs: 10_000, videoCodec: 'h264', audioCodec: 'aac' }));
    let now = 1_000.4567;
    const cinema = new CinemaRuntime(store, library, () => now, () => null);
    try {
      const media = await library.addFromStream('missing.mp4', Readable.from([Buffer.from('fake-video')]), 'Video giả lập');
      const endedMedia = await library.addFromStream('ended.mp4', Readable.from([Buffer.from('fake-video')]), 'Video kết thúc');
      cinema.changeMode({ commandId: 'to-cinema', expectedRevision: cinema.modeEpoch, appMode: 'CINEMA' });
      await cinema.changeMedia({ commandId: 'select', expectedRevision: cinema.revision, type: 'SELECT', mediaId: media.id });
      await cinema.changeMedia({ commandId: 'play', expectedRevision: cinema.revision, type: 'PLAY' });
      cinema.reportAudioPlayback({ state: 'STOPPED', trackId: null, positionMs: 0, durationMs: null }, now);
      expect(cinema.snapshot()).toMatchObject({ media: { state: 'PLAYING', startsAtServerMs: Math.floor(now) },
        audio: { playback: { state: 'STOPPED', updatedAtMs: Math.floor(now) } } });
      expect(CinemaSnapshotSchema.safeParse(cinema.snapshot()).success).toBe(true);
      await rm(library.pathForMedia(media.id), { force: true });
      now = 12_000;
      await cinema.reconcileMediaFile();
      expect(cinema.snapshot()).toMatchObject({ media: { state: 'ERROR' }, lighting: 'WAITING' });

      await cinema.changeMedia({ commandId: 'select-ended', expectedRevision: cinema.revision, type: 'SELECT', mediaId: endedMedia.id });
      now = 1_000;
      await cinema.changeMedia({ commandId: 'play-ended', expectedRevision: cinema.revision, type: 'PLAY', startsAtServerMs: 1_000 });
      now = 12_000;
      await cinema.reconcileMediaFile();
      expect(cinema.snapshot()).toMatchObject({ media: { state: 'ENDED' }, lighting: 'RESULT' });
      now = 20_000;
      expect(cinema.snapshot()).toMatchObject({ media: { state: 'ENDED' }, lighting: 'WAITING' });
      const replay = await cinema.changeMedia({
        commandId: 'replay-ended', expectedRevision: cinema.revision, type: 'PLAY', startsAtServerMs: now,
      });
      expect(replay).toMatchObject({ ok: true });
      expect(cinema.snapshot()).toMatchObject({ media: { state: 'PLAYING', positionMs: 0, startsAtServerMs: now } });
    } finally {
      store.close();
      await rm(directory, { recursive: true, force: true });
    }
  });

  it('clears poll results when selecting or playing another Cinema video, but keeps an open poll on PLAY', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'cinema-runtime-poll-result-media-'));
    const store = new Store(':memory:');
    const library = new CinemaMediaLibrary(store, directory, () => 1_000, async () => ({ durationMs: 10_000, videoCodec: 'h264', audioCodec: 'aac' }));
    const cinema = new CinemaRuntime(store, library, () => 1_000, () => null);
    try {
      const first = await library.addFromStream('first.mp4', Readable.from([Buffer.from('fake-video')]), 'Video đầu');
      const second = await library.addFromStream('second.mp4', Readable.from([Buffer.from('fake-video')]), 'Video tiếp');
      cinema.changeMode({ commandId: 'result-media-mode', expectedRevision: cinema.modeEpoch, appMode: 'CINEMA' });
      await cinema.changeMedia({ commandId: 'select-result-media', expectedRevision: cinema.revision, type: 'SELECT', mediaId: first.id });

      const firstPoll = cinema.openPoll({ title: 'Câu hỏi 1', options: ['A', 'B'], durationSec: 60, allowChange: true, display: 'FULL' });
      expect(firstPoll.ok).toBe(true);
      cinema.closePoll();
      await cinema.changeMedia({ commandId: 'play-after-result', expectedRevision: cinema.revision, type: 'PLAY' });
      expect(cinema.snapshot()).toMatchObject({ poll: { state: 'IDLE' }, media: { mediaId: first.id, state: 'PLAYING' } });

      await cinema.changeMedia({ commandId: 'pause-for-open-poll', expectedRevision: cinema.revision, type: 'PAUSE', positionMs: 0 });
      const openPoll = cinema.openPoll({ title: 'Câu hỏi 2', options: ['A', 'B'], durationSec: 60, allowChange: true, display: 'FULL' });
      expect(openPoll.ok).toBe(true);
      await cinema.changeMedia({ commandId: 'play-during-open-poll', expectedRevision: cinema.revision, type: 'PLAY' });
      expect(cinema.snapshot()).toMatchObject({ poll: { state: 'OPEN' }, media: { mediaId: first.id, state: 'PLAYING' } });

      cinema.closePoll();
      await cinema.changeMedia({ commandId: 'select-after-result', expectedRevision: cinema.revision, type: 'SELECT', mediaId: second.id });
      expect(cinema.snapshot()).toMatchObject({ poll: { state: 'IDLE' }, media: { mediaId: second.id, state: 'READY' } });
    } finally {
      cinema.dispose();
      store.close();
      await rm(directory, { recursive: true, force: true });
    }
  });

  it('skips unchanged like-state settings writes', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'cinema-like-state-skip-'));
    const store = new Store(join(directory, 'quiz.db'), { commentPersistenceMode: 'worker', warn: () => {} });
    const cinema = new CinemaRuntime(store, new CinemaMediaLibrary(store, directory), () => 10_000, () => null,
      undefined, undefined, () => null, () => {});
    const persistLikeState = (cinema as unknown as { persistLikeState(nowMs: number): void }).persistLikeState.bind(cinema);
    const write = vi.spyOn(store, 'setJsonSettingThroughCommentWorker');
    try {
      await store.awaitCommentPersistenceReady();
      persistLikeState(10_000);
      expect(await store.flushCommentPersistence(30_000, false, 'cinema-like-state-initial')).toBe(true);
      expect(write).toHaveBeenCalledTimes(1);

      write.mockClear();
      persistLikeState(20_000);
      expect(write).not.toHaveBeenCalled();
    } finally {
      cinema.dispose();
      await store.closeAsync();
      await rm(directory, { recursive: true, force: true });
    }
  });

  it('retries a like-state snapshot after a 30s worker ACK timeout and halted writer', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'cinema-like-state-timeout-'));
    const databasePath = join(directory, 'quiz.db');
    const store = new Store(databasePath, { commentPersistenceMode: 'worker', warn: () => {} });
    const ackTimeouts: (() => void)[] = [];
    const schedule = vi.fn((fn: () => void, delayMs: number) => {
      if (delayMs === 30_000) ackTimeouts.push(fn);
      return delayMs;
    });
    const cinema = new CinemaRuntime(store, new CinemaMediaLibrary(store, directory), () => 10_000, () => null,
      undefined, undefined, schedule, () => {});
    const persistLikeState = (cinema as unknown as { persistLikeState(nowMs: number): void }).persistLikeState.bind(cinema);
    const state = cinema as unknown as {
      writingLikeStateSignature: string | null;
      pendingLikeStateWrite: { value: unknown; signature: string; atMs: number } | null;
    };
    const write = vi.spyOn(store, 'setJsonSettingThroughCommentWorker').mockImplementationOnce(() => {});
    const workerReady = vi.spyOn(store, 'usesCommentPersistenceWorker', 'get');
    try {
      await store.awaitCommentPersistenceReady();
      persistLikeState(10_000);
      expect(write).toHaveBeenCalledTimes(1);
      expect(state.writingLikeStateSignature).not.toBeNull();
      expect(ackTimeouts).toHaveLength(1);

      ackTimeouts[0]?.();
      expect(state.writingLikeStateSignature).toBeNull();
      expect(state.pendingLikeStateWrite).toMatchObject({ atMs: 10_000 });

      workerReady.mockReturnValue(false);
      persistLikeState(20_000);
      expect(write).toHaveBeenCalledTimes(2);
      expect(store.getJsonSetting('cinema_like_state')).toMatchObject({ savedAtMs: 10_000 });
      expect(state.writingLikeStateSignature).toBeNull();
      expect(state.pendingLikeStateWrite).toBeNull();
    } finally {
      workerReady.mockRestore();
      cinema.dispose();
      await store.closeAsync();
      await rm(directory, { recursive: true, force: true });
    }
  });

  it('coalesces busy-worker like-state writes to the latest snapshot and restores it after restart', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'cinema-like-state-coalesce-'));
    const databasePath = join(directory, 'quiz.db');
    const store = new Store(databasePath, { commentPersistenceMode: 'worker', warn: () => {} });
    let now = 10_000;
    const library = new CinemaMediaLibrary(store, directory);
    const cinema = new CinemaRuntime(store, library, () => now, () => null, undefined, undefined, () => null, () => {});
    const persistLikeState = (cinema as unknown as { persistLikeState(nowMs: number): void }).persistLikeState.bind(cinema);
    const writer = (store as unknown as { commentBatchWriter: {
      enqueue(payload: { players: (string | number | null)[][] }): number;
      diagnostics(): { inFlight: boolean };
    } }).commentBatchWriter;
    const write = vi.spyOn(store, 'setJsonSettingThroughCommentWorker');
    let reloaded: CinemaRuntime | null = null;
    let reopenedStore: Store | null = null;
    let storeClosed = false;
    try {
      await store.awaitCommentPersistenceReady();
      cinema.changeMode({ commandId: 'like-state-cinema-mode', expectedRevision: cinema.modeEpoch, appMode: 'CINEMA' });
      const players = Array.from({ length: 16_000 }, (_, index) => {
        const id = 'busy-' + index;
        return ['MOCK:' + id, 'MOCK', id, 'Player ' + index, null, 1, 1] as (string | number | null)[];
      });
      writer.enqueue({ players });
      await vi.waitFor(() => expect(writer.diagnostics().inFlight).toBe(true), { timeout: 2_000 });

      for (const atMs of [10_000, 20_000, 30_000]) {
        now = atMs;
        expect(cinema.ingestLike({ playerId: 'latest-player', displayName: 'Latest', likeCount: 1, receivedAtMs: atMs })).toBe(true);
        persistLikeState(atMs);
      }
      expect(write).toHaveBeenCalledTimes(1);
      expect(writer.diagnostics().inFlight).toBe(true);

      expect(await store.flushCommentPersistence(30_000, false, 'cinema-like-state-drain-first')).toBe(true);
      expect(await store.flushCommentPersistence(30_000, false, 'cinema-like-state-drain-latest')).toBe(true);
      expect(write).toHaveBeenCalledTimes(2);
      expect(store.getJsonSetting('cinema_like_state')).toMatchObject({ savedAtMs: 30_000 });

      cinema.dispose();
      await store.closeAsync();
      storeClosed = true;
      reopenedStore = new Store(databasePath, { commentPersistenceMode: 'sync' });
      reloaded = new CinemaRuntime(reopenedStore, new CinemaMediaLibrary(reopenedStore, directory), () => now, () => null,
        undefined, undefined, () => null, () => {});
      const restoredPlayers = (reloaded as unknown as { likePlayers: Map<string, CinemaLikePlayer> }).likePlayers;
      expect(restoredPlayers.get('latest-player')?.countedLikes).toBe(3);
      expect(restoredPlayers.get('latest-player')?.lastLikeAtMs).toBe(30_000);
    } finally {
      reloaded?.dispose();
      cinema.dispose();
      if (reopenedStore) reopenedStore.close();
      if (!storeClosed) await store.closeAsync();
      await rm(directory, { recursive: true, force: true });
    }
  });

  it('accumulates approximate likes in Cinema, refreshes on the 5s cadence, and resets per session', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'cinema-runtime-likes-'));
    const store = new Store(':memory:');
    let now = 10_000;
    let scheduled: (() => void) | undefined;
    const cancelled: unknown[] = [];
    const filterName = vi.fn((name: string) => name.normalize('NFC').trim());
    const library = new CinemaMediaLibrary(store, directory, () => now, async () => ({ durationMs: 10_000, videoCodec: 'h264', audioCodec: 'aac' }));
    const cinema = new CinemaRuntime(
      store, library, () => now, () => null,
      filterName, () => undefined,
      (callback, delayMs) => { expect(delayMs).toBe(5_000); scheduled = () => { scheduled = undefined; callback(); }; return 'like-refresh'; },
      (handle) => { cancelled.push(handle); scheduled = undefined; },
    );
    try {
      expect(cinema.ingestLike({ playerId: 'p1', displayName: 'Nguyễn Ánh', likeCount: 4, receivedAtMs: now })).toBe(false);
      cinema.changeMode({ commandId: 'to-cinema', expectedRevision: cinema.modeEpoch, appMode: 'CINEMA' });
      expect(cinema.ingestLike({ playerId: 'p1', displayName: 'Nguyễn Ánh', likeCount: 4, receivedAtMs: now })).toBe(true);
      expect(filterName).not.toHaveBeenCalled();
      expect(cinema.topLikes()).toEqual([]);
      expect(scheduled).toBeDefined();
      scheduled?.();
      expect(filterName).toHaveBeenCalledWith('Nguyễn Ánh', 'p1');
      expect(cinema.topLikes()).toEqual([{ rank: 1, safeDisplayName: 'Nguyễn Ánh', likeCount: 4, score: 2, countedLikes: 4, seatLabel: 'Khán giả' }]);

      const video = await library.addFromStream('next.mp4', Readable.from([Buffer.from('fake-video')]), 'Video mới');
      await cinema.changeMedia({ commandId: 'select-new-video', expectedRevision: cinema.revision, type: 'SELECT', mediaId: video.id });
      expect(cinema.topLikes()).toEqual([expect.objectContaining({ safeDisplayName: 'Nguyễn Ánh', countedLikes: 4 })]);

      expect(cinema.ingestLike({ playerId: 'p2', displayName: 'Lê Ánh', likeCount: 7, receivedAtMs: now })).toBe(true);
      cinema.changeMode({ commandId: 'to-quiz', expectedRevision: cinema.modeEpoch, appMode: 'QUIZ' });
      cinema.changeMode({ commandId: 'back-to-cinema', expectedRevision: cinema.modeEpoch, appMode: 'CINEMA' });
      expect(cinema.topLikes()).toEqual([]);
      expect(scheduled).toBeDefined();
      expect(cancelled).toContain('like-refresh');
    } finally {
      cinema.dispose();
      store.close();
      await rm(directory, { recursive: true, force: true });
    }
  });

  it('applies L1/L2/L3 Cinema throttling and holds likes out of seating while L1 is active', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'cinema-runtime-load-level-'));
    const store = new Store(':memory:');
    let now = 1_000;
    const scheduled: Array<{ fn: () => void; delayMs: number }> = [];
    const cancelled: unknown[] = [];
    const library = new CinemaMediaLibrary(store, directory, () => now, async () => ({ durationMs: 10_000, videoCodec: 'h264', audioCodec: 'aac' }));
    const cinema = new CinemaRuntime(store, library, () => now, () => null, undefined, undefined,
      (fn, delayMs) => { scheduled.push({ fn, delayMs }); return scheduled.length; },
      (handle) => { cancelled.push(handle); });
    try {
      cinema.changeMode({ commandId: 'load-mode', expectedRevision: cinema.modeEpoch, appMode: 'CINEMA' });
      cinema.setLoadLevel('L1');
      expect(scheduled.at(-1)?.delayMs).toBe(10_000);
      expect(cinema.ingestLike({ playerId: 'new', displayName: 'Người mới', likeCount: 60, receivedAtMs: now })).toBe(true);
      expect(scheduled.at(-1)?.delayMs).toBe(10_000);

      cinema.setLoadLevel('L2');
      expect(cancelled.length).toBeGreaterThan(0);
      expect(cinema.ingestLike({ playerId: 'new', displayName: 'Người mới', likeCount: 1, receivedAtMs: now })).toBe(false);
      expect(cinema.ingestLike({ playerId: 'another', displayName: 'Người khác', likeCount: 1, receivedAtMs: now })).toBe(false);

      cinema.setLoadLevel('L3');
      expect(cinema.ingestLike({ playerId: 'new', displayName: 'Người mới', likeCount: 1, receivedAtMs: now })).toBe(false);
    } finally {
      cinema.dispose();
      store.close();
      await rm(directory, { recursive: true, force: true });
    }
  });

  it('keeps seated likes in L2 but batches their publish without re-ranking seats', () => {
    const store = new Store(':memory:');
    const scheduler = new ManualScheduler(0);
    const library = new CinemaMediaLibrary(store, 'unused');
    const onLikeSnapshot = vi.fn();
    const cinema = new CinemaRuntime(store, library, () => scheduler.now(), () => null, undefined, onLikeSnapshot,
      (fn, delayMs) => scheduler.setTimeout(fn, delayMs), (handle) => scheduler.clearTimeout(handle));
    try {
      cinema.changeMode({ commandId: 'l2-seat-mode', expectedRevision: cinema.modeEpoch, appMode: 'CINEMA' });
      expect(cinema.ingestLike({ playerId: 'seated', displayName: 'Seated', likeCount: 40, receivedAtMs: scheduler.now() })).toBe(true);
      scheduler.advance(5_000);
      scheduler.advance(5_000);
      expect(cinema.snapshot().audience.slots.some((slot) => slot.playerId === 'seated')).toBe(true);
      expect(cinema.ingestLike({ playerId: 'seated', displayName: 'Seated', likeCount: 60, receivedAtMs: scheduler.now() })).toBe(true);
      scheduler.advance(5_000);
      expect(cinema.snapshot().audience.slots.some((slot) => slot.playerId === 'seated')).toBe(true);

      cinema.setLoadLevel('L2');
      const beforePublish = onLikeSnapshot.mock.calls.length;
      expect(cinema.ingestLike({ playerId: 'seated', displayName: 'Seated', likeCount: 1, receivedAtMs: scheduler.now() })).toBe(true);
      expect(cinema.ingestLike({ playerId: 'new', displayName: 'New', likeCount: 60, receivedAtMs: scheduler.now() })).toBe(false);
      scheduler.advance(9_999);
      expect(onLikeSnapshot).toHaveBeenCalledTimes(beforePublish);
      scheduler.advance(1);
      expect(onLikeSnapshot).toHaveBeenCalledTimes(beforePublish + 1);
      expect(cinema.snapshot().audience.slots.find((slot) => slot.playerId === 'seated')?.likeCount).toBe(101);
    } finally { cinema.dispose(); store.close(); }
  });

  it('persists live seat pace settings and reloads them on a new runtime', () => {
    const store = new Store(':memory:');
    const library = new CinemaMediaLibrary(store, 'unused');
    let now = 1000;
    const cinema = new CinemaRuntime(store, library, () => now, () => null);
    try {
      expect(cinema.getSeatPace()).toEqual(DEFAULT_CINEMA_SEAT_PACE);
      const ack = cinema.setSeatPace({ commandId: 'pace-1', expectedRevision: cinema.revision, vipMaxSwaps: 4, vipSwapWindowMs: 25_000, audienceMaxChanges: 2, audienceChangeWindowMs: 15_000 });
      expect(ack).toMatchObject({ ok: true, revision: 1 });
      expect(cinema.getSeatPace()).toEqual({ vipMaxSwaps: 4, vipSwapWindowMs: 25_000, audienceMaxChanges: 2, audienceChangeWindowMs: 15_000 });
      const reloaded = new CinemaRuntime(store, library, () => now, () => null);
      expect(reloaded.getSeatPace()).toEqual(cinema.getSeatPace());
      reloaded.dispose();
    } finally { cinema.dispose(); store.close(); }
  });

  it('assigns exactly three top tiers to VIPs and applies hysteresis for 30 seconds', () => {
    const players: CinemaLikePlayer[] = Array.from({ length: 16 }, (_, index) => ({
      playerId: `p${String(index).padStart(2, '0')}`, safeDisplayName: `P${index}`, bucketTokens: 0, bucketAtMs: 1000,
      heat: index < 15 ? 400 - index : 100, heatAtMs: 0, persist: 0, persistAtMs: 1000, countedLikes: 100,
      firstLikeAtMs: 0, persistMinuteIndex: 0, persistMinuteLikes: 100, lastPersistMinuteAwarded: null,
      firstReachedAtMs: index, lastLikeAtMs: 1000, everQualified: true, qualifiedAtMs: 0, everSeated: false, lastSeatEndAtMs: null,
    }));
    const vipSeats: CinemaLikeSeat[] = CINEMA_LAYOUT.seats.map((seat, seatIndex) => ({ seat, seatIndex }))
      .filter(({ seat }) => seat.row === 4 || seat.row === 5).slice(0, 15)
      .map(({ seatIndex }, index) => ({ seatIndex, playerId: `p${String(index).padStart(2, '0')}`, assignedAtMs: 0, vipSinceMs: 0 }));
    let tiers = updateCinemaTopTiers(players, vipSeats, {}, 0);
    expect(Object.keys(tiers)).toEqual(['p00', 'p01', 'p02']);
    const challenger = players.map((player) => player.playerId === 'p14' ? { ...player, heat: 625, heatAtMs: 20_000 } : { ...player, heatAtMs: 20_000 });
    for (const now of [20_000, 25_000, 29_999]) tiers = updateCinemaTopTiers(challenger, vipSeats, tiers, now);
    expect(Object.keys(tiers)).toEqual(['p00', 'p01', 'p02']);
    const afterHold = challenger.map((player) => ({ ...player, heatAtMs: 30_000 }));
    tiers = updateCinemaTopTiers(afterHold, vipSeats, tiers, 30_000);
    expect(Object.keys(tiers)).toEqual(['p00', 'p01', 'p14']);
  });

});
