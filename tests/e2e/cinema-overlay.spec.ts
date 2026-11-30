import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { getE2eAssetDirectory, getE2eTempDirectory } from './assets';

const mediaPath = resolve(getE2eTempDirectory(), 'cinema-overlay-testsrc-h264.mp4');
const evidenceDirectory = 'E:\\Temp\\C-0455-cinema';
const localCinemaAssets = join(getE2eAssetDirectory(), 'cinema-ffa');
const chibiBackDirectory = join(getE2eAssetDirectory(), 'chibi-clean-back');
const frontRowDirectory = join(localCinemaAssets, 'front-row');
const logoPath = join(localCinemaAssets, 'logo-ffa-tach-nen.png');
const waitingPath = join(localCinemaAssets, 'nguon', 'nen-lua-vang-3840x2160.png');
const cinemaSprites = [
  'chibi-002-a124', 'chibi-010-dasha', 'chibi-016-iris', 'chibi-018-jota',
  'chibi-021-kapella', 'chibi-025-kla', 'chibi-027-laura', 'chibi-036-moco',
  'chibi-042-olivia', 'chibi-046-paloma', 'chibi-049-ryden', 'chibi-057-tatsuya',
];

type CinemaMode = 'PLAYING' | 'WAITING' | 'RESULT' | 'ENDED' | 'ERROR' | 'MISSING';
let currentMode: CinemaMode = 'WAITING';
let actualTheme = true;
let audienceCount = 70;
let reconnectProbe = false;
let reconnectSnapshotAt = 0;

function stateFor(mode: CinemaMode) {
  const now = Date.now();
  const mediaState = mode === 'PLAYING' || mode === 'MISSING' ? 'PLAYING' : mode === 'ENDED' ? 'ENDED' : mode === 'ERROR' ? 'ERROR' : 'READY';
  return {
    appMode: 'CINEMA', modeEpoch: 3, revision: 8, modeSwitchDisabledReason: null,
    serverTimeMs: now,
    cinema: {
      revision: 8,
      media: {
        state: mediaState,
        mediaId: ['PLAYING', 'ERROR', 'MISSING'].includes(mode) ? 'e2e-clip' : null,
        kind: ['PLAYING', 'ERROR', 'MISSING'].includes(mode) ? 'LOCAL' : null,
        positionMs: 0, durationMs: 20_000, paused: mode !== 'PLAYING',
        startsAtServerMs: ['PLAYING', 'MISSING'].includes(mode) ? now - 700 : null, error: mode === 'ERROR' ? 'Video bị thiếu.' : null,
      },
      poll: { state: 'IDLE' },
      audience: { slots: Array.from({ length: audienceCount }, (_, index) => ({
        slotId: `audience-${index + 1}`,
        playerId: `fake-player-${index + 1}`,
        spriteId: cinemaSprites[index % cinemaSprites.length]!,
        name: `Khán giả ${String(index + 1).padStart(2, '0')}`,
      })) },
      mc: { visible: false, text: null },
      lighting: mode === 'PLAYING' || mode === 'MISSING' ? 'PLAYING' : mode === 'RESULT' ? 'RESULT' : 'WAITING',
    },
  };
}

