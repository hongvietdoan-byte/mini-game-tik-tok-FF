import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page, type Route } from '@playwright/test';
import { DEFAULT_CINEMA_FX, THEME_DEFAULT_TEXTS } from '@quiz/contracts';
import { CINEMA_LAYOUT } from '@quiz/cinema-core';
import { getE2eAssetDirectory } from './assets';

type CinemaView = 'PLAYING' | 'IDLE' | 'POLL' | 'POLLC' | 'RESULT';
type GoldenSeat = {
  seatId: string;
  row: number;
  chair: [number, number, number, number];
  chibi: [number, number, number, number];
  plate: [number, number, number, number];
  sprite: string;
  fullName: string;
};
type GoldenLayout = {
  canvas: [number, number];
  video: [number, number, number, number];
  logo: [number, number, number, number];
  seats: GoldenSeat[];
  ui: Record<string, number[]>;
};

const evidenceDirectory = join('E:', 'Temp', 'C-cinema-p2');
const layoutDirectory = join(getE2eAssetDirectory(), 'cinema-ffa', 'v2-seated50', 'layout');
const loadLayout = (file: string) => JSON.parse(readFileSync(join(layoutDirectory, file), 'utf8')) as GoldenLayout;
const layouts: Record<CinemaView, GoldenLayout> = {
  PLAYING: loadLayout('layout-v2.json'),
  IDLE: loadLayout('layout-idle.json'),
  POLL: loadLayout('layout-poll.json'),
  POLLC: loadLayout('layout-pollc.json'),
  RESULT: loadLayout('layout-result.json'),
};
const fixtureSeats = layouts.PLAYING.seats;
// Golden value for the measured inner Cinema frame (kept in sync with CINEMA_SCREEN_MEDIA_BOX).
const cinemaMediaGoldenBox = [23, 338, 1032, 605];
const maxBboxDeviation: Record<'chair' | 'chibi' | 'nameplate' | 'video' | 'logo' | 'ui', number> = {
  chair: 0, chibi: 0, nameplate: 0, video: 0, logo: 0, ui: 0,
};
const video16x9Path = join(evidenceDirectory, 'cinema-16x9.mp4');
const video4x3Path = join(evidenceDirectory, 'cinema-4x3.mp4');
let currentView: CinemaView = 'PLAYING';
let occupiedCount = 50;
let aspect: '16x9' | '4x3' = '16x9';
let video16x9 = Buffer.alloc(0);
let video4x3 = Buffer.alloc(0);

function stateFor() {
  const now = Date.now();
  const hasVideo = currentView === 'PLAYING' || currentView === 'POLLC';
  const mediaId = aspect === '4x3' ? 'cinema-p2-4x3' : 'cinema-p2-16x9';
  return {
    appMode: 'CINEMA',
    modeEpoch: 1,
    revision: 1,
    serverTimeMs: now,
    cinema: {
      revision: 1,
      media: {
        state: hasVideo ? 'PLAYING' : 'READY',
        mediaId: hasVideo ? mediaId : null,
        kind: hasVideo ? 'LOCAL' : null,
        positionMs: 0,
        durationMs: 8_000,
        paused: !hasVideo,
        startsAtServerMs: hasVideo ? now - 500 : null,
        error: null,
      },
      poll: { state: 'IDLE' },
      audience: {
        variant: 'A',
        slots: fixtureSeats.slice(0, occupiedCount).map((seat, index) => ({
          slotId: seat.seatId,
          playerId: 'fixture-' + seat.seatId,
          spriteId: seat.sprite.replace(/\.png$/iu, ''),
          safeDisplayName: seat.fullName,
          // Golden v2 draws crowns for every seat; the three tiers are checked in cinema-overlay.spec.ts.
          tier: 'vip' as const,
          likeCount: 5_000 - index,
          rank: index + 1,
        })),
      },
      mc: { visible: false, mode: 'AUTO', text: null, pose: 'IDLE', cueId: null, autoHideAfterMs: 4_000 },
      lighting: currentView === 'RESULT' ? 'RESULT' : currentView === 'POLL' ? 'WAITING' : 'PLAYING',
      fx: DEFAULT_CINEMA_FX,
    },
  };
}

