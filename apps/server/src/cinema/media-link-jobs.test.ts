import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { Store } from '@quiz/persistence';
import { CinemaRuntime } from './cinema-runtime';
import { CinemaMediaLibrary, MAX_CINEMA_MEDIA_BYTES } from './media-library';
import { CinemaMediaLinkJobs, type CinemaMediaLinkJobsOptions } from './media-link-jobs';

const directories: string[] = [];
const servers: Server[] = [];
const mp4 = Buffer.from([0, 0, 0, 24, 0x66, 0x74, 0x79, 0x70, 0, 0, 0, 0, 0, 0, 0, 0]);

afterEach(async () => {
  await Promise.all(servers.splice(0).map((server) => new Promise<void>((resolve) => server.close(() => resolve()))));
  await Promise.all(directories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })));
});

async function harness(handler: (path: string, response: ServerResponse, request: IncomingMessage) => void, options: {
  idleTimeoutMs?: CinemaMediaLinkJobsOptions['idleTimeoutMs'];
  onImported?: CinemaMediaLinkJobsOptions['onImported'];
} = {}) {
  const server = createServer((request, response) => handler(request.url ?? '/', response, request));
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Local test server did not bind');
  const directory = await mkdtemp(join(tmpdir(), 'cinema-link-jobs-'));
  directories.push(directory);
  const store = new Store(':memory:');
  const library = new CinemaMediaLibrary(store, directory, Date.now, async () => ({ durationMs: 2_000, videoCodec: 'h264', audioCodec: 'aac' }));
  const jobs = new CinemaMediaLinkJobs(library, Date.now, {
    idleTimeoutMs: options.idleTimeoutMs,
    onImported: options.onImported,
    resolver: async () => [{ address: '127.0.0.1', family: 4 }],
    allowPrivateAddressesInTests: true,
  });
  return {
    store, library, jobs, directory,
    url: (path: string) => `http://media.test:${address.port}${path}`,
    close: () => { jobs.dispose(); store.close(); },
  };
}

async function waitFor(predicate: () => boolean | Promise<boolean>, timeoutMs = 2_000): Promise<void> {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    if (await predicate()) return;
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
  throw new Error('Timed out waiting for media link job');
}

