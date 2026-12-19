import { PassThrough, type Readable } from 'node:stream';
import type { IncomingMessage } from 'node:http';
import { describe, expect, it, vi } from 'vitest';
import { Store } from '@quiz/persistence';
import { CinemaMediaLibrary } from './media-library';
import { DriveMediaProxy } from './drive-media-proxy';

function response(statusCode: number, headers: Record<string, string>, body = ''): IncomingMessage {
  const stream = new PassThrough() as PassThrough & Partial<IncomingMessage>;
  stream.statusCode = statusCode;
  stream.headers = headers;
  setImmediate(() => stream.end(body));
  return stream as IncomingMessage;
}

async function collect(stream: Readable): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  return Buffer.concat(chunks);
}

describe('DriveMediaProxy', () => {
  it('streams Range responses without retaining URLs, including Google large-file confirmation', async () => {
    const store = new Store(':memory:');
    const library = new CinemaMediaLibrary(store, 'unused');
    const media = library.addRemote('DRIVE', 'file_id-012345');
    const requested: { url: string; range?: string }[] = [];
    const proxy = new DriveMediaProxy(library, {
      openRequest: async (url, options) => {
        requested.push({ url: url.toString(), range: options.range });
        if (requested.length === 1) return response(200, { 'content-type': 'text/html' }, '<a href="/uc?export=download&amp;confirm=token_123">download</a>');
        return response(206, { 'content-type': 'video/mp4', 'content-range': 'bytes 2-4/10', 'content-length': '3', 'accept-ranges': 'bytes' }, 'abc');
      },
    });
    try {
      const upstream = await proxy.open(media.id, 'bytes=2-4');
      expect(upstream.statusCode).toBe(206);
      expect(await collect(upstream)).toEqual(Buffer.from('abc'));
      expect(requested).toHaveLength(2);
      expect(requested[0]!.url).toContain('drive.google.com/uc?');
      expect(requested[1]!.url).toContain('confirm=token_123');
      expect(requested.every((request) => request.range === 'bytes=2-4')).toBe(true);
      expect(JSON.stringify(store.raw.prepare('SELECT * FROM cinema_media').get())).not.toContain('https://');
    } finally { store.close(); }
  });

  it('forwards upstream 416 and maps sharing and quota errors to safe Vietnamese errors', async () => {
    const store = new Store(':memory:');
    const library = new CinemaMediaLibrary(store, 'unused');
    const media = library.addRemote('DRIVE', 'file_id-012345');
    try {
      const rangeProxy = new DriveMediaProxy(library, { openRequest: async () => response(416, { 'content-range': 'bytes */10' }) });
      expect((await rangeProxy.open(media.id, 'bytes=20-')).statusCode).toBe(416);
      const sharedProxy = new DriveMediaProxy(library, { openRequest: async () => response(403, { 'content-type': 'text/html' }, 'You need access to this file') });
      await expect(sharedProxy.open(media.id)).rejects.toMatchObject({ code: 'CINEMA_DRIVE_FILE_NOT_SHARED', statusCode: 403, message: expect.stringContaining('Bất kỳ ai') });
      const quotaProxy = new DriveMediaProxy(library, { openRequest: async () => response(403, { 'content-type': 'text/plain' }, 'Download quota exceeded') });
      await expect(quotaProxy.open(media.id)).rejects.toMatchObject({ code: 'CINEMA_REMOTE_UPSTREAM_FAILED', statusCode: 429, message: expect.stringContaining('hạn mức') });
    } finally { store.close(); }
  });

  it('revalidates redirects and caps each media ID at two concurrent streams', async () => {
    const store = new Store(':memory:');
    const library = new CinemaMediaLibrary(store, 'unused');
    const media = library.addRemote('DRIVE', 'file_id-012345');
    try {
      const requested = vi.fn(async () => response(302, { location: 'https://127.0.0.1/private' }));
      const redirectProxy = new DriveMediaProxy(library, { openRequest: requested });
      await expect(redirectProxy.open(media.id)).rejects.toMatchObject({ code: 'CINEMA_REMOTE_UPSTREAM_FAILED' });
      expect(requested).toHaveBeenCalledOnce();

      const hanging = new Map<number, PassThrough>();
      const concurrentProxy = new DriveMediaProxy(library, { openRequest: async (_url) => {
        const stream = new PassThrough() as PassThrough & Partial<IncomingMessage>;
        stream.statusCode = 200;
        stream.headers = { 'content-type': 'video/mp4' };
        hanging.set(hanging.size, stream);
        return stream as IncomingMessage;
      } });
      const first = await concurrentProxy.open(media.id);
      const second = await concurrentProxy.open(media.id);
      await expect(concurrentProxy.open(media.id)).rejects.toMatchObject({ statusCode: 429, code: 'CINEMA_REMOTE_UPSTREAM_FAILED' });
      first.destroy();
      second.destroy();
      expect(hanging.size).toBe(2);
    } finally { store.close(); }
  });

  it('allows the documented Googleusercontent redirect host after revalidating it', async () => {
    const store = new Store(':memory:');
    const library = new CinemaMediaLibrary(store, 'unused');
    const media = library.addRemote('DRIVE', 'file_id-012345');
    const requested: string[] = [];
    const proxy = new DriveMediaProxy(library, { openRequest: async (url) => {
      requested.push(url.hostname);
      return requested.length === 1
        ? response(302, { location: 'https://cdn.googleusercontent.com/download?id=file_id-012345' })
        : response(206, { 'content-type': 'video/mp4', 'content-range': 'bytes 0-2/10' }, 'abc');
    } });
    try {
      const upstream = await proxy.open(media.id, 'bytes=0-2');
      expect(upstream.statusCode).toBe(206);
      await collect(upstream);
      expect(requested).toEqual(['drive.google.com', 'cdn.googleusercontent.com']);
    } finally { store.close(); }
  });
});
