import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { THEME_DEFAULT_TEXTS } from '@quiz/contracts';
import { CINEMA_SLOT_PRIORITY } from '@quiz/cinema-core';
import { getE2eTempDirectory } from './assets';

const mediaPath = `${getE2eTempDirectory()}\\cinema-overlay-p1.mp4`;
const cinemaGoldenLayout = JSON.parse(readFileSync(new URL('./fixtures/cinema-layout-v2.json', import.meta.url), 'utf8')) as {
  seats: Array<{ seatId: string; row: number; name: string; plate: [number, number, number, number] }>;
};
const cinemaStateLayouts = JSON.parse(readFileSync(new URL('./fixtures/cinema-state-layouts.json', import.meta.url), 'utf8')) as {
  idle: { idleTitle: [number, number, number, number, number]; idleSub: [number, number, number, number, number] };
};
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
      audience: { variant: 'A', slots: cinemaGoldenLayout.seats.slice(0, audienceCount).map((goldenSeat, index) => {
        const seatIndex = CINEMA_SLOT_PRIORITY.A[index % 50]!;
        return {
          slotId: goldenSeat.seatId, playerId: `opaque-${seatIndex + 1}`,
          spriteId: '', safeDisplayName: goldenSeat.name, likeCount: 500 - index, rank: index + 1,
        };
      }) },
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
  const phase = mode === 'WAITING' ? 'IDLE' : mode === 'RESULT' ? 'RESULT' : 'PLAYING';
  await page.goto(`/?phase=${phase}`);
  if (mode === 'PLAYING') await expect(page.getByTestId('cinema-screen-video')).toBeVisible();
  else if (mode === 'RESULT') await expect(page.getByTestId('cinema-screen-result')).toBeVisible();
  else if (mode === 'ENDED') await expect(page.getByTestId('cinema-screen-ended')).toBeVisible();
  else if (mode === 'WAITING') await expect(page.getByTestId('cinema-screen-idle')).toBeVisible();
  else await expect(page.getByTestId('cinema-screen-waiting')).toBeVisible();
}

async function waitForCinemaVisuals(page: Page) {
  await expect(page.getByTestId('cinema-seat')).toHaveCount(50);
  await expect(page.getByTestId('cinema-audience-slot')).toHaveCount(50);
  const audience = page.getByTestId('cinema-audience');
  await expect(audience.locator('.cinema-seat img')).toHaveCount(50);
  await expect(audience.locator('.cinema-occupant')).toHaveCount(50);
  await page.evaluate(async () => {
    await document.fonts.ready;
    const stage = document.querySelector<HTMLElement>('.cinema-audience:not(.cinema-audience-reflection-source)');
    if (!stage) throw new Error('Không thấy lớp ghế Cinema chính.');
    const images = Array.from(stage.querySelectorAll('img'));
    await Promise.all(images.map((image) => image.decode().catch(() => undefined)));
    const runningAnimations = document.getAnimations().filter((animation) => animation.playState === 'running');
    await Promise.all(runningAnimations.map((animation) => animation.finished.catch(() => undefined)));
    await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
  });
  const visuals = await audience.evaluate((stage) => {
    const seats = Array.from(stage.querySelectorAll('.cinema-seat'));
    const seatImages = Array.from(stage.querySelectorAll<HTMLImageElement>('.cinema-seat img'));
    const chibis = Array.from(stage.querySelectorAll<HTMLImageElement>('.cinema-occupant'));
    return {
      seats: seats.length,
      chibis: chibis.length,
      seatImagesReady: seatImages.every((image) => image.complete && image.naturalWidth > 0),
      chibisReady: chibis.every((image) => image.complete && image.naturalWidth > 0),
      opacityOne: [...seats, ...chibis].every((node) => getComputedStyle(node).opacity === '1'),
    };
  });
  expect(visuals).toEqual({ seats: 50, chibis: 50, seatImagesReady: true, chibisReady: true, opacityOne: true });
}

