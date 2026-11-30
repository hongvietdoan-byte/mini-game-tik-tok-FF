import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { getE2eAssetDirectory, getE2eTempDirectory } from './assets';

const mediaPath = resolve(getE2eTempDirectory(), 'cinema-overlay-testsrc-h264.mp4');
const evidenceDirectory = 'E:\\Temp\\C-0442-cinema';
const localCinemaAssets = join(getE2eAssetDirectory(), 'cinema-ffa');
const logoPath = join(localCinemaAssets, 'logo-ffa-tach-nen.png');
const waitingPath = join(localCinemaAssets, 'nguon', 'nen-lua-vang-3840x2160.png');
const chibiDirectory = join(getE2eAssetDirectory(), 'chibi');
const chibiManifest = JSON.parse(readFileSync(join(chibiDirectory, 'manifest.json'), 'utf8')) as { characters: Array<{ id: string }> };
const chibiIds = chibiManifest.characters.map(({ id }) => id);
const chibiIdSet = new Set(chibiIds);

type CinemaMode = 'PLAYING' | 'WAITING' | 'RESULT';
let currentMode: CinemaMode = 'WAITING';
let actualTheme = true;

function stateFor(mode: CinemaMode) {
  const now = Date.now();
  const mediaState = mode === 'PLAYING' ? 'PLAYING' : mode === 'RESULT' ? 'ENDED' : 'READY';
  return {
    appMode: 'CINEMA', modeEpoch: 3, revision: 8, modeSwitchDisabledReason: null,
    serverTimeMs: now,
    cinema: {
      revision: 8,
      media: {
        state: mediaState,
        mediaId: mode === 'PLAYING' ? 'e2e-clip' : null,
        kind: mode === 'PLAYING' ? 'LOCAL' : null,
        positionMs: 0, durationMs: 20_000, paused: mode !== 'PLAYING',
        startsAtServerMs: mode === 'PLAYING' ? now - 700 : null, error: null,
      },
      poll: { state: 'IDLE' },
      audience: { slots: Array.from({ length: 100 }, (_, index) => ({
        slotId: `audience-${index + 1}`,
        spriteId: `front-placeholder-${String(index % 12 + 1).padStart(2, '0')}`,
        name: index % 6 === 5 && index < 72 ? `Khán giả ${String((index + 1) / 6).padStart(2, '0')}` : null,
      })) },
      mc: { visible: false, text: null },
      lighting: mode,
    },
  };
}

async function interceptCinema(page: Page) {
  await page.route('**/api/cinema/state', (route) => route.fulfill({ json: stateFor(currentMode) }));
  await page.route('**/api/theme', (route) => route.fulfill({ json: actualTheme ? {
    id: 'ffa-awards', name: 'Free Fire Awards', version: 1, tokens: {}, fonts: [], assets: {},
    cinemaTokens: { 'cinema.gold': '#f2cc73', 'cinema.frame': 'linear-gradient(90deg, #825315, #ffe9a4, #7e4f15)' },
    cinemaAssets: {
      'cinema.logo': '/themes/ffa-awards/assets/logo.png?v=1',
      'cinema.waitingBackground': '/themes/ffa-awards/assets/waiting.png?v=1',
      'cinema.chibiBank': '/themes/ffa-awards/assets/chibi?v=1',
    },
    cinemaSprites: chibiIds,
  } : {
    id: 'default', name: 'Giao diện mặc định', version: 1, tokens: {}, fonts: [], assets: {}, cinemaTokens: {}, cinemaAssets: {},
  } }));
  if (actualTheme) {
    await page.route('**/themes/ffa-awards/assets/logo.png*', (route) => route.fulfill({ path: logoPath, contentType: 'image/png' }));
    await page.route('**/themes/ffa-awards/assets/waiting.png*', (route) => route.fulfill({ path: waitingPath, contentType: 'image/png' }));
    await page.route('**/themes/ffa-awards/assets/chibi/*.png*', (route) => {
      const filename = decodeURIComponent(new URL(route.request().url()).pathname.split('/').at(-1) ?? '');
      const id = filename.endsWith('.png') ? filename.slice(0, -4) : '';
      return chibiIdSet.has(id)
        ? route.fulfill({ path: join(chibiDirectory, `${id}.png`), contentType: 'image/png' })
        : route.abort();
    });
  }
  await page.route('**/cinema/media/e2e-clip', async (route) => {
    const content = readFileSync(mediaPath);
    const size = content.length;
    const range = route.request().headers().range;
    if (!range) return route.fulfill({ status: 200, contentType: 'video/mp4', headers: { 'Accept-Ranges': 'bytes' }, body: content });
    const match = /^bytes=(\d*)-(\d*)$/u.exec(range);
    if (!match) return route.fulfill({ status: 416, headers: { 'Content-Range': `bytes */${size}` } });
    const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
    const end = match[2] && match[1] ? Math.min(size - 1, Number(match[2])) : size - 1;
    if (start >= size || end < start) return route.fulfill({ status: 416, headers: { 'Content-Range': `bytes */${size}` } });
    const body = content.subarray(start, end + 1);
    return route.fulfill({ status: 206, contentType: 'video/mp4', headers: {
      'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': String(body.length),
    }, body });
  });
}

