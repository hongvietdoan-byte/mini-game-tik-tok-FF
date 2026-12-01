import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { THEME_DEFAULT_TEXTS } from '@quiz/contracts';
import { CINEMA_SLOT_PRIORITY } from '@quiz/cinema-core';
import { getE2eTempDirectory } from './assets';

const mediaPath = `${getE2eTempDirectory()}\\cinema-overlay-p1.mp4`;
type Mode = 'PLAYING' | 'WAITING' | 'RESULT' | 'ENDED' | 'ERROR' | 'MISSING';
let currentMode: Mode = 'WAITING';
let audienceCount = 50;
let media = Buffer.alloc(0);

function stateFor(mode: Mode) {
  const now = Date.now();
  const isPlaying = mode === 'PLAYING' || mode === 'MISSING';
  const mediaState = isPlaying ? 'PLAYING' : mode === 'ENDED' ? 'ENDED' : mode === 'ERROR' ? 'ERROR' : 'READY';
  return {
    appMode: 'CINEMA', modeEpoch: 1, revision: 1, modeSwitchDisabledReason: null, serverTimeMs: now,
    cinema: {
      revision: 1,
      media: {
        state: mediaState,
        mediaId: isPlaying || mode === 'ERROR' ? 'cinema-p1-test' : null,
        kind: isPlaying || mode === 'ERROR' ? 'LOCAL' : null,
        positionMs: 0, durationMs: 10_000, paused: !isPlaying,
        startsAtServerMs: isPlaying ? now - 500 : null, error: mode === 'ERROR' ? 'Video bị thiếu.' : null,
      },
      poll: { state: 'IDLE' },
      audience: { variant: 'A', slots: Array.from({ length: audienceCount }, (_, index) => {
        const seatIndex = CINEMA_SLOT_PRIORITY.A[index % 50]!;
        return {
          slotId: `cinema-seat-${seatIndex + 1}`, playerId: `opaque-${seatIndex + 1}`,
          spriteId: '', name: `Khán giả ${String(index + 1).padStart(2, '0')}`, likeCount: 500 - index, rank: index + 1,
        };
      }).slice(0, 50) },
      mc: { visible: false, text: null },
      lighting: mode === 'PLAYING' || mode === 'MISSING' ? 'PLAYING' : mode === 'RESULT' ? 'RESULT' : 'WAITING',
    },
  };
}

async function intercept(page: Page) {
  await page.route('**/api/cinema/state*', (route) => route.fulfill({ json: stateFor(currentMode) }));
  await page.route('**/api/theme*', (route) => route.fulfill({ json: {
    id: 'default', name: 'Giao diện mặc định', version: 1, tokens: {}, fonts: [], assets: {}, texts: THEME_DEFAULT_TEXTS,
    cinemaTokens: {}, cinemaAssets: {}, cinemaSprites: [],
  } }));
  await page.route('**/cinema/media/cinema-p1-test', async (route) => {
    if (currentMode === 'MISSING') return route.fulfill({ status: 404, contentType: 'text/plain', body: 'missing' });
    const range = route.request().headers().range;
    if (!range) return route.fulfill({ status: 200, contentType: 'video/mp4', headers: { 'Accept-Ranges': 'bytes' }, body: media });
    const match = /^bytes=(\d*)-(\d*)$/u.exec(range);
    if (!match) return route.fulfill({ status: 416, headers: { 'Content-Range': `bytes */${media.length}` } });
    const start = match[1] ? Number(match[1]) : Math.max(0, media.length - Number(match[2]));
    const end = match[1] && match[2] ? Math.min(media.length - 1, Number(match[2])) : media.length - 1;
    return route.fulfill({ status: 206, contentType: 'video/mp4', headers: {
      'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${start}-${end}/${media.length}`,
    }, body: media.subarray(start, end + 1) });
  });
}

async function openMode(page: Page, mode: Mode) {
  currentMode = mode;
  await page.goto(`/?phase=${mode === 'RESULT' ? 'RESULT' : 'PLAYING'}`);
  if (mode === 'PLAYING') await expect(page.getByTestId('cinema-screen-video')).toBeVisible();
  else if (mode === 'RESULT') await expect(page.getByTestId('cinema-screen-result')).toBeVisible();
  else if (mode === 'ENDED') await expect(page.getByTestId('cinema-screen-ended')).toBeVisible();
  else await expect(page.getByTestId('cinema-screen-waiting')).toBeVisible();
}

