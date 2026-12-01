import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { CINEMA_LAYOUT, CINEMA_SLOT_PRIORITY } from '@quiz/cinema-core';

const evidenceDirectory = 'E:\\Temp\\C-0480-seated50\\v4';
const mediaPath = `${evidenceDirectory}\\seated50-test.mp4`;
const longName = 'Nguyễn Thị Minh Anh vô địch giải đấu Free Fire';
const phases = ['PLAYING', 'POLL', 'RESULT'] as const;
type Phase = (typeof phases)[number];
type PreviewState = 'IDLE' | Phase;
let media = Buffer.alloc(0);

function stateFor(count: number, phase: PreviewState = 'PLAYING') {
  const now = Date.now();
  return {
    appMode: 'CINEMA', modeEpoch: 1, revision: 1, modeSwitchDisabledReason: null, serverTimeMs: now,
    cinema: {
      revision: 1,
      media: {
        state: phase === 'PLAYING' ? 'PLAYING' : 'READY',
        mediaId: phase === 'PLAYING' ? 'seated50-test' : null,
        kind: phase === 'PLAYING' ? 'LOCAL' : null,
        positionMs: 0, durationMs: 10_000, paused: phase !== 'PLAYING',
        startsAtServerMs: phase === 'PLAYING' ? now - 350 : null, error: null,
      },
      poll: { state: 'IDLE' },
      audience: { variant: 'A', slots: Array.from({ length: count }, (_, rankIndex) => {
        const seatIndex = CINEMA_SLOT_PRIORITY.A[rankIndex]!;
        return {
          slotId: `cinema-seat-${seatIndex + 1}`,
          playerId: `mock-player-${seatIndex + 1}`,
          spriteId: '',
          name: longName,
          likeCount: 50_000 - rankIndex * 317,
          rank: rankIndex + 1,
        };
      }) },
      mc: { visible: false, text: null },
      lighting: phase === 'PLAYING' ? 'PLAYING' : 'WAITING',
    },
  };
}