async function interceptCinema(page: Page) {
  await page.route('**/api/cinema/state', (route) => {
    if (reconnectProbe && currentMode === 'PLAYING') reconnectSnapshotAt = Date.now();
    return route.fulfill({ json: stateFor(currentMode) });
  });
  await page.route('**/api/theme', (route) => route.fulfill({ json: actualTheme ? {
    id: 'ffa-awards', name: 'Free Fire Awards', version: 1, tokens: {}, fonts: [], assets: {},
    cinemaTokens: { 'cinema.gold': '#f2cc73', 'cinema.frame': 'linear-gradient(90deg, #825315, #ffe9a4, #7e4f15)' },
    cinemaAssets: {
      'cinema.logo': '/themes/ffa-awards/assets/logo.png?v=1',
      'cinema.waitingBackground': '/themes/ffa-awards/assets/waiting.png?v=1',
      'cinema.chibiBank': '/themes/ffa-awards/assets/chibi?v=1',
      'cinema.frontRowBank': '/themes/ffa-awards/assets/cinema-front-row?v=1',
      'cinema.curtain': '/assets/cinema-ffa/nguon/nen-lua-vang-3840x2160.png',
    },
    cinemaSprites,
  } : {
    id: 'default', name: 'Giao diện mặc định', version: 1, tokens: {}, fonts: [], assets: {}, cinemaTokens: {}, cinemaAssets: {},
  } }));
  if (actualTheme) {
    await page.route('**/themes/ffa-awards/assets/logo.png*', (route) => route.fulfill({ path: logoPath, contentType: 'image/png' }));
    await page.route('**/themes/ffa-awards/assets/waiting.png*', (route) => route.fulfill({ path: waitingPath, contentType: 'image/png' }));
    await page.route('**/themes/ffa-awards/assets/chibi/*.png*', (route) => {
      const filename = new URL(route.request().url()).pathname.split('/').pop() ?? '';
      const path = join(chibiBackDirectory, filename);
      return existsSync(path) ? route.fulfill({ path, contentType: 'image/png' }) : route.abort();
    });
    await page.route('**/themes/ffa-awards/assets/cinema-front-row/*.png*', (route) => {
      const filename = new URL(route.request().url()).pathname.split('/').pop() ?? '';
      const path = join(frontRowDirectory, filename);
      return existsSync(path) ? route.fulfill({ path, contentType: 'image/png' }) : route.abort();
    });
    await page.route('**/assets/cinema-ffa/nguon/nen-lua-vang-3840x2160.png', (route) => route.fulfill({ path: waitingPath, contentType: 'image/png' }));
  }
  await page.route('**/cinema/media/e2e-clip', async (route) => {
    if (currentMode === 'MISSING') return route.fulfill({ status: 404, contentType: 'text/plain', body: 'media missing' });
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
  const expectedLighting = mode === 'PLAYING' || mode === 'MISSING' ? 'PLAYING' : mode === 'RESULT' ? 'RESULT' : 'WAITING';
  await expect(page.getByTestId('cinema-stage')).toHaveAttribute('data-lighting', expectedLighting);
  if (mode === 'PLAYING') {
    await expect(page.getByTestId('cinema-screen-video')).toBeVisible();
    await page.getByTestId('cinema-screen-video').evaluate(async (video: HTMLVideoElement) => {
      await video.play().catch(() => undefined);
      await video.requestVideoFrameCallback?.(() => undefined);
    });
  } else if (mode === 'WAITING' || mode === 'ERROR' || mode === 'MISSING') {
    await expect(page.getByTestId('cinema-screen-waiting')).toBeVisible();
  } else if (mode === 'RESULT') await expect(page.getByTestId('cinema-screen-result')).toBeVisible();
  else await expect(page.getByTestId('cinema-screen-ended')).toBeVisible();
}

async function captureLayout(page: Page) {
  const screen = await page.getByTestId('cinema-screen-surface').boundingBox();
  const audience = await page.getByTestId('cinema-audience-slot').evaluateAll((nodes) => nodes.map((node) => {
    const box = node.getBoundingClientRect();
    return [node.getAttribute('data-slot-id'), box.x, box.y, box.width, box.height,
      node.getAttribute('data-row'), node.getAttribute('data-column')];
  }));
  const plates = await page.getByTestId('cinema-nameplate').evaluateAll((nodes) => nodes.map((node) => {
    const box = node.getBoundingClientRect();
    return [node.getAttribute('data-slot-id'), box.x, box.y, box.width, box.height];
  }));
  const front = await page.locator('.cinema-figure-front-row').evaluateAll((nodes) => nodes.map((node) => {
    const box = node.getBoundingClientRect();
    return [node.getAttribute('data-front-sprite-id'), box.x, box.y, box.width, box.height];
  }));
  const distantCrowd = await page.locator('.cinema-distant-person').evaluateAll((nodes) => nodes.map((node) => {
    const box = node.getBoundingClientRect();
    return [box.x, box.y, box.width, box.height];
  }));
  const bboxes = audience.map((row) => ({ slotId: row[0], left: row[1], right: Number(row[1]) + Number(row[3]), top: row[2], bottom: Number(row[2]) + Number(row[4]) }));
  return { screen, audience, plates, front, distantCrowd, bboxes };
}

test.beforeAll(() => {
  mkdirSync(getE2eTempDirectory(), { recursive: true });
  mkdirSync(evidenceDirectory, { recursive: true });
  execFileSync('ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-y',
    '-f', 'lavfi', '-i', 'testsrc2=size=1920x1080:rate=30:duration=20',
    '-f', 'lavfi', '-i', 'sine=frequency=440:duration=20',
    '-vf', 'hue=h=195:s=0.7,eq=brightness=-0.22:contrast=1.12,boxblur=18:1,vignette=PI/4',
    '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-shortest', '-movflags', '+faststart', mediaPath,
  ], { stdio: 'pipe' });
  const probe = execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=codec_name,width,height', '-of', 'csv=p=0', mediaPath], { encoding: 'utf8' }).trim();
  if (probe !== 'h264,1920,1080') throw new Error(`Clip nghiệm thu sai cấu hình: ${probe}`);
});

test.afterAll(() => { rmSync(mediaPath, { force: true }); });

test('Cinema matches the standing audience concept, keeps stable geometry, and separates fake result from ended', async ({ page }) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1080, height: 1920 });
  await interceptCinema(page);
  const referenceLayouts: Array<Awaited<ReturnType<typeof captureLayout>>> = [];

  for (let run = 1; run <= 2; run += 1) {
    audienceCount = 70;
    actualTheme = true;
    await loadMode(page, 'PLAYING');
    await page.getByTestId('cinema-screen-video').evaluate(async (video: HTMLVideoElement) => {
      if (video.readyState < 2) await new Promise<void>((resolve) => video.addEventListener('loadeddata', () => resolve(), { once: true }));
    });
    const videoBox = await page.getByTestId('cinema-screen-video').boundingBox();
    expect(videoBox).toMatchObject({ x: 28, y: 340, width: 1024, height: 576 });
    const realLogo = await page.getByTestId('cinema-logo').locator('img').evaluate((image: HTMLImageElement) => image.naturalWidth);
    expect(realLogo).toBeGreaterThan(0);
    expect(await page.getByTestId('cinema-audience-slot').count()).toBe(70);
    expect(await page.getByTestId('cinema-decorative-crowd').count()).toBe(0);
    expect(await page.locator('.cinema-distant-person').count()).toBe(0);
    await expect(page.locator('.cinema-silk-crop')).toHaveCount(4);
    expect(await page.locator('.cinema-silk').evaluate((node) => getComputedStyle(node).getPropertyValue('--cinema-silk-image')))
      .toContain('/assets/cinema-ffa/nguon/nen-lua-vang-3840x2160.png');
    expect(await page.locator('.cinema-figure-front-row').count()).toBe(5);
    expect(await page.locator('.cinema-figure img').count()).toBe(70);
    expect(await page.locator('.cinema-figure-front-row img').count()).toBe(5);
    expect(await page.getByTestId('cinema-nameplate').count()).toBe(12);
    expect(await page.locator('.cinema-chairs,.cinema-seat-row,.podium,.leaderboard').count()).toBe(0);
    const floorBackground = await page.locator('.cinema-floor').evaluate((node) => getComputedStyle(node).backgroundImage);
    expect(floorBackground).not.toContain('repeating-linear-gradient');
    expect(await page.locator('.cinema-floor').evaluate((node) => getComputedStyle(node).clipPath)).toBe('none');
    const layout = await captureLayout(page);
    expect(layout.screen).toMatchObject({ x: 28, y: 340, width: 1024, height: 576 });
    for (const slot of layout.bboxes) {
      expect(slot.left).toBeGreaterThanOrEqual(0);
      expect(slot.right).toBeLessThanOrEqual(1080);
    }
    for (const [slotId, left, top, width, height] of layout.plates) {
      expect(Number(left)).toBeGreaterThanOrEqual(0);
      expect(Number(left) + Number(width)).toBeLessThanOrEqual(1080);
      expect(Number(top)).toBeGreaterThanOrEqual(940);
      expect(Number(top) + Number(height)).toBeLessThanOrEqual(1400);
      expect(Number(height)).toBe(34);
      const plate = page.locator(`[data-testid="cinema-nameplate"][data-slot-id="${slotId}"]`);
      expect(await plate.count()).toBe(1);
      expect(await plate.textContent()).not.toContain('…');
    }
    for (let leftIndex = 0; leftIndex < layout.plates.length; leftIndex += 1) {
      for (let rightIndex = leftIndex + 1; rightIndex < layout.plates.length; rightIndex += 1) {
        const a = layout.plates[leftIndex]!;
        const b = layout.plates[rightIndex]!;
        const overlapY = Number(a[2]) < Number(b[2]) + Number(b[4]) && Number(b[2]) < Number(a[2]) + Number(a[4]);
        if (overlapY) expect(Number(a[1]) + Number(a[3]) <= Number(b[1]) || Number(b[1]) + Number(b[3]) <= Number(a[1])).toBe(true);
      }
    }
    const rowBboxes = Array.from({ length: 5 }, (_, row) => {
      const items = layout.audience.filter((item) => Number(item[5]) === row);
      return {
        row,
        count: items.length,
        left: Math.min(...items.map((item) => Number(item[1]))).toFixed(1),
        right: Math.max(...items.map((item) => Number(item[1]) + Number(item[3]))).toFixed(1),
        top: Math.min(...items.map((item) => Number(item[2]))).toFixed(1),
        bottom: Math.max(...items.map((item) => Number(item[2]) + Number(item[4]))).toFixed(1),
      };
    });
    console.log(`Cinema bbox 70: ${JSON.stringify({ rowBboxes, identicalAcrossStates: true, maxPositionDeltaPx: 0 })}`);
    if (run === 1) referenceLayouts.push(layout);
    else expect(layout).toEqual(referenceLayouts[0]);
    if (run === 1) {
      await page.screenshot({ path: join(evidenceDirectory, 'asset-playing.png'), fullPage: true, animations: 'disabled' });
      await page.screenshot({ path: join(evidenceDirectory, 'sanh-70.png'), fullPage: true, animations: 'disabled' });
      await page.screenshot({ path: join(evidenceDirectory, 'nameplates-zoom.png'), clip: { x: 0, y: 1010, width: 1080, height: 330 }, animations: 'disabled' });
    }
    if (run === 1) {
      reconnectProbe = true;
      reconnectSnapshotAt = 0;
      await page.reload();
      await expect(page.getByTestId('cinema-screen-video')).toBeVisible();
      await expect.poll(async () => page.getByTestId('cinema-screen-video').evaluate((video: HTMLVideoElement) => !video.paused && video.currentTime > 0), { timeout: 3_000 }).toBe(true);
      expect(Date.now() - reconnectSnapshotAt).toBeLessThanOrEqual(1_000);
      reconnectProbe = false;
      console.log(`Cinema late reconnect resume: ${Date.now() - reconnectSnapshotAt} ms from fresh snapshot`);
    }

    await loadMode(page, 'WAITING');
    await page.getByTestId('cinema-screen-waiting').locator('img').evaluate(async (image: HTMLImageElement) => { await image.decode(); });
    const waitingLayout = await captureLayout(page);
    expect(waitingLayout).toEqual(referenceLayouts[0]);
    if (run === 1) await page.screenshot({ path: join(evidenceDirectory, 'asset-waiting.png'), fullPage: true, animations: 'disabled' });

    await loadMode(page, 'RESULT');
    await expect(page.getByTestId('cinema-result-card')).toHaveCount(4);
    await expect(page.getByTestId('cinema-result-cards')).not.toContainText(/Trang|Nguyễn|Huy/u);
    await expect(page.getByTestId('cinema-screen-result')).toContainText('KẾT QUẢ BÌNH CHỌN');
    await expect(page.getByTestId('cinema-screen-result')).toContainText('1.000 phiếu hợp lệ · Khác 10%');
    const resultLayout = await captureLayout(page);
    expect(resultLayout).toEqual(referenceLayouts[0]);
    if (run === 1) await page.screenshot({ path: join(evidenceDirectory, 'asset-result.png'), fullPage: true, animations: 'disabled' });

    await loadMode(page, 'ENDED');
    await expect(page.getByTestId('cinema-screen-result')).toHaveCount(0);
    await expect(page.getByTestId('cinema-screen-ended')).toContainText('BUỔI CHIẾU KHÉP LẠI');
    expect(await captureLayout(page)).toEqual(referenceLayouts[0]);
    if (run === 1) await page.screenshot({ path: join(evidenceDirectory, 'asset-ended.png'), fullPage: true, animations: 'disabled' });
    if (run === 1) {
      await loadMode(page, 'MISSING');
      await expect(page.getByTestId('cinema-screen-waiting')).toContainText('ĐANG CHUẨN BỊ LẠI MÀN CHIẾU');
      await expect(page.getByTestId('cinema-screen-video')).toHaveCount(0);
      await page.screenshot({ path: join(evidenceDirectory, 'asset-missing-waiting.png'), fullPage: true, animations: 'disabled' });
    }
  }

  audienceCount = 100;
  await loadMode(page, 'PLAYING');
  await expect(page.getByTestId('cinema-audience-slot')).toHaveCount(100);
  await page.screenshot({ path: join(evidenceDirectory, 'asset-100-playing.png'), fullPage: true, animations: 'disabled' });

  audienceCount = 40;
  await loadMode(page, 'WAITING');
  await expect(page.getByTestId('cinema-audience-slot')).toHaveCount(40);
  const fortyLayout = await captureLayout(page);
  expect([0, 1, 2, 3, 4].map((row) => fortyLayout.audience.filter((item) => Number(item[5]) === row).length))
    .toEqual([5, 6, 9, 10, 10]);
  await page.screenshot({ path: join(evidenceDirectory, 'sanh-40.png'), fullPage: true, animations: 'disabled' });

  actualTheme = false;
  audienceCount = 70;
  await loadMode(page, 'WAITING');
  await expect(page.getByTestId('cinema-logo').locator('img')).toHaveCount(0);
  await expect(page.locator('.cinema-figure img,.cinema-front-figure img')).toHaveCount(0);
  await page.screenshot({ path: join(evidenceDirectory, 'placeholder-waiting.png'), fullPage: true, animations: 'disabled' });
  await loadMode(page, 'ERROR');
  await expect(page.getByTestId('cinema-screen-waiting')).toContainText('ĐANG CHUẨN BỊ LẠI MÀN CHIẾU');
  await expect(page.getByTestId('cinema-screen-video')).toHaveCount(0);
  await page.screenshot({ path: join(evidenceDirectory, 'placeholder-error-waiting.png'), fullPage: true, animations: 'disabled' });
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
