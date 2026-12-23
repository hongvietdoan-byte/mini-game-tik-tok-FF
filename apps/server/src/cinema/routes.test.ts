import Fastify from 'fastify';
import type { IncomingMessage } from 'node:http';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Store } from '@quiz/persistence';
import { ManualScheduler } from '@quiz/live-adapters';
import { CinemaRuntime } from './cinema-runtime';
import { CinemaMediaLibrary } from './media-library';
import { CinemaBeatAnalysis } from './beat-analysis';
import { DriveMediaProxy } from './drive-media-proxy';
import { DEFAULT_CINEMA_HYPE_LED, type CinemaLiveConnection, type CinemaMediaJob } from '@quiz/contracts';
import type { CinemaMediaLinkJobs } from './media-link-jobs';
import type { CinemaMockLikesStartResult, CinemaMockLikesState } from './mock-like-load';
import { registerCinemaRoutes } from './routes';

const directories: string[] = [];
const emptyMockLikesState: CinemaMockLikesState = {
  active: false, totalEmitted: 0, viewers: null, likesPerSecond: null, durationSec: null,
  startedAtMs: null, endsAtMs: null, stoppedAtMs: null, stopReason: null,
};
const noMockLikes = () => ({ snapshot: () => ({ ...emptyMockLikesState }), start: vi.fn(), stop: vi.fn(() => false) });
afterEach(async () => {
  await Promise.all(directories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })));
});