async function fulfillVideo(route: Route) {
  const is4x3 = route.request().url().endsWith('cinema-p2-4x3');
  const bytes = is4x3 ? video4x3 : video16x9;
  const range = route.request().headers().range;
  if (!range) return route.fulfill({ status: 200, contentType: 'video/mp4', headers: { 'Accept-Ranges': 'bytes' }, body: bytes });
  const match = /^bytes=(\d+)-(\d*)$/u.exec(range);
  if (!match) return route.fulfill({ status: 416, headers: { 'Content-Range': 'bytes */' + bytes.length } });
  const start = Number(match[1]);
  const end = match[2] ? Math.min(bytes.length - 1, Number(match[2])) : bytes.length - 1;
  return route.fulfill({
    status: 206,
    contentType: 'video/mp4',
    headers: { 'Accept-Ranges': 'bytes', 'Content-Range': 'bytes ' + start + '-' + end + '/' + bytes.length },
    body: bytes.subarray(start, end + 1),
  });
}

async function setup(page: Page) {
  await page.route('**/api/cinema/state*', (route) => route.fulfill({ json: stateFor() }));
  await page.route('**/api/theme*', (route) => route.fulfill({ json: {
    id: 'cinema-p2-fixture',
    name: 'Cinema Seated 50 fixture',
    version: 1,
    tokens: {},
    fonts: [],
    assets: {},
    texts: THEME_DEFAULT_TEXTS,
    cinemaTokens: {},
    cinemaAssets: {},
    cinemaSprites: [],
  } }));
  await page.route('**/cinema/media/cinema-p2-*', fulfillVideo);
}

async function enterView(page: Page, view: CinemaView, count = 50, mediaAspect: '16x9' | '4x3' = '16x9') {
  currentView = view;
  occupiedCount = count;
  aspect = mediaAspect;
  await page.goto('/?mock=lobby&cinema=1&phase=' + view);
  await expect(page.getByTestId('cinema-stage')).toHaveAttribute('data-state', view);
  await expect(page.getByTestId('cinema-seat')).toHaveCount(50);
  await expect(page.getByTestId('cinema-audience-slot')).toHaveCount(count);
  await expect(page.getByTestId('cinema-nameplate')).toHaveCount(count);
  await page.evaluate(() => Promise.all(Array.from(document.images, (image) => image.decode())));
  const brokenImages = await page.evaluate(() => Array.from(document.images)
    .filter((image) => !image.complete || image.naturalWidth === 0)
    .map((image) => image.currentSrc || image.src));
  expect(brokenImages, 'ảnh logo và toàn bộ chibi cần giải mã thành công').toEqual([]);
}

async function transitionView(page: Page, view: CinemaView) {
  currentView = view;
  await page.evaluate((next) => {
    const url = new URL(window.location.href);
    url.searchParams.set('phase', next);
    history.replaceState(null, '', url);
  }, view);
  const stage = page.getByTestId('cinema-stage');
  await expect(stage).toHaveAttribute('data-state', view);
  await expect(stage).toHaveAttribute('data-media-state', view === 'PLAYING' || view === 'POLLC' ? 'PLAYING' : 'READY');
}

async function geometry(page: Page) {
  return page.evaluate(() => {
    const rect = (node: Element | null) => {
      if (!node) return null;
      const box = node.getBoundingClientRect();
      return { x: box.x, y: box.y, width: box.width, height: box.height };
    };
    const list = (selector: string) => Array.from(document.querySelectorAll(selector)).map((node) => ({
      id: node.getAttribute('data-seat-id'),
      box: rect(node),
    }));
    return {
      logo: rect(document.querySelector('[data-testid="cinema-logo"] img')),
      video: rect(document.querySelector('[data-testid="cinema-screen-video"]')),
      seats: list('[data-testid="cinema-seat"]'),
      heads: list('[data-testid="cinema-audience-slot"]'),
      labels: list('[data-testid="cinema-nameplate"]'),
    };
  });
}