async function captureCinemaComparison(page: Page, name: string) {
  await waitForCinemaVisuals(page);
  const outputDirectory = process.env.CINEMA_COMPARE_OUTPUT_DIR?.trim();
  if (name === 'idle') {
    const title = page.getByTestId('cinema-idle-title');
    await expect(title).toBeVisible();
    await expect(title).toHaveText('CHƯƠNG TRÌNH SẮP BẮT ĐẦU');
    const box = await title.boundingBox();
    expect(box).not.toBeNull();
    const [x, y, width, height, fontSize] = cinemaStateLayouts.idle.idleTitle;
    expect(Math.abs(box!.x - x)).toBeLessThanOrEqual(2);
    expect(Math.abs(box!.y - y)).toBeLessThanOrEqual(2);
    expect(Math.abs(box!.width - width)).toBeLessThanOrEqual(2);
    expect(Math.abs(box!.height - height)).toBeLessThanOrEqual(2);
    expect(Math.abs(Number.parseFloat(await title.evaluate((node) => getComputedStyle(node).fontSize)) - fontSize)).toBeLessThanOrEqual(0.5);
    const subtitle = page.getByTestId('cinema-idle-subtitle');
    await expect(subtitle).toBeVisible();
    const subtitleBox = await subtitle.boundingBox();
    expect(subtitleBox).not.toBeNull();
    const [subX, subY, subWidth, subHeight, subFontSize] = cinemaStateLayouts.idle.idleSub;
    expect(Math.abs(subtitleBox!.x - subX)).toBeLessThanOrEqual(2);
    expect(Math.abs(subtitleBox!.y - subY)).toBeLessThanOrEqual(2);
    expect(Math.abs(subtitleBox!.width - subWidth)).toBeLessThanOrEqual(2);
    expect(Math.abs(subtitleBox!.height - subHeight)).toBeLessThanOrEqual(2);
    expect(Math.abs(Number.parseFloat(await subtitle.evaluate((node) => getComputedStyle(node).fontSize)) - subFontSize)).toBeLessThanOrEqual(0.5);
  }
  if (!outputDirectory) return page.screenshot();
  mkdirSync(outputDirectory, { recursive: true });
  return page.screenshot({ path: join(outputDirectory, `cmp-${name}.png`) });
}

