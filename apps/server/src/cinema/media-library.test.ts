import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PassThrough, Readable } from 'node:stream';
import { readdir } from 'node:fs/promises';
import { afterEach, describe, expect, it } from 'vitest';
import { Store } from '@quiz/persistence';
import { MAX_REMOTE_DOWNLOAD_BYTES } from '@quiz/contracts';
import { CinemaMediaError, CinemaMediaLibrary, parseByteRange } from './media-library';

const directories: string[] = [];
afterEach(async () => {
  await Promise.all(directories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })));
});

describe('Cinema media library', () => {
  it('persists remote IDs without URLs, deduplicates providers, and never resolves remote media as a local path', async () => {
    const store = new Store(':memory:');
    const library = new CinemaMediaLibrary(store, 'unused', () => 12_000);
    try {
      const first = library.addRemote('DRIVE', 'file_id-012345', 'Drive clip');
      const duplicate = library.addRemote('DRIVE', 'file_id-012345', 'A different label');
      expect(first).toMatchObject({ kind: 'DRIVE', usage: 'PLAYBACK', remoteId: 'file_id-012345', fileName: null, mimeType: null, sizeBytes: 0, durationMs: null, source: 'LINK' });
      expect(duplicate.id).toBe(first.id);
      expect(await library.list()).toEqual([first]);
      expect(store.raw.prepare('SELECT kind, source, file_rel_path, remote_ref FROM cinema_media WHERE id = ?').get(first.id))
        .toEqual({ kind: 'DRIVE', source: 'LINK', file_rel_path: 'remote:DRIVE:file_id-012345', remote_ref: 'DRIVE:file_id-012345' });
      expect(() => library.pathForMedia(first.id)).toThrowError(expect.objectContaining({ code: 'CINEMA_REMOTE_SOURCE_UNSUPPORTED' }));
      expect(library.setRemoteDuration(first.id, 12_000)).toMatchObject({ durationMs: 12_000, remoteId: 'file_id-012345' });
      await library.delete(first.id);
      expect(store.raw.prepare('SELECT COUNT(*) AS count FROM cinema_media').get()).toEqual({ count: 0 });
    } finally { store.close(); }
  });

  it('defaults remote YouTube to non-live and persists only explicit live state', () => {
    const store = new Store(':memory:');
    const library = new CinemaMediaLibrary(store, 'unused', () => 12_000);
    try {
      const ordinary = library.addRemote('YOUTUBE', 'ordinary_123');
      const live = library.addRemote('YOUTUBE', 'live_123456', undefined, true);
      expect(ordinary).toMatchObject({ kind: 'YOUTUBE', isLive: false });
      expect(live).toMatchObject({ kind: 'YOUTUBE', isLive: true, durationMs: null });
      expect(library.setRemoteDuration(live.id, null)).toMatchObject({ isLive: true, durationMs: null });
      expect(() => library.setRemoteDuration(live.id, 12_000)).toThrowError(expect.objectContaining({ code: 'VALIDATION_FAILED' }));
      expect(() => library.setRemoteDuration(ordinary.id, null)).toThrowError(expect.objectContaining({ code: 'VALIDATION_FAILED' }));
      expect(store.raw.prepare('SELECT is_live FROM cinema_media ORDER BY id').all().map((row) => Number((row as { is_live: number }).is_live)).sort())
        .toEqual([0, 1]);
    } finally { store.close(); }
  });

  it('stores usage for local files while remote sources always remain playback', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'cinema-media-usage-'));
    directories.push(directory);
    const store = new Store(':memory:');
    const library = new CinemaMediaLibrary(store, directory, () => 1234, async () => ({
      durationMs: 1_000, videoCodec: 'h264', audioCodec: null,
    }));
    try {
      const playback = await library.addFromStream('playback.mp4', Readable.from([Buffer.from('playback')]));
      const background = await library.addFromStream('background.mp4', Readable.from([Buffer.from('background')]), undefined, 'FILE', undefined, undefined, 'BACKGROUND');
      const remote = library.addRemote('YOUTUBE', 'abcdefghijk');
      expect(playback.usage).toBe('PLAYBACK');
      expect(background.usage).toBe('BACKGROUND');
      expect(remote.usage).toBe('PLAYBACK');
      expect(await library.list()).toEqual(expect.arrayContaining([
        expect.objectContaining({ id: playback.id, usage: 'PLAYBACK' }),
        expect.objectContaining({ id: background.id, usage: 'BACKGROUND' }),
        expect.objectContaining({ id: remote.id, usage: 'PLAYBACK' }),
      ]));
    } finally { store.close(); }
  });

  it('rejects remote identifiers that could alter the composite remote reference', () => {
    const store = new Store(':memory:');
    try {
      const library = new CinemaMediaLibrary(store, 'unused');
      expect(() => library.addRemote('YOUTUBE', 'bad:id')).toThrowError(expect.objectContaining({ code: 'CINEMA_REMOTE_URL_INVALID' }));
      expect(() => library.addRemote('YOUTUBE', 'abcdefghijk', 'https://youtube.com/watch?v=abcdefghijk'))
        .toThrowError(expect.objectContaining({ code: 'CINEMA_REMOTE_URL_INVALID' }));
    } finally { store.close(); }
  });

  it('accepts local uploads beyond 10 GB by available disk space and rejects insufficient disk or oversized remote files before reading', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'cinema-media-space-'));
    directories.push(directory);
    const store = new Store(':memory:');
    const twelveGiB = 12 * 1024 ** 3;
    const enoughSpace = new CinemaMediaLibrary(store, directory, Date.now,
      async () => ({ durationMs: 1_000, videoCodec: 'h264', audioCodec: null }), async () => twelveGiB + 1);
    try {
      expect(MAX_REMOTE_DOWNLOAD_BYTES).toBe(10 * 1024 ** 3);
      const media = await enoughSpace.addFromStream(
        'simulated-12-gib.mp4', Readable.from([Buffer.from('small simulated body')]), undefined, 'FILE', undefined, twelveGiB,
      );
      expect(media.sizeBytes).toBe(Buffer.byteLength('small simulated body'));

      const insufficientSpace = new CinemaMediaLibrary(store, directory, Date.now,
        async () => ({ durationMs: 1_000, videoCodec: 'h264', audioCodec: null }), async () => 4);
      let consumed = false;
      const source = Readable.from((async function* () {
        consumed = true;
        yield Buffer.from('video');
      })());
      await expect(insufficientSpace.addFromStream('clip.mp4', source, undefined, 'FILE', undefined, 5))
        .rejects.toMatchObject({ statusCode: 507, code: 'CINEMA_MEDIA_INSUFFICIENT_SPACE' });
      expect(consumed).toBe(false);

      let remoteConsumed = false;
      const remoteSource = Readable.from((async function* () {
        remoteConsumed = true;
        yield Buffer.from('remote');
      })());
      await expect(enoughSpace.addFromStream('remote.mp4', remoteSource, undefined, 'LINK', undefined, MAX_REMOTE_DOWNLOAD_BYTES + 1))
        .rejects.toMatchObject({ statusCode: 413, code: 'CINEMA_MEDIA_TOO_LARGE' });
      expect(remoteConsumed).toBe(false);

      await expect(insufficientSpace.addFromStream('unknown-size.mp4', Readable.from([Buffer.from('12345')]))).rejects
        .toMatchObject({ statusCode: 507, code: 'CINEMA_MEDIA_INSUFFICIENT_SPACE' });
      expect(await readdir(directory)).toHaveLength(1);
    } finally { store.close(); }
  });

  it('stores only supported video types inside its media directory and probes codecs', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'cinema-media-'));
    directories.push(directory);
    const store = new Store(':memory:');
    const library = new CinemaMediaLibrary(store, directory, () => 1234, async () => ({
      durationMs: 9_000, videoCodec: 'hevc', audioCodec: 'aac',
    }));
    try {
      const media = await library.addFromStream('clip.mp4', Readable.from([Buffer.from('fake-video')]), 'Trailer');
      expect(media).toMatchObject({ label: 'Trailer', durationMs: 9_000, videoCodec: 'hevc', warning: expect.stringContaining('HEVC') });
      expect(await readFile(library.pathForMedia(media.id))).toEqual(Buffer.from('fake-video'));
      await expect(library.addFromStream('../escape.mp4', Readable.from([Buffer.from('x')]))).rejects.toBeInstanceOf(CinemaMediaError);
      await expect(library.addFromStream('notes.txt', Readable.from([Buffer.from('x')]))).rejects.toBeInstanceOf(CinemaMediaError);
      expect(await library.list()).toHaveLength(1);
    } finally {
      store.close();
    }
  });

  it('parses open, bounded, and suffix byte ranges and rejects ranges past EOF', () => {
    expect(parseByteRange(undefined, 10)).toBeNull();
    expect(parseByteRange('bytes=0-', 10)).toEqual({ start: 0, end: 9 });
    expect(parseByteRange('bytes=3-6', 10)).toEqual({ start: 3, end: 6 });
    expect(parseByteRange('bytes=-4', 10)).toEqual({ start: 6, end: 9 });
    expect(parseByteRange('bytes=10-', 10)).toBe(false);
    expect(parseByteRange('bytes=5-2', 10)).toBe(false);
  });

  it('removes partial import files and database rows when the request stream is aborted', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'cinema-media-abort-'));
    directories.push(directory);
    const store = new Store(':memory:');
    const library = new CinemaMediaLibrary(store, directory, Date.now, async () => ({ durationMs: 1_000, videoCodec: 'h264', audioCodec: null }));
    const source = new PassThrough();
    const controller = new AbortController();
    try {
      const importing = library.addFromStream('cancel.mp4', source, undefined, 'FILE', controller.signal);
      source.write(Buffer.from('partial'));
      controller.abort();
      await expect(importing).rejects.toBeInstanceOf(CinemaMediaError);
      expect(await readdir(directory)).toEqual([]);
      expect(store.raw.prepare('SELECT COUNT(*) AS count FROM cinema_media').get()).toEqual({ count: 0 });
    } finally { source.destroy(); store.close(); }
  });

  it('deletes the stored video and its database row, and returns a stable not-found error', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'cinema-media-delete-'));
    directories.push(directory);
    const store = new Store(':memory:');
    const library = new CinemaMediaLibrary(store, directory, Date.now,
      async () => ({ durationMs: 1_000, videoCodec: 'h264', audioCodec: null }));
    try {
      const media = await library.addFromStream('remove.mp4', Readable.from([Buffer.from('video')]));
      await library.delete(media.id);
      expect(await readdir(directory)).toEqual([]);
      expect(store.raw.prepare('SELECT id FROM cinema_media WHERE id = ?').get(media.id)).toBeUndefined();
      expect(() => library.pathForMedia(media.id)).toThrowError(CinemaMediaError);
      await expect(library.delete(media.id)).rejects.toMatchObject({ statusCode: 404, code: 'CINEMA_MEDIA_NOT_FOUND' });
    } finally { store.close(); }
  });
});