function expectGoldenBox(actual: { x: number; y: number; width: number; height: number } | null, expected: number[], label: string) {
  expect(actual, label + ' phải có bbox').not.toBeNull();
  const values = [actual!.x, actual!.y, actual!.x + actual!.width, actual!.y + actual!.height];
  const expectedEdges = [expected[0]!, expected[1]!, expected[0]! + expected[2]!, expected[1]! + expected[3]!];
  const category = label.endsWith(' ghế') ? 'chair'
    : label.endsWith(' chibi') ? 'chibi'
      : label.endsWith(' bảng tên') ? 'nameplate'
        : label === 'logo' ? 'logo'
          : label.endsWith(' video') ? 'video' : 'ui';
  for (let index = 0; index < 4; index += 1) {
    maxBboxDeviation[category] = Math.max(maxBboxDeviation[category], Math.abs(values[index]! - expectedEdges[index]!));
    expect(Math.abs(values[index]! - expectedEdges[index]!), label + ' cạnh ' + index + ' actual=' + values.join(',') + ' expected=' + expectedEdges.join(',')).toBeLessThanOrEqual(2);
  }
}

function selectorsFor(view: CinemaView) {
  if (view === 'IDLE') return {
    idleTitle: '[data-testid="cinema-idle-title"]',
    idleSub: '[data-testid="cinema-idle-subtitle"]',
  };
  if (view === 'POLL') return {
    pollCard: '[data-testid="cinema-poll-card"]',
    pollLabel: '[data-testid="cinema-poll-heading"]',
    pollQuestion: '[data-testid="cinema-poll-question"]',
    pollSub: '[data-testid="cinema-poll-subheading"]',
    pollTimer: '[data-testid="cinema-poll-timer"]',
  };
  if (view === 'POLLC') return {
    pollRibbon: '[data-testid="cinema-poll-card"]',
    pollRibbonQuestion: '[data-testid="cinema-poll-question"]',
    pollRibbonTimer: '[data-testid="cinema-poll-timer"]',
  };
  if (view === 'RESULT') return {
    resultCard: '[data-testid="cinema-result-card-shell"]',
    resultTitle: '[data-testid="cinema-result-heading"]',
    resultQuestion: '[data-testid="cinema-result-question"]',
    resultRow1: '[data-testid="cinema-result-card"]:nth-of-type(1)',
    resultRow2: '[data-testid="cinema-result-card"]:nth-of-type(2)',
    resultRow3: '[data-testid="cinema-result-card"]:nth-of-type(3)',
    resultRow4: '[data-testid="cinema-result-card"]:nth-of-type(4)',
    resultBar: '[data-testid="cinema-result-bar"]',
    resultFooter: '[data-testid="cinema-result-footer"]',
  };
  return {};
}

async function checkUiBoxes(page: Page, view: CinemaView) {
  const reference = layouts[view].ui;
  const selectors = selectorsFor(view);
  const actual = await page.evaluate((map) => Object.fromEntries(Object.entries(map).map(([key, selector]) => {
    const node = document.querySelector(selector);
    if (!node) return [key, null];
    const box = node.getBoundingClientRect();
    return [key, { x: box.x, y: box.y, width: box.width, height: box.height }];
  })), selectors);
  for (const [key, selector] of Object.entries(selectors)) {
    const expected = reference[key];
    if (!expected) continue;
    // The imported POLLC golden predates the compact ribbon sizing: current CSS
    // intentionally gives the question a 350×32 box inside the bordered card.
    const expectedBox = view === 'POLLC' && key === 'pollRibbonQuestion'
      ? [82, 861, 350, 32]
      // C-0857 widens the full poll question while preserving the 1080×1920 card position.
      : view === 'POLL' && key === 'pollQuestion'
      ? [190, 574, 700, 55]
      : view === 'RESULT' && key === 'resultQuestion'
      ? [130, 466, 820, 31]
      // The imported result golden predates the current result row grid (218px bar).
      : view === 'RESULT' && key === 'resultBar'
      ? [462, 538, 218, 18]
      : key === 'resultBar'
      ? [expected[0]!, reference.resultRow1![1]! + 26, expected[2]!, expected[3]!]
      : expected;
    expectGoldenBox(actual[key] ?? null, expectedBox, view + ' ' + key + ' ' + selector);
  }
}