async function measureFloorLine(page: Page, screenshot: Buffer) {
  return page.evaluate(async (base64) => {
    const image = new Image();
    image.src = `data:image/png;base64,${base64}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Không tạo được canvas để đo vạch sàn.');
    context.drawImage(image, 0, 0);
    const pixels = context.getImageData(300, 1690, 480, 71).data;
    let bestY = 1690;
    let bestMean = -1;
    for (let y = 0; y < 71; y += 1) {
      let sum = 0;
      for (let x = 0; x < 480; x += 1) {
        const index = (y * 480 + x) * 4;
        sum += (pixels[index]! + pixels[index + 1]! + pixels[index + 2]!) / 3;
      }
      const mean = sum / 480;
      if (mean > bestMean) { bestMean = mean; bestY = 1690 + y; }
    }
    return { y: bestY, mean: bestMean };
  }, screenshot.toString('base64'));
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
  const videoScreenshot = await captureCinemaComparison(page, 'video');
  expect(videoScreenshot).toBeDefined();
  const floorLine = await measureFloorLine(page, videoScreenshot!);
  console.log(`C-0518 floor line brightest y=${floorLine.y}, mean=${floorLine.mean.toFixed(1)}`);
  expect(Math.abs(floorLine.y - 1714)).toBeLessThanOrEqual(1);
  expect(floorLine.mean).toBeGreaterThanOrEqual(180);
  await expect(page.getByTestId('cinema-seat')).toHaveCount(50);
  await expect(page.getByTestId('cinema-nameplate')).toHaveCount(50);
  const geometry = await page.getByTestId('cinema-seat').evaluateAll((nodes) => nodes.map((node) => {
    const box = node.getBoundingClientRect();
    return [node.getAttribute('data-seat-id'), box.x, box.y, box.width, box.height];
  }));
  const plates = await page.getByTestId('cinema-nameplate').evaluateAll((nodes) => nodes.map((node) => {
    const box = node.getBoundingClientRect();
    const text = node.querySelector('b')!;
    return {
      seatId: node.getAttribute('data-seat-id')!,
      row: Number(node.getAttribute('data-row')),
      text: text.textContent,
      x: box.x,
      y: box.y,
      width: box.width,
      height: box.height,
      scrollWidth: text.scrollWidth,
      clientWidth: text.clientWidth,
    };
  }));
  expect(plates.map(({ seatId, text }) => ({ seatId, text }))).toEqual(cinemaGoldenLayout.seats.map(({ seatId, name }) => ({ seatId, text: name })));
  for (const plate of plates) {
    const golden = cinemaGoldenLayout.seats.find((seat) => seat.seatId === plate.seatId)!;
    const [x, y, width, height] = golden.plate;
    expect(plate.scrollWidth, `${plate.seatId} text should fit`).toBeLessThanOrEqual(plate.clientWidth);
    expect(Math.abs(plate.x - x), `${plate.seatId} left`).toBeLessThanOrEqual(2);
    expect(Math.abs(plate.x + plate.width - (x + width)), `${plate.seatId} right`).toBeLessThanOrEqual(2);
    expect(Math.abs(plate.y - y), `${plate.seatId} top`).toBeLessThanOrEqual(2);
    expect(Math.abs(plate.y + plate.height - (y + height)), `${plate.seatId} bottom`).toBeLessThanOrEqual(2);
  }
  for (let first = 0; first < plates.length; first += 1) {
    const a = plates[first]!;
    for (let second = first + 1; second < plates.length; second += 1) {
      const b = plates[second]!;
      const intersects = a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
      expect(intersects, `${a.seatId} and ${b.seatId} must not overlap`).toBe(false);
      if (a.row === b.row && a.x < b.x) expect(b.x - (a.x + a.width), `${a.seatId} to ${b.seatId} gap`).toBeGreaterThanOrEqual(6);
      if (a.row === b.row && b.x < a.x) expect(a.x - (b.x + b.width), `${b.seatId} to ${a.seatId} gap`).toBeGreaterThanOrEqual(6);
    }
  }
  expect(plates.some((plate) => plate.x < videoBox!.x + videoBox!.width && plate.x + plate.width > videoBox!.x
    && plate.y < videoBox!.y + videoBox!.height && plate.y + plate.height > videoBox!.y)).toBe(false);
  const silk = page.getByTestId('cinema-silk-image');
  await expect(silk).toHaveAttribute('src', '/assets/cinema-ffa/v2-seated50/fx/silk-bottom-a01.png');
  const silkBox = await silk.boundingBox();
  expect(silkBox).not.toBeNull();
  expect(Math.abs(silkBox!.x)).toBeLessThanOrEqual(1);
  expect(Math.abs(silkBox!.y - 1672)).toBeLessThanOrEqual(1);
  expect(Math.abs(silkBox!.width - 1080)).toBeLessThanOrEqual(1);
  expect(Math.abs(silkBox!.height - 248)).toBeLessThanOrEqual(1);

  for (const mode of ['WAITING', 'RESULT', 'ENDED'] as const) {
    await openMode(page, mode);
    await waitForCinemaVisuals(page);
    expect(await page.getByTestId('cinema-seat').evaluateAll((nodes) => nodes.map((node) => {
      const box = node.getBoundingClientRect();
      return [node.getAttribute('data-seat-id'), box.x, box.y, box.width, box.height];
    }))).toEqual(geometry);
    if (mode === 'WAITING') await captureCinemaComparison(page, 'idle');
    if (mode === 'RESULT') await captureCinemaComparison(page, 'result');
  }

  currentMode = 'WAITING';
  await page.goto('/?phase=POLL');
  await expect(page.getByTestId('cinema-screen-poll')).toBeVisible();
  await captureCinemaComparison(page, 'poll');
  currentMode = 'PLAYING';
  await page.goto('/?phase=POLLC');
  await expect(page.getByTestId('cinema-screen-poll')).toBeVisible();
  await expect(page.getByTestId('cinema-screen-video')).toBeVisible();
  await captureCinemaComparison(page, 'pollc');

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
  await page.route('**/assets/cinema-ffa/v2-seated50/fx/silk-bottom-a01.png', (route) => route.fulfill({ status: 404, body: 'silk asset pending' }));
  await page.route('**/assets/cinema-ffa/front-row/**', (route) => route.fulfill({ status: 404, body: 'asset pending' }));
  await page.route('**/assets/chibi-clean-back/**', (route) => route.fulfill({ status: 404, body: 'asset pending' }));
  await page.route('**/cinema-static/seated50-dev-placeholder/**', (route) => route.fulfill({ status: 404, body: 'temporary crop not committed' }));
  await page.goto('/');
  await expect(page.getByTestId('cinema-seat')).toHaveCount(50);
  await expect(page.getByTestId('cinema-seat-fallback')).toHaveCount(50);
  await expect(page.getByTestId('cinema-head-fallback')).toHaveCount(2);
  await expect(page.getByTestId('cinema-silk-image')).toHaveAttribute('src', '/assets/cinema-ffa/v2-seated50/fx/silk-bottom-a01.png');
  await expect(page.locator('.cinema-seat img, .cinema-occupant img')).toHaveCount(0);
});