describe('Cinema media link jobs', () => {
  it('prepares a completed link import as the selected Cinema video when nothing is selected', async () => {
    let runtime: CinemaRuntime | null = null;
    const h = await harness((_path, response) => {
      response.writeHead(200, { 'content-type': 'video/mp4' });
      response.end(mp4);
    }, { onImported: (media) => runtime?.prepareImportedMedia(media.id, media.durationMs) });
    runtime = new CinemaRuntime(h.store, h.library, Date.now, () => null);
    runtime.changeMode({ commandId: 'link-import-cinema-mode', expectedRevision: runtime.modeEpoch, appMode: 'CINEMA' });
    try {
      h.jobs.create(h.url('/auto-select.mp4'));
      await waitFor(() => h.jobs.list().length === 0);
      const [media] = await h.library.list();
      expect(media).toBeDefined();
      expect(media!.usage).toBe('PLAYBACK');
      expect(runtime.snapshot().media).toMatchObject({ mediaId: media!.id, state: 'READY', durationMs: 2_000 });
    } finally {
      runtime.dispose();
      h.close();
    }
  });

  it('downloads chunked responses, probes through the library, and records LINK source', async () => {
    let outgoingHeaders: Record<string, string | string[] | undefined> = {};
    const h = await harness((_path, response, request) => {
      outgoingHeaders = request.headers;
      response.writeHead(200, { 'content-type': 'video/mp4' });
      response.write(mp4.subarray(0, 5));
      response.end(mp4.subarray(5));
    });
    try {
      const job = h.jobs.create(h.url('/movie%20one.mp4'), undefined, 'BACKGROUND');
      expect(job).toMatchObject({ source: 'LINK', state: 'DOWNLOADING', label: 'movie one.mp4', fileName: 'movie one.mp4' });
      expect(job).not.toHaveProperty('usage');
      await waitFor(() => h.jobs.list().length === 0);
      await expect(h.library.list()).resolves.toMatchObject([{ source: 'LINK', usage: 'BACKGROUND', label: 'movie one.mp4', mimeType: 'video/mp4' }]);
      expect(h.store.raw.prepare('SELECT source FROM cinema_media').get()).toEqual({ source: 'LINK' });
      expect(outgoingHeaders.authorization).toBeUndefined();
      expect(outgoingHeaders.cookie).toBeUndefined();
    } finally { h.close(); }
  });

  it('requires magic bytes for octet-stream and rejects HTML and non-success responses', async () => {
    const h = await harness((path, response) => {
      if (path === '/valid.mp4') {
        response.writeHead(200, { 'content-type': 'application/octet-stream' });
        response.end(mp4);
      } else if (path === '/html.mp4') {
        response.writeHead(200, { 'content-type': 'text/html' });
        response.end('<html>not a video</html>');
      } else if (path === '/wrong.mp4') {
        response.writeHead(200, { 'content-type': 'application/octet-stream' });
        response.end(Buffer.from('not a video'));
      } else {
        response.writeHead(404, { 'content-type': 'video/mp4' });
        response.end();
      }
    });
    try {
      const valid = h.jobs.create(h.url('/valid.mp4'));
      await waitFor(() => !h.jobs.list().some((job) => job.id === valid.id));
      expect(await h.library.list()).toMatchObject([{ source: 'LINK' }]);
      for (const path of ['/html.mp4', '/wrong.mp4', '/missing.mp4']) {
        const job = h.jobs.create(h.url(path));
        await waitFor(() => h.jobs.list().find((item) => item.id === job.id)?.state === 'FAILED');
      }
      expect(h.jobs.list().map((job) => job.state)).toEqual(['FAILED', 'FAILED', 'FAILED']);
      expect(h.jobs.list()[0]?.error).toBe('Link phải trỏ thẳng tới file .mp4 hoặc .webm.');
    } finally { h.close(); }
  });

  it('rejects declared oversized files before writing and follows at most five redirects', async () => {
    const h = await harness((path, response) => {
      if (path === '/large.mp4') {
        response.writeHead(200, { 'content-type': 'video/mp4', 'content-length': String(MAX_CINEMA_MEDIA_BYTES + 1) });
        response.end();
      } else if (path === '/redirect.mp4') {
        response.writeHead(302, { location: '/target.mp4' });
        response.end();
      } else if (path.startsWith('/loop')) {
        const count = Number(/loop(\d+)/u.exec(path)?.[1] ?? 0);
        response.writeHead(302, { location: `/loop${count + 1}.mp4` });
        response.end();
      } else {
        response.writeHead(200, { 'content-type': 'video/mp4' });
        response.end(mp4);
      }
    });
    try {
      const large = h.jobs.create(h.url('/large.mp4'));
      await waitFor(() => h.jobs.list().find((job) => job.id === large.id)?.state === 'FAILED');
      expect(h.jobs.list().find((job) => job.id === large.id)?.error).toBe('Video vượt quá giới hạn 10 GB.');
      const redirected = h.jobs.create(h.url('/redirect.mp4'));
      await waitFor(() => !h.jobs.list().some((job) => job.id === redirected.id));
      const tooMany = h.jobs.create(h.url('/loop0.mp4'));
      await waitFor(() => h.jobs.list().find((job) => job.id === tooMany.id)?.state === 'FAILED');
      expect(h.jobs.list().find((job) => job.id === tooMany.id)?.error).toContain('quá nhiều chuyển hướng');
      expect(await h.library.list()).toHaveLength(1);
    } finally { h.close(); }
  });

  it('cancels an active stream and removes its temporary file', async () => {
    const h = await harness((_path, response) => {
      response.writeHead(200, { 'content-type': 'video/mp4' });
      response.write(mp4);
    });
    try {
      const job = h.jobs.create(h.url('/slow.mp4'));
      await waitFor(() => (h.jobs.list().find((item) => item.id === job.id)?.receivedBytes ?? 0) > 0);
      expect(h.jobs.cancel(job.id)).toBe(true);
      await waitFor(() => h.jobs.list().length === 0);
      await waitFor(async () => (await readdir(h.directory)).length === 0);
      expect(h.store.raw.prepare('SELECT COUNT(*) AS count FROM cinema_media').get()).toEqual({ count: 0 });
    } finally { h.close(); }
  });

  it('cancels as soon as the temporary writer is created and waits for cleanup', async () => {
    const h = await harness((_path, response) => {
      response.writeHead(200, { 'content-type': 'video/mp4' });
      response.write(mp4);
    });
    try {
      const job = h.jobs.create(h.url('/early-cancel.mp4'));
      await waitFor(async () => (await readdir(h.directory)).some((name) => name.endsWith('.download')));
      expect(h.jobs.cancel(job.id)).toBe(true);
      await waitFor(() => h.jobs.list().length === 0);
      await waitFor(async () => (await readdir(h.directory)).length === 0);
      expect(h.store.raw.prepare('SELECT COUNT(*) AS count FROM cinema_media').get()).toEqual({ count: 0 });
    } finally { h.close(); }
  });

  it('runs no more than two jobs concurrently and keeps the third queued', async () => {
    const pending: ServerResponse[] = [];
    let active = 0;
    let releasing = false;
    const h = await harness((path, response) => {
      if (path.startsWith('/item-')) {
        active += 1;
        response.writeHead(200, { 'content-type': 'video/mp4' });
        if (releasing) response.end(mp4);
        else {
          response.write(mp4);
          pending.push(response);
        }
      }
    });
    try {
      const jobs = [1, 2, 3].map((index) => h.jobs.create(h.url(`/item-${index}.mp4`)));
      await waitFor(() => pending.length === 2);
      expect(active).toBe(2);
      expect(h.jobs.list().find((job) => job.id === jobs[2]!.id)?.state).toBe('QUEUED');
      releasing = true;
      while (pending.length) pending.shift()!.end();
      await waitFor(() => h.jobs.list().length === 0);
      expect(active).toBe(3);
      expect(await h.library.list()).toHaveLength(3);
    } finally { h.close(); }
  });

  it('retries a failed job using the same id after an idle timeout', async () => {
    let attempts = 0;
    const h = await harness((_path, response) => {
      attempts += 1;
      if (attempts === 1) response.writeHead(200, { 'content-type': 'video/mp4' });
      else {
        response.writeHead(200, { 'content-type': 'video/mp4' });
        response.end(mp4);
      }
    }, { idleTimeoutMs: 40 });
    try {
      const job = h.jobs.create(h.url('/retry.mp4'));
      await waitFor(() => h.jobs.list().find((item) => item.id === job.id)?.state === 'FAILED');
      expect(h.jobs.retry(job.id)).toMatchObject({ id: job.id, state: expect.stringMatching(/^(?:QUEUED|DOWNLOADING)$/u) });
      await waitFor(() => !h.jobs.list().some((item) => item.id === job.id));
      expect(await h.library.list()).toMatchObject([{ source: 'LINK' }]);
    } finally { h.close(); }
  });

  it('rejects credential URLs and private addresses', async () => {
    const h = await harness((_path, response) => response.end(mp4));
    try {
      expect(() => h.jobs.create('http://user:pass@media.test/movie.mp4')).toThrow(/HTTP\/HTTPS/u);
      const jobs = new CinemaMediaLinkJobs(h.library);
      expect(() => jobs.create('http://127.0.0.1:12345/private.mp4')).not.toThrow();
      const privateJob = jobs.list()[0]!;
      await waitFor(() => jobs.list().find((job) => job.id === privateJob.id)?.state === 'FAILED');
      expect(jobs.list()[0]?.error).toContain('không được phép');
      jobs.dispose();
    } finally { h.close(); }
  });
});