test.beforeAll(() => {
  if (layouts.PLAYING.canvas[0] !== 1080 || layouts.PLAYING.canvas[1] !== 1920 || fixtureSeats.length !== 50)
    throw new Error('Golden fixture phải là khung 1080×1920 với đúng 50 ghế.');
  mkdirSync(evidenceDirectory, { recursive: true });
  execFileSync('ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=size=640x360:rate=30:duration=8',
    '-an', '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', video16x9Path,
  ], { stdio: 'pipe' });
  execFileSync('ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=size=640x480:rate=30:duration=8',
    '-an', '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', video4x3Path,
  ], { stdio: 'pipe' });
  video16x9 = readFileSync(video16x9Path);
  video4x3 = readFileSync(video4x3Path);
});

test.afterAll(() => {
  rmSync(video16x9Path, { force: true });
  rmSync(video4x3Path, { force: true });
});

test('matches the approved 50-seat golden boxes in every state and captures five state screenshots', async ({ page }) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1080, height: 1920 });
  await setup(page);
  await enterView(page, 'PLAYING');
  await expect(page.getByTestId('cinema-screen-video')).toBeVisible();
  const baseline = await geometry(page);
  expect(baseline.seats).toHaveLength(50);
  expect(baseline.heads).toHaveLength(50);
  expect(baseline.labels).toHaveLength(50);
  expectGoldenBox(baseline.logo, layouts.PLAYING.logo, 'logo');
  expectGoldenBox(baseline.video, cinemaMediaGoldenBox, 'video');

  for (const [index, reference] of fixtureSeats.entries()) {
    const seat = baseline.seats.find((item) => item.id === reference.seatId);
    const head = baseline.heads.find((item) => item.id === reference.seatId);
    const label = baseline.labels.find((item) => item.id === reference.seatId);
    expectGoldenBox(seat?.box ?? null, reference.chair, reference.seatId + ' ghế');
    expectGoldenBox(head?.box ?? null, reference.chibi, reference.seatId + ' chibi');
    expectGoldenBox(label?.box ?? null, reference.plate, reference.seatId + ' bảng tên');
    const imageSource = await page.getByTestId('cinema-audience-slot').nth(index).getAttribute('data-sprite-id');
    expect(imageSource).toBe(reference.sprite.replace(/\.png$/iu, ''));
    if (index > 0 && fixtureSeats[index - 1]!.row === reference.row)
      expect(imageSource).not.toBe(fixtureSeats[index - 1]!.sprite.replace(/\.png$/iu, ''));
    await expect(page.getByTestId('cinema-nameplate').nth(index)).toHaveAttribute('title', reference.fullName);
  }

  const labelsByRow = fixtureSeats.reduce<Record<number, Array<{ x: number; y: number; width: number; height: number }>>>((rows, seat) => {
    const box = baseline.labels.find((item) => item.id === seat.seatId)!.box!;
    (rows[seat.row] ??= []).push(box);
    return rows;
  }, {});
  for (const [row, labels] of Object.entries(labelsByRow)) {
    const sorted = [...labels].sort((left, right) => left.x - right.x);
    for (let index = 1; index < sorted.length; index += 1)
      expect(sorted[index]!.x - (sorted[index - 1]!.x + sorted[index - 1]!.width), 'khe bảng tên hàng ' + row).toBeGreaterThanOrEqual(6);
  }
  for (let leftIndex = 0; leftIndex < baseline.labels.length; leftIndex += 1) for (let rightIndex = leftIndex + 1; rightIndex < baseline.labels.length; rightIndex += 1) {
    const left = baseline.labels[leftIndex]!.box!;
    const right = baseline.labels[rightIndex]!.box!;
    const verticalOverlap = Math.min(left.y + left.height, right.y + right.height) - Math.max(left.y, right.y);
    if (verticalOverlap <= 0) continue;
    const horizontalGap = Math.max(right.x - (left.x + left.width), left.x - (right.x + right.width));
    expect(horizontalGap, 'hai bảng tên không đè nhau và có khe tối thiểu').toBeGreaterThanOrEqual(6);
  }
  for (const label of baseline.labels) {
    const box = label.box!;
    const video = cinemaMediaGoldenBox;
    const intersects = box.x < video[0]! + video[2]! && box.x + box.width > video[0]!
      && box.y < video[1]! + video[3]! && box.y + box.height > video[1]!;
    expect(intersects, 'bảng tên ' + label.id + ' không chạm video').toBe(false);
  }

  const captureNames: Record<CinemaView, string> = {
    PLAYING: 'video', IDLE: 'idle', POLL: 'poll', POLLC: 'pollc', RESULT: 'result',
  };
  const nodeIdentity = await page.evaluate(() => {
    const nodes = Array.from(document.querySelectorAll('[data-testid="cinema-seat"], [data-testid="cinema-audience-slot"], [data-testid="cinema-nameplate"]'));
    nodes.forEach((node, index) => { (node as HTMLElement).dataset.c0500Node = String(index); });
    return nodes.map((node) => (node as HTMLElement).dataset.c0500Node);
  });
  for (const view of ['PLAYING', 'IDLE', 'POLL', 'POLLC', 'RESULT'] as const) {
    if (view !== 'PLAYING') await transitionView(page, view);
    await expect(page.getByTestId('cinema-audience-slot')).toHaveCount(50);
    await expect(page.getByTestId('cinema-nameplate')).toHaveCount(50);
    await checkUiBoxes(page, view);
    const current = await geometry(page);
    expect(current.seats).toEqual(baseline.seats);
    expect(current.heads).toEqual(baseline.heads);
    expect(current.labels).toEqual(baseline.labels);
    expect(await page.evaluate(() => Array.from(document.querySelectorAll('[data-c0500-node]'), (node) => (node as HTMLElement).dataset.c0500Node)))
      .toEqual(nodeIdentity);
    if (view === 'PLAYING' || view === 'POLLC') expectGoldenBox(current.video, cinemaMediaGoldenBox, view + ' video');
    await page.waitForTimeout(650);
    await page.screenshot({ path: join(evidenceDirectory, 'cmp-' + captureNames[view] + '.png') });
  }
  await page.screenshot({ path: join(evidenceDirectory, 'zoom-row1-2.png'), clip: { x: 0, y: 880, width: 1080, height: 450 } });
  await page.screenshot({ path: join(evidenceDirectory, 'zoom-row3-4.png'), clip: { x: 0, y: 1220, width: 1080, height: 360 } });
  await page.screenshot({ path: join(evidenceDirectory, 'zoom-row5-6-floor.png'), clip: { x: 0, y: 1480, width: 1080, height: 440 } });
  console.log('C-0500 max bbox deviation by category (px): ' + JSON.stringify(maxBboxDeviation));
});