describe('Cinema routes', () => {
  it('serves beats from the dedicated endpoint and marks remote beats unsupported', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'cinema-beat-route-'));
    directories.push(directory);
    const store = new Store(':memory:');
    const library = new CinemaMediaLibrary(store, directory, () => 1000,
      async () => ({ durationMs: 8_000, videoCodec: 'h264', audioCodec: 'aac' }), async () => 1_000_000_000);
    const media = await library.addFromStream('beat.mp4', Readable.from([Buffer.from('test-audio')]), undefined, 'FILE', undefined, 10);
    const remote = library.addRemote('YOUTUBE', 'abcdefghijk');
    const runtime = new CinemaRuntime(store, library, () => 1000, () => null);
    const app = Fastify();
    const beatAnalysis = new CinemaBeatAnalysis(library, () => false, {
      runner: async (_inputPath, outputPath) => {
        await new Promise((resolve) => setTimeout(resolve, 25));
        await writeFile(outputPath, JSON.stringify({
          bpm: 90, confidence: 0.8, beatsMs: [0, 667, 1_333],
          sections: [{ startMs: 0, endMs: 8_000, level: 'MID' }], energy: [],
        }), 'utf8');
      },
    });
    runtime.changeMode({ commandId: 'beats-mode', expectedRevision: runtime.modeEpoch, appMode: 'CINEMA' });
    await registerCinemaRoutes({
      app, runtime, library, beatAnalysis, sameOrigin: () => true, now: () => 1000,
      guard: () => true, broadcast: () => undefined, mockLikes: noMockLikes(),
    });
    try {
      const selected = await app.inject({ method: 'POST', url: '/api/cinema/commands', payload: {
        commandId: 'beats-select', expectedRevision: runtime.revision, type: 'SELECT', mediaId: media.id,
      } });
      expect(selected.statusCode).toBe(200);
      expect(beatAnalysis.status(library.get(media.id)!)).toBe('ANALYZING');
      const pending = await app.inject(`/api/cinema/media/${media.id}/beats`);
      expect(pending.statusCode).toBe(202);
      expect(pending.json()).toMatchObject({ ok: true, beatStatus: 'ANALYZING' });
      const until = Date.now() + 2_000;
      let ready = await app.inject(`/api/cinema/media/${media.id}/beats`);
      while (ready.statusCode === 202 && Date.now() < until) {
        await new Promise((resolve) => setTimeout(resolve, 5));
        ready = await app.inject(`/api/cinema/media/${media.id}/beats`);
      }
      expect(ready.statusCode).toBe(200);
      expect(ready.headers['x-cinema-beat-status']).toBe('READY');
      expect(ready.json()).toEqual({ bpm: 90, confidence: 0.8, beatsMs: [0, 667, 1_333], sections: [{ startMs: 0, endMs: 8_000, level: 'MID' }] });
      const unsupported = await app.inject(`/api/cinema/media/${remote.id}/beats`);
      expect(unsupported.statusCode).toBe(422);
      expect(unsupported.json()).toMatchObject({ code: 'CINEMA_BEATS_UNSUPPORTED', beatStatus: 'UNSUPPORTED' });
      expect((await app.inject('/api/cinema/media')).json().media).toEqual(expect.arrayContaining([
        expect.objectContaining({ id: media.id, beatStatus: 'READY' }),
        expect.objectContaining({ id: remote.id, beatStatus: 'UNSUPPORTED' }),
      ]));
    } finally { await app.close(); runtime.dispose(); store.close(); }
  });

  it('guards, revisions, persists, and exposes the repeat-video setting', async () => {
    const store = new Store(':memory:');
    const library = new CinemaMediaLibrary(store, 'unused', () => 1_000);
    const runtime = new CinemaRuntime(store, library, () => 1_000, () => null);
    const app = Fastify();
    const broadcast = vi.fn();
    let liveConnection: CinemaLiveConnection = { status: 'DISCONNECTED', username: null };
    await registerCinemaRoutes({
      app, runtime, library, sameOrigin: () => true, now: () => 1_000, broadcast, mockLikes: noMockLikes(),
      liveConnection: () => liveConnection,
      guard: (request, reply, mutating) => {
        if (!mutating || request.headers.authorization === 'Bearer test-token') return true;
        reply.code(401).send({ ok: false, code: 'UNAUTHORIZED' });
        return false;
      },
    });
    const headers = { authorization: 'Bearer test-token' };
    try {
      expect((await app.inject({ method: 'PATCH', url: '/api/cinema/loop', payload: { commandId: 'loop-unauth', expectedRevision: 0, loop: true } })).statusCode).toBe(401);
      expect((await app.inject({ method: 'PATCH', url: '/api/cinema/loop', headers, payload: { commandId: 'loop-invalid', expectedRevision: 0, loop: true, extra: true } })).statusCode).toBe(422);
      expect((await app.inject('/api/cinema/state')).json().cinema.loop).toBe(false);
      expect((await app.inject('/api/cinema/state')).json().liveConnection).toEqual({ status: 'DISCONNECTED', username: null });
      liveConnection = { status: 'RECONNECTING', username: '@room' };
      expect((await app.inject('/api/cinema/state')).json().liveConnection).toEqual({ status: 'RECONNECTING', username: '@room' });

      const command = { commandId: 'loop-enable', expectedRevision: 0, loop: true };
      const enabled = await app.inject({ method: 'PATCH', url: '/api/cinema/loop', headers, payload: command });
      expect(enabled.statusCode).toBe(200);
      expect(enabled.json()).toMatchObject({ ok: true, duplicate: false, revision: 1 });
      expect((await app.inject({ method: 'PATCH', url: '/api/cinema/loop', headers, payload: command })).json())
        .toMatchObject({ ok: true, duplicate: true, revision: 1 });
      expect((await app.inject({ method: 'PATCH', url: '/api/cinema/loop', headers, payload: { commandId: 'loop-stale', expectedRevision: 0, loop: false } })).statusCode).toBe(409);
      expect((await app.inject('/api/cinema/state')).json().cinema.loop).toBe(true);
      expect(store.getJsonSetting('cinema_loop')).toBe(true);

      expect((await app.inject({ method: 'PATCH', url: '/api/cinema/loop', headers, payload: { commandId: 'loop-disable', expectedRevision: 1, loop: false } })).statusCode).toBe(200);
      expect((await app.inject('/api/cinema/state')).json().cinema.loop).toBe(false);
      expect(store.getJsonSetting('cinema_loop')).toBe(false);
      expect(broadcast).toHaveBeenCalledTimes(2);
    } finally { await app.close(); runtime.dispose(); store.close(); }
  });

  it('creates remote records behind admin auth and accepts same-origin READY/player-error reports', async () => {
    const store = new Store(':memory:');
    const library = new CinemaMediaLibrary(store, 'unused', () => 1000);
    const runtime = new CinemaRuntime(store, library, () => 1000, () => null);
    runtime.changeMode({ commandId: 'remote-route-mode', expectedRevision: runtime.modeEpoch, appMode: 'CINEMA' });
    const app = Fastify();
    const broadcast = vi.fn();
    await registerCinemaRoutes({
      app, runtime, library, sameOrigin: (request) => request.headers.origin === 'http://localhost', now: () => 1000,
      guard: (request, reply, _mutating) => {
        if (request.headers.authorization === 'Bearer test-token') return true;
        reply.code(401).send({ ok: false, code: 'UNAUTHORIZED' });
        return false;
      }, broadcast, mockLikes: noMockLikes(),
    });
    const headers = { authorization: 'Bearer test-token' };
    try {
      expect((await app.inject({ method: 'POST', url: '/api/cinema/media/remote', payload: { url: 'https://youtu.be/abcdefghijk' } })).statusCode).toBe(401);
      const created = await app.inject({ method: 'POST', url: '/api/cinema/media/remote', headers, payload: { url: 'https://youtu.be/abcdefghijk' } });
      expect(created.statusCode).toBe(201);
      expect(created.json().media).toMatchObject({ kind: 'YOUTUBE', usage: 'PLAYBACK', remoteId: 'abcdefghijk', fileName: null, mimeType: null, sizeBytes: 0 });
      const id = created.json().media.id as string;
      expect((await app.inject({ method: 'POST', url: `/api/cinema/media/${id}/ready`, payload: { durationMs: 2_000 } })).statusCode).toBe(403);
      await runtime.changeMedia({ commandId: 'remote-route-select', expectedRevision: runtime.revision, type: 'SELECT', mediaId: id });
      const ready = await app.inject({ method: 'POST', url: `/api/cinema/media/${id}/ready`, headers: { origin: 'http://localhost' }, payload: { durationMs: 10_000 } });
      expect(ready.statusCode).toBe(204);
      expect((await app.inject('/api/cinema/state')).json().cinema.media).toMatchObject({ state: 'READY', kind: 'YOUTUBE', remoteId: 'abcdefghijk' });
      const playerError = await app.inject({ method: 'POST', url: `/api/cinema/media/${id}/player-error`, headers: { origin: 'http://localhost' }, payload: { code: 5, positionMs: 4_321 } });
      expect(playerError.statusCode).toBe(200);
      expect(playerError.json()).toMatchObject({ code: 'CINEMA_REMOTE_PLAYER_FAILED', message: 'YouTube dừng (mã 5) ở 00:04. Nên tải video về máy rồi thêm từ máy.' });
      expect((await app.inject('/api/cinema/state')).json().cinema.media).toMatchObject({ state: 'ERROR', positionMs: 4_321, error: 'YouTube dừng (mã 5) ở 00:04. Nên tải video về máy rồi thêm từ máy.' });
      expect(runtime.setBackground({ commandId: 'remote-background', expectedRevision: runtime.revision, mediaId: id }))
        .toMatchObject({ ok: false, code: 'CINEMA_REMOTE_SOURCE_UNSUPPORTED' });
      expect(broadcast).toHaveBeenCalled();
    } finally { await app.close(); runtime.dispose(); store.close(); }
  });

  it('keeps live duration unknown, allows play/pause without seek or duration ending, and reports live end safely', async () => {
    const store = new Store(':memory:');
    let now = 1_000;
    const library = new CinemaMediaLibrary(store, 'unused', () => now);
    const runtime = new CinemaRuntime(store, library, () => now, () => null);
    runtime.changeMode({ commandId: 'live-route-mode', expectedRevision: runtime.modeEpoch, appMode: 'CINEMA' });
    const app = Fastify();
    const broadcast = vi.fn();
    const log = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    await registerCinemaRoutes({
      app, runtime, library, sameOrigin: (request) => request.headers.origin === 'http://localhost', now: () => now,
      guard: () => true, broadcast, mockLikes: noMockLikes(),
    });
    try {
      const added = await app.inject({ method: 'POST', url: '/api/cinema/media/remote', payload: { url: 'https://www.youtube.com/live/abcdefghijk' } });
      expect(added.statusCode).toBe(201);
      expect(added.json().media).toMatchObject({ kind: 'YOUTUBE', isLive: true, durationMs: null });
      const explicitlyLive = await app.inject({ method: 'POST', url: '/api/cinema/media/remote', payload: { url: 'https://youtu.be/lmnopqrstuv', live: true } });
      expect(explicitlyLive.json().media).toMatchObject({ kind: 'YOUTUBE', isLive: true });
      const id = added.json().media.id as string;
      expect((await runtime.changeMedia({ commandId: 'live-route-select', expectedRevision: runtime.revision, type: 'SELECT', mediaId: id })).ok).toBe(true);
      expect(runtime.snapshot().media).toMatchObject({ state: 'LOADING', isLive: true, durationMs: null });
      expect(await runtime.changeMedia({ commandId: 'live-route-before-ready', expectedRevision: runtime.revision, type: 'PLAY' }))
        .toMatchObject({ ok: false, code: 'CINEMA_MEDIA_NOT_READY' });
      const ready = await app.inject({ method: 'POST', url: `/api/cinema/media/${id}/ready`, headers: { origin: 'http://localhost' }, payload: { durationMs: null } });
      expect(ready.statusCode).toBe(204);
      expect(runtime.snapshot().media).toMatchObject({ state: 'READY', durationMs: null, isLive: true });
      expect((await runtime.changeMedia({ commandId: 'live-route-play', expectedRevision: runtime.revision, type: 'PLAY' })).ok).toBe(true);
      expect((await runtime.changeMedia({ commandId: 'live-route-pause', expectedRevision: runtime.revision, type: 'PAUSE' })).ok).toBe(true);
      expect((await runtime.changeMedia({ commandId: 'live-route-resume', expectedRevision: runtime.revision, type: 'PLAY' })).ok).toBe(true);
      expect(await runtime.changeMedia({ commandId: 'live-route-seek', expectedRevision: runtime.revision, type: 'SEEK', positionMs: 500 }))
        .toMatchObject({ ok: false, code: 'CINEMA_LIVE_SEEK_UNSUPPORTED' });
      now += 5 * 60_000;
      expect(await runtime.reconcileMediaFile()).toBe(false);
      expect(runtime.snapshot().media.state).toBe('PLAYING');

      expect((await app.inject({ method: 'POST', url: `/api/cinema/media/${id}/player-retry`, headers: { origin: 'http://localhost' },
        payload: { code: 5, attemptCount: 3, event: 'ERROR' } })).statusCode).toBe(204);
      expect((await app.inject({ method: 'POST', url: `/api/cinema/media/${id}/player-retry`, headers: { origin: 'http://localhost' },
        payload: { code: 5, attemptCount: 3, event: 'RECONNECT' } })).statusCode).toBe(204);
      expect(log.mock.calls.map((call) => String(call[1])).join(' ')).not.toContain('youtube.com');
      expect(log.mock.calls.map((call) => String(call[1])).join(' ')).toContain('"attemptCount":3');
      expect(runtime.reportRemoteMediaEnded(id)).toBe(true);
      expect(runtime.snapshot().media).toMatchObject({ state: 'ENDED', error: 'Buổi live đã kết thúc', durationMs: null });
      expect(broadcast).toHaveBeenCalled();
    } finally { log.mockRestore(); await app.close(); runtime.dispose(); store.close(); }
  });

  it('accepts selected YouTube live retry reports without changing playback and rejects invalid reports', async () => {
    const store = new Store(':memory:');
    const library = new CinemaMediaLibrary(store, 'unused', () => 1_000);
    const runtime = new CinemaRuntime(store, library, () => 1_000, () => null);
    runtime.changeMode({ commandId: 'retry-route-mode', expectedRevision: runtime.modeEpoch, appMode: 'CINEMA' });
    const selected = library.addRemote('YOUTUBE', 'abcdefghijk', 'Selected live', true);
    const unselected = library.addRemote('YOUTUBE', 'lmnopqrstuv', 'Unselected live', true);
    const app = Fastify();
    const broadcast = vi.fn();
    const log = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    await registerCinemaRoutes({ app, runtime, library, sameOrigin: (request) => request.headers.origin === 'http://localhost',
      now: () => 1_000, guard: () => true, broadcast, mockLikes: noMockLikes() });

    try {
      expect((await runtime.changeMedia({ commandId: 'retry-route-select', expectedRevision: runtime.revision,
        type: 'SELECT', mediaId: selected.id })).ok).toBe(true);
      expect(runtime.reportRemoteMediaReady(selected.id, null)).toBe(true);
      expect((await runtime.changeMedia({ commandId: 'retry-route-play', expectedRevision: runtime.revision, type: 'PLAY' })).ok).toBe(true);
      broadcast.mockClear();

      const url = `/api/cinema/media/${selected.id}/player-retry`;
      const payload = { code: 5, attemptCount: 3, event: 'ERROR' as const };
      const before = runtime.snapshot().media;
      const revision = runtime.revision;

      const missingOrigin = await app.inject({ method: 'POST', url, payload });
      expect(missingOrigin.statusCode).toBe(403);
      expect(missingOrigin.json()).toMatchObject({ code: 'FORBIDDEN_ORIGIN' });
      const disallowedOrigin = await app.inject({ method: 'POST', url, headers: { origin: 'https://elsewhere.example' }, payload });
      expect(disallowedOrigin.statusCode).toBe(403);
      expect(disallowedOrigin.json()).toMatchObject({ code: 'FORBIDDEN_ORIGIN' });

      const invalidBody = await app.inject({ method: 'POST', url, headers: { origin: 'http://localhost' },
        payload: { code: 5, attemptCount: 0, event: 'RECONNECT', extra: true } });
      expect(invalidBody.statusCode).toBe(422);
      expect(invalidBody.json()).toMatchObject({ code: 'VALIDATION_FAILED' });
      const notSelected = await app.inject({ method: 'POST', url: `/api/cinema/media/${unselected.id}/player-retry`,
        headers: { origin: 'http://localhost' }, payload });
      expect(notSelected.statusCode).toBe(404);
      expect(notSelected.json()).toMatchObject({ code: 'CINEMA_MEDIA_NOT_FOUND' });
      expect(runtime.snapshot().media).toEqual(before);
      expect(runtime.revision).toBe(revision);

      for (const event of ['ERROR', 'RECONNECT'] as const) {
        const accepted = await app.inject({ method: 'POST', url, headers: { origin: 'http://localhost' },
          payload: { code: 5, attemptCount: event === 'ERROR' ? 3 : 4, event } });
        expect(accepted.statusCode).toBe(204);
        expect(runtime.snapshot().media).toEqual(before);
        expect(runtime.revision).toBe(revision);
      }
      expect(broadcast).not.toHaveBeenCalled();
      expect(log).toHaveBeenCalledTimes(2);
    } finally { log.mockRestore(); await app.close(); runtime.dispose(); store.close(); }
  });

  it('logs the runtime playback position after successful PLAY, PAUSE, and SEEK commands', async () => {
    const store = new Store(':memory:');
    let now = 1_000;
    const library = new CinemaMediaLibrary(store, 'unused', () => now);
    const media = library.addRemote('YOUTUBE', 'abcdefghijk');
    const runtime = new CinemaRuntime(store, library, () => now, () => null);
    runtime.changeMode({ commandId: 'position-log-mode', expectedRevision: runtime.modeEpoch, appMode: 'CINEMA' });
    const app = Fastify();
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    await registerCinemaRoutes({ app, runtime, library, sameOrigin: () => true, now: () => now,
      guard: () => true, broadcast: () => undefined, mockLikes: noMockLikes() });

    try {
      const selected = await runtime.changeMedia({ commandId: 'position-log-select', expectedRevision: runtime.revision,
        type: 'SELECT', mediaId: media.id });
      expect(selected.ok).toBe(true);
      expect(runtime.reportRemoteMediaReady(media.id, 10_000)).toBe(true);
      const command = (type: 'PLAY' | 'PAUSE' | 'SEEK', positionMs?: number) => app.inject({
        method: 'POST', url: '/api/cinema/commands', payload: {
          commandId: `position-log-${type.toLowerCase()}-${runtime.revision}`,
          expectedRevision: runtime.revision, type,
          ...(positionMs === undefined ? {} : { positionMs }),
        },
      });

      expect((await command('SEEK', 3_000)).statusCode).toBe(200);
      expect((await command('PLAY')).statusCode).toBe(200);
      now = 2_800;
      expect((await command('PAUSE')).statusCode).toBe(200);
      expect((await command('SEEK', 6_200)).statusCode).toBe(200);

      expect(log).toHaveBeenCalledWith('[cinema-action] type=%s positionMs=%s result=%s', 'SEEK', 3_000, 'ok');
      expect(log).toHaveBeenCalledWith('[cinema-action] type=%s positionMs=%s result=%s', 'PLAY', 3_000, 'ok');
      expect(log).toHaveBeenCalledWith('[cinema-action] type=%s positionMs=%s result=%s', 'PAUSE', 4_800, 'ok');
      expect(log).toHaveBeenCalledWith('[cinema-action] type=%s positionMs=%s result=%s', 'SEEK', 6_200, 'ok');
    } finally { log.mockRestore(); await app.close(); runtime.dispose(); store.close(); }
  });

  it('lists usage, rejects selecting a background as program, and skips it in NEXT', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'cinema-media-usage-routes-'));
    directories.push(directory);
    const store = new Store(':memory:');
    let createdAt = 1;
    const library = new CinemaMediaLibrary(store, directory, () => createdAt++,
      async () => ({ durationMs: 8_500, videoCodec: 'h264', audioCodec: 'aac' }));
    const first = await library.addFromStream('first.mp4', Readable.from([Buffer.from('fake-video')]));
    const background = await library.addFromStream('background.mp4', Readable.from([Buffer.from('fake-video')]), undefined, 'FILE', undefined, undefined, 'BACKGROUND');
    const second = await library.addFromStream('second.mp4', Readable.from([Buffer.from('fake-video')]));
    const runtime = new CinemaRuntime(store, library, () => 1000, () => null);
    runtime.changeMode({ commandId: 'usage-route-mode', expectedRevision: runtime.modeEpoch, appMode: 'CINEMA' });
    const app = Fastify();
    await registerCinemaRoutes({ app, runtime, library, sameOrigin: () => true, now: () => 1000, guard: () => true, broadcast: () => undefined, mockLikes: noMockLikes() });
    try {
      const list = await app.inject('/api/cinema/media');
      expect(list.statusCode).toBe(200);
      expect(list.json().media).toEqual(expect.arrayContaining([
        expect.objectContaining({ id: first.id, usage: 'PLAYBACK' }),
        expect.objectContaining({ id: background.id, usage: 'BACKGROUND' }),
        expect.objectContaining({ id: second.id, usage: 'PLAYBACK' }),
      ]));

      const rejected = await app.inject({ method: 'POST', url: '/api/cinema/commands', payload: {
        commandId: 'usage-select-background', expectedRevision: runtime.revision, type: 'SELECT', mediaId: background.id,
      } });
      expect(rejected.statusCode).toBe(409);
      expect(rejected.json()).toMatchObject({ ok: false, code: 'CINEMA_MEDIA_BACKGROUND_ONLY', message: 'Video này thuộc mục video nền' });

      const selected = await app.inject({ method: 'POST', url: '/api/cinema/commands', payload: {
        commandId: 'usage-select-first', expectedRevision: runtime.revision, type: 'SELECT', mediaId: first.id,
      } });
      expect(selected.statusCode).toBe(200);
      const next = await app.inject({ method: 'POST', url: '/api/cinema/commands', payload: {
        commandId: 'usage-next', expectedRevision: runtime.revision, type: 'NEXT',
      } });
      expect(next.statusCode).toBe(200);
      expect((await app.inject('/api/cinema/state')).json().cinema.media.mediaId).toBe(second.id);
    } finally { await app.close(); runtime.dispose(); store.close(); }
  });

  it('serves the token-free Drive stream only through the remote stream route and forwards Range metadata', async () => {
    const store = new Store(':memory:');
    const library = new CinemaMediaLibrary(store, 'unused');
    const media = library.addRemote('DRIVE', 'file_id-012345');
    const driveMedia = new DriveMediaProxy(library, { openRequest: async (_url, options) => {
      expect(options.range).toBe('bytes=0-2');
      const response = Readable.from([Buffer.from('xyz')]) as Readable & Partial<IncomingMessage>;
      response.statusCode = 206;
      response.headers = { 'content-type': 'video/mp4', 'content-length': '3', 'content-range': 'bytes 0-2/10' };
      return response as IncomingMessage;
    } });
    const runtime = new CinemaRuntime(store, library, () => 1000, () => null);
    const app = Fastify();
    await registerCinemaRoutes({ app, runtime, library, driveMedia, sameOrigin: () => false, now: () => 1000, guard: () => true, broadcast: () => undefined, mockLikes: noMockLikes() });
    try {
      const response = await app.inject({ url: `/cinema/stream/${media.id}`, headers: { range: 'bytes=0-2' } });
      expect(response.statusCode).toBe(206);
      expect(response.headers['content-range']).toBe('bytes 0-2/10');
      expect(response.body).toBe('xyz');
      expect((await app.inject(`/cinema/media/${media.id}`)).json()).toMatchObject({ code: 'CINEMA_REMOTE_SOURCE_UNSUPPORTED' });
    } finally { await app.close(); runtime.dispose(); store.close(); }
  });

  it('guards link import jobs and exposes additive job, cancel, and retry routes', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'cinema-media-link-routes-'));
    directories.push(directory);
    const store = new Store(':memory:');
    const library = new CinemaMediaLibrary(store, directory);
    const runtime = new CinemaRuntime(store, library, () => 1000, () => null);
    const app = Fastify();
    const job: CinemaMediaJob = {
      id: 'job-1', source: 'LINK', label: 'clip.mp4', fileName: 'clip.mp4', state: 'FAILED',
      receivedBytes: 0, totalBytes: null, error: 'Retryable', createdAtMs: 1000,
    };
    const mediaJobs = {
      list: vi.fn(() => [job]),
      create: vi.fn(() => job),
      cancel: vi.fn((id: string) => id === job.id),
      retry: vi.fn((id: string) => id === job.id ? { ...job, state: 'QUEUED' as const, error: null } : null),
      dispose: vi.fn(),
    } as unknown as CinemaMediaLinkJobs;
    await registerCinemaRoutes({
      app, runtime, library, mediaJobs, sameOrigin: () => true, now: () => 1000, broadcast: () => undefined, mockLikes: noMockLikes(),
      guard: (request, reply, _mutating) => {
        if (request.headers.authorization === 'Bearer test-token') return true;
        reply.code(401).send({ ok: false, code: 'UNAUTHORIZED' });
        return false;
      },
    });
    const headers = { authorization: 'Bearer test-token' };
    try {
      expect((await app.inject({ method: 'POST', url: '/api/cinema/media/link', payload: { url: 'https://media.example/clip.mp4' } })).statusCode).toBe(401);
      expect((await app.inject({ method: 'POST', url: '/api/cinema/media/link', headers, payload: { url: 'ftp://media.example/clip.mp4' } })).statusCode).toBe(422);
      const accepted = await app.inject({ method: 'POST', url: '/api/cinema/media/link', headers, payload: { url: 'https://media.example/clip.mp4' } });
      expect(accepted.statusCode).toBe(202);
      expect(accepted.json()).toMatchObject({ ok: true, job: { id: 'job-1', source: 'LINK' } });
      expect(mediaJobs.create).toHaveBeenCalledWith('https://media.example/clip.mp4', undefined, 'PLAYBACK');
      const background = await app.inject({ method: 'POST', url: '/api/cinema/media/link', headers, payload: {
        url: 'https://media.example/background.mp4', usage: 'BACKGROUND',
      } });
      expect(background.statusCode).toBe(202);
      expect(mediaJobs.create).toHaveBeenCalledWith('https://media.example/background.mp4', undefined, 'BACKGROUND');
      expect((await app.inject({ method: 'POST', url: '/api/cinema/media/link', headers, payload: {
        url: 'https://media.example/background.mp4', usage: 'INVALID',
      } })).statusCode).toBe(422);
      expect((await app.inject({ url: '/api/cinema/media', headers })).json()).toMatchObject({ media: [], jobs: [{ id: 'job-1' }] });
      expect((await app.inject({ method: 'POST', url: '/api/cinema/media/jobs/job-1/cancel', headers })).json()).toEqual({ ok: true });
      expect((await app.inject({ method: 'POST', url: '/api/cinema/media/jobs/missing/cancel', headers })).statusCode).toBe(404);
      const retried = await app.inject({ method: 'POST', url: '/api/cinema/media/jobs/job-1/retry', headers });
      expect(retried.statusCode).toBe(202);
      expect(retried.json()).toMatchObject({ ok: true, job: { id: 'job-1', state: 'QUEUED' } });
      expect(mediaJobs.create).toHaveBeenCalledWith('https://media.example/clip.mp4', undefined, 'PLAYBACK');
    } finally { await app.close(); runtime.dispose(); store.close(); }
  });

  it('returns an imported Cinema selection READY before the response', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'cinema-media-import-'));
    directories.push(directory);
    const store = new Store(':memory:');
    const library = new CinemaMediaLibrary(store, directory, () => 1000,
      async () => ({ durationMs: 8_500, videoCodec: 'h264', audioCodec: 'aac' }));
    const runtime = new CinemaRuntime(store, library, () => 1000, () => null);
    runtime.changeMode({ commandId: 'import-cinema-mode', expectedRevision: runtime.modeEpoch, appMode: 'CINEMA' });
    const app = Fastify();
    const broadcast = vi.fn();
    await registerCinemaRoutes({ app, runtime, library, sameOrigin: () => true, now: () => 1000, guard: () => true, broadcast, mockLikes: noMockLikes() });
    try {
      const imported = await app.inject({
        method: 'POST', url: '/api/cinema/media/import',
        headers: { 'content-type': 'application/x-cinema-video', 'x-file-name': encodeURIComponent('trailer.mp4') },
        payload: Buffer.from('fake-video'),
      });
      expect(imported.statusCode).toBe(201);
      const mediaId = imported.json().media.id as string;
      expect((await app.inject('/api/cinema/state')).json().cinema.media)
        .toMatchObject({ state: 'READY', mediaId, durationMs: 8_500 });
      const background = await app.inject({
        method: 'POST', url: '/api/cinema/media/import',
        headers: {
          'content-type': 'application/x-cinema-video', 'x-file-name': encodeURIComponent('background.mp4'),
          'x-media-usage': 'BACKGROUND',
        },
        payload: Buffer.from('fake-background'),
      });
      expect(background.statusCode).toBe(201);
      expect(background.json().media).toMatchObject({ usage: 'BACKGROUND', kind: 'LOCAL' });
      expect((await app.inject('/api/cinema/state')).json().cinema.media).toMatchObject({ state: 'READY', mediaId });
      const invalidUsage = await app.inject({
        method: 'POST', url: '/api/cinema/media/import',
        headers: {
          'content-type': 'application/x-cinema-video', 'x-file-name': encodeURIComponent('invalid.mp4'),
          'x-media-usage': 'INVALID',
        },
        payload: Buffer.from('fake-invalid'),
      });
      expect(invalidUsage.statusCode).toBe(422);
      expect(broadcast).toHaveBeenCalledTimes(2);
    } finally { await app.close(); runtime.dispose(); store.close(); }
  });

  it('guards admin media deletion and returns the contracted 409/404 errors', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'cinema-media-delete-route-'));
    directories.push(directory);
    const store = new Store(':memory:');
    const library = new CinemaMediaLibrary(store, directory, () => 1000,
      async () => ({ durationMs: 8_500, videoCodec: 'h264', audioCodec: 'aac' }));
    const media = await library.addFromStream('trailer.mp4', Readable.from([Buffer.from('fake-video')]));
    const runtime = new CinemaRuntime(store, library, () => 1000, () => null);
    runtime.changeMode({ commandId: 'delete-cinema-mode', expectedRevision: runtime.modeEpoch, appMode: 'CINEMA' });
    await runtime.changeMedia({ commandId: 'delete-select', expectedRevision: runtime.revision, type: 'SELECT', mediaId: media.id });
    const app = Fastify();
    const broadcast = vi.fn();
    await registerCinemaRoutes({
      app, runtime, library, sameOrigin: () => true, now: () => 1000, broadcast, mockLikes: noMockLikes(),
      guard: (request, reply, mutating) => {
        if (!mutating || request.headers.authorization === 'Bearer test-token') return true;
        reply.code(401).send({ ok: false, code: 'UNAUTHORIZED', message: 'Cần quyền quản trị.' });
        return false;
      },
    });
    const adminHeaders = { authorization: 'Bearer test-token' };
    try {
      const unauthorized = await app.inject({ method: 'DELETE', url: `/api/cinema/media/${media.id}` });
      expect(unauthorized.statusCode).toBe(401);
      const play = await runtime.changeMedia({ commandId: 'delete-play', expectedRevision: runtime.revision, type: 'PLAY', startsAtServerMs: 1000 });
      expect(play.ok).toBe(true);
      const inUse = await app.inject({ method: 'DELETE', url: `/api/cinema/media/${media.id}`, headers: adminHeaders });
      expect(inUse.statusCode).toBe(409);
      expect(inUse.json()).toMatchObject({ ok: false, code: 'CINEMA_MEDIA_IN_USE', message: expect.any(String) });

      await runtime.changeMedia({ commandId: 'delete-pause', expectedRevision: runtime.revision, type: 'PAUSE', positionMs: 2_000 });
      const deleted = await app.inject({ method: 'DELETE', url: `/api/cinema/media/${media.id}`, headers: adminHeaders });
      expect(deleted.statusCode).toBe(200);
      expect(deleted.json()).toEqual({ ok: true, mediaId: media.id });
      expect((await app.inject('/api/cinema/state')).json().cinema.media)
        .toMatchObject({ state: 'EMPTY', mediaId: null, durationMs: null });
      const missing = await app.inject({ method: 'DELETE', url: `/api/cinema/media/${media.id}`, headers: adminHeaders });
      expect(missing.statusCode).toBe(404);
      expect(missing.json()).toMatchObject({ ok: false, code: 'CINEMA_MEDIA_NOT_FOUND', message: expect.any(String) });
      expect(broadcast).toHaveBeenCalledTimes(1);
    } finally { await app.close(); runtime.dispose(); store.close(); }
  });

  it('guards background changes, validates revisions/library membership, persists, and clears background on delete', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'cinema-background-routes-'));
    directories.push(directory);
    const store = new Store(':memory:');
    const library = new CinemaMediaLibrary(store, directory, () => 1000,
      async () => ({ durationMs: 8_500, videoCodec: 'h264', audioCodec: 'aac' }));
    const media = await library.addFromStream('background.mp4', Readable.from([Buffer.from('fake-video')]), undefined, 'FILE', undefined, undefined, 'BACKGROUND');
    const runtime = new CinemaRuntime(store, library, () => 1000, () => null);
    const app = Fastify();
    const broadcast = vi.fn();
    await registerCinemaRoutes({
      app, runtime, library, sameOrigin: () => true, now: () => 1000, broadcast, mockLikes: noMockLikes(),
      guard: (request, reply, mutating) => {
        if (!mutating || request.headers.authorization === 'Bearer test-token') return true;
        reply.code(401).send({ ok: false, code: 'UNAUTHORIZED', message: 'Cần quyền quản trị.' });
        return false;
      },
    });
    const headers = { authorization: 'Bearer test-token' };
    try {
      expect((await app.inject({ method: 'POST', url: '/api/cinema/background', payload: { commandId: 'bg-unauthorized', expectedRevision: 0, mediaId: media.id } })).statusCode).toBe(401);
      expect((await app.inject({ method: 'POST', url: '/api/cinema/background', headers, payload: { commandId: 'bg-invalid', expectedRevision: 0, mediaId: null, extra: true } })).statusCode).toBe(422);

      const missingMedia = await app.inject({ method: 'POST', url: '/api/cinema/background', headers, payload: { commandId: 'bg-missing', expectedRevision: 0, mediaId: 'missing-media' } });
      expect(missingMedia.statusCode).toBe(409);
      expect(missingMedia.json()).toMatchObject({ ok: false, code: 'CINEMA_MEDIA_NOT_FOUND' });
      const selected = await app.inject({ method: 'POST', url: '/api/cinema/background', headers, payload: { commandId: 'bg-select', expectedRevision: 0, mediaId: media.id } });
      expect(selected.statusCode).toBe(200);
      expect(selected.json()).toMatchObject({ ok: true, duplicate: false, revision: 1 });
      expect((await app.inject('/api/cinema/state')).json().cinema.background).toEqual({ mediaId: media.id });
      expect(store.getJsonSetting('cinema_background')).toEqual({ mediaId: media.id });
      const duplicate = await app.inject({ method: 'POST', url: '/api/cinema/background', headers, payload: { commandId: 'bg-select', expectedRevision: 0, mediaId: media.id } });
      expect(duplicate.json()).toMatchObject({ ok: true, duplicate: true, revision: 1 });

      const stale = await app.inject({ method: 'POST', url: '/api/cinema/background', headers, payload: { commandId: 'bg-stale', expectedRevision: 0, mediaId: null } });
      expect(stale.statusCode).toBe(409);
      expect(stale.json()).toMatchObject({ ok: false, code: 'STALE_REVISION', revision: 1 });
      const deleted = await app.inject({ method: 'DELETE', url: `/api/cinema/media/${media.id}`, headers });
      expect(deleted.statusCode).toBe(200);
      expect(deleted.json()).toEqual({ ok: true, mediaId: media.id });
      expect((await app.inject('/api/cinema/state')).json().cinema.background).toEqual({ mediaId: null });
      expect(store.getJsonSetting('cinema_background')).toEqual({ mediaId: null });
      expect(broadcast).toHaveBeenCalledTimes(2);
    } finally { await app.close(); runtime.dispose(); store.close(); }
  });

  it('guards and drives Cinema poll lifecycle, visibility, auto-close, and clear through admin routes', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'cinema-poll-routes-'));
    directories.push(directory);
    const store = new Store(':memory:');
    const scheduler = new ManualScheduler(1_000);
    const library = new CinemaMediaLibrary(store, directory);
    const runtime = new CinemaRuntime(store, library, () => scheduler.now(), () => null, undefined, undefined,
      (fn, delayMs) => scheduler.setTimeout(fn, delayMs), (handle) => scheduler.clearTimeout(handle));
    const app = Fastify();
    const broadcast = vi.fn();
    await registerCinemaRoutes({ app, runtime, library, sameOrigin: () => true, now: () => scheduler.now(), guard: () => true, broadcast, mockLikes: noMockLikes() });
    try {
      const mode = await app.inject({ method: 'PATCH', url: '/api/cinema/mode', payload: {
        commandId: 'poll-to-cinema', expectedRevision: runtime.modeEpoch, appMode: 'CINEMA',
      } });
      expect(mode.statusCode).toBe(200);
      const invalid = await app.inject({ method: 'POST', url: '/api/cinema/poll/open', payload: {
        title: 'Chọn', options: ['A'], durationSec: 10, allowChange: true, display: 'FULL',
      } });
      expect(invalid.statusCode).toBe(422);

      const opened = await app.inject({ method: 'POST', url: '/api/cinema/poll/open', payload: {
        title: 'Chọn đội', subtitle: 'Bình chọn', options: ['Đỏ', 'Xanh'], durationSec: 10, allowChange: true, display: 'FULL',
      } });
      expect(opened.statusCode).toBe(200);
      expect(opened.json().poll).toMatchObject({ state: 'OPEN', title: 'Chọn đội', display: 'FULL' });
      const display = await app.inject({ method: 'POST', url: '/api/cinema/poll/display', payload: { display: 'COMPACT' } });
      expect(display.json().poll).toMatchObject({ state: 'OPEN', display: 'COMPACT' });
      scheduler.advance(10_000);
      expect((await app.inject('/api/cinema/state')).json().cinema.poll).toMatchObject({ state: 'RESULT', validVotes: 0, otherCount: 0 });

      const visibility = await app.inject({ method: 'POST', url: '/api/mc/visibility', payload: { mode: 'MANUAL_SHOW' } });
      expect(visibility.json().mc).toMatchObject({ visible: true, mode: 'MANUAL_SHOW' });
      const cleared = await app.inject({ method: 'POST', url: '/api/cinema/poll/clear' });
      expect(cleared.json().poll).toEqual({ state: 'IDLE' });
      expect(broadcast).toHaveBeenCalledTimes(5);
    } finally { await app.close(); runtime.dispose(); store.close(); }
  });

  it('sequences audio commands and accepts playback reports only from an explicit same-origin overlay', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'cinema-audio-routes-'));
    directories.push(directory);
    const store = new Store(':memory:');
    const library = new CinemaMediaLibrary(store, directory);
    const runtime = new CinemaRuntime(store, library, () => 1700, () => null);
    const app = Fastify();
    const broadcast = vi.fn();
    await registerCinemaRoutes({ app, runtime, library, sameOrigin: () => true, now: () => 1700, guard: () => true, broadcast, mockLikes: noMockLikes() });
    try {
      expect((await app.inject({ method: 'PATCH', url: '/api/cinema/mode', payload: {
        commandId: 'audio-mode', expectedRevision: 0, appMode: 'CINEMA',
      } })).statusCode).toBe(200);
      const command = await app.inject({ method: 'POST', url: '/api/cinema/audio/command', payload: {
        commandId: 'audio-next', expectedRevision: runtime.revision, type: 'NEXT',
      } });
      expect(command.statusCode).toBe(200);
      expect((await app.inject({ url: '/api/cinema/state' })).json().cinema.audio).toMatchObject({
        seq: 1, command: { seq: 1, type: 'NEXT' }, playback: null,
      });

      const noOrigin = await app.inject({ method: 'POST', url: '/api/cinema/audio/status', payload: {
        state: 'PLAYING', trackId: 'cinema-waiting-1', positionMs: 900, durationMs: 5000,
      } });
      expect(noOrigin.statusCode).toBe(403);
      const report = await app.inject({ method: 'POST', url: '/api/cinema/audio/status', headers: { origin: 'http://localhost' }, payload: {
        state: 'PLAYING', trackId: 'cinema-waiting-1', positionMs: 900, durationMs: 5000,
      } });
      expect(report.statusCode).toBe(204);
      expect((await app.inject({ url: '/api/cinema/state' })).json().cinema.audio.playback).toMatchObject({
        state: 'PLAYING', trackId: 'cinema-waiting-1', positionMs: 900, updatedAtMs: 1700,
      });
      expect(broadcast).toHaveBeenCalledTimes(2);
    } finally { await app.close(); runtime.dispose(); store.close(); }
  });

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
      mockLikes: noMockLikes(),
      sameOrigin: () => true,
      guard: (request, reply, mutating) => {
        if (mutating && request.headers.authorization === 'Bearer test-token') return true;
        reply.code(401).send({ ok: false, code: 'UNAUTHORIZED' });
        return false;
      },
      broadcast,
    });
    try {
      const initialModeEpoch = runtime.modeEpoch;
      const unauthorized = await app.inject({ method: 'PATCH', url: '/api/cinema/fx', payload: { commandId: 'fx-unauth', expectedRevision: 0, sparkleEnabled: true } });
      expect(unauthorized.statusCode).toBe(401);

      const headers = { authorization: 'Bearer test-token' };
      const invalid = await app.inject({ method: 'PATCH', url: '/api/cinema/fx', headers, payload: { commandId: 'fx-invalid', expectedRevision: 0, dimPercent: 61 } });
      expect(invalid.statusCode).toBe(422);
      for (const [index, mainVideoVolumePercent] of [-1, 101, 40.5].entries()) {
        const invalidVolume = await app.inject({ method: 'PATCH', url: '/api/cinema/fx', headers, payload: {
          commandId: `fx-volume-invalid-${index}`, expectedRevision: 0, mainVideoVolumePercent,
        } });
        expect(invalidVolume.statusCode).toBe(422);
      }
      expect(broadcast).not.toHaveBeenCalled();

      const valid = await app.inject({ method: 'PATCH', url: '/api/cinema/fx', headers, payload: {
        commandId: 'fx-valid', expectedRevision: 0, sparkleEnabled: true, mainVideoVolumePercent: 40,
      } });
      expect(valid.statusCode).toBe(200);
      expect(valid.json()).toMatchObject({ ok: true, revision: 1 });
      expect((await app.inject({ url: '/api/cinema/state' })).json().cinema.fx).toMatchObject({ mainVideoVolumePercent: 40 });
      expect(runtime.modeEpoch).toBe(initialModeEpoch);
      expect(broadcast).toHaveBeenCalledTimes(1);
    } finally {
      await app.close();
      runtime.dispose();
      store.close();
    }
  });

  it('guards, validates, revision-checks, persists, and broadcasts Hype LED patches while Hype is off', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'cinema-hype-led-routes-'));
    directories.push(directory);
    const store = new Store(':memory:');
    const library = new CinemaMediaLibrary(store, directory);
    const runtime = new CinemaRuntime(store, library, () => 1000, () => null);
    const app = Fastify();
    const broadcast = vi.fn();
    const guard = vi.fn((request, reply, mutating) => {
      if (mutating && request.headers.authorization === 'Bearer test-token') return true;
      reply.code(401).send({ ok: false, code: 'UNAUTHORIZED' });
      return false;
    });
    await registerCinemaRoutes({ app, runtime, library, now: () => 1000, sameOrigin: () => true,
      guard, broadcast, mockLikes: noMockLikes() });
    try {
      const unauthorized = await app.inject({ method: 'POST', url: '/api/cinema/hype/led', payload: {
        commandId: 'hype-led-unauthorized', expectedRevision: 0, colorA: '#abcdef',
      } });
      expect(unauthorized.statusCode).toBe(401);
      const headers = { authorization: 'Bearer test-token' };
      const invalidTap = await app.inject({ method: 'POST', url: '/api/cinema/hype/led', headers, payload: {
        commandId: 'hype-led-invalid-tap', expectedRevision: 0, speed: 'TAP', tap: null,
      } });
      expect(invalidTap.statusCode).toBe(422);
      expect(invalidTap.json()).toMatchObject({ code: 'VALIDATION_FAILED', message: expect.any(String) });
      const invalidPatch = await app.inject({ method: 'POST', url: '/api/cinema/hype/led', headers, payload: {
        commandId: 'hype-led-invalid-patch', expectedRevision: 0, brightnessPercent: 101,
      } });
      expect(invalidPatch.statusCode).toBe(422);

      const valid = await app.inject({ method: 'POST', url: '/api/cinema/hype/led', headers, payload: {
        commandId: 'hype-led-valid', expectedRevision: 0, colorMode: 'DUAL', colorA: '#001122',
        pattern: 'ALT', speed: 'TAP', tap: { periodMs: 1_200, anchorServerMs: 123_000 }, brightnessPercent: 82,
      } });
      expect(valid.statusCode).toBe(200);
      expect(valid.json()).toMatchObject({ ok: true, duplicate: false, revision: 1 });
      const expectedSettings = {
        ...DEFAULT_CINEMA_HYPE_LED,
        colorMode: 'DUAL', colorA: '#001122', pattern: 'ALT', speed: 'TAP',
        tap: { periodMs: 1_200, anchorServerMs: 123_000 }, brightnessPercent: 82,
      };
      expect((await app.inject({ url: '/api/cinema/state' })).json().cinema.hypeLed).toEqual(expectedSettings);
      expect(store.getJsonSetting('cinema_hype_led')).toEqual(expectedSettings);

      const duplicate = await app.inject({ method: 'POST', url: '/api/cinema/hype/led', headers, payload: {
        commandId: 'hype-led-valid', expectedRevision: 0, colorA: '#ff00ff',
      } });
      expect(duplicate.statusCode).toBe(200);
      expect(duplicate.json()).toMatchObject({ ok: true, duplicate: true, revision: 1 });
      const stale = await app.inject({ method: 'POST', url: '/api/cinema/hype/led', headers, payload: {
        commandId: 'hype-led-stale', expectedRevision: 0, colorB: '#abcdef',
      } });
      expect(stale.statusCode).toBe(409);
      expect(stale.json()).toMatchObject({ ok: false, code: 'STALE_REVISION', message: expect.any(String) });
      expect(guard).toHaveBeenCalledWith(expect.anything(), expect.anything(), true);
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
    await registerCinemaRoutes({ app, runtime, library, sameOrigin: () => true, now: () => 1000, guard: () => true, broadcast, mockLikes: noMockLikes() });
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

  it('guards and revision-checks the Hype admin command and exposes its state', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'cinema-hype-routes-'));
    directories.push(directory);
    const store = new Store(':memory:');
    const library = new CinemaMediaLibrary(store, directory);
    const runtime = new CinemaRuntime(store, library, () => 1000, () => null);
    const app = Fastify();
    const broadcast = vi.fn();
    const guard = vi.fn(() => true);
    await registerCinemaRoutes({ app, runtime, library, sameOrigin: () => true, now: () => 1000, guard, broadcast, mockLikes: noMockLikes() });
    try {
      await app.inject({ method: 'PATCH', url: '/api/cinema/mode', payload: {
        commandId: 'hype-route-mode', expectedRevision: runtime.modeEpoch, appMode: 'CINEMA',
      } });
      const invalid = await app.inject({ method: 'POST', url: '/api/cinema/hype', payload: {
        commandId: 'hype-invalid', expectedRevision: -1, enabled: true,
      } });
      expect(invalid.statusCode).toBe(422);
      const enabled = await app.inject({ method: 'POST', url: '/api/cinema/hype', payload: {
        commandId: 'hype-enable-route', expectedRevision: runtime.revision, enabled: true,
      } });
      expect(enabled.statusCode).toBe(200);
      expect((await app.inject({ url: '/api/cinema/state' })).json().cinema.hype).toEqual({
        enabled: true, energy: 0, partyUntilMs: null, restUntilMs: null, actions: [],
      });
      const duplicate = await app.inject({ method: 'POST', url: '/api/cinema/hype', payload: {
        commandId: 'hype-enable-route', expectedRevision: 0, enabled: true,
      } });
      expect(duplicate.statusCode).toBe(200);
      expect(duplicate.json().duplicate).toBe(true);
      const stale = await app.inject({ method: 'POST', url: '/api/cinema/hype', payload: {
        commandId: 'hype-stale-route', expectedRevision: 0, enabled: false,
      } });
      expect(stale.statusCode).toBe(409);
      expect(guard).toHaveBeenCalledWith(expect.anything(), expect.anything(), true);
      expect(broadcast).toHaveBeenCalledTimes(2);
    } finally { await app.close(); runtime.dispose(); store.close(); }
  });

  it('guards, validates, starts the whole-rink party, allows it during rest and rejects a running party', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'cinema-hype-party-routes-'));
    directories.push(directory);
    const scheduler = new ManualScheduler(1_000);
    const store = new Store(':memory:');
    const library = new CinemaMediaLibrary(store, directory, () => scheduler.now());
    const runtime = new CinemaRuntime(store, library, () => scheduler.now(), () => null, undefined, undefined,
      (fn, delayMs) => scheduler.setTimeout(fn, delayMs), (handle) => scheduler.clearTimeout(handle));
    const app = Fastify();
    const broadcast = vi.fn();
    const guard = vi.fn(() => true);
    await registerCinemaRoutes({ app, runtime, library, sameOrigin: () => true, now: () => scheduler.now(), guard, broadcast, mockLikes: noMockLikes() });
    try {
      const invalid = await app.inject({ method: 'POST', url: '/api/cinema/hype/party', payload: {
        commandId: 'party-invalid', expectedRevision: 0, enabled: true,
      } });
      expect(invalid.statusCode).toBe(422);

      const wrongMode = await app.inject({ method: 'POST', url: '/api/cinema/hype/party', payload: {
        commandId: 'party-wrong-mode', expectedRevision: runtime.revision,
      } });
      expect(wrongMode.statusCode).toBe(409);
      expect(wrongMode.json()).toMatchObject({ code: 'APP_MODE_NOT_CINEMA', message: expect.any(String) });

      await app.inject({ method: 'PATCH', url: '/api/cinema/mode', payload: {
        commandId: 'party-mode', expectedRevision: runtime.modeEpoch, appMode: 'CINEMA',
      } });
      const disabled = await app.inject({ method: 'POST', url: '/api/cinema/hype/party', payload: {
        commandId: 'party-disabled', expectedRevision: runtime.revision,
      } });
      expect(disabled.statusCode).toBe(409);
      expect(disabled.json()).toMatchObject({ code: 'HYPE_DISABLED', message: expect.any(String) });

      const enabled = await app.inject({ method: 'POST', url: '/api/cinema/hype', payload: {
        commandId: 'party-hype-enable', expectedRevision: runtime.revision, enabled: true,
      } });
      expect(enabled.statusCode).toBe(200);
      broadcast.mockClear();
      const started = await app.inject({ method: 'POST', url: '/api/cinema/hype/party', payload: {
        commandId: 'party-start', expectedRevision: runtime.revision,
      } });
      expect(started.statusCode).toBe(200);
      expect(started.json()).toMatchObject({ ok: true, duplicate: false, revision: runtime.revision });
      expect(runtime.snapshot().hype).toMatchObject({
        enabled: true, energy: 0, partyUntilMs: scheduler.now() + 10_000, restUntilMs: scheduler.now() + 40_000,
      });
      expect(broadcast).toHaveBeenCalledExactlyOnceWith('state');

      const duplicate = await app.inject({ method: 'POST', url: '/api/cinema/hype/party', payload: {
        commandId: 'party-start', expectedRevision: 0,
      } });
      expect(duplicate.statusCode).toBe(200);
      expect(duplicate.json().duplicate).toBe(true);
      expect(broadcast).toHaveBeenCalledTimes(1);

      const alreadyRunning = await app.inject({ method: 'POST', url: '/api/cinema/hype/party', payload: {
        commandId: 'party-active-again', expectedRevision: runtime.revision,
      } });
      expect(alreadyRunning.statusCode).toBe(409);
      expect(alreadyRunning.json()).toMatchObject({ code: 'HYPE_PARTY_ACTIVE', message: expect.any(String) });

      scheduler.advance(10_000);
      const duringRest = await app.inject({ method: 'POST', url: '/api/cinema/hype/party', payload: {
        commandId: 'party-during-rest', expectedRevision: runtime.revision,
      } });
      expect(duringRest.statusCode).toBe(200);
      expect(runtime.snapshot().hype).toMatchObject({
        enabled: true, energy: 0, partyUntilMs: scheduler.now() + 10_000, restUntilMs: scheduler.now() + 40_000,
      });
      expect(guard).toHaveBeenCalledWith(expect.anything(), expect.anything(), true);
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
    await registerCinemaRoutes({ app, runtime, library, sameOrigin: () => true, now: () => 1000, guard: () => true, broadcast: () => undefined, mockLikes: noMockLikes() });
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

  it('guards, validates, starts and stops mock likes through admin routes', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'cinema-mock-likes-routes-'));
    directories.push(directory);
    const store = new Store(':memory:');
    const library = new CinemaMediaLibrary(store, directory);
    const runtime = new CinemaRuntime(store, library, () => 1000, () => null);
    const app = Fastify();
    let startResult: CinemaMockLikesStartResult = { ok: true, state: { ...emptyMockLikesState, active: true, totalEmitted: 0 } };
    const mockLikes = {
      snapshot: vi.fn(() => ({ ...emptyMockLikesState })),
      start: vi.fn(() => startResult),
      stop: vi.fn(() => true),
    };
    await registerCinemaRoutes({
      app, runtime, library, mockLikes, sameOrigin: () => true, now: () => 1000, broadcast: () => undefined,
      guard: (request, reply, mutating) => {
        if (mutating && request.headers.authorization === 'Bearer test-token') return true;
        reply.code(401).send({ ok: false, code: 'UNAUTHORIZED' });
        return false;
      },
    });
    const headers = { authorization: 'Bearer test-token' };
    try {
      const unauthorized = await app.inject({ method: 'POST', url: '/api/cinema/mock/likes', payload: { viewers: 500, likesPerSecond: 1, durationSec: 1 } });
      expect(unauthorized.statusCode).toBe(401);
      expect(mockLikes.start).not.toHaveBeenCalled();

      const invalid = await app.inject({ method: 'POST', url: '/api/cinema/mock/likes', headers, payload: { viewers: 499, likesPerSecond: 1, durationSec: 1 } });
      expect(invalid.statusCode).toBe(422);
      expect(mockLikes.start).not.toHaveBeenCalled();

      const started = await app.inject({ method: 'POST', url: '/api/cinema/mock/likes', headers, payload: { viewers: 500, likesPerSecond: 1, durationSec: 1, seed: 10 } });
      expect(started.statusCode).toBe(202);
      expect(mockLikes.start).toHaveBeenCalledWith({ viewers: 500, likesPerSecond: 1, durationSec: 1, seed: 10 });

      startResult = { ok: false, code: 'SESSION_NOT_MOCK', message: 'Bơm tim giả lập chỉ dùng được với phiên MOCK.', state: { ...emptyMockLikesState } };
      const unsupported = await app.inject({ method: 'POST', url: '/api/cinema/mock/likes', headers, payload: { viewers: 500, likesPerSecond: 1, durationSec: 1 } });
      expect(unsupported.statusCode).toBe(409);
      expect(unsupported.json()).toMatchObject({ ok: false, code: 'SESSION_NOT_MOCK' });

      const state = await app.inject({ url: '/api/cinema/state' });
      expect(state.json().mockLikes).toMatchObject({ active: false, totalEmitted: 0 });
      const stopped = await app.inject({ method: 'POST', url: '/api/cinema/mock/likes/stop', headers });
      expect(stopped.statusCode).toBe(200);
      expect(mockLikes.stop).toHaveBeenCalledWith('manual');

      mockLikes.stop.mockClear();
      if (runtime.mode !== 'CINEMA') {
        const cinemaMode = await app.inject({ method: 'PATCH', url: '/api/cinema/mode', headers, payload: {
          commandId: 'mock-likes-switch-cinema', expectedRevision: runtime.modeEpoch, appMode: 'CINEMA',
        } });
        expect(cinemaMode.statusCode).toBe(200);
      }
      const quizMode = await app.inject({ method: 'PATCH', url: '/api/cinema/mode', headers, payload: {
        commandId: 'mock-likes-switch-quiz', expectedRevision: runtime.modeEpoch, appMode: 'QUIZ',
      } });
      expect(quizMode.statusCode).toBe(200);
      expect(mockLikes.stop).toHaveBeenCalledWith('mode-switch');
    } finally {
      await app.close();
      runtime.dispose();
      store.close();
    }
  });
});
