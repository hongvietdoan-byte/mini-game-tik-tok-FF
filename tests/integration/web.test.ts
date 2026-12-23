import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { ManualScheduler } from '@quiz/live-adapters';
import { Store } from '@quiz/persistence';
import { buildApp, type QuizApp } from '@quiz/server';
import { TOKEN, tempDbPath } from './helpers';
import { removeTestTempRoot, testTempRoot } from '../support/tempRoot';

const cleanup: (() => Promise<void>)[] = [];
const tempRoots: string[] = [];
afterEach(async () => {
  for (const f of cleanup.splice(0)) await f();
  for (const root of tempRoots.splice(0)) removeTestTempRoot(root);
});

function fakeBuild(name: string) {
  const dir = testTempRoot(`quiz-web-${name}-`);
  tempRoots.push(dir);
  mkdirSync(join(dir, 'assets'));
  writeFileSync(join(dir, 'index.html'), `<!doctype html><title>${name}</title><script src="/${name}/assets/app.js"></script>`);
  writeFileSync(join(dir, 'assets', 'app.js'), `console.log('${name}')`);
  return dir;
}

async function bootWeb(scheduler = new ManualScheduler()): Promise<QuizApp> {
  const store = new Store(tempDbPath());
  const quiz = await buildApp({
    store,
    scheduler,
    adminToken: TOKEN,
    webRoots: { dashboard: fakeBuild('dashboard'), overlay: fakeBuild('overlay') },
  });
  cleanup.push(async () => {
    await quiz.close();
    store.close();
  });
  return quiz;
}

describe('V3.1 — phục vụ dashboard + overlay cùng một cổng (bộ cài / OBS)', () => {
  it('phục vụ SPA, asset, fallback index; chặn path traversal', async () => {
    const { app } = await bootWeb();
    expect((await app.inject({ method: 'GET', url: '/' })).headers.location).toBe('/dashboard/');
    const ov = await app.inject({ method: 'GET', url: '/overlay/' });
    expect(ov.statusCode).toBe(200);
    expect(ov.headers['content-type']).toContain('text/html');
    expect(ov.body).toContain('<title>overlay</title>');
    expect((await app.inject({ method: 'GET', url: '/overlay/preview' })).body).toContain('<title>overlay</title>');
    const js = await app.inject({ method: 'GET', url: '/overlay/assets/app.js' });
    expect(js.headers['content-type']).toContain('javascript');
    expect((await app.inject({ method: 'GET', url: '/overlay/assets/missing.js' })).statusCode).toBe(404);
    for (const evil of ['/overlay/..%2f..%2fpackage.json', '/overlay/%2e%2e/%2e%2e/package.json', '/dashboard/..%5c..%5cpackage.json'])
      expect([403, 404], evil).toContain((await app.inject({ method: 'GET', url: evil })).statusCode);
    expect((await app.inject({ method: 'GET', url: '/health' })).json().web).toEqual({ dashboard: true, overlay: true });
  });

  it('cho phép POST cùng origin loopback, chặn origin lạ và DNS rebinding', async () => {
    const { app } = await bootWeb();
    const post = (headers: Record<string, string>) =>
      app.inject({
        method: 'POST',
        url: '/api/system/selftest',
        headers: { authorization: `Bearer ${TOKEN}`, ...headers },
      });
    expect((await post({ host: '127.0.0.1:8787', origin: 'http://127.0.0.1:8787' })).statusCode).toBe(200);
    expect((await post({ host: 'localhost:8787', origin: 'http://localhost:8787' })).statusCode).toBe(200);
    expect((await post({ host: '127.0.0.1:8787', origin: 'https://evil.example' })).statusCode).toBe(403);
    // DNS rebinding: trang lạ trỏ tên miền về 127.0.0.1 → Host = tên miền lạ, Origin trùng Host
    expect((await post({ host: 'evil.example:8787', origin: 'http://evil.example:8787' })).statusCode).toBe(403);
  });

  it('nhận viewport program cùng origin trong RAM và tự hết hạn sau 10 giây', async () => {
    const scheduler = new ManualScheduler(1_000);
    const { app } = await bootWeb(scheduler);
    const payload = {
      windowCode: 'af8cfa5f-31a6-4b64-9c1d-0c3ad2aab011',
      width: 1_440,
      height: 2_560,
      devicePixelRatio: 1.25,
    };
    const headers = { host: '127.0.0.1:8787', origin: 'http://127.0.0.1:8787' };
    expect((await app.inject({ method: 'POST', url: '/api/program-window/metrics', headers, payload })).statusCode).toBe(204);
    expect((await app.inject({ method: 'GET', url: '/api/program-window/metrics', headers })).json().windows).toEqual([
      { ...payload, updatedAtMs: 1_000 },
    ]);
    expect((await app.inject({ method: 'GET', url: `/api/program-window/metrics?windowCode=${payload.windowCode}`, headers })).json().windows)
      .toEqual([{ ...payload, updatedAtMs: 1_000 }]);
    expect((await app.inject({ method: 'GET', url: '/api/program-window/metrics?windowCode=00000000-0000-4000-8000-000000000000', headers })).json().windows)
      .toEqual([]);
    expect((await app.inject({ method: 'GET', url: '/api/program-window/metrics?unknown=true', headers })).statusCode).toBe(422);
    expect((await app.inject({
      method: 'POST', url: '/api/program-window/metrics', headers: { host: headers.host, origin: 'https://evil.example' }, payload,
    })).statusCode).toBe(403);
    expect((await app.inject({ method: 'POST', url: '/api/program-window/metrics', payload })).statusCode).toBe(403);
    scheduler.advance(10_000);
    expect((await app.inject({ method: 'GET', url: '/api/program-window/metrics', headers })).json().windows).toEqual([]);
  });
});