test.beforeAll(() => {
  mkdirSync(getE2eTempDirectory(), { recursive: true });
  execFileSync('ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=size=640x360:rate=30:duration=10',
    '-an', '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', mediaPath,
  ], { stdio: 'pipe' });
  media = readFileSync(mediaPath);
});

test.afterAll(() => { rmSync(mediaPath, { force: true }); });

test('keeps P1 local video behavior and renders the seated audience without geometry drift', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1080, height: 1920 });
  await intercept(page);

  audienceCount = 50;
  await openMode(page, 'PLAYING');
  const video = page.getByTestId('cinema-screen-video');
  const videoBox = await video.boundingBox();
  expect(videoBox).toMatchObject({ x: 28, y: 352, width: 1024, height: 576 });
  await video.evaluate(async (node: HTMLVideoElement) => {
    await node.play().catch(() => undefined);
    if (node.readyState < 2) await new Promise<void>((resolve) => node.addEventListener('loadeddata', () => resolve(), { once: true }));
  });
  await expect.poll(() => video.evaluate((node: HTMLVideoElement) => !node.paused && node.currentTime > 0), { timeout: 5_000 }).toBe(true);
  await expect(page.getByTestId('cinema-seat')).toHaveCount(50);
  await expect(page.getByTestId('cinema-nameplate')).toHaveCount(50);
  const geometry = await page.getByTestId('cinema-seat').evaluateAll((nodes) => nodes.map((node) => {
    const box = node.getBoundingClientRect();
    return [node.getAttribute('data-seat-id'), box.x, box.y, box.width, box.height];
  }));

  for (const mode of ['WAITING', 'RESULT', 'ENDED'] as const) {
    await openMode(page, mode);
    expect(await page.getByTestId('cinema-seat').evaluateAll((nodes) => nodes.map((node) => {
      const box = node.getBoundingClientRect();
      return [node.getAttribute('data-seat-id'), box.x, box.y, box.width, box.height];
    }))).toEqual(geometry);
  }

  await openMode(page, 'ERROR');
  await expect(page.getByTestId('cinema-screen-waiting')).toContainText('ĐANG CHUẨN BỊ LẠI MÀN CHIẾU');
  await openMode(page, 'MISSING');
  await expect(page.getByTestId('cinema-screen-waiting')).toContainText('ĐANG CHUẨN BỊ LẠI MÀN CHIẾU');

  audienceCount = 100;
  await openMode(page, 'PLAYING');
  await expect(page.getByTestId('cinema-seat')).toHaveCount(50);
  await expect(page.getByTestId('cinema-audience-slot')).toHaveCount(50);

  audienceCount = 20;
  await openMode(page, 'WAITING');
  await expect(page.getByTestId('cinema-seat')).toHaveCount(50);
  await expect(page.getByTestId('cinema-nameplate')).toHaveCount(20);

  audienceCount = 0;
  await openMode(page, 'WAITING');
  await expect(page.getByTestId('cinema-seat')).toHaveCount(50);
  await expect(page.getByTestId('cinema-audience-slot')).toHaveCount(0);
  await expect(page.getByTestId('cinema-nameplate')).toHaveCount(0);
});

test('uses CSS fallbacks when Cinema chair and character assets are missing', async ({ page }) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 1080, height: 1920 });
  currentMode = 'WAITING';
  audienceCount = 2;
  await intercept(page);
  await page.route('**/assets/cinema-ffa/v2-seated50/**', (route) => route.fulfill({ status: 404, body: 'asset pending' }));
  await page.route('**/assets/cinema-ffa/front-row/**', (route) => route.fulfill({ status: 404, body: 'asset pending' }));
  await page.route('**/assets/chibi-clean-back/**', (route) => route.fulfill({ status: 404, body: 'asset pending' }));
  await page.route('**/cinema-static/seated50-dev-placeholder/**', (route) => route.fulfill({ status: 404, body: 'temporary crop not committed' }));
  await page.goto('/');
  await expect(page.getByTestId('cinema-seat')).toHaveCount(50);
  await expect(page.getByTestId('cinema-seat-fallback')).toHaveCount(50);
  await expect(page.getByTestId('cinema-head-fallback')).toHaveCount(2);
  await expect(page.locator('.cinema-seat img, .cinema-occupant img')).toHaveCount(0);
});