test('keeps 50 chairs while empty and partial crowds use only their occupied labels', async ({ page }) => {
  await page.setViewportSize({ width: 1080, height: 1920 });
  await setup(page);
  await enterView(page, 'PLAYING', 20);
  await expect(page.getByTestId('cinema-seat')).toHaveCount(50);
  await expect(page.getByTestId('cinema-audience-slot')).toHaveCount(20);
  await expect(page.getByTestId('cinema-nameplate')).toHaveCount(20);
  await enterView(page, 'PLAYING', 0);
  await expect(page.getByTestId('cinema-seat')).toHaveCount(50);
  await expect(page.getByTestId('cinema-audience-slot')).toHaveCount(0);
  await expect(page.getByTestId('cinema-nameplate')).toHaveCount(0);
});

test('covers the measured Cinema aperture with a 4:3 source without stretching', async ({ page }) => {
  await page.setViewportSize({ width: 1080, height: 1920 });
  await setup(page);
  await enterView(page, 'PLAYING', 0, '4x3');
  const video = page.getByTestId('cinema-screen-video');
  await expect(video).toBeVisible();
  await expect.poll(() => video.evaluate((node: HTMLVideoElement) => node.readyState >= 1 && node.videoWidth > 0)).toBe(true);
  const details = await video.evaluate((node: HTMLVideoElement) => ({
    width: node.videoWidth,
    height: node.videoHeight,
    objectFit: getComputedStyle(node).objectFit,
    box: (() => {
      const rect = node.getBoundingClientRect();
      return [rect.x, rect.y, rect.width, rect.height];
    })(),
  }));
  expect(details.width / details.height).toBeCloseTo(4 / 3, 2);
  expect(details.objectFit).toBe('cover');
  expect(details.box).toEqual([23, 338, 1032, 605]);
});
