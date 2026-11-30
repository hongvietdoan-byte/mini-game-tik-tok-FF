import Fastify from 'fastify';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { afterEach, describe, expect, it } from 'vitest';
import { Store } from '@quiz/persistence';
import { CinemaRuntime } from './cinema-runtime';
import { CinemaMediaLibrary } from './media-library';
import { registerCinemaRoutes } from './routes';

const directories: string[] = [];
afterEach(async () => {
  await Promise.all(directories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })));
});

describe('Cinema routes', () => {
  it('serves full and partial bytes, rejects ranges beyond EOF, and ACKs mode changes idempotently', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'cinema-routes-'));
    directories.push(directory);
    const store = new Store(':memory:');
    const library = new CinemaMediaLibrary(store, directory, () => 500, async () => ({ durationMs: 5000, videoCodec: 'h264', audioCodec: 'aac' }));
    const record = await library.addFromStream('clip.mp4', Readable.from([Buffer.from('0123456789')]));
    const runtime = new CinemaRuntime(store, library, () => 1000, () => null);
    const app = Fastify();
    await registerCinemaRoutes({ app, runtime, library, now: () => 1000, guard: () => true, broadcast: () => undefined });
    try {
      const partial = await app.inject({ url: `/cinema/media/${record.id}`, headers: { range: 'bytes=2-5' } });
      expect(partial.statusCode).toBe(206);
      expect(partial.headers['content-range']).toBe('bytes 2-5/10');
      expect(partial.body).toBe('2345');
      const suffix = await app.inject({ url: `/cinema/media/${record.id}`, headers: { range: 'bytes=-3' } });
      expect(suffix.body).toBe('789');
      const beyond = await app.inject({ url: `/cinema/media/${record.id}`, headers: { range: 'bytes=10-' } });
      expect(beyond.statusCode).toBe(416);
      const first = await app.inject({
        method: 'PATCH', url: '/api/cinema/mode',
        payload: { commandId: 'switch-1', expectedRevision: 0, appMode: 'CINEMA' },
      });
      expect(first.statusCode).toBe(200);
      expect(first.json()).toMatchObject({ ok: true, modeEpoch: 1 });
      const repeat = await app.inject({
        method: 'PATCH', url: '/api/cinema/mode',
        payload: { commandId: 'switch-1', expectedRevision: 0, appMode: 'CINEMA' },
      });
      expect(repeat.json()).toMatchObject({ ok: true, duplicate: true, modeEpoch: 1 });
      const stale = await app.inject({
        method: 'PATCH', url: '/api/cinema/mode',
        payload: { commandId: 'switch-stale', expectedRevision: 0, appMode: 'QUIZ' },
      });
      expect(stale.statusCode).toBe(409);
      const mediaPath = await app.inject({ url: '/cinema/media/not-a-media-id' });
      expect(mediaPath.statusCode).toBe(404);
    } finally {
      await app.close();
      store.close();
    }
  });
});
