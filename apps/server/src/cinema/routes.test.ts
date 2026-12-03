import Fastify from 'fastify';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Store } from '@quiz/persistence';
import { CinemaRuntime } from './cinema-runtime';
import { CinemaMediaLibrary } from './media-library';
import { registerCinemaRoutes } from './routes';

const directories: string[] = [];
afterEach(async () => {
  await Promise.all(directories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })));
});

describe('Cinema routes', () => {
  it('guards Cinema FX, validates partial settings, and broadcasts a successful update', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'cinema-fx-routes-'));
    directories.push(directory);
    const store = new Store(':memory:');
    const library = new CinemaMediaLibrary(store, directory);
    const runtime = new CinemaRuntime(store, library, () => 1000, () => null);
    const app = Fastify();
    const broadcast = vi.fn();
    await registerCinemaRoutes({
      app, runtime, library, now: () => 1000,
      guard: (request, reply, mutating) => {
        if (mutating && request.headers.authorization === 'Bearer test-token') return true;
        reply.code(401).send({ ok: false, code: 'UNAUTHORIZED' });
        return false;
      },
      broadcast,
    });
    try {
      const unauthorized = await app.inject({ method: 'PATCH', url: '/api/cinema/fx', payload: { commandId: 'fx-unauth', expectedRevision: 0, sparkleEnabled: true } });
      expect(unauthorized.statusCode).toBe(401);

      const headers = { authorization: 'Bearer test-token' };
      const invalid = await app.inject({ method: 'PATCH', url: '/api/cinema/fx', headers, payload: { commandId: 'fx-invalid', expectedRevision: 0, dimPercent: 61 } });
      expect(invalid.statusCode).toBe(422);
      expect(broadcast).not.toHaveBeenCalled();

      const valid = await app.inject({ method: 'PATCH', url: '/api/cinema/fx', headers, payload: { commandId: 'fx-valid', expectedRevision: 0, sparkleEnabled: true } });
      expect(valid.statusCode).toBe(200);
      expect(valid.json()).toMatchObject({ ok: true, revision: 1 });
      expect(broadcast).toHaveBeenCalledTimes(1);
    } finally {
      await app.close();
      runtime.dispose();
      store.close();
    }
  });

  it('validates and persists seat pace changes through the admin API', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'cinema-seat-pace-'));
    directories.push(directory);
    const store = new Store(':memory:');
    const library = new CinemaMediaLibrary(store, directory);
    const runtime = new CinemaRuntime(store, library, () => 1000, () => null);
    const app = Fastify();
    const broadcast = vi.fn();
    await registerCinemaRoutes({ app, runtime, library, now: () => 1000, guard: () => true, broadcast });
    try {
      const invalid = await app.inject({ method: 'PATCH', url: '/api/cinema/seat-pace', payload: {
        commandId: 'pace-invalid', expectedRevision: 0, vipMaxSwaps: 11, vipSwapWindowMs: 20_000,
        audienceMaxChanges: 5, audienceChangeWindowMs: 10_000,
      } });
      expect(invalid.statusCode).toBe(422);
      const valid = await app.inject({ method: 'PATCH', url: '/api/cinema/seat-pace', payload: {
        commandId: 'pace-valid', expectedRevision: 0, vipMaxSwaps: 4, vipSwapWindowMs: 25_000,
        audienceMaxChanges: 2, audienceChangeWindowMs: 15_000,
      } });
      expect(valid.statusCode).toBe(200);
      expect((await app.inject({ url: '/api/cinema/state' })).json().seatPace).toEqual({
        vipMaxSwaps: 4, vipSwapWindowMs: 25_000, audienceMaxChanges: 2, audienceChangeWindowMs: 15_000,
      });
      const reloaded = new CinemaRuntime(store, library, () => 1000, () => null);
      expect(reloaded.getSeatPace()).toEqual(runtime.getSeatPace());
      expect(broadcast).toHaveBeenCalledTimes(1);
      reloaded.dispose();
    } finally { await app.close(); runtime.dispose(); store.close(); }
  });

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
