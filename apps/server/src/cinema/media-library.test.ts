import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { afterEach, describe, expect, it } from 'vitest';
import { Store } from '@quiz/persistence';
import { CinemaMediaError, CinemaMediaLibrary, parseByteRange } from './media-library';

const directories: string[] = [];
afterEach(async () => {
  await Promise.all(directories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })));
});

describe('Cinema media library', () => {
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
});