async function loadMode(page: Page, mode: CinemaMode) {
  currentMode = mode;
  await page.goto('/');
  await expect(page.getByTestId('cinema-stage')).toHaveAttribute('data-lighting', mode);
  if (mode === 'PLAYING') {
    await expect(page.getByTestId('cinema-screen-video')).toBeVisible();
    await page.getByTestId('cinema-screen-video').evaluate(async (video: HTMLVideoElement) => {
      await video.play().catch(() => undefined);
      await video.requestVideoFrameCallback?.(() => undefined);
    });
  } else if (mode === 'WAITING') {
    await expect(page.getByTestId('cinema-screen-waiting')).toBeVisible();
  } else await expect(page.getByTestId('cinema-screen-result')).toBeVisible();
}

async function captureLayout(page: Page) {
  const screen = await page.getByTestId('cinema-screen-surface').boundingBox();
  const audience = await page.getByTestId('cinema-audience-slot').evaluateAll((nodes) => nodes.map((node) => {
    const box = node.getBoundingClientRect();
    return [node.getAttribute('data-slot-id'), box.x, box.y, box.width, box.height];
  }));
  const plates = await page.getByTestId('cinema-nameplate').evaluateAll((nodes) => nodes.map((node) => {
    const box = node.getBoundingClientRect();
    return [node.getAttribute('data-slot-id'), box.x, box.y, box.width, box.height];
  }));
  return { screen, audience, plates };
}

test.beforeAll(() => {
  mkdirSync(getE2eTempDirectory(), { recursive: true });
  mkdirSync(evidenceDirectory, { recursive: true });
  execFileSync('ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-y',
    '-f', 'lavfi', '-i', 'testsrc=size=1920x1080:rate=30:duration=20',
    '-f', 'lavfi', '-i', 'sine=frequency=440:duration=20',
    '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-shortest', '-movflags', '+faststart', mediaPath,
  ], { stdio: 'pipe' });
  const probe = execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=codec_name,width,height', '-of', 'csv=p=0', mediaPath], { encoding: 'utf8' }).trim();
  if (probe !== 'h264,1920,1080') throw new Error(`Clip nghiệm thu sai cấu hình: ${probe}`);
});

test.afterAll(() => { rmSync(mediaPath, { force: true }); });

test('Cinema 1080×1920 keeps fixed stage geometry for two asset cycles and placeholder', async ({ page }) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1080, height: 1920 });
  await interceptCinema(page);
  const referenceLayouts: Array<Awaited<ReturnType<typeof captureLayout>>> = [];

  for (let run = 1; run <= 2; run += 1) {
    actualTheme = true;
    await loadMode(page, 'PLAYING');
    await page.getByTestId('cinema-screen-video').evaluate(async (video: HTMLVideoElement) => {
      if (video.readyState < 2) await new Promise<void>((resolve) => video.addEventListener('loadeddata', () => resolve(), { once: true }));
    });
    const videoBox = await page.getByTestId('cinema-screen-video').boundingBox();
    expect(videoBox).toMatchObject({ x: 28, y: 340, width: 1024, height: 576 });
    const realLogo = await page.getByTestId('cinema-logo').locator('img').evaluate((image: HTMLImageElement) => image.naturalWidth);
    expect(realLogo).toBeGreaterThan(0);
    expect(await page.getByTestId('cinema-audience-slot').count()).toBe(100);
    expect(await page.locator('.cinema-figure img').count()).toBe(100);
    expect(await page.locator('.cinema-figure img').evaluateAll((images) => images.every((image) => (image as HTMLImageElement).naturalWidth > 0))).toBe(true);
    expect(await page.getByTestId('cinema-nameplate').count()).toBeLessThanOrEqual(12);
    expect(await page.locator('.cinema-chairs,.podium,.leaderboard').count()).toBe(0);
    const layout = await captureLayout(page);
    expect(layout.screen).toMatchObject({ x: 28, y: 340, width: 1024, height: 576 });
    if (run === 1) referenceLayouts.push(layout);
    else expect(layout).toEqual(referenceLayouts[0]);
    await page.screenshot({ path: join(evidenceDirectory, `asset-${run}-playing.png`), fullPage: true, animations: 'disabled' });

    await loadMode(page, 'WAITING');
    await page.getByTestId('cinema-screen-waiting').locator('img').evaluate(async (image: HTMLImageElement) => { await image.decode(); });
    const waitingLayout = await captureLayout(page);
    expect(waitingLayout).toEqual(referenceLayouts[0]);
    await page.screenshot({ path: join(evidenceDirectory, `asset-${run}-waiting.png`), fullPage: true, animations: 'disabled' });

    await loadMode(page, 'RESULT');
    const resultLayout = await captureLayout(page);
    expect(resultLayout).toEqual(referenceLayouts[0]);
    await page.screenshot({ path: join(evidenceDirectory, `asset-${run}-result.png`), fullPage: true, animations: 'disabled' });
  }

  actualTheme = false;
  await loadMode(page, 'WAITING');
  await expect(page.getByTestId('cinema-logo').locator('img')).toHaveCount(0);
  await expect(page.locator('.cinema-figure img')).toHaveCount(0);
  await page.screenshot({ path: join(evidenceDirectory, 'placeholder-waiting.png'), fullPage: true, animations: 'disabled' });
  const fps = await page.evaluate(() => new Promise<number>((resolveFps) => {
    const start = performance.now();
    let frames = 0;
    const sample = (time: number) => {
      frames += 1;
      if (time - start >= 1_500) resolveFps(frames * 1000 / (time - start));
      else requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
  }));
  console.log(`Cinema 100-slot FPS: ${fps.toFixed(1)}`);
  expect(fps).toBeGreaterThanOrEqual(30);
});
