import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { describe, expect, it, vi } from 'vitest';
import { Store } from '@quiz/persistence';
import { DEFAULT_CINEMA_FX } from '@quiz/contracts';
import { CinemaRuntime } from './cinema-runtime';
import { CinemaMediaLibrary } from './media-library';

describe('Cinema runtime mode epochs and media ACKs', () => {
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
    let now = 1_000;
    const cinema = new CinemaRuntime(store, library, () => now, () => null);
    try {
      const media = await library.addFromStream('missing.mp4', Readable.from([Buffer.from('fake-video')]), 'Video giả lập');
      const endedMedia = await library.addFromStream('ended.mp4', Readable.from([Buffer.from('fake-video')]), 'Video kết thúc');
      cinema.changeMode({ commandId: 'to-cinema', expectedRevision: cinema.modeEpoch, appMode: 'CINEMA' });
      await cinema.changeMedia({ commandId: 'select', expectedRevision: cinema.revision, type: 'SELECT', mediaId: media.id });
      await cinema.changeMedia({ commandId: 'play', expectedRevision: cinema.revision, type: 'PLAY', startsAtServerMs: 1_000 });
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
    } finally {
      store.close();
      await rm(directory, { recursive: true, force: true });
    }
  });

  it('accumulates approximate likes in Cinema, refreshes on the 5s cadence, and resets per session', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'cinema-runtime-likes-'));
    const store = new Store(':memory:');
    let now = 10_000;
    let scheduled: (() => void) | undefined;
    const cancelled: unknown[] = [];
    const library = new CinemaMediaLibrary(store, directory, () => now, async () => ({ durationMs: 10_000, videoCodec: 'h264', audioCodec: 'aac' }));
    const cinema = new CinemaRuntime(
      store, library, () => now, () => null,
      (name) => name.normalize('NFC').trim(), () => undefined,
      (callback, delayMs) => { expect(delayMs).toBe(5_000); scheduled = () => { scheduled = undefined; callback(); }; return 'like-refresh'; },
      (handle) => { cancelled.push(handle); scheduled = undefined; },
    );
    try {
      expect(cinema.ingestLike({ playerId: 'p1', displayName: 'Nguyễn Ánh', likeCount: 4, receivedAtMs: now })).toBe(false);
      cinema.changeMode({ commandId: 'to-cinema', expectedRevision: cinema.modeEpoch, appMode: 'CINEMA' });
      expect(cinema.ingestLike({ playerId: 'p1', displayName: 'Nguyễn Ánh', likeCount: 4, receivedAtMs: now })).toBe(true);
      expect(cinema.topLikes()).toEqual([]);
      expect(scheduled).toBeDefined();
      scheduled?.();
      expect(cinema.topLikes()).toEqual([{ rank: 1, safeDisplayName: 'Nguyễn Ánh', likeCount: 4 }]);

      const video = await library.addFromStream('next.mp4', Readable.from([Buffer.from('fake-video')]), 'Video mới');
      await cinema.changeMedia({ commandId: 'select-new-video', expectedRevision: cinema.revision, type: 'SELECT', mediaId: video.id });
      expect(cinema.topLikes()).toEqual([]);

      expect(cinema.ingestLike({ playerId: 'p2', displayName: 'Lê Ánh', likeCount: 7, receivedAtMs: now })).toBe(true);
      cinema.changeMode({ commandId: 'to-quiz', expectedRevision: cinema.modeEpoch, appMode: 'QUIZ' });
      cinema.changeMode({ commandId: 'back-to-cinema', expectedRevision: cinema.modeEpoch, appMode: 'CINEMA' });
      expect(cinema.topLikes()).toEqual([]);
      expect(scheduled).toBeUndefined();
      expect(cancelled).toContain('like-refresh');
    } finally {
      cinema.dispose();
      store.close();
      await rm(directory, { recursive: true, force: true });
    }
  });

});