async function intercept(page: Page, count: number, phase: PreviewState = 'PLAYING', cinemaAssets: Record<string, string> = {}, assets: Record<string, string> = {}) {
  await page.route('**/api/cinema/state*', (route) => route.fulfill({ json: stateFor(count, phase) }));
  await page.route('**/api/theme*', (route) => route.fulfill({ json: {
    id: 'seated50-test', name: 'Cinema Seated 50 test', version: 1, tokens: {}, fonts: [], assets,
    texts: {}, cinemaTokens: {}, cinemaAssets, cinemaSprites: [],
  } }));
  await page.route('**/cinema/media/seated50-test', async (route) => {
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

async function openPhase(page: Page, phase: Phase, count = 50) {
  await intercept(page, count, phase);
  await page.goto(`/?phase=${phase}&effects=0`);
  await expect(page.getByTestId('cinema-stage')).toHaveAttribute('data-state', phase);
  await expect(page.getByTestId('cinema-seat')).toHaveCount(50);
  await expect(page.getByTestId('cinema-audience-slot')).toHaveCount(count);
  await expect(page.getByTestId('cinema-nameplate')).toHaveCount(count);
}

async function captureGeometry(page: Page) {
  return page.evaluate(() => {
    const rect = (node: Element) => {
      const box = node.getBoundingClientRect();
      return { id: node.getAttribute('data-seat-id'), x: box.x, y: box.y, width: box.width, height: box.height };
    };
    const surface = rect(document.querySelector('[data-testid="cinema-screen-surface"]')!);
    const frameElement = document.querySelector('[data-testid="cinema-screen-frame"]')!;
    const frame = rect(frameElement);
    const outerFrameLine = frameElement.querySelector('[data-testid="cinema-frame-outer"]')!;
    const innerFrameLine = frameElement.querySelector('[data-testid="cinema-frame-inner"]')!;
    const frameFlares = [...frameElement.querySelectorAll('[data-testid="cinema-frame-flare"]')];
    const blueGlow = frameElement.querySelector('[data-testid="cinema-frame-blue-glow"]')!;
    const screenSurface = document.querySelector('[data-testid="cinema-screen-surface"]')!;
    const theaterBackground = document.querySelector('.cinema-theater-background')!;
    const frameStyle = {
      outerStroke: getComputedStyle(outerFrameLine).strokeWidth,
      outerPath: outerFrameLine.getAttribute('d'),
      innerStroke: getComputedStyle(innerFrameLine).strokeWidth,
      innerPath: innerFrameLine.getAttribute('d'),
      flareWidths: frameFlares.map((node) => node.getAttribute('width')),
      flareHeights: frameFlares.map((node) => node.getAttribute('height')),
      blueWidth: blueGlow.getAttribute('width'),
      blueHeight: blueGlow.getAttribute('height'),
      blueY: blueGlow.getAttribute('y'),
      glow: getComputedStyle(outerFrameLine).filter,
      animation: getComputedStyle(outerFrameLine).animationName,
      innerScreenRadius: getComputedStyle(screenSurface).borderRadius,
      innerScreenOutline: getComputedStyle(screenSurface).outlineWidth,
      logoAreaMask: getComputedStyle(theaterBackground, '::before').maskImage,
      logoAreaSeam: getComputedStyle(theaterBackground, '::before').borderRightWidth,
    };
    const logo = rect(document.querySelector('[data-testid="cinema-logo"] img')!);
    const seats = [...document.querySelectorAll('[data-testid="cinema-seat"]')].map(rect);
    const labels = [...document.querySelectorAll('[data-testid="cinema-nameplate"]')].map(rect);
    const heads = [...document.querySelectorAll('[data-testid="cinema-audience-slot"]')].map((node) => ({ ...rect(node), row: Number(node.getAttribute('data-row')) }));
    const wallSconces = [...document.querySelectorAll('[data-testid="cinema-wall-sconce"]')].map((node) => {
      const box = node.getBoundingClientRect();
      return {
        side: node.getAttribute('data-side'), x: box.x, y: box.y, width: box.width, height: box.height,
        opacity: getComputedStyle(node.parentElement!).opacity,
      };
    });
    return { surface, frame, frameStyle, logo, seats, labels, heads, wallSconces };
  });
}

test.beforeAll(() => {
  mkdirSync(evidenceDirectory, { recursive: true });
  execFileSync('ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'gradients=s=640x360:r=30:d=8:c0=0x8bd4ff:c1=0x1673bd:type=linear:x0=0:y0=0:x1=0:y1=360:speed=0',
    '-an', '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', mediaPath,
  ], { stdio: 'pipe' });
  media = readFileSync(mediaPath);
});

test.afterAll(() => { rmSync(mediaPath, { force: true }); });

test('keeps 50 seat and nameplate boxes fixed through PLAYING, POLL, and RESULT', async ({ page }) => {
  await page.setViewportSize({ width: 1080, height: 1920 });
  const snapshots = [];
  for (const phase of phases) {
    await openPhase(page, phase);
    if (phase === 'PLAYING') await expect(page.getByTestId('cinema-screen-video')).toBeVisible();
    if (phase === 'POLL') {
      await expect(page.getByTestId('cinema-screen-poll')).toBeVisible();
      await expect(page.getByTestId('cinema-poll-heading')).toHaveText('CÂU HỎI BÌNH CHỌN');
      await expect(page.getByTestId('cinema-poll-question')).toHaveText('Bạn là fan của KOL nào?');
      await expect(page.locator('.cinema-poll-subheading')).toHaveText('Bình luận tên KOL bạn yêu thích');
      await expect(page.getByTestId('cinema-poll-timer')).toHaveText('01:00');
      await expect(page.locator('.cinema-poll-option, .cinema-poll-percent')).toHaveCount(0);
    }
    if (phase === 'RESULT') {
      await expect(page.getByTestId('cinema-screen-result')).toBeVisible();
      await expect(page.getByTestId('cinema-result-heading')).toHaveText('KẾT QUẢ BÌNH CHỌN');
      await expect(page.getByTestId('cinema-result-question')).toHaveText('Bạn là fan của KOL nào?');
      await expect(page.getByTestId('cinema-result-card')).toHaveCount(4);
      const expectedResults = [
        ['AS Mobile', '400', '40%'], ['Bác Gấu', '250', '25%'],
        ['Cô Ngân', '150', '15%'], ['Gao Bạc', '100', '10%'],
      ];
      for (const [index, [name, votes, percent]] of expectedResults.entries()) {
        const row = page.getByTestId('cinema-result-card').nth(index);
        await expect(row.locator('.cinema-result-rank')).toHaveText(String(index + 1));
        await expect(row.locator('.cinema-result-name')).toHaveText(name!);
        await expect(row.locator('.cinema-result-bar i')).toHaveAttribute('style', `width: ${percent};`);
        await expect(row.locator('small')).toHaveText(`${votes} (${percent})`);
      }
      await expect(page.getByTestId('cinema-result-footer')).toHaveText('1.000 phiếu hợp lệ • Khác: 100 (10%)');
    }
    await expect.poll(async () => page.getByTestId('cinema-wall-sconces').evaluate((node) => getComputedStyle(node).opacity))
      .toBe(phase === 'POLL' ? '0.55' : '1');
    snapshots.push(await captureGeometry(page));
  }
  const baseline = snapshots[0]!;
  expect(baseline.surface).toMatchObject({ id: null, x: 28, y: 352, width: 1024, height: 576 });
  expect(baseline.frame).toMatchObject({ id: null, x: 14, y: 338, width: 1052, height: 604 });
  expect(baseline.frameStyle.outerStroke).toBe('3px');
  expect(baseline.frameStyle.outerPath).toContain('M 32 7.5 H 1020');
  expect(baseline.frameStyle.outerPath).toContain('L 1050.5 26 L 1044.5 32');
  expect(baseline.frameStyle.innerStroke).toBe('1.5px');
  expect(baseline.frameStyle.innerPath).toContain('L 1043.25 33.25 L 1037.25 39.25');
  expect(baseline.frameStyle.flareWidths).toEqual(['120', '120', '120']);
  expect(baseline.frameStyle.flareHeights).toEqual(['6', '6', '6']);
  expect(baseline.frameStyle.blueWidth).toBe('632');
  expect(baseline.frameStyle.blueHeight).toBe('2.5');
  expect(baseline.frameStyle.blueY).toBe('598.75');
  expect(baseline.frameStyle.innerScreenRadius).toBe('10px');
  expect(baseline.frameStyle.innerScreenOutline).toBe('4px');
  expect(baseline.frameStyle.animation).toBe('none');
  expect(baseline.frameStyle.logoAreaMask).toContain('340px');
  expect(baseline.frameStyle.logoAreaSeam).toBe('0px');
  expect(snapshots[0]!.frameStyle.glow).not.toBe(snapshots[1]!.frameStyle.glow);
  expect(baseline.logo).toMatchObject({ x: 320, y: 90, width: 440, height: 210 });
  expect(baseline.wallSconces.map(({ side, x, y, width, height }) => ({ side, x, y, width, height }))).toEqual([
    { side: 'left', x: 12, y: 555, width: 20, height: 110 },
    { side: 'right', x: 1048, y: 555, width: 20, height: 110 },
  ]);
  await expect(page.getByTestId('cinema-logo').locator('img')).toHaveAttribute('src', '/assets/cinema-ffa/logo-ffa-tach-nen.png');
  await expect(page.getByTestId('cinema-award-poster')).toHaveCount(0);
  expect(baseline.seats).toHaveLength(50);
  expect(baseline.labels).toHaveLength(50);
  expect(baseline.labels.map((item) => item.id)).toEqual(CINEMA_LAYOUT.seats.map((seat) => seat.seatId).filter((seatId) => baseline.labels.some((label) => label.id === seatId)));
  for (const snapshot of snapshots.slice(1)) {
    expect(snapshot.surface).toEqual(baseline.surface);
    expect(snapshot.frame).toEqual(baseline.frame);
    expect(snapshot.seats).toEqual(baseline.seats);
    expect(snapshot.labels).toEqual(baseline.labels);
    expect(snapshot.wallSconces.map(({ side, x, y, width, height }) => ({ side, x, y, width, height })))
      .toEqual(baseline.wallSconces.map(({ side, x, y, width, height }) => ({ side, x, y, width, height })));
  }

  for (const seat of baseline.seats) {
    const spec = CINEMA_LAYOUT.seats.find((candidate) => candidate.seatId === seat.id)!;
    const head = baseline.heads.find((candidate) => candidate.id === seat.id)!;
    expect(Math.abs(seat.width - 150 * spec.scale), `${spec.seatId} chair width`).toBeLessThanOrEqual(2);
    expect(Math.abs(seat.height - 120 * spec.scale), `${spec.seatId} chair height`).toBeLessThanOrEqual(2);
    expect(Math.abs(head.width - 110 * spec.scale), `${spec.seatId} head width`).toBeLessThanOrEqual(2);
    expect(Math.abs(head.height - 110 * spec.scale), `${spec.seatId} head height`).toBeLessThanOrEqual(2);
    expect(Math.abs(head.y - (seat.y - 0.85 * head.height)), `${spec.seatId} head protrusion`).toBeLessThanOrEqual(2);
  }
  const sampledRows = ['R1-01', 'R4-01', 'R6-01'].map((seatId) => {
    const seat = baseline.seats.find((item) => item.id === seatId)!;
    const head = baseline.heads.find((item) => item.id === seatId)!;
    return { seatId, seat: { x: seat.x, y: seat.y, width: seat.width, height: seat.height }, head: { x: head.x, y: head.y, width: head.width, height: head.height } };
  });
  console.log(`Seated50 DOM rects R1/R4/R6: ${JSON.stringify(sampledRows)}`);

  const labelGaps = baseline.labels.flatMap((left, index) => baseline.labels.slice(index + 1).map((right) => {
    const gapX = Math.max(0, left.x - (right.x + right.width), right.x - (left.x + left.width));
    const gapY = Math.max(0, left.y - (right.y + right.height), right.y - (left.y + left.height));
    return Math.max(gapX, gapY);
  }));
  expect(Math.min(...labelGaps)).toBeGreaterThanOrEqual(6);
  for (const label of baseline.labels) {
    expect(label.x + label.width <= baseline.surface.x || label.x >= baseline.surface.x + baseline.surface.width
      || label.y + label.height <= baseline.surface.y || label.y >= baseline.surface.y + baseline.surface.height).toBe(true);
    const row = Number(CINEMA_LAYOUT.seats.find((seat) => seat.seatId === label.id)!.row);
    for (const head of baseline.heads.filter((item) => item.row === row + 1)) {
      const intersects = label.x < head.x + head.width && label.x + label.width > head.x
        && label.y < head.y + head.height && label.y + label.height > head.y;
      expect(intersects, `${label.id} must clear the next row head`).toBe(false);
    }
  }
});

test('captures requested Phase 1 screenshots for 50, 0, 20, and tall TikTok HUD', async ({ page }) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1080, height: 1920 });
  for (const phase of phases) {
    await openPhase(page, phase);
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${evidenceDirectory}\\state-${phase.toLowerCase()}-50.png` });
    if (phase === 'PLAYING') {
      await page.screenshot({ path: `${evidenceDirectory}\\row-r1.png`, clip: { x: 0, y: 900, width: 1080, height: 255 } });
      await page.screenshot({ path: `${evidenceDirectory}\\row-r4.png`, clip: { x: 0, y: 1230, width: 1080, height: 300 } });
      await page.screenshot({ path: `${evidenceDirectory}\\row-r6.png`, clip: { x: 0, y: 1500, width: 1080, height: 360 } });
    }
  }

  await intercept(page, 0, 'IDLE');
  await page.goto('/?phase=IDLE&effects=0');
  await page.waitForTimeout(500);
  await expect(page.getByTestId('cinema-seat')).toHaveCount(50);
  await expect(page.getByTestId('cinema-nameplate')).toHaveCount(0);
  const blankScreen = await page.getByTestId('cinema-screen-waiting').evaluate((node) => {
    const surface = node.closest('[data-testid="cinema-screen-surface"]')!;
    const style = getComputedStyle(node);
    return {
      background: style.backgroundColor,
      image: style.backgroundImage,
      before: getComputedStyle(node, '::before').content,
      after: getComputedStyle(node, '::after').content,
      surface: getComputedStyle(surface).backgroundColor,
    };
  });
  expect(blankScreen).toEqual({ background: 'rgb(0, 0, 0)', image: 'none', before: 'none', after: 'none', surface: 'rgb(0, 0, 0)' });
  await page.screenshot({ path: `${evidenceDirectory}\\state-idle-0.png` });

  await intercept(page, 20, 'PLAYING');
  await page.goto('/?phase=PLAYING&effects=0');
  await page.waitForTimeout(500);
  await expect(page.getByTestId('cinema-seat')).toHaveCount(50);
  await expect(page.getByTestId('cinema-nameplate')).toHaveCount(20);
  await page.screenshot({ path: `${evidenceDirectory}\\state-playing-20.png` });

  await openPhase(page, 'PLAYING');
  await page.goto('/?phase=PLAYING&effects=0&hud=1');
  await page.waitForTimeout(500);
  await page.evaluate(() => {
    const hud = document.createElement('div');
    hud.dataset.testid = 'mock-tiktok-hud';
    Object.assign(hud.style, {
      position: 'fixed', inset: '0 auto 0 0', width: '657px', height: '1806px', top: '114px', zIndex: '100000',
      pointerEvents: 'none', background: 'linear-gradient(90deg, transparent 0 24px, rgba(0,0,0,.38) 24px 100%)',
    });
    hud.innerHTML = '<div style="position:absolute;left:29px;top:1293px;width:628px;height:399px;border-radius:12px;background:rgba(0,0,0,.3);border:1px solid rgba(255,255,255,.24)"></div>';
    document.body.append(hud);
  });
  await page.screenshot({ path: `${evidenceDirectory}\\state-playing-50-hud-1.png` });
  await page.locator('[data-testid="mock-tiktok-hud"]').evaluate((node) => node.remove());
});

test('keeps the overlay responsive at the 50-seat render load', async ({ page }) => {
  await page.setViewportSize({ width: 1080, height: 1920 });
  await openPhase(page, 'PLAYING');
  await page.getByTestId('cinema-screen-video').evaluate(async (video: HTMLVideoElement) => {
    await video.play().catch(() => undefined);
    if (video.readyState < 2) await new Promise<void>((resolve) => video.addEventListener('loadeddata', () => resolve(), { once: true }));
  });
  await page.evaluate(() => Promise.all([...document.images].map((image) => image.decode().catch(() => undefined))));
  await page.waitForTimeout(1_500);
  const frames = await page.evaluate(() => new Promise<number[]>((resolve) => {
    const times: number[] = [];
    let remaining = 240;
    const tick = (time: number) => {
      times.push(time);
      remaining -= 1;
      if (remaining <= 0) resolve(times);
      else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }));
  const deltas = frames.slice(1).map((time, index) => time - frames[index]!);
  const sorted = [...deltas].sort((a, b) => a - b);
  const averageFps = (frames.length - 1) / ((frames.at(-1)! - frames[0]!) / 1_000);
  const p95FrameMs = sorted[Math.ceil(sorted.length * .95) - 1]!;
  console.log(`Seated50 render: ${averageFps.toFixed(2)} FPS avg; p95 ${p95FrameMs.toFixed(2)} ms; ${deltas.length} RAF intervals.`);
  expect(averageFps, `average ${averageFps.toFixed(2)} FPS`).toBeGreaterThanOrEqual(60);
  expect(p95FrameMs, `p95 ${p95FrameMs.toFixed(2)} ms`).toBeLessThan(16);
});

test('hides fallback frame and wall sconces when A01 supplies the curtain background', async ({ page }) => {
  await page.setViewportSize({ width: 1080, height: 1920 });
  await intercept(page, 0, 'IDLE', { 'cinema.curtain': '/themes/ffa/assets/a01-background.png' });
  await page.goto('/?phase=IDLE&effects=0');
  await expect(page.getByTestId('cinema-screen-frame')).toHaveCount(0);
  await expect(page.getByTestId('cinema-wall-sconces')).toHaveCount(0);
});

test('hides fallback frame and wall sconces when the A01 master-hall background is installed', async ({ page }) => {
  await page.setViewportSize({ width: 1080, height: 1920 });
  await intercept(page, 0, 'IDLE', {}, { 'arena.background': '/themes/ffa/assets/master-hall.png' });
  await page.goto('/?phase=IDLE&effects=0');
  await expect(page.getByTestId('cinema-screen-frame')).toHaveCount(0);
  await expect(page.getByTestId('cinema-wall-sconces')).toHaveCount(0);
});
