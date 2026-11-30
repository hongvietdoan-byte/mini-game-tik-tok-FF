import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { describe, expect, it } from 'vitest';
import { Store } from '@quiz/persistence';
import { CinemaRuntime } from './cinema-runtime';
import { CinemaMediaLibrary } from './media-library';

describe('Cinema runtime mode epochs and media ACKs', () => {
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
});
