import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { chromium, expect, test, type Browser, type Locator, type Page, type Route } from '@playwright/test';
import { DEFAULT_CINEMA_FX, THEME_DEFAULT_TEXTS, type CinemaHypeState, type CinemaPoll } from '@quiz/contracts';
import { CINEMA_SLOT_PRIORITY, GLINT_ANCHORS } from '@quiz/cinema-core';
import { cinemaAudienceLayout, type CinemaAudienceSlot } from '../../apps/overlay/src/cinema/cinemaAudience';
import { cinemaHypeStickGeometry } from '../../apps/overlay/src/cinema/cinemaHypeStickGeometry';
import { getE2eAssetDirectory, getE2eTempDirectory } from './assets';

const mediaPath = `${getE2eTempDirectory()}\\cinema-overlay-p1.mp4`;
const longFxMediaPath = `${getE2eTempDirectory()}\\cinema-overlay-fx-70s.mp4`;
const bright16x9Media = readFileSync(new URL('./fixtures/cinema-bright-16x9.mp4', import.meta.url));
const bright4x3Media = readFileSync(new URL('./fixtures/cinema-bright-4x3.mp4', import.meta.url));
const cinemaGoldenLayout = JSON.parse(readFileSync(new URL('./fixtures/cinema-layout-v2.json', import.meta.url), 'utf8')) as {
  seats: Array<{ seatId: string; row: number; name: string; plate: [number, number, number, number] }>;
};
const cinemaTier3Layout = JSON.parse(readFileSync(new URL('./fixtures/cinema-layout-tier3.json', import.meta.url), 'utf8')) as typeof cinemaGoldenLayout;
const cinemaStateLayouts = JSON.parse(readFileSync(new URL('./fixtures/cinema-state-layouts.json', import.meta.url), 'utf8')) as {
  idle: { idleTitle: [number, number, number, number, number]; idleSub: [number, number, number, number, number] };
};
const cinemaMcLayout = JSON.parse(readFileSync(new URL('./fixtures/cinema-layout-mc-a.json', import.meta.url), 'utf8')) as {
  mc: { box: [number, number, number, number] };
  text: { default: [number, number, number, number]; POLLC: [number, number, number, number]; fontSize: number; maxLines: number };
  cardsWhenMc: Record<'RESULT' | 'POLL' | 'POLLC', { from: [number, number, number, number]; to: [number, number, number, number]; scale: number }>;
};
type Mode = 'PLAYING' | 'WAITING' | 'RESULT' | 'ENDED' | 'ERROR' | 'MISSING';
let currentMode: Mode = 'WAITING';
let audienceCount = 50;
let activeFx = DEFAULT_CINEMA_FX;
let activeCinemaMc: { visible: boolean; text: string | null } = { visible: false, text: null };
let activeCinemaTheme: 'default' | 'winterlands' = 'default';
let activeCinemaPoll: CinemaPoll = { state: 'IDLE' };
let activeCinemaBackgroundMediaId: string | null = null;
let activeCinemaHype: CinemaHypeState = { enabled: false, energy: 0, partyUntilMs: null, actions: [] };
let activeCinemaHypeSeatSwap = false;
let activeAudienceSpriteIds: Record<string, string> = {};
let activeModeRevision = 1;
let useLocalCinemaMcAssetsForScreenshots = false;
const cinemaMcFixture = (hair: string, jacket: string, detail: string) => `
<svg xmlns="http://www.w3.org/2000/svg" width="273" height="640" viewBox="0 0 273 640">
  <path fill="${hair}" d="M43 119C34 39 84 4 137 4s103 35 94 115l-7 74H50Z" />
  <ellipse cx="137" cy="112" rx="66" ry="83" fill="#f3c6aa" />
  <path fill="${hair}" d="M70 70c26-45 110-50 136 0l-10 49-23-30-29 13-31-13-36 28Z" />
  <circle cx="113" cy="111" r="6" fill="#34221e" /><circle cx="161" cy="111" r="6" fill="#34221e" />
  <path d="M124 147q13 10 26 0" fill="none" stroke="#9f4f4b" stroke-width="4" />
  <path fill="${jacket}" d="m92 195 45-15 44 15 34 30-29 37-13-16-1 131H99l-2-131-15 16-30-37Z" />
  <path d="m179 205 39 19 22-29 11 8-22 54-49-18m-84-34-33 29-21 61 14 6 39-54 9-13" fill="none" stroke="${jacket}" stroke-width="25" stroke-linecap="round" stroke-linejoin="round" />
  <path d="m234 196 11-18 5 19 15-12-6 19 16 2-17 8m-220 29-7 20 18-8-2 19 15-13" fill="none" stroke="${detail}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" />
  <path fill="#f5f1e9" d="M107 198h61l10 81h-80Z" />
  <path fill="${jacket}" d="m102 374-5 141 38 5 3-131 6 131 38-5-5-141Z" />
  <path fill="#fff" d="m100 602 33 3-1 30H78v-9Zm41 3 33-3 22 24v9h-53Z" />
</svg>`;
const defaultMcFixture = cinemaMcFixture('#321c29', '#f3c42f', '#fff5df');
const alternateMcFrameFixture = cinemaMcFixture('#261a38', '#51c1dc', '#f0e8ff');
const winterlandsMcFixture = cinemaMcFixture('#382630', '#f1c735', '#9cc7e8');
let media = Buffer.alloc(0);
let mediaDurationMs = 10_000;
let longFxMedia = Buffer.alloc(0);
let playbackStartedAtServerMs: number | null = null;

function resultPollFixture(labels: string[], votes: number[]): Extract<CinemaPoll, { state: 'RESULT' }> {
  const validVotes = votes.reduce((sum, count) => sum + count, 0);
  return {
    state: 'RESULT', questionId: 'p6-result', title: 'Kết quả bình chọn',
    options: labels.map((label, index) => ({
      index, label, votes: votes[index] ?? 0,
      percent: validVotes ? Math.round(((votes[index] ?? 0) / validVotes) * 100) : 0,
    })),
    validVotes, otherCount: 0, otherPercent: 0, closedAtMs: Date.now(),
  };
}

function openPollFixture(
  display: 'FULL' | 'COMPACT',
  labels = ['Đỏ', 'Vàng', 'Xanh', 'Tím'],
  counts = [12, 8, 4, 1],
  otherCount = 3,
): Extract<CinemaPoll, { state: 'OPEN' }> {
  const options = labels.map((label, index) => ({ index, label }));
  const validVotes = counts.reduce((sum, count) => sum + count, 0);
  const totalVotes = validVotes + otherCount;
  return {
    state: 'OPEN', questionId: 'p6-open', title: 'Màu bạn chọn?', subtitle: 'Bình chọn đang mở',
    options, openedAtMs: Date.now(), closesAtMs: Date.now() + 90_000, display,
    tally: {
      options: options.map((option, index) => ({
        index: option.index, votes: counts[index] ?? 0,
        percent: validVotes ? Math.round(((counts[index] ?? 0) / validVotes) * 100) : 0,
      })),
      validVotes, otherCount, otherPercent: totalVotes ? Math.round((otherCount / totalVotes) * 100) : 0,
    },
  };
}

function resultForC0896Poll(
  openPoll: Extract<CinemaPoll, { state: 'OPEN' }>,
  votes = [12, 8, 4, 1],
  otherCount = 0,
) {
  const result = resultPollFixture(openPoll.options.map((option) => option.label), votes);
  return {
    ...result,
    questionId: openPoll.questionId,
    title: openPoll.title,
    otherCount,
    otherPercent: result.validVotes + otherCount > 0
      ? Math.round(otherCount / (result.validVotes + otherCount) * 100)
      : 0,
    closedAtMs: Date.now(),
  } satisfies Extract<CinemaPoll, { state: 'RESULT' }>;
}

function setCurrentMode(mode: Mode) {
  currentMode = mode;
  activeModeRevision += 1;
  playbackStartedAtServerMs = mode === 'PLAYING' || mode === 'MISSING' ? Date.now() - 500 : null;
}

function stateFor(
  mode: Mode,
  tier3Sample = false,
  audienceThreshold: number | null = 100,
  drive?: { mediaId: string; revision: number },
) {
  const now = Date.now();
  const revision = drive?.revision ?? activeModeRevision;
  const isPlaying = mode === 'PLAYING' || mode === 'MISSING';
  const mediaState = isPlaying ? 'PLAYING' : mode === 'ENDED' ? 'ENDED' : mode === 'ERROR' ? 'ERROR' : 'READY';
  return {
    appMode: 'CINEMA', modeEpoch: 1, revision, modeSwitchDisabledReason: null, serverTimeMs: now,
    cinema: {
      revision,
      media: {
        state: mediaState,
        mediaId: isPlaying || mode === 'ERROR' ? drive?.mediaId ?? 'cinema-p1-test' : null,
        kind: isPlaying || mode === 'ERROR' ? drive ? 'DRIVE' : 'LOCAL' : null,
        positionMs: 0, durationMs: mediaDurationMs, paused: !isPlaying,
        startsAtServerMs: isPlaying ? playbackStartedAtServerMs : null, error: mode === 'ERROR' ? 'Video bị thiếu.' : null,
      },
      background: { mediaId: activeCinemaBackgroundMediaId },
      poll: activeCinemaPoll,
      audience: { variant: 'A', slots: cinemaGoldenLayout.seats.slice(0, audienceCount).map((goldenSeat, index) => {
        const seatIndex = CINEMA_SLOT_PRIORITY.A[index % 50]!;
        const playerIndex = activeCinemaHypeSeatSwap && seatIndex < 2 ? 1 - seatIndex : seatIndex;
        const vip = goldenSeat.row === 4 || goldenSeat.row === 5;
        const top = ['R4-04', 'R4-05', 'R5-04'].includes(goldenSeat.seatId);
        return {
          slotId: goldenSeat.seatId, playerId: `opaque-${playerIndex + 1}`,
          spriteId: activeAudienceSpriteIds[`opaque-${playerIndex + 1}`] ?? '', safeDisplayName: tier3Sample && goldenSeat.seatId === 'R3-01' ? 'QuanSniper'
            : tier3Sample && goldenSeat.seatId === 'R3-06' ? 'DungRong' : goldenSeat.name,
          likeCount: 500 - index, rank: index + 1,
          tier: !vip ? 'audience' : top ? 'top' : 'vip',
        };
      }) },
      mc: activeCinemaMc,
      hype: activeCinemaHype,
      lighting: mode === 'PLAYING' || mode === 'MISSING' ? 'PLAYING' : mode === 'RESULT' ? 'RESULT' : 'WAITING',
      fx: activeFx,
      ...(audienceThreshold === null ? {} : { likeRules: { audienceThreshold } }),
    },
  };
}

async function intercept(
  page: Page,
  tier3Sample = false,
  audienceThreshold: number | null = 100,
  drive?: { mediaId: () => string; revision: () => number },
  onCinemaState?: (state: ReturnType<typeof stateFor>) => void | Promise<void>,
) {
  let stateRequestCount = 0;
  await page.route('**/api/cinema/state*', async (route) => {
    stateRequestCount += 1;
    const state = stateFor(currentMode, tier3Sample, audienceThreshold,
      drive ? { mediaId: drive.mediaId(), revision: drive.revision() } : undefined);
    await onCinemaState?.(state);
    return route.fulfill({ json: state });
  });
  await page.route('**/assets/mc/kelly.png*', (route) => {
    if (useLocalCinemaMcAssetsForScreenshots) return route.fulfill({ path: join(getE2eAssetDirectory(), 'mc', 'kelly.png') });
    const frame = new URL(route.request().url()).searchParams.get('frame');
    return route.fulfill({ status: 200, contentType: 'image/svg+xml', body: frame === '2' ? alternateMcFrameFixture : defaultMcFixture });
  });
  await page.route('**/themes/winterlands/assets/V-nhan-vat/V04-mc-anh-tinh/kelly.png*', (route) => useLocalCinemaMcAssetsForScreenshots
    ? route.fulfill({ path: join(getE2eAssetDirectory(), 'review', 'theme-winterlands', 'gen-dot3', 'final', 'V-nhan-vat', 'V04-mc-anh-tinh', 'kelly.png') })
    : route.fulfill({ status: 200, contentType: 'image/svg+xml', body: winterlandsMcFixture }));
  await page.route('**/api/theme*', (route) => route.fulfill({ json: activeCinemaTheme === 'winterlands' ? {
    id: 'winterlands', name: 'Winterlands', version: 1, tokens: {}, fonts: [],
    assets: { 'mc.static': '/themes/winterlands/assets/V-nhan-vat/V04-mc-anh-tinh/kelly.png?v=1' }, texts: THEME_DEFAULT_TEXTS,
    cinemaTokens: {}, cinemaAssets: {}, cinemaSprites: [],
  } : {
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
  await page.route('**/cinema/media/cinema-bright-background', async (route) => {
    const source = bright16x9Media;
    const range = route.request().headers().range;
    if (!range) return route.fulfill({ status: 200, contentType: 'video/mp4', headers: { 'Accept-Ranges': 'bytes' }, body: source });
    const match = /^bytes=(\d*)-(\d*)$/u.exec(range);
    if (!match) return route.fulfill({ status: 416, headers: { 'Content-Range': `bytes */${source.length}` } });
    const start = match[1] ? Number(match[1]) : Math.max(0, source.length - Number(match[2]));
    const end = match[1] && match[2] ? Math.min(source.length - 1, Number(match[2])) : source.length - 1;
    return route.fulfill({ status: 206, contentType: 'video/mp4', headers: {
      'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${start}-${end}/${source.length}`,
    }, body: source.subarray(start, end + 1) });
  });
  return { stateRequestCount: () => stateRequestCount };
}

async function fulfillDriveRetryMedia(route: Route) {
  const range = route.request().headers().range;
  if (!range) return route.fulfill({ status: 200, contentType: 'video/mp4', headers: { 'Accept-Ranges': 'bytes' }, body: media });
  const match = /^bytes=(\d*)-(\d*)$/u.exec(range);
  if (!match) return route.fulfill({ status: 416, headers: { 'Content-Range': `bytes */${media.length}` } });
  const start = match[1] ? Number(match[1]) : Math.max(0, media.length - Number(match[2]));
  const end = match[1] && match[2] ? Math.min(media.length - 1, Number(match[2])) : media.length - 1;
  return route.fulfill({ status: 206, contentType: 'video/mp4', headers: {
    'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${start}-${end}/${media.length}`,
  }, body: media.subarray(start, end + 1) });
}

async function openDriveRetryPage(page: Page, abortEveryRequest = false, initialFailureCount = 1) {
  let mediaId = 'cinema-drive-retry-a';
  let revision = 10;
  let failuresRemaining = initialFailureCount;
  let streamRequests = 0;
  let playerErrors = 0;
  let expectedServerPositionMs = 0;
  await page.clock.install({ time: new Date('2026-12-07T00:00:00.000Z') });
  await page.addInitScript(() => {
    const originalLoad = HTMLMediaElement.prototype.load;
    const testWindow = window as Window & { __driveRetryLoadCalls?: number };
    testWindow.__driveRetryLoadCalls = 0;
    HTMLMediaElement.prototype.load = function load() {
      testWindow.__driveRetryLoadCalls = (testWindow.__driveRetryLoadCalls ?? 0) + 1;
      originalLoad.call(this);
    };
  });
  setCurrentMode('PLAYING');
  await intercept(page, false, 100, { mediaId: () => mediaId, revision: () => revision }, (state) => {
    if (state.cinema.media.state === 'PLAYING') {
      expectedServerPositionMs = state.cinema.media.positionMs
        + Math.max(0, state.serverTimeMs - (state.cinema.media.startsAtServerMs ?? state.serverTimeMs));
    }
  });
  await page.route('**/cinema/stream/*', async (route) => {
    streamRequests += 1;
    if (abortEveryRequest || failuresRemaining > 0) {
      if (!abortEveryRequest) failuresRemaining -= 1;
      await route.abort('failed');
      return;
    }
    await fulfillDriveRetryMedia(route);
  });
  await page.route('**/api/cinema/media/*/ready', (route) => route.fulfill({ status: 204, body: '' }));
  await page.route('**/api/cinema/media/*/player-error', async (route) => {
    playerErrors += 1;
    await route.fulfill({ status: 204, body: '' });
  });
  await page.goto('/?mock=lobby&cinema=1&phase=PLAYING');
  const video = page.getByTestId('cinema-drive-video');
  await expect(video).toBeVisible();
  await expect.poll(() => streamRequests, { timeout: 5_000 }).toBeGreaterThanOrEqual(2);
  return {
    video,
    get streamRequests() { return streamRequests; },
    get playerErrors() { return playerErrors; },
    get expectedServerPositionSeconds() { return expectedServerPositionMs / 1_000; },
    async loadCalls() {
      return page.evaluate(() => (window as Window & { __driveRetryLoadCalls?: number }).__driveRetryLoadCalls ?? 0);
    },
    failNextRequest() { failuresRemaining = Math.max(1, failuresRemaining); },
    async changeMedia() {
      mediaId = 'cinema-drive-retry-b';
      revision += 1;
    },
  };
}

async function markDriveRetryStable(page: Page, video: Locator) {
  await page.clock.fastForward(15_000);
  await video.evaluate((node: HTMLVideoElement) => {
    Object.defineProperty(node, 'paused', { configurable: true, get: () => false });
    node.dispatchEvent(new Event('timeupdate'));
  });
}

async function triggerDriveFailure(video: Locator) {
  await video.evaluate((node: HTMLVideoElement) => node.load());
}

async function routeCinemaReviewAssets(page: Page) {
  const root = join(getE2eAssetDirectory(), 'cinema-ffa', 'v2-seated50');
  const assets = [
    ['**/assets/cinema-ffa/v2-seated50/background/master-hall-fit-2160.png', join(root, 'background', 'master-hall-fit-2160.png')],
    ['**/assets/cinema-ffa/v2-seated50/background/light-frame-sweep-mask.png', resolve(process.cwd(), 'assets-local/cinema-ffa/v2-seated50/background/light-frame-sweep-mask.png')],
    ...['light-frame', 'light-top-left', 'light-top-right', 'light-floor'].map((name) => [
      `**/assets/cinema-ffa/v2-seated50/background/${name}.png`, join(root, 'background', `${name}.png`),
    ]),
    ['**/assets/cinema-ffa/v2-seated50/fx/silk-bottom-clean.png', join(root, 'fx', 'silk-bottom-clean.png')],
    ['**/assets/cinema-ffa/v2-seated50/fx/silk-bottom-sweep-mask.png', resolve(process.cwd(), 'assets-local/cinema-ffa/v2-seated50/fx/silk-bottom-sweep-mask.png')],
    ...['silk-bottom-light-left', 'silk-bottom-light-right'].map((name) => [
      `**/assets/cinema-ffa/v2-seated50/fx/${name}.png`, join(root, 'fx', `${name}.png`),
    ]),
  ] as const;
  for (const [url, path] of assets) {
    if (existsSync(path)) await page.route(url, (route) => route.fulfill({ path }));
  }
}

async function openMode(page: Page, mode: Mode) {
  activeCinemaMc = { visible: false, text: null };
  activeCinemaTheme = 'default';
  activeCinemaPoll = { state: 'IDLE' };
  activeCinemaBackgroundMediaId = null;
  activeCinemaHype = { enabled: false, energy: 0, partyUntilMs: null, actions: [] };
  activeCinemaHypeSeatSwap = false;
  setCurrentMode(mode);
  const phase = mode === 'WAITING' ? 'IDLE' : mode === 'RESULT' ? 'RESULT' : 'PLAYING';
  await page.goto(`/?mock=lobby&cinema=1&phase=${phase}`);
  if (mode === 'PLAYING') await expect(page.getByTestId('cinema-screen-video')).toBeVisible();
  else if (mode === 'RESULT') await expect(page.getByTestId('cinema-screen-result')).toBeVisible();
  else if (mode === 'ENDED') await expect(page.getByTestId('cinema-screen-ended')).toBeVisible();
  else if (mode === 'WAITING') await expect(page.getByTestId('cinema-screen-idle')).toBeVisible();
  else await expect(page.getByTestId('cinema-screen-waiting')).toBeVisible();
}

async function openC0896LocalPoll(
  page: Page,
  display: 'FULL' | 'COMPACT',
  options: { closesInMs: number; closeOnExpiry?: boolean },
) {
  const poll = {
    ...openPollFixture(display),
    closesAtMs: Date.now() + options.closesInMs,
  } satisfies Extract<CinemaPoll, { state: 'OPEN' }>;
  activeCinemaPoll = poll;
  activeCinemaMc = { visible: false, text: null };
  media = longFxMedia;
  mediaDurationMs = 70_000;
  setCurrentMode('PLAYING');
  await intercept(page);
  await page.unroute('**/api/cinema/state*');
  await page.route('**/api/cinema/state*', (route) => {
    if (options.closeOnExpiry && activeCinemaPoll.state === 'OPEN' && Date.now() >= poll.closesAtMs) {
      activeCinemaPoll = resultForC0896Poll(activeCinemaPoll);
    }
    return route.fulfill({ json: stateFor(currentMode) });
  });
  await page.goto('/?mock=lobby&cinema=1');
  const video = page.getByTestId('cinema-screen-video');
  await expect(video).toHaveCount(1);
  await expect(page.getByTestId('cinema-screen-poll')).toBeVisible();
  await waitVideoReady(video);
  await expect.poll(() => video.evaluate((node: HTMLVideoElement) => node.readyState)).toBeGreaterThanOrEqual(2);
  if (display === 'COMPACT') {
    await expect.poll(() => video.evaluate((node: HTMLVideoElement) => !node.paused && node.currentTime > 0)).toBe(true);
    await expect(video).toBeVisible();
  } else {
    await expect.poll(() => video.evaluate((node: HTMLVideoElement) => node.paused)).toBe(true);
    await expect(video).not.toBeVisible();
  }
  return {
    poll,
    video,
    serverStartAtMs: playbackStartedAtServerMs ?? Date.now(),
    closeManually(votes?: number[], otherCount?: number) {
      if (activeCinemaPoll.state !== 'OPEN') throw new Error('C-0896 poll đã đóng trước khi người kiểm thử đóng tay.');
      activeCinemaPoll = resultForC0896Poll(activeCinemaPoll, votes, otherCount);
    },
  };
}

async function captureC0896CompactScreenshots(page: Page, name: string, outputDirectory: string) {
  const fullPath = join(outputDirectory, `${name}-1080x1920.png`);
  const zoomPath = join(outputDirectory, `${name}-compact-x3.png`);
  const zoomSourcePath = join(outputDirectory, `${name}-compact-source.png`);
  await page.screenshot({ path: fullPath, animations: 'disabled' });
  const card = await page.getByTestId('cinema-poll-card').boundingBox();
  expect(card, `${name} compact poll card bounds`).not.toBeNull();
  await page.screenshot({ path: zoomSourcePath, clip: {
    x: Math.floor(card!.x), y: Math.floor(card!.y),
    width: Math.ceil(card!.width), height: Math.ceil(card!.height),
  }, animations: 'disabled' });
  execFileSync('ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-y', '-i', zoomSourcePath,
    '-vf', 'scale=iw*3:ih*3:flags=lanczos', zoomPath,
  ], { stdio: 'pipe' });
  rmSync(zoomSourcePath, { force: true });
  return { fullPath, zoomPath };
}

async function captureC0957HypeBar(page: Page, name: string, outputDirectory: string) {
  const sourcePath = join(outputDirectory, `c-0957-hype-${name}-source.png`);
  const zoomPath = join(outputDirectory, `c-0957-hype-${name}-2x.png`);
  const bounds = await page.getByTestId('cinema-hype-bar').boundingBox();
  expect(bounds, `${name} Hype bar bounds`).not.toBeNull();
  await page.screenshot({ path: sourcePath, clip: {
    x: Math.floor(bounds!.x), y: Math.floor(bounds!.y),
    width: Math.ceil(bounds!.width), height: Math.ceil(bounds!.height),
  }, animations: 'disabled' });
  execFileSync('ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-y', '-i', sourcePath,
    '-vf', 'scale=iw*2:ih*2:flags=lanczos', zoomPath,
  ], { stdio: 'pipe' });
  rmSync(sourcePath, { force: true });
  return { bounds, zoomPath };
}

async function openC0857RemotePlayer(page: Page, kind: 'DRIVE' | 'YOUTUBE') {
  let paused = false;
  let revision = 1;
  let startsAtServerMs = Date.now() - 2_500;
  const mediaId = `c-0857-${kind.toLowerCase()}`;
  activeCinemaPoll = { state: 'IDLE' };
  await intercept(page);
  await page.route('**/api/cinema/state*', (route) => {
    revision += 1;
    const base = stateFor('PLAYING', false, 100, { mediaId, revision });
    return route.fulfill({ json: {
      ...base,
      cinema: {
        ...base.cinema,
        revision,
        lighting: paused ? 'WAITING' : 'PLAYING',
        media: {
          ...base.cinema.media,
          state: paused ? 'PAUSED' : 'PLAYING',
          kind,
          mediaId,
          remoteId: kind === 'YOUTUBE' ? 'c0857-test-video' : null,
          positionMs: paused ? 2_500 : 0,
          durationMs: 10_000,
          startsAtServerMs: paused ? null : startsAtServerMs,
          paused,
        },
      },
    } });
  });
  if (kind === 'DRIVE') {
    await page.route(`**/cinema/stream/${mediaId}`, async (route) => {
      const range = route.request().headers().range;
      if (!range) return route.fulfill({ status: 200, contentType: 'video/mp4', headers: { 'Accept-Ranges': 'bytes' }, body: media });
      const match = /^bytes=(\d+)-(\d*)$/u.exec(range);
      if (!match) return route.fulfill({ status: 416, headers: { 'Content-Range': `bytes */${media.length}` } });
      const start = Number(match[1]);
      const end = match[2] ? Math.min(media.length - 1, Number(match[2])) : media.length - 1;
      return route.fulfill({ status: 206, contentType: 'video/mp4', headers: {
        'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${start}-${end}/${media.length}`,
      }, body: media.subarray(start, end + 1) });
    });
  } else {
    await page.route('https://www.youtube.com/iframe_api', (route) => route.fulfill({
      contentType: 'application/javascript',
      body: `(() => {
        let sequence = 0;
        window.__c0857YtState = { players: 0, time: 0, playing: false, muted: false, muteCalls: 0, unMuteCalls: 0, loadStarts: [] };
        window.YT = { Player: function(element, options) {
          const state = window.__c0857YtState;
          const id = ++sequence;
          state.players = id;
          let current = 0;
          let startedAt = Date.now();
          let playing = false;
          const playbackTimer = window.setInterval(() => {
            if (playing) state.time = current + (Date.now() - startedAt) / 1000;
          }, 25);
          const iframe = document.createElement('iframe');
          iframe.title = 'Mock YouTube player';
          iframe.dataset.c0857Player = String(id);
          iframe.src = 'about:blank';
          element.replaceChildren(iframe);
          const player = {
            getCurrentTime() { const value = current + (playing ? (Date.now() - startedAt) / 1000 : 0); state.time = value; return value; },
            getDuration() { return 10; },
            seekTo(seconds) { current = seconds; startedAt = Date.now(); state.time = seconds; },
            loadVideoById(videoId, startSeconds = 0) {
              current = startSeconds; startedAt = Date.now(); playing = true; state.time = current; state.playing = true;
              state.loadStarts.push(startSeconds); options.events.onStateChange({ target: player, data: 1 });
            },
            mute() { state.muted = true; state.muteCalls += 1; },
            unMute() { state.muted = false; state.unMuteCalls += 1; },
            playVideo() { if (!playing) { playing = true; startedAt = Date.now(); } state.playing = true; options.events.onStateChange({ target: player, data: 1 }); },
            pauseVideo() { if (playing) { current += (Date.now() - startedAt) / 1000; playing = false; } state.time = current; state.playing = false; options.events.onStateChange({ target: player, data: 2 }); },
            destroy() { window.clearInterval(playbackTimer); iframe.remove(); },
          };
          window.__c0903TriggerYtError = (code) => options.events.onError({ target: player, data: code });
          options.events.onReady({ target: player });
          return player;
        } };
        window.onYouTubeIframeAPIReady?.();
      })();`,
    }));
  }
  await page.route('**/api/cinema/media/*/ready', (route) => route.fulfill({ status: 204, body: '' }));
  await page.goto('/?mock=lobby&cinema=1');
  const player = kind === 'DRIVE' ? page.getByTestId('cinema-drive-video') : page.getByTestId('cinema-youtube-player');
  await expect(player).toBeVisible();
  if (kind === 'DRIVE') await expect.poll(() => player.evaluate((node: HTMLVideoElement) => node.readyState)).toBeGreaterThanOrEqual(1);
  else await expect(page.locator('[data-c0857-player]')).toBeVisible();
  return {
    player,
    setPaused(value: boolean) {
      if (paused && !value) startsAtServerMs = Date.now() - 2_500;
      paused = value;
    },
    setPoll(value: CinemaPoll) { activeCinemaPoll = value; },
  };
}

function c0857VietnameseTitle(length: number) {
  const source = 'Nhân vật Free Fire bạn thích nhất trong giải đấu năm nay?';
  return Array.from(source.repeat(3)).slice(0, length).join('');
}

async function expectCinemaBox(locator: Locator, expected: readonly number[], tolerance = 2) {
  let actual: number[] | null = null;
  await expect.poll(async () => {
    const box = await locator.boundingBox();
    actual = box ? [box.x, box.y, box.width, box.height] : null;
    return actual?.length === expected.length && actual.every((value, index) => Math.abs(value - (expected[index] ?? 0)) <= tolerance);
  }, {
    message: `Cinema bbox mismatch: actual=${JSON.stringify(actual)}, expected=${JSON.stringify(expected)} (tolerance: ${tolerance}px)`,
    timeout: 5_000,
  }).toBe(true);
}

async function expectCinemaMcTextFits(page: Page) {
  const metrics = await page.getByTestId('cinema-mc-text').evaluate((node) => {
    const bubble = node.closest<HTMLElement>('[data-testid="cinema-mc-bubble"]');
    if (!bubble) throw new Error('Không tìm thấy khung lời MC.');
    const range = document.createRange();
    range.selectNodeContents(node);
    const rects = [...range.getClientRects()];
    const style = getComputedStyle(node);
    const bottomSafety = Number.parseFloat(style.fontSize) * .25;
    const bubbleBox = bubble.getBoundingClientRect();
    let clippingAncestor: HTMLElement | null = node.parentElement;
    while (clippingAncestor) {
      const overflow = getComputedStyle(clippingAncestor);
      if (overflow.overflowX !== 'visible' || overflow.overflowY !== 'visible') break;
      clippingAncestor = clippingAncestor.parentElement;
    }
    const clippingBox = clippingAncestor?.getBoundingClientRect() ?? bubbleBox;
    return {
      fontSize: Number.parseFloat(style.fontSize),
      lineCount: new Set(rects.filter((rect) => rect.width > 0).map((rect) => Math.round(rect.top))).size,
      fitsBubble: rects.every((rect) => rect.left >= bubbleBox.left && rect.right <= bubbleBox.right
        && rect.bottom + bottomSafety <= bubbleBox.bottom + .5),
      fitsClip: rects.every((rect) => rect.left >= clippingBox.left && rect.right <= clippingBox.right
        && rect.bottom + bottomSafety <= clippingBox.bottom + .5),
      scrollFits: bubble.scrollHeight <= bubble.clientHeight,
    };
  });
  expect(metrics.fontSize).toBe(cinemaMcLayout.text.fontSize);
  expect(metrics.lineCount, JSON.stringify(metrics)).toBeLessThanOrEqual(cinemaMcLayout.text.maxLines);
  expect(metrics.fitsBubble).toBe(true);
  expect(metrics.fitsClip).toBe(true);
  expect(metrics.scrollFits).toBe(true);
}

async function openCinemaView(page: Page, phase: 'PLAYING' | 'RESULT' | 'POLL' | 'POLLC' | 'IDLE', theme: 'default' | 'winterlands') {
  setCurrentMode(phase === 'RESULT' ? 'RESULT' : phase === 'IDLE' ? 'WAITING' : 'PLAYING');
  activeCinemaTheme = theme;
  activeCinemaMc = { visible: true, text: 'Hãy bình luận để trả lời ngay!' };
  await page.goto(`/?mock=lobby&cinema=1&phase=${phase}`);
  await expect(page.getByTestId('cinema-stage')).toHaveAttribute('data-state', phase);
  await expect(page.getByTestId('cinema-mc-layer')).toHaveAttribute('data-visible', 'true');
  await expect(page.getByTestId('cinema-mc-avatar')).toBeVisible();
  await expect(page.getByTestId('cinema-mc-bubble')).toBeVisible();
  await page.waitForTimeout(300);
  await expectCinemaBox(page.getByTestId('cinema-mc-avatar'), cinemaMcLayout.mc.box);
  const expectedText = phase === 'POLLC' ? cinemaMcLayout.text.POLLC : cinemaMcLayout.text.default;
  await expectCinemaBox(page.getByTestId('cinema-mc-bubble'), expectedText);
  await expectCinemaMcTextFits(page);
  await expectCinemaMcBustCrop(page);
  if (phase === 'RESULT' || phase === 'POLL' || phase === 'POLLC') {
    const card = phase === 'RESULT' ? page.getByTestId('cinema-result-card-shell') : page.getByTestId('cinema-poll-card');
    await expectCinemaBox(card, cinemaMcLayout.cardsWhenMc[phase].to);
  }
}

async function transitionCinemaView(page: Page, phase: 'PLAYING' | 'RESULT' | 'POLL' | 'POLLC' | 'IDLE') {
  setCurrentMode(phase === 'RESULT' ? 'RESULT' : phase === 'IDLE' ? 'WAITING' : 'PLAYING');
  await page.evaluate((nextPhase) => {
    const url = new URL(window.location.href);
    url.searchParams.set('phase', nextPhase);
    window.history.replaceState(null, '', url);
  }, phase);
  await expect(page.getByTestId('cinema-stage')).toHaveAttribute('data-state', phase);
  await expect(page.getByTestId('cinema-mc-layer')).toHaveAttribute('data-visible', 'true');
  await expect(page.getByTestId('cinema-mc-avatar')).toBeVisible();
  await expect(page.getByTestId('cinema-mc-bubble')).toBeVisible();
  await page.waitForTimeout(300);
  await expectCinemaMcBustCrop(page);
  if (phase === 'RESULT' || phase === 'POLL' || phase === 'POLLC') {
    const card = phase === 'RESULT' ? page.getByTestId('cinema-result-card-shell') : page.getByTestId('cinema-poll-card');
    await expectCinemaBox(card, cinemaMcLayout.cardsWhenMc[phase].to);
  }
}

async function expectCinemaMcBustCrop(page: Page) {
  const image = page.getByTestId('cinema-mc-avatar').locator('img');
  await expect.poll(() => image.evaluate((node) => (node as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  const metrics = await image.evaluate((node) => {
    const imageElement = node as HTMLImageElement;
    const avatar = imageElement.closest('[data-testid="cinema-mc-avatar"]')!;
    const pose = imageElement.closest('.mc-pose-transition')!;
    const box = avatar.getBoundingClientRect();
    const scale = Math.max(box.width / imageElement.naturalWidth, box.height / imageElement.naturalHeight);
    return {
      objectFit: getComputedStyle(imageElement).objectFit,
      objectPosition: getComputedStyle(imageElement).objectPosition,
      avatarOverflow: getComputedStyle(avatar).overflow,
      poseOverflow: getComputedStyle(pose).overflow,
      renderedHeightRatio: imageElement.naturalHeight * scale / box.height,
      visibleSourceBottomRatio: box.height / scale / imageElement.naturalHeight,
    };
  });
  // Với nguồn 273×640, mép dưới box 203px phải cắt quanh y=375, đúng phần crop bán thân của mẫu.
  expect(metrics.objectFit).toBe('cover');
  expect(metrics.objectPosition).toBe('50% 0%');
  expect(metrics.avatarOverflow).toBe('hidden');
  expect(metrics.poseOverflow).toBe('hidden');
  expect(metrics.renderedHeightRatio).toBeGreaterThanOrEqual(1.7);
  expect(metrics.visibleSourceBottomRatio, JSON.stringify(metrics)).toBeGreaterThanOrEqual(0.55);
  expect(metrics.visibleSourceBottomRatio, JSON.stringify(metrics)).toBeLessThanOrEqual(0.62);
  return metrics;
}

async function expectCinemaMcCropToSurviveFrameChange(page: Page) {
  const firstFrameCrop = await expectCinemaMcBustCrop(page);
  const image = page.getByTestId('cinema-mc-avatar').locator('img');
  await image.evaluate((node) => (node as HTMLImageElement).setAttribute('src', '/assets/mc/kelly.png?frame=2'));
  await expect(image).toHaveAttribute('src', '/assets/mc/kelly.png?frame=2');
  await expect.poll(() => image.evaluate((node) => {
    const frame = node as HTMLImageElement;
    return frame.complete && frame.naturalWidth === 273 && frame.naturalHeight === 640;
  })).toBe(true);
  expect(await expectCinemaMcBustCrop(page)).toEqual(firstFrameCrop);
}

function writeCinemaMcContactSheet(directory: string, theme: string, screenshots: string[]) {
  const panelWidth = 216;
  const panelHeight = 384;
  const labelHeight = 34;
  const panels = screenshots.map((filename, index) => {
    const image = readFileSync(filename).toString('base64');
    const label = ['VIDEO', 'KẾT QUẢ', 'BÌNH CHỌN', 'BÌNH CHỌN GỌN', 'MÀN CHỜ'][index] ?? '';
    return `<g transform="translate(${index * panelWidth},0)"><text x="${panelWidth / 2}" y="23" text-anchor="middle" fill="#fff1cf" font-family="Segoe UI,Arial,sans-serif" font-size="16">${label}</text><image x="0" y="${labelHeight}" width="${panelWidth}" height="${panelHeight}" href="data:image/png;base64,${image}" /></g>`;
  }).join('');
  writeFileSync(join(directory, `mc-a-${theme}-5-scenes.svg`), `<svg xmlns="http://www.w3.org/2000/svg" width="${panelWidth * screenshots.length}" height="${labelHeight + panelHeight}" viewBox="0 0 ${panelWidth * screenshots.length} ${labelHeight + panelHeight}"><rect width="100%" height="100%" fill="#080706"/>${panels}</svg>`, 'utf8');
}

async function waitForCinemaVisuals(page: Page) {
  await expect(page.getByTestId('cinema-seat')).toHaveCount(50);
  await expect(page.getByTestId('cinema-audience-slot')).toHaveCount(50);
  const audience = page.getByTestId('cinema-audience');
  await expect(audience.locator('.cinema-seat img, .cinema-seat-fallback')).toHaveCount(50);
  await expect(audience.locator('.cinema-occupant')).toHaveCount(50);
  await page.evaluate(async () => {
    await document.fonts.ready;
    const stage = document.querySelector<HTMLElement>('.cinema-audience:not(.cinema-audience-reflection-source)');
    if (!stage) throw new Error('Không thấy lớp ghế Cinema chính.');
    const images = Array.from(stage.querySelectorAll('img'));
    await Promise.all(images.map((image) => image.decode().catch(() => undefined)));
    const runningAnimations = document.getAnimations().filter((animation) => {
      const endTime = animation.effect?.getComputedTiming().endTime;
      return animation.playState === 'running' && Number.isFinite(endTime);
    });
    await Promise.all(runningAnimations.map((animation) => animation.finished.catch(() => undefined)));
    await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
  });
  const visuals = await audience.evaluate((stage) => {
    const seats = Array.from(stage.querySelectorAll('.cinema-seat'));
    const chibis = Array.from(stage.querySelectorAll<HTMLElement>('.cinema-occupant'));
    return {
      seats: seats.length,
      chibis: chibis.length,
      seatVisualsReady: seats.every((seat) => {
        const image = seat.querySelector('img');
        return image ? image.complete && image.naturalWidth > 0 : Boolean(seat.querySelector('.cinema-seat-fallback'));
      }),
      chibisReady: chibis.every((node) => node instanceof HTMLImageElement
        ? node.complete && node.naturalWidth > 0 : Boolean(node.querySelector('.cinema-head-fallback'))),
      opacityOne: [...seats, ...chibis].every((node) => getComputedStyle(node).opacity === '1'),
    };
  });
  expect(visuals).toEqual({ seats: 50, chibis: 50, seatVisualsReady: true, chibisReady: true, opacityOne: true });
}

async function waitForReadyCinemaNameplates(page: Page, expectedCount = 50) {
  const readyNameplates = page.locator('.cinema-nameplate[data-ready]');
  await expect(readyNameplates).toHaveCount(expectedCount, { timeout: 15_000 });
  await page.evaluate(async (count) => {
    const nameplates = [...document.querySelectorAll<HTMLElement>('.cinema-nameplate[data-ready]')];
    if (nameplates.length !== count) throw new Error(`Bảng tên sẵn sàng ${nameplates.length}/${count}`);
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    const animations = nameplates.flatMap((nameplate) => nameplate.getAnimations());
    await Promise.all(animations.map((animation) => animation.finished.catch(() => undefined)));
    await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
  }, expectedCount);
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

test('keeps Cinema MC bust crop stable when the image frame changes', async ({ page }) => {
  await page.setViewportSize({ width: 1080, height: 1920 });
  await intercept(page);
  setCurrentMode('RESULT');
  activeCinemaTheme = 'default';
  activeCinemaMc = { visible: true, text: null };
  await page.goto('/?mock=lobby&cinema=1&phase=RESULT');
  await expect(page.getByTestId('cinema-stage')).toHaveAttribute('data-state', 'RESULT');
  await expect(page.getByTestId('cinema-mc-layer')).toHaveAttribute('data-visible', 'true');

  await expectCinemaMcCropToSurviveFrameChange(page);
});

test('C-0907 keeps Quẩy cùng MV off by default, follows players, yields to overlays, expires, and stays on at ENDED', async ({ page, browser }) => {
  test.setTimeout(60_000);
  const previousAudienceCount = audienceCount;
  const previousHype = activeCinemaHype;
  const previousSeatSwap = activeCinemaHypeSeatSwap;
  const previousMc = activeCinemaMc;
  const previousPoll = activeCinemaPoll;
  try {
    audienceCount = 50;
    activeCinemaMc = { visible: false, text: null };
    activeCinemaPoll = { state: 'IDLE' };
    activeCinemaHype = { enabled: false, energy: 0, partyUntilMs: null, actions: [] };
    activeCinemaHypeSeatSwap = false;
    setCurrentMode('PLAYING');
    await page.setViewportSize({ width: 1_080, height: 1_920 });
    await intercept(page);
    await page.goto('/?mock=lobby&cinema=1');
    await expect(page.getByTestId('cinema-stage')).toHaveAttribute('data-state', 'PLAYING');
    const playingVideo = page.getByTestId('cinema-screen-video');
    await expect(playingVideo).toBeVisible();
    await playingVideo.evaluate((node: HTMLVideoElement) => { node.muted = true; void node.play().catch(() => undefined); });
    await waitForCinemaVisuals(page);
    const playbackPrompt = page.getByTestId('cinema-hype-bar');
    await expect(playbackPrompt).toHaveCount(1);
    await expect(playbackPrompt).toHaveClass(/is-prompt-only/u);
    await expect(playbackPrompt).toHaveText('Thả tim để có ghế · Đủ 100 tim là vào rạp');
    await expect(playbackPrompt.getByRole('progressbar')).toHaveCount(0);
    await expect(page.getByTestId('cinema-hype-party-glow')).toHaveCount(0);
    await expect(page.getByTestId('cinema-hype-light-stick')).toHaveCount(0);
    await expect(page.locator('.cinema-hype-party-layer')).toHaveCount(0);
    const identityCount = await page.evaluate(() => {
      const win = window as Window & { __c0913Heads?: Element[]; __c0913Names?: Element[] };
      win.__c0913Heads = [...document.querySelectorAll('[data-testid="cinema-audience-slot"]')];
      win.__c0913Names = [...document.querySelectorAll('.cinema-nameplates .cinema-nameplate')];
      return { heads: win.__c0913Heads.length, names: win.__c0913Names.length };
    });
    expect(identityCount).toEqual({ heads: 50, names: 50 });

    const baseTime = Date.now();
    activeCinemaHype = {
      enabled: true, energy: 45, partyUntilMs: null,
      actions: [
        { playerId: 'opaque-1', kind: 'QUAY', untilMs: baseTime + 30_000 },
        { playerId: 'opaque-2', kind: 'DEN', untilMs: baseTime + 30_000 },
      ],
    };
    const bar = page.getByTestId('cinema-hype-bar');
    const quay = page.locator('[data-testid="cinema-audience-slot"][data-player-id="opaque-1"]');
    const den = page.locator('[data-testid="cinema-audience-slot"][data-player-id="opaque-2"]');
    const idle = page.locator('[data-testid="cinema-audience-slot"][data-player-id="opaque-3"]');
    await expect(bar).toBeVisible();
    await expect(bar.locator('[data-hint-copy="command"]')).toHaveText('Gõ "QUẨY"');
    await expect(quay).toHaveClass(/cinema-hype-dancer/u);
    await expect(page.locator('.cinema-nameplate[data-player-id="opaque-1"]')).toHaveClass(/cinema-hype-nameplate-dancer/u);
    await expect(den).not.toHaveClass(/cinema-hype-dancer/u);
    await expect(idle).not.toHaveClass(/cinema-hype-dancer/u);
    const stick = page.locator('[data-testid="cinema-hype-light-stick"][data-player-id="opaque-2"]');
    await expect(stick).toHaveCount(1);
    await expect(page.locator('[data-testid="cinema-hype-light-stick"][data-player-id="opaque-3"]')).toHaveCount(0);
    await expect.poll(() => playingVideo.evaluate((node: HTMLVideoElement) => node.currentTime)).toBeGreaterThan(0);
    const stickColor = await stick.evaluate((node) => {
      const stage = node.closest<HTMLElement>('.cinema-stage');
      const core = node.querySelector<HTMLElement>('b');
      const mode = stage?.dataset.hypeLedMode;
      const group = node.getAttribute('data-led-group') === 'a' ? '--hype-led-a' : '--hype-led-b';
      const color = getComputedStyle(stage!).getPropertyValue(mode === 'alt' ? group : '--hype-led-a').trim();
      return { mode, color, background: core ? getComputedStyle(core).backgroundImage : '' };
    });
    expect(['same', 'alt', 'wave']).toContain(stickColor.mode);
    expect(['#ff2f9a', '#12b8ff', '#ffc21a', '#35f05a', '#a24dff']).toContain(stickColor.color);
    expect(stickColor.background).toContain('linear-gradient');
    const stickDomOrder = await stick.evaluate((node) => {
      const stage = node.closest('.cinema-stage');
      const seatId = node.getAttribute('data-seat-id') ?? '';
      const person = stage?.querySelector<HTMLElement>(`.cinema-hype-person[data-seat-id="${seatId}"]`);
      const chair = stage?.querySelector<HTMLElement>(`.cinema-seat[data-seat-id="${seatId}"]`);
      const layer = node.closest<HTMLElement>('.cinema-hype-lit-sticks');
      return { row: node.getAttribute('data-row'), personRow: person?.getAttribute('data-row'),
        samePersonSeat: person?.getAttribute('data-seat-id') === seatId,
        sameChairSeat: chair?.getAttribute('data-seat-id') === seatId,
        inUpperLayer: Boolean(layer), zIndex: getComputedStyle(node).zIndex,
        layerZIndex: layer ? getComputedStyle(layer).zIndex : null };
    });
    expect(stickDomOrder).toMatchObject({ personRow: stickDomOrder.row, samePersonSeat: true, sameChairSeat: true,
      inUpperLayer: true, zIndex: '1', layerZIndex: '8' });

    const barBox = await bar.boundingBox();
    expect(barBox).toMatchObject({ x: 40, y: 951, width: 1_000, height: 36 });
    const overlaps = (a: { x: number; y: number; width: number; height: number }, b: { x: number; y: number; width: number; height: number }) =>
      a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
    const screenBox = await page.getByTestId('cinema-screen-surface').boundingBox();
    expect(screenBox).not.toBeNull();
    expect(overlaps(barBox!, screenBox!)).toBe(false);
    const rowOneNameplates = await page.locator('.cinema-nameplate[data-row="1"]').evaluateAll((nodes) => nodes.map((node) => {
      const box = node.getBoundingClientRect();
      return { x: box.x, y: box.y, width: box.width, height: box.height };
    }));
    for (const nameplateBox of rowOneNameplates) expect(overlaps(barBox!, nameplateBox)).toBe(false);
    const stickBox = await stick.boundingBox();
    const nameplateBox = await page.locator('.cinema-nameplate[data-player-id="opaque-2"]').boundingBox();
    expect(stickBox).not.toBeNull();
    expect(nameplateBox).not.toBeNull();
    const nameplateLayerZ = await page.locator('.cinema-nameplate[data-player-id="opaque-2"]').evaluate((node) =>
      Number(getComputedStyle(node.closest('.cinema-nameplates')!).zIndex));
    expect(nameplateLayerZ).toBeGreaterThan(Number(stickDomOrder.layerZIndex));
    const outputDirectory = process.env.C0916_HYPE_OUTPUT_DIR?.trim() || 'E:\\temp\\c-0916-hype';
    mkdirSync(outputDirectory, { recursive: true });
    const twoPlayerHype = activeCinemaHype;
    activeCinemaHype = { ...twoPlayerHype, actions: [twoPlayerHype.actions.find((action) => action.kind === 'DEN')!] };
    await expect.poll(() => page.locator('[data-testid="cinema-hype-light-stick"]').count()).toBe(1);
    await expect(page.locator('[data-testid="cinema-audience-slot"].cinema-hype-dancer')).toHaveCount(0);
    await page.screenshot({ path: join(outputDirectory, 'hype-one-person-den-light-1080x1920.png'), animations: 'allow' });
    activeCinemaHype = twoPlayerHype;
    await expect(page.locator('[data-testid="cinema-hype-light-stick"][data-player-id="opaque-2"]')).toHaveCount(1);

    activeCinemaMc = { visible: true, text: 'Hãy bình luận để cùng quẩy!' };
    const mcBubble = page.locator('.cinema-mc-layer[data-visible="true"] .cinema-mc-bubble');
    await expect(mcBubble).toBeVisible();
    await mcBubble.evaluate((node) => {
      const barNode = document.querySelector<HTMLElement>('.cinema-hype-bar');
      if (!barNode) throw new Error('Không tìm thấy thanh Quẩy cùng MV.');
      const barRect = barNode.getBoundingClientRect();
      Object.defineProperty(node, 'getBoundingClientRect', { configurable: true, value: () => barRect });
      (node as HTMLElement).style.setProperty('opacity', '1', 'important');
    });
    activeCinemaPoll = openPollFixture('COMPACT');
    await expect(bar).toHaveAttribute('data-yielded', 'true');

    activeCinemaMc = { visible: false, text: null };
    activeCinemaPoll = openPollFixture('FULL');
    await expect(page.getByTestId('cinema-screen-poll')).toBeVisible();
    const pollCard = page.getByTestId('cinema-poll-card');
    await expect(pollCard).toBeVisible();
    await pollCard.evaluate((node) => {
      const barNode = document.querySelector<HTMLElement>('.cinema-hype-bar');
      if (!barNode) throw new Error('Không tìm thấy thanh Quẩy cùng MV.');
      const barRect = barNode.getBoundingClientRect();
      Object.defineProperty(node, 'getBoundingClientRect', { configurable: true, value: () => barRect });
      (node as HTMLElement).style.setProperty('opacity', '1', 'important');
    });
    await expect(bar).toHaveAttribute('data-yielded', 'true');
    activeCinemaPoll = { state: 'IDLE' };
    await expect(bar).toHaveAttribute('data-yielded', 'false');

    const firstPlayerSeat = await quay.getAttribute('data-seat-id');
    const secondPlayerSeat = await den.getAttribute('data-seat-id');
    expect(firstPlayerSeat).not.toBe(secondPlayerSeat);
    activeCinemaHypeSeatSwap = true;
    await expect(quay).toHaveAttribute('data-seat-id', secondPlayerSeat!);
    await expect(quay).toHaveClass(/cinema-hype-dancer/u);
    await expect(page.locator('[data-testid="cinema-hype-light-stick"][data-player-id="opaque-2"]')).toHaveAttribute('data-seat-id', firstPlayerSeat!);
    await waitForCinemaVisuals(page);
    await page.evaluate(() => {
      const win = window as Window & { __c0913Heads?: Element[]; __c0913Names?: Element[] };
      win.__c0913Heads = [...document.querySelectorAll('[data-testid="cinema-audience-slot"]')];
      win.__c0913Names = [...document.querySelectorAll('.cinema-nameplates .cinema-nameplate')];
    });

    activeCinemaHype = {
      enabled: true,
      energy: 0,
      partyUntilMs: Date.now() + 10_000,
      actions: Array.from({ length: 12 }, (_, index) => ({
        playerId: `opaque-${index + 1}`, kind: 'DEN' as const, untilMs: Date.now() + 4_000,
      })),
    };
    await expect(page.getByTestId('cinema-hype-party-glow')).toHaveAttribute('data-active', 'true');
    const partyGlowGradient = await page.getByTestId('cinema-hype-party-glow').evaluate((node) => getComputedStyle(node).backgroundImage);
    expect(partyGlowGradient).toContain('0.13)');
    expect(partyGlowGradient).toContain('0.07)');
    expect(partyGlowGradient).toContain('0.03)');
    const partyProgress = bar.locator('[role="progressbar"]');
    await expect.poll(async () => Number(await partyProgress.getAttribute('aria-valuenow'))).toBeGreaterThan(70);
    await expect(bar).toContainText('CẢ RẠP QUẨY!');
    const partyMotionAudit = await page.evaluate(() => {
      const heads = [...document.querySelectorAll<HTMLElement>('[data-testid="cinema-audience-slot"]')];
      const sticks = [...document.querySelectorAll<HTMLElement>('[data-testid="cinema-hype-light-stick"]')];
      const names = [...document.querySelectorAll<HTMLElement>('.cinema-nameplates .cinema-nameplate')];
      return { total: heads.length, sticks: sticks.length, everySeatHops: heads.every((head) => head.dataset.hypeDance === 'on'),
        everyNameplateHops: names.every((name) => name.classList.contains('cinema-hype-nameplate-dancer')),
        everySeatHasStick: heads.every((head) => sticks.some((stick) => stick.dataset.seatId === head.dataset.seatId)) };
    });
    expect(partyMotionAudit.total).toBe(50);
    expect(partyMotionAudit.everySeatHops).toBe(true);
    expect(partyMotionAudit.everyNameplateHops).toBe(true);
    expect(partyMotionAudit.everySeatHasStick).toBe(true);
    expect(partyMotionAudit.sticks).toBe(50);
    await expect(page.locator('.cinema-hype-party-layer, .cinema-nameplate-row')).toHaveCount(0);
    const firstPartyProgress = Number(await partyProgress.getAttribute('aria-valuenow'));
    await page.screenshot({ path: join(outputDirectory, 'hype-party-1080x1920-frame-1.png'), animations: 'allow' });
    await page.waitForTimeout(400);
    const secondPartyProgress = Number(await partyProgress.getAttribute('aria-valuenow'));
    expect(secondPartyProgress).toBeLessThan(firstPartyProgress);
    await page.screenshot({ path: join(outputDirectory, 'hype-party-1080x1920-frame-2.png'), animations: 'allow' });
    const preservedNodes = await page.evaluate(() => {
      const win = window as Window & { __c0913Heads?: Element[]; __c0913Names?: Element[] };
      const currentHeads = [...document.querySelectorAll('[data-testid="cinema-audience-slot"]')];
      const currentNames = [...document.querySelectorAll('.cinema-nameplates .cinema-nameplate')];
      return currentHeads.length === 50 && currentNames.length === 50
        && win.__c0913Heads?.every((node, index) => node.isConnected && node === currentHeads[index]) === true
        && win.__c0913Names?.every((node, index) => node.isConnected && node === currentNames[index]) === true;
    });
    expect(preservedNodes).toBe(true);
    const partyLabelFit = await bar.locator('.cinema-hype-label, .cinema-hype-hint').evaluateAll((nodes) => nodes.map((node) => ({
      text: node.textContent, clientWidth: node.clientWidth, scrollWidth: node.scrollWidth,
    })));
    expect(partyLabelFit.length).toBe(2);
    expect(partyLabelFit.every((label) => label.scrollWidth <= label.clientWidth)).toBe(true);
    const expectedStickGeometry = Object.fromEntries(cinemaAudienceLayout(
      stateFor('PLAYING').cinema.audience.slots as CinemaAudienceSlot[],
    ).filter((item) => item.occupant).map((item) => [item.seat.seatId, cinemaHypeStickGeometry(item, null)]));
    const stickGeometry = await page.locator('[data-testid="cinema-hype-light-stick"]').evaluateAll((nodes, expectedBySeat) => {
      const failures: string[] = [];
      const coveredRows = new Set(nodes.map((node) => Number((node as HTMLElement).dataset.row)));
      if ([1, 2, 3, 4, 5, 6].some((row) => !coveredRows.has(row))) failures.push('missing-party-row');
      for (const node of nodes as HTMLElement[]) {
        const seatId = node.dataset.seatId ?? '';
        const expected = expectedBySeat[seatId];
        const frame = document.querySelector<HTMLElement>(`.cinema-hype-person[data-seat-id="${seatId}"]`);
        const stickFrame = node.closest<HTMLElement>('.cinema-hype-lit-person');
        const layer = node.closest<HTMLElement>('.cinema-hype-lit-sticks');
        const seat = document.querySelector<HTMLElement>(`.cinema-seat[data-seat-id="${seatId}"]`);
        const head = frame?.querySelector<HTMLElement>('.cinema-person-head');
        const core = node.querySelector<HTMLElement>('b');
        if (!frame || !stickFrame || !layer || !seat || !head || !core) { failures.push(`${seatId}:missing-shared-seat-render`); continue; }
        const hopHeight = Number(node.dataset.hopHeight);
        const pivotX = Number(frame.dataset.pivotX);
        const pivotY = Number(frame.dataset.pivotY);
        const stickTop = Number(node.dataset.stickTop);
        const stickHeight = Number(node.dataset.stickHeight);
        const stickWidth = Number(node.dataset.stickWidth);
        const stickPivotX = Number(node.dataset.stickPivotX);
        const blur = Number.parseFloat(node.style.getPropertyValue('--hype-stick-blur')) || 0;
        const side = Number(node.dataset.stickSide);
        if (!expected) { failures.push(`${seatId}:missing-shared-geometry`); continue; }
        if (Math.abs(pivotX - expected.pivotX) > 0.01 || Math.abs(pivotY - expected.pivotY) > 0.01) failures.push(`${seatId}:person-pivot`);
        if (Math.abs(Number(node.dataset.stickPivotY) - expected.stickPivotY) > 0.01
          || Math.abs(stickTop - expected.stickTop) > 0.01 || Math.abs(stickHeight - expected.stickHeight) > 0.01
          || Math.abs(stickWidth - expected.stickWidth) > 0.01 || Math.abs(stickPivotX - expected.stickPivotX) > 0.5
          || Math.abs(side - expected.stickSide) > 0.01)
          failures.push(`${seatId}:stick-top-size-or-anchor`);
        if (!stickFrame.contains(node) || !frame.contains(head) || getComputedStyle(layer).zIndex !== '8')
          failures.push(`${seatId}:stick-not-in-shared-upper-layer`);
        if (getComputedStyle(frame).zIndex !== '1' || getComputedStyle(seat).zIndex !== '3') failures.push(`${seatId}:chair-layer-order`);
        const shadow = getComputedStyle(core).boxShadow;
        if (!shadow.includes('0px 0px') || shadow.includes(' 0px 0px 0px')) failures.push(`${seatId}:missing-glow`);
        const angles = [side * 5, side * 15].map((degrees) => degrees * Math.PI / 180);
        const leftReach = Math.max(...angles.map((angle) => Math.max(0, -Math.sin(angle) * stickHeight) + Math.cos(angle) * stickWidth / 2 + blur));
        const rightReach = Math.max(...angles.map((angle) => Math.max(0, Math.sin(angle) * stickHeight) + Math.cos(angle) * stickWidth / 2 + blur));
        if (stickPivotX - leftReach < seat.offsetLeft - 0.5 || stickPivotX + rightReach > seat.offsetLeft + seat.offsetWidth + 0.5)
          failures.push(`${seatId}:glow-outside-chair`);
        if (Number(frame.dataset.row) === 1 && stickTop - blur - hopHeight * 0.13 < 987) failures.push(`${seatId}:row1-touches-hype-bar`);
        if (Number(frame.dataset.row) === 6) {
          const visiblePercent = Number(node.dataset.stickExposedHeight) / Math.max(1, stickHeight) * 100;
          if (visiblePercent < 45) failures.push(`${seatId}:row6-visible-stick-${visiblePercent.toFixed(1)}-percent`);
        }
      }
      return failures;
    }, expectedStickGeometry);
    expect(stickGeometry).toEqual([]);
    const actualCoreOverlaps = await page.locator('.cinema-hype-lit-stick > b').evaluateAll((nodes) => {
      type Point = { x: number; y: number };
      const polygons = nodes.map((node) => {
        const stick = node.closest<HTMLElement>('[data-testid="cinema-hype-light-stick"]');
        const frame = node.closest<HTMLElement>('.cinema-hype-lit-person');
        if (!stick || !frame) return null;
        const stickElement = node as HTMLElement;
        const bounds = stickElement.getBoundingClientRect();
        const frameStyle = getComputedStyle(frame);
        const angleValue = Number.parseFloat(frameStyle.getPropertyValue('rotate')) || 0;
        const angle = angleValue * Math.PI / 180;
        const scaleValues = frameStyle.getPropertyValue('scale').split(/\s+/u).map(Number.parseFloat);
        const scaleX = Number.isFinite(scaleValues[0]) ? scaleValues[0]! : 1;
        const scaleY = Number.isFinite(scaleValues[1]) ? scaleValues[1]! : scaleX;
        const halfWidth = stickElement.offsetWidth * scaleX / 2;
        const halfHeight = stickElement.offsetHeight * scaleY / 2;
        const xAxis = { x: Math.cos(angle) * halfWidth, y: Math.sin(angle) * halfWidth };
        const yAxis = { x: -Math.sin(angle) * halfHeight, y: Math.cos(angle) * halfHeight };
        const center = { x: (bounds.left + bounds.right) / 2, y: (bounds.top + bounds.bottom) / 2 };
        const points = [
          { x: center.x - xAxis.x - yAxis.x, y: center.y - xAxis.y - yAxis.y },
          { x: center.x + xAxis.x - yAxis.x, y: center.y + xAxis.y - yAxis.y },
          { x: center.x + xAxis.x + yAxis.x, y: center.y + xAxis.y + yAxis.y },
          { x: center.x - xAxis.x + yAxis.x, y: center.y - xAxis.y + yAxis.y },
        ];
        return { seat: stick.dataset.seatId ?? '', row: Number(frame.dataset.row), points };
      }).filter((polygon): polygon is { seat: string; row: number; points: Point[] } => polygon !== null);
      if (polygons.length !== nodes.length) return [{ error: 'missing-core-or-frame' }];
      const overlaps = (a: Point[], b: Point[]) => {
        for (const polygon of [a, b]) for (let index = 0; index < polygon.length; index += 1) {
          const first = polygon[index]!;
          const next = polygon[(index + 1) % polygon.length]!;
          const axis = { x: -(next.y - first.y), y: next.x - first.x };
          const project = (points: Point[]) => {
            const values = points.map((point) => point.x * axis.x + point.y * axis.y);
            return { min: Math.min(...values), max: Math.max(...values) };
          };
          const firstProjection = project(a), secondProjection = project(b);
          if (firstProjection.max <= secondProjection.min + 0.05 || secondProjection.max <= firstProjection.min + 0.05) return false;
        }
        return true;
      };
      const result: Array<{ first: string; second: string; rows: [number, number]; box: { x: number; y: number; width: number; height: number } }> = [];
      for (const [index, current] of polygons.entries()) for (const other of polygons.slice(index + 1)) {
        if (Math.abs(current.row - other.row) !== 1 || !overlaps(current.points, other.points)) continue;
        const xs = [...current.points, ...other.points].map((point) => point.x);
        const ys = [...current.points, ...other.points].map((point) => point.y);
        const x = Math.max(0, Math.floor(Math.min(...xs) - 8)), y = Math.max(0, Math.floor(Math.min(...ys) - 8));
        result.push({ first: current.seat, second: other.seat, rows: [current.row, other.row],
          box: { x, y, width: Math.min(window.innerWidth - x, Math.ceil(Math.max(...xs) - x + 8)),
            height: Math.min(window.innerHeight - y, Math.ceil(Math.max(...ys) - y + 8)) } });
      }
      return result;
    });
    if (actualCoreOverlaps.length) {
      const collisionDirectory = 'E:\\temp\\c-1024-core-overlap';
      mkdirSync(collisionDirectory, { recursive: true });
      for (const [index, collision] of actualCoreOverlaps.entries()) {
        if (!('box' in collision)) continue;
        await page.screenshot({ path: join(collisionDirectory, `adjacent-core-${index + 1}-${collision.first}-${collision.second}.png`),
          clip: collision.box, scale: 'device', animations: 'allow' });
      }
      console.info('C-0907 adjacent-row core overlaps at rendered angles '+JSON.stringify(actualCoreOverlaps));
    }
    expect(actualCoreOverlaps).toEqual([]);
    activeCinemaHype = { ...activeCinemaHype, partyUntilMs: Date.now() + 15_000 };
    const cropContext = await browser.newContext({
      baseURL: `http://127.0.0.1:${Number(process.env.PLAYWRIGHT_OVERLAY_PORT ?? 15176)}`,
      viewport: { width: 1_080, height: 1_920 },
      deviceScaleFactor: 3,
      reducedMotion: 'no-preference',
    });
    try {
      const cropPage = await cropContext.newPage();
      await intercept(cropPage);
      await cropPage.goto('/?mock=lobby&cinema=1&phase=PLAYING');
      await expect(cropPage.getByTestId('cinema-hype-party-glow')).toHaveAttribute('data-active', 'true');
      const crops = [
        { row: 6, side: 'left', edge: 'first' },
        { row: 6, side: 'right', edge: 'last' },
        { row: 4, side: 'right', edge: 'last' },
        { row: 1, side: 'left', edge: 'first' },
      ] as const;
      for (const crop of crops) {
        const rowSticks = cropPage.locator(`[data-testid="cinema-hype-light-stick"][data-row="${crop.row}"]`);
        const stick = crop.edge === 'first' ? rowSticks.first() : rowSticks.last();
        await expect(stick).toBeVisible();
        const seatId = await stick.getAttribute('data-seat-id');
        const head = cropPage.locator(`[data-testid="cinema-audience-slot"][data-seat-id="${seatId}"]`);
        const seat = cropPage.locator(`[data-testid="cinema-seat"][data-seat-id="${seatId}"]`);
        const headBox = await head.boundingBox();
        const seatBox = await seat.boundingBox();
        expect(headBox, `row ${crop.row} ${crop.side} head box`).not.toBeNull();
        expect(seatBox, `row ${crop.row} ${crop.side} chair box`).not.toBeNull();
        const x = Math.max(0, Math.floor(Math.min(headBox!.x, seatBox!.x) - 12));
        const y = Math.max(0, Math.floor(headBox!.y - 12));
        const right = Math.min(1_080, Math.ceil(Math.max(headBox!.x + headBox!.width, seatBox!.x + seatBox!.width) + 12));
        const bottom = Math.min(1_920, Math.ceil(seatBox!.y + seatBox!.height + 12));
        await cropPage.screenshot({ path: join(outputDirectory, `hype-row-${crop.row}-${crop.side}-3x.png`),
          clip: { x, y, width: right - x, height: bottom - y }, scale: 'device', animations: 'allow' });
      }
    } finally {
      await cropContext.close();
    }
    activeCinemaHype = { ...activeCinemaHype, partyUntilMs: Date.now() + 1_000 };
    await page.waitForTimeout(10_250);
    await expect(page.getByTestId('cinema-hype-party-glow')).toHaveAttribute('data-active', 'false');
    await expect(page.locator('[data-testid="cinema-audience-slot"].cinema-hype-dancer')).toHaveCount(0);
    await expect(page.locator('[data-testid="cinema-hype-light-stick"]')).toHaveCount(0);
    const restoredNodes = await page.evaluate(() => {
      const win = window as Window & { __c0913Heads?: Element[]; __c0913Names?: Element[] };
      const currentHeads = [...document.querySelectorAll('[data-testid="cinema-audience-slot"]')];
      const currentNames = [...document.querySelectorAll('.cinema-nameplates .cinema-nameplate')];
      return currentHeads.length === 50 && currentNames.length === 50
        && win.__c0913Heads?.every((node, index) => node.isConnected && node === currentHeads[index]) === true
        && win.__c0913Names?.every((node, index) => node.isConnected && node === currentNames[index]) === true;
    });
    expect(restoredNodes).toBe(true);

    activeCinemaHype = { enabled: true, energy: 25, partyUntilMs: null, actions: [] };
    await expect(bar).toBeVisible();
    setCurrentMode('ENDED');
    await expect(page.getByTestId('cinema-stage')).toHaveAttribute('data-media-state', 'ENDED');
    await expect(page.getByTestId('cinema-stage')).toHaveAttribute('data-hype', 'on');
    await expect(page.getByTestId('cinema-hype-bar')).toBeVisible();
  } finally {
    audienceCount = previousAudienceCount;
    activeCinemaHype = previousHype;
    activeCinemaHypeSeatSwap = previousSeatSwap;
    activeCinemaMc = previousMc;
    activeCinemaPoll = previousPoll;
  }
});

test('C-0955 keeps the real Cinema overlay enabled between MV 1 and MV 2, then animates the seated viewer', async ({ page }) => {
  const previousAudienceCount = audienceCount;
  const previousHype = activeCinemaHype;
  const previousSprites = activeAudienceSpriteIds;
  const playerId = 'opaque-1';
  try {
    audienceCount = 50;
    activeAudienceSpriteIds = { ...previousSprites, [playerId]: 'chibi-002-a124' };
    activeCinemaHype = { enabled: true, energy: 25, partyUntilMs: null, actions: [] };
    setCurrentMode('ENDED');
    await page.setViewportSize({ width: 1_080, height: 1_920 });
    await intercept(page);
    await page.goto('/?mock=lobby&cinema=1');
    const stage = page.getByTestId('cinema-stage');
    await expect(stage).toHaveAttribute('data-media-state', 'ENDED');
    await expect(stage).toHaveAttribute('data-hype', 'on');

    // A new MV starts without another toggle command; a mapped QUAY action from
    // a seated viewer is reflected on that viewer's actual overlay node.
    setCurrentMode('PLAYING');
    activeCinemaHype = { ...activeCinemaHype, actions: [{ playerId, kind: 'QUAY', untilMs: Date.now() + 30_000 }] };
    await expect(stage).toHaveAttribute('data-media-state', 'PLAYING');
    await expect(stage).toHaveAttribute('data-hype', 'on');
    const seatedViewer = page.locator(`[data-testid="cinema-audience-slot"][data-player-id="${playerId}"]`);
    await expect(seatedViewer).toHaveAttribute('data-hype-dance', 'on');
    await expect(seatedViewer).toHaveAttribute('data-sprite-id', 'chibi-002-a124');
    const outputDirectory = 'E:/temp/c-0955';
    mkdirSync(outputDirectory, { recursive: true });
    await page.screenshot({ path: join(outputDirectory, 'mv2-hype-after-mv1-ended.png'), animations: 'disabled' });
  } finally {
    audienceCount = previousAudienceCount;
    activeCinemaHype = previousHype;
    activeAudienceSpriteIds = previousSprites;
  }
});

test('C-0916 measures hardware-GPU Quẩy CPU and frame drops during local PLAYING video', async () => {
  test.setTimeout(300_000);
  const previousAudienceCount = audienceCount;
  const previousHype = activeCinemaHype;
  const previousMedia = media;
  const previousMediaDurationMs = mediaDurationMs;
  const logicalCpuCount = cpus().length;
  type ProcessCpu = { type: string; cpuTime: number };
  type GpuDiagnostics = {
    devices: Array<{ vendorString?: string; deviceString?: string; vendorId?: number; deviceId?: number; driverVersion?: string }>;
    featureStatus: Record<string, string>;
    webglVendor: string | null;
    webglRenderer: string | null;
  };
  const diagnoseGpu = async (browser: Browser): Promise<GpuDiagnostics> => {
    const cdp = await browser.newBrowserCDPSession();
    let systemInfo: { gpu?: { devices?: GpuDiagnostics['devices']; featureStatus?: GpuDiagnostics['featureStatus'] } } = {};
    try { systemInfo = await cdp.send('SystemInfo.getInfo') as typeof systemInfo; }
    finally { await cdp.detach(); }
    const page = await browser.newPage();
    let webgl: { vendor: string | null; renderer: string | null };
    try {
      webgl = await page.evaluate(() => {
        const gl = document.createElement('canvas').getContext('webgl');
        if (!gl) return { vendor: null, renderer: null };
        const debug = gl.getExtension('WEBGL_debug_renderer_info');
        return {
          vendor: debug ? String(gl.getParameter(debug.UNMASKED_VENDOR_WEBGL)) : null,
          renderer: debug ? String(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL)) : null,
        };
      });
    } finally { await page.close(); }
    return {
      devices: systemInfo.gpu?.devices ?? [],
      featureStatus: systemInfo.gpu?.featureStatus ?? {},
      webglVendor: webgl.vendor,
      webglRenderer: webgl.renderer,
    };
  };
  const hasHardwareGpu = (gpu: GpuDiagnostics) => {
    const softwareRenderer = /swiftshader|llvmpipe|software/i.test(gpu.webglRenderer ?? '');
    const gpuCompositing = gpu.featureStatus.gpu_compositing?.startsWith('enabled') ?? false;
    const rasterization = gpu.featureStatus.rasterization?.startsWith('enabled') ?? false;
    return !softwareRenderer && gpuCompositing && rasterization;
  };
  const readProcessCpu = async (browser: Browser) => {
    const cdp = await browser.newBrowserCDPSession();
    try {
      const { processInfo } = await cdp.send('SystemInfo.getProcessInfo') as {
        processInfo: Array<{ id: number; type: string; cpuTime: number }>;
      };
      return new Map<number, ProcessCpu>(processInfo.map(({ id, type, cpuTime }) => [id, { type, cpuTime }]));
    } finally { await cdp.detach(); }
  };
  const readSystemCpu = () => cpus().reduce((totals, cpu) => ({
    idleMs: totals.idleMs + cpu.times.idle,
    totalMs: totals.totalMs + cpu.times.user + cpu.times.nice + cpu.times.sys + cpu.times.idle + cpu.times.irq,
  }), { idleMs: 0, totalMs: 0 });
  type Scenario = 'off' | 'party' | 'quay24-with-lights';
  let measurementBrowser: Browser | null = null;
  const measure = async (browser: Browser, scenario: Scenario) => {
    audienceCount = 50;
    const now = Date.now();
    const individualActions = scenario === 'quay24-with-lights'
      ? Array.from({ length: 24 }, (_, index) => {
        const playerId = `opaque-${index + 1}`;
        return [
          { playerId, kind: 'QUAY' as const, untilMs: now + 45_000 },
          { playerId, kind: 'DEN' as const, untilMs: now + 45_000 },
        ];
      }).flat()
      : [];
    activeCinemaHype = scenario === 'off'
      ? { enabled: false, energy: 0, partyUntilMs: null, actions: [] }
      : { enabled: true, energy: scenario === 'party' ? 100 : 0,
        partyUntilMs: scenario === 'party' ? now + 45_000 : null, actions: individualActions };
    setCurrentMode('PLAYING');
    media = longFxMedia;
    mediaDurationMs = 70_000;
    const context = await browser.newContext({
      baseURL: `http://127.0.0.1:${Number(process.env.PLAYWRIGHT_OVERLAY_PORT ?? 15176)}`,
      viewport: { width: 1_080, height: 1_920 },
      deviceScaleFactor: 1,
      reducedMotion: 'no-preference',
    });
    try {
      const page = await context.newPage();
      await intercept(page);
      await page.goto('/?mock=lobby&cinema=1&phase=PLAYING');
      await expect(page.getByTestId('cinema-stage')).toHaveAttribute('data-media-state', 'PLAYING');
      await expect(page.getByTestId('cinema-audience-slot')).toHaveCount(50);
      if (scenario === 'party') {
        await expect(page.locator('[data-testid="cinema-audience-slot"].cinema-hype-dancer')).toHaveCount(50);
        await expect(page.locator('[data-testid="cinema-hype-light-stick"]')).toHaveCount(50);
      } else if (scenario === 'quay24-with-lights') {
        await expect(page.locator('[data-testid="cinema-audience-slot"].cinema-hype-dancer')).toHaveCount(24);
        await expect(page.locator('[data-testid="cinema-hype-light-stick"]')).toHaveCount(24);
        await expect(page.getByTestId('cinema-hype-party-glow')).toHaveAttribute('data-active', 'false');
      }
      const video = page.getByTestId('cinema-screen-video');
      await expect(video).toBeVisible();
      await waitVideoReady(video);
      await video.evaluate((node: HTMLVideoElement) => { node.muted = true; void node.play().catch(() => undefined); });
      await expect.poll(() => video.evaluate((node: HTMLVideoElement) => node.currentTime)).toBeGreaterThan(0);
      await page.waitForTimeout(1_500);
      const beforeCpu = await readProcessCpu(browser);
      const beforeSystem = readSystemCpu();
      const beforeVideo = await video.evaluate((node: HTMLVideoElement) => {
        const quality = node.getVideoPlaybackQuality();
        return { dropped: quality.droppedVideoFrames, total: quality.totalVideoFrames };
      });
      await page.evaluate(() => {
        const target = window as typeof window & { __c0916FrameTimes?: number[]; __c0916LastFrame?: number; __c0916FrameMonitor?: number };
        target.__c0916FrameTimes = [];
        target.__c0916LastFrame = undefined;
        const record = (timestamp: number) => {
          const previous = target.__c0916LastFrame;
          if (previous !== undefined) target.__c0916FrameTimes?.push(timestamp - previous);
          target.__c0916LastFrame = timestamp;
          target.__c0916FrameMonitor = requestAnimationFrame(record);
        };
        target.__c0916FrameMonitor = requestAnimationFrame(record);
      });
      const startedAt = Date.now();
      await page.waitForTimeout(30_000);
      const elapsedMs = Date.now() - startedAt;
      const frameTimes = await page.evaluate(() => {
        const target = window as typeof window & { __c0916FrameTimes?: number[]; __c0916FrameMonitor?: number };
        if (target.__c0916FrameMonitor !== undefined) cancelAnimationFrame(target.__c0916FrameMonitor);
        return target.__c0916FrameTimes ?? [];
      });
      const afterCpu = await readProcessCpu(browser);
      const afterSystem = readSystemCpu();
      const afterVideo = await video.evaluate((node: HTMLVideoElement) => {
        const quality = node.getVideoPlaybackQuality();
        return { dropped: quality.droppedVideoFrames, total: quality.totalVideoFrames };
      });
      const cpuSecondsByType = new Map<string, number>([['browser', 0], ['gpu', 0], ['renderer', 0], ['utility', 0]]);
      for (const [id, current] of afterCpu) {
        const previous = beforeCpu.get(id);
        if (!previous || previous.type !== current.type) continue;
        const rawType = current.type.toLowerCase();
        const type = rawType === 'gpu-process' ? 'gpu' : rawType;
        cpuSecondsByType.set(type, (cpuSecondsByType.get(type) ?? 0) + Math.max(0, current.cpuTime - previous.cpuTime));
      }
      const processCpuByType = Object.fromEntries([...cpuSecondsByType].map(([type, seconds]) =>
        [type, seconds / (elapsedMs / 1_000) / logicalCpuCount * 100]));
      const processCpuPercent = Object.values(processCpuByType).reduce((sum, value) => sum + value, 0);
      const systemTotalDelta = afterSystem.totalMs - beforeSystem.totalMs;
      const systemIdleDelta = afterSystem.idleMs - beforeSystem.idleMs;
      const systemCpuPercent = systemTotalDelta > 0 ? Math.max(0, (systemTotalDelta - systemIdleDelta) / systemTotalDelta * 100) : 0;
      const lateFrames = frameTimes.filter((delta) => delta > 50).length;
      const lateFramePercent = frameTimes.length ? lateFrames / frameTimes.length * 100 : 100;
      const droppedFrames = Math.max(0, afterVideo.dropped - beforeVideo.dropped);
      const decodedFrames = Math.max(0, afterVideo.total - beforeVideo.total);
      const droppedFramePercent = decodedFrames ? droppedFrames / decodedFrames * 100 : 100;
      return { scenario, processCpuPercent, processCpuByType, systemCpuPercent, lateFrames, frameCount: frameTimes.length,
        lateFramePercent, droppedFrames, decodedFrames, droppedFramePercent, elapsedMs };
    } finally {
      await context.close();
    }
  };
  try {
    measurementBrowser = await chromium.launch({ headless: true });
    let gpu = await diagnoseGpu(measurementBrowser);
    let launchMode = 'headless-default';
    const defaultGpu = gpu;
    if (!hasHardwareGpu(gpu)) {
      await measurementBrowser.close();
      measurementBrowser = await chromium.launch({ headless: true, args: [
        '--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11',
      ] });
      gpu = await diagnoseGpu(measurementBrowser);
      launchMode = 'headless-new-d3d11-test-only';
    }
    console.info(`C-0937 GPU probe ${JSON.stringify({ defaultGpu, measurementGpu: gpu, launchMode, logicalCpuCount })}`);
    expect(hasHardwareGpu(gpu), `Chromium GPU chưa được xác nhận phần cứng; không lấy CPU để so cổng 3pp: ${JSON.stringify(gpu)}`).toBe(true);
    const browser = measurementBrowser;
    const samples: Awaited<ReturnType<typeof measure>>[] = [];
    for (const scenario of ['off', 'party', 'party', 'off'] as const) samples.push(await measure(browser, scenario));
    samples.push(await measure(browser, 'quay24-with-lights'));
    const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / Math.max(1, values.length);
    const off = samples.filter((sample) => sample.scenario === 'off');
    const party = samples.filter((sample) => sample.scenario === 'party');
    const quay24 = samples.find((sample) => sample.scenario === 'quay24-with-lights')!;
    const processCpuDelta = mean(party.map((sample) => sample.processCpuPercent)) - mean(off.map((sample) => sample.processCpuPercent));
    const systemCpuDelta = mean(party.map((sample) => sample.systemCpuPercent)) - mean(off.map((sample) => sample.systemCpuPercent));
    const types = [...new Set(samples.flatMap((sample) => Object.keys(sample.processCpuByType)))].sort();
    const processTypeDeltas = Object.fromEntries(types.map((type) => {
      const offMean = mean(off.map((sample) => sample.processCpuByType[type] ?? 0));
      const partyMean = mean(party.map((sample) => sample.processCpuByType[type] ?? 0));
      const quay24Pct = quay24.processCpuByType[type] ?? 0;
      return [type, { offMeanPct: offMean, partyMeanPct: partyMean, partyDeltaPp: partyMean - offMean,
        quay24Pct, quay24DeltaPp: quay24Pct - offMean }];
    }));
    const quay24ProcessDelta = quay24.processCpuPercent - mean(off.map((sample) => sample.processCpuPercent));
    const quay24SystemDelta = quay24.systemCpuPercent - mean(off.map((sample) => sample.systemCpuPercent));
    console.info(`C-0937 hardware GPU Chromium CPU (gate: Δ Chromium <= 7pp informational; late/dropped <= 1%; ${logicalCpuCount} logical CPUs; 4 x 30s off/party + 1 x 30s Quẩy24+Đèn no-party): ${JSON.stringify({
      processDelta: processCpuDelta, systemOffPct: mean(off.map((sample) => sample.systemCpuPercent)),
      systemPartyPct: mean(party.map((sample) => sample.systemCpuPercent)), systemDelta: systemCpuDelta,
      quay24ProcessPct: quay24.processCpuPercent, quay24ProcessDeltaPp: quay24ProcessDelta,
      quay24SystemPct: quay24.systemCpuPercent, quay24SystemDeltaPp: quay24SystemDelta,
      processTypeDeltas, samples,
    })}`);
    for (const sample of [...party, quay24]) {
      expect(sample.lateFramePercent, `${sample.scenario} rAF frames delayed over 50ms`).toBeLessThanOrEqual(1);
      expect(sample.droppedFramePercent, `${sample.scenario} dropped frames while local video is PLAYING`).toBeLessThanOrEqual(1);
      expect(sample.decodedFrames, `${sample.scenario} local video must decode frames throughout the CPU sample`).toBeGreaterThan(0);
    }
  } finally {
    audienceCount = previousAudienceCount;
    activeCinemaHype = previousHype;
    media = previousMedia;
    mediaDurationMs = previousMediaDurationMs;
    await measurementBrowser?.close();
  }
});

test('C-0938 records 5-second Chrome traces for party and Quẩy24 with lights', async ({ browser }) => {
  test.setTimeout(60_000);
  const previousAudienceCount = audienceCount;
  const previousHype = activeCinemaHype;
  const previousMedia = media;
  const previousMediaDurationMs = mediaDurationMs;
  const outputDirectory = process.env.C0938_TRACE_OUTPUT_DIR?.trim() || 'E:\\temp\\c-0916-hype';
  mkdirSync(outputDirectory, { recursive: true });
  type TraceEvent = {
    name?: string; cat?: string; ph?: string; dur?: number; ts?: number; pid?: number; tid?: number;
    args?: { name?: string; data?: { name?: string; functionName?: string }; [key: string]: unknown };
  };
  const categories = 'devtools.timeline,disabled-by-default-devtools.timeline,blink,cc,gpu,viz';
  const summarizeTrace = (scenario: string, events: TraceEvent[]) => {
    const threadNames = new Map<string, string>();
    for (const event of events) {
      if (event.ph !== 'M' || event.name !== 'thread_name') continue;
      const name = event.args?.name ?? event.args?.data?.name;
      if (typeof name === 'string') threadNames.set(`${event.pid}:${event.tid}`, name);
    }
    const durationEvents = events.filter((event) => event.ph === 'X' && Number.isFinite(event.dur));
    const groups: Record<string, { durationMs: number; events: number }> = {
      Script: { durationMs: 0, events: 0 },
      'Recalculate Style': { durationMs: 0, events: 0 },
      Layout: { durationMs: 0, events: 0 },
      Paint: { durationMs: 0, events: 0 },
      Raster: { durationMs: 0, events: 0 },
      'Composite/commit': { durationMs: 0, events: 0 },
      Animation: { durationMs: 0, events: 0 },
    };
    const rasterThreads = new Map<string, { durationMs: number; events: number }>();
    for (const event of durationEvents) {
      const name = event.name ?? '';
      const lower = name.toLowerCase();
      let group: keyof typeof groups | null = null;
      if (/raster|tileworker/u.test(lower)) group = 'Raster';
      else if (/recalculatestyle|recalculatestyles|updatelayouttree|styleinvalidat/u.test(lower)) group = 'Recalculate Style';
      else if (/layout|performlayout/u.test(lower)) group = 'Layout';
      else if (/paint|prepaint/u.test(lower)) group = 'Paint';
      else if (/composit|commit|layertree|viz/u.test(lower)) group = 'Composite/commit';
      else if (/animation|requestanimationframe|fireanimation/u.test(lower)) group = 'Animation';
      else if (/script|functioncall|runmicrotasks|v8|evaluate/u.test(lower)) group = 'Script';
      if (!group) continue;
      const durationMs = (event.dur ?? 0) / 1_000;
      const groupStats = groups[group];
      if (groupStats) {
        groupStats.durationMs += durationMs;
        groupStats.events += 1;
      }
      if (group === 'Raster') {
        const thread = threadNames.get(`${event.pid}:${event.tid}`) ?? `pid:${event.pid} tid:${event.tid}`;
        const current = rasterThreads.get(thread) ?? { durationMs: 0, events: 0 };
        current.durationMs += durationMs;
        current.events += 1;
        rasterThreads.set(thread, current);
      }
    }
    const paintEvents = durationEvents.filter((event) => event.name === 'Paint').length;
    const timerRafTickCalls = events.filter((event) => event.name === 'FunctionCall' && event.args?.data?.functionName === 'tick').length;
    const topFive = [...durationEvents].sort((left, right) => (right.dur ?? 0) - (left.dur ?? 0)).slice(0, 5).map((event) => ({
      name: event.name,
      thread: threadNames.get(`${event.pid}:${event.tid}`) ?? `pid:${event.pid} tid:${event.tid}`,
      durationMs: Number(((event.dur ?? 0) / 1_000).toFixed(3)),
      category: event.cat,
    }));
    return {
      scenario,
      durationSeconds: 5,
      categories,
      eventCount: events.length,
      paintEvents,
      paintPerSecond: paintEvents / 5,
      timerRafTickCalls,
      groups: Object.fromEntries(Object.entries(groups).map(([name, value]) => [name, {
        durationMs: Number(value.durationMs.toFixed(3)), events: value.events,
      }])),
      rasterThreads: Object.fromEntries([...rasterThreads].map(([name, value]) => [name, {
        durationMs: Number(value.durationMs.toFixed(3)), events: value.events,
      }])),
      topFive,
    };
  };
  const scenarios = ['party', 'quay24-with-lights'] as const;
  try {
    audienceCount = 50;
    setCurrentMode('PLAYING');
    media = longFxMedia;
    mediaDurationMs = 70_000;
    for (const scenario of scenarios) {
      const now = Date.now();
      const actions = scenario === 'quay24-with-lights'
        ? Array.from({ length: 24 }, (_, index) => {
          const playerId = `opaque-${index + 1}`;
          return [
            { playerId, kind: 'QUAY' as const, untilMs: now + 25_000 },
            { playerId, kind: 'DEN' as const, untilMs: now + 25_000 },
          ];
        }).flat()
        : [];
      activeCinemaHype = scenario === 'party'
        ? { enabled: true, energy: 100, partyUntilMs: now + 25_000, actions: [] }
        : { enabled: true, energy: 0, partyUntilMs: null, actions };
      const context = await browser.newContext({
        baseURL: `http://127.0.0.1:${Number(process.env.PLAYWRIGHT_OVERLAY_PORT ?? 15176)}`,
        viewport: { width: 1_080, height: 1_920 }, deviceScaleFactor: 1, reducedMotion: 'no-preference',
      });
      try {
        const page = await context.newPage();
        await intercept(page);
        await page.goto('/?mock=lobby&cinema=1&phase=PLAYING');
        await expect(page.getByTestId('cinema-stage')).toHaveAttribute('data-media-state', 'PLAYING');
        await expect(page.getByTestId('cinema-audience-slot')).toHaveCount(50);
        const expectedDancers = scenario === 'party' ? 50 : 24;
        const expectedLights = scenario === 'party' ? 50 : 24;
        await expect(page.locator('[data-testid="cinema-audience-slot"].cinema-hype-dancer')).toHaveCount(expectedDancers);
        await expect(page.locator('[data-testid="cinema-hype-light-stick"]')).toHaveCount(expectedLights);
        const video = page.getByTestId('cinema-screen-video');
        await expect(video).toBeVisible();
        await waitVideoReady(video);
        await video.evaluate((node: HTMLVideoElement) => { node.muted = true; void node.play().catch(() => undefined); });
        await expect.poll(() => video.evaluate((node: HTMLVideoElement) => node.currentTime)).toBeGreaterThan(0);
        await page.waitForTimeout(1_500);
        const session = await context.newCDPSession(page);
        const events: TraceEvent[] = [];
        session.on('Tracing.dataCollected', (payload: { value?: TraceEvent[] }) => events.push(...(payload.value ?? [])));
        const traceComplete = new Promise<void>((resolve) => session.once('Tracing.tracingComplete', () => resolve()));
        try {
          await session.send('Tracing.start', { categories, transferMode: 'ReportEvents' });
          await page.waitForTimeout(5_000);
          await session.send('Tracing.end');
          await traceComplete;
        } finally { await session.detach(); }
        const summary = summarizeTrace(scenario, events);
        writeFileSync(join(outputDirectory, `c0938-phase-on-attach-${scenario}-trace.json`), JSON.stringify({ traceEvents: events }));
        console.info(`C-0938 trace ${JSON.stringify(summary)}`);
        expect(summary.timerRafTickCalls, `${scenario}: Cinema không nên chạy vòng rAF cập nhật timer`).toBe(0);
      } finally { await context.close(); }
    }
  } finally {
    audienceCount = previousAudienceCount;
    activeCinemaHype = previousHype;
    media = previousMedia;
    mediaDurationMs = previousMediaDurationMs;
  }
});

test('C-0948 phases each new DEN light stick from the current server-adjusted clock', async ({ page }) => {
  test.setTimeout(30_000);
  const previousAudienceCount = audienceCount;
  const previousHype = activeCinemaHype;
  const startedAtMs = Date.UTC(2026, 11, 7, 0, 0, 0, 123);
  const clockOffsetMs = 137;
  try {
    await page.clock.install({ time: new Date(startedAtMs) });
    await page.setViewportSize({ width: 1_080, height: 1_920 });
    audienceCount = 50;
    activeCinemaHype = { enabled: true, energy: 0, partyUntilMs: null, actions: [] };
    setCurrentMode('WAITING');
    const intercepted = await intercept(page, false, 100, undefined, async (state) => {
      state.serverTimeMs = await page.evaluate(() => Date.now()) + clockOffsetMs;
    });
    await page.goto('/?mock=lobby&cinema=1&phase=WAITING');
    await expect.poll(() => intercepted.stateRequestCount()).toBeGreaterThan(0);
    await expect(page.locator('.cinema-hype-person .cinema-person-head')).toHaveCount(50);
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 10_000));
    await expect(page.getByTestId('cinema-hype-light-stick')).toHaveCount(0);

    await page.clock.setSystemTime(startedAtMs + 30_000);
    await page.clock.runFor(500);
    await expect(page.getByTestId('cinema-hype-light-stick')).toHaveCount(0);

    await page.evaluate(() => {
      const timelineBase = Number(document.timeline.currentTime ?? performance.now());
      const dateBase = Date.now();
      Date.now = () => dateBase + Number(document.timeline.currentTime ?? performance.now()) - timelineBase;
    });
    const firstActionAtMs = await page.evaluate(() => Date.now());
    activeCinemaHype = { ...activeCinemaHype, actions: [
      { playerId: 'opaque-1', kind: 'DEN', untilMs: firstActionAtMs + clockOffsetMs + 60_000 },
      { playerId: 'opaque-1', kind: 'QUAY', untilMs: firstActionAtMs + clockOffsetMs + 60_000 },
    ] };
    await page.clock.runFor(500);
    const firstStick = page.locator('[data-testid="cinema-hype-light-stick"][data-player-id="opaque-1"]');
    await expect(firstStick).toHaveCount(1);
    const readPhaseDelay = async (stick: Locator, playerId: string) => {
      const phase = await stick.evaluate((node, serverOffsetMs) => {
        const stage = node.closest('.cinema-stage');
        const actor = stage?.querySelector<HTMLElement>(`.cinema-hype-person[data-player-id="${node.getAttribute('data-player-id')}"]`);
        const litFrame = node.closest<HTMLElement>('.cinema-hype-lit-person');
        const animations = (frame: HTMLElement | null | undefined) => (frame?.getAnimations() ?? []).map((animation) => ({
          duration: Number(animation.effect?.getTiming().duration), startTime: Number(animation.startTime),
        }));
        return { actor: animations(actor), stick: animations(litFrame), serverNowMs: Date.now() + serverOffsetMs,
          timelineNow: Number(document.timeline.currentTime ?? performance.now()) };
      }, clockOffsetMs);
      expect(phase.actor.map((animation) => animation.duration).sort()).toEqual([475, 950]);
      expect(phase.stick.map((animation) => animation.duration).sort()).toEqual([475, 950]);
      const actorStart = phase.actor.find((animation) => animation.duration === 950)!.startTime;
      const stickStart = phase.stick.find((animation) => animation.duration === 950)!.startTime;
      expect(Math.abs(actorStart - stickStart), `${playerId} actor/stick startTime`).toBeLessThanOrEqual(20);
      const expectedStart = phase.timelineNow - (((phase.serverNowMs % 950) + 950) % 950);
      const phaseDelta = Math.abs((((stickStart - expectedStart + 475) % 950) + 950) % 950 - 475);
      expect(phaseDelta, `${playerId} server-clock phase ${JSON.stringify({ phase, stickStart, actorStart, expectedStart, phaseDelta })}`).toBeLessThanOrEqual(20);
    };
    await readPhaseDelay(firstStick, 'opaque-1');

    await page.clock.runFor(700);
    const secondActionAtMs = await page.evaluate(() => Date.now());
    const requestsBeforeSecondAction = intercepted.stateRequestCount();
    expect(Math.abs(await page.evaluate(() => Date.now()) - secondActionAtMs)).toBeLessThanOrEqual(20);
    activeCinemaHype = { ...activeCinemaHype, actions: [
      ...activeCinemaHype.actions,
      { playerId: 'opaque-2', kind: 'DEN', untilMs: secondActionAtMs + clockOffsetMs + 60_000 },
      { playerId: 'opaque-2', kind: 'QUAY', untilMs: secondActionAtMs + clockOffsetMs + 60_000 },
    ] };
    await page.clock.runFor(500);
    await expect.poll(() => intercepted.stateRequestCount()).toBeGreaterThan(requestsBeforeSecondAction);
    const secondStick = page.locator('[data-testid="cinema-hype-light-stick"][data-player-id="opaque-2"]');
    await expect(secondStick).toHaveCount(1);
    await readPhaseDelay(secondStick, 'opaque-2');
  } finally {
    audienceCount = previousAudienceCount;
    activeCinemaHype = previousHype;
  }
});

test('C-0957 keeps the hype bar in PARTY, REST, and NORMAL on its server clock', async ({ page }) => {
  test.setTimeout(30_000);
  const previousAudienceCount = audienceCount;
  const previousHype = activeCinemaHype;
  const startedAtMs = Date.UTC(2026, 11, 7, 0, 0, 0);
  const outputDirectory = resolve('E:/temp/c-0957');
  try {
    mkdirSync(outputDirectory, { recursive: true });
    await page.clock.install({ time: new Date(startedAtMs) });
    await page.setViewportSize({ width: 1_080, height: 1_920 });
    audienceCount = 50;
    activeCinemaHype = {
      enabled: true, energy: 100, partyUntilMs: null, restUntilMs: null, actions: [],
    };
    setCurrentMode('WAITING');
    // Server và trang dùng chung đồng hồ giả; không có dòng này server chạy theo giờ thật nên PARTY đã hết hạn.
    await intercept(page, false, 100, undefined, async (state) => {
      state.serverTimeMs = await page.evaluate(() => Date.now());
    });
    await page.goto('/?mock=lobby&cinema=1&phase=WAITING');
    const bar = page.getByTestId('cinema-hype-bar');
    await expect(bar).toHaveAttribute('data-phase', 'NORMAL');
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 10_000));
    const partyStartsAtMs = await page.evaluate(() => Date.now()) + 500;
    activeCinemaHype = { ...activeCinemaHype, partyUntilMs: partyStartsAtMs + 10_000, restUntilMs: partyStartsAtMs + 70_000 };
    await page.clock.runFor(500);
    await expect(bar).toHaveAttribute('data-phase', 'PARTY');
    await page.clock.runFor(150); // Thanh cập nhật mỗi 100 ms, đi qua mốc bắt đầu một nhịp.
    await expect(bar).toHaveAttribute('aria-label', 'Cả rạp quẩy, còn 10 giây');
    expect(Number(await bar.getByRole('progressbar').getAttribute('aria-valuenow'))).toBeGreaterThanOrEqual(98);
    const party = await captureC0957HypeBar(page, 'party', outputDirectory);
    expect(party.bounds!.x).toBeCloseTo(40, 0);
    expect(party.bounds!.y).toBeCloseTo(951, 0);
    expect(party.bounds!.width).toBeCloseTo(1_000, 0);
    expect(party.bounds!.height).toBeCloseTo(36, 0);
    const readBarLayout = () => bar.evaluate((node) => {
      const track = node.querySelector('.cinema-hype-track')!;
      const label = node.querySelector('.cinema-hype-label')!;
      const hint = node.querySelector('.cinema-hype-hint')!;
      const labelRect = label.getBoundingClientRect();
      const trackRect = track.getBoundingClientRect();
      const hintRect = hint.getBoundingClientRect();
      return {
        trackWidth: trackRect.width,
        labelWidth: label.clientWidth,
        labelScrollWidth: label.scrollWidth,
        hintWidth: hint.clientWidth,
        hintScrollWidth: hint.scrollWidth,
        labelTrackGap: trackRect.left - labelRect.right,
        trackHintGap: hintRect.left - trackRect.right,
      };
    });
    const partyLayout = await readBarLayout();
    expect(partyLayout.labelTrackGap).toBeCloseTo(16, 0);
    expect(partyLayout.trackHintGap).toBeCloseTo(16, 0);
    expect(partyLayout.labelScrollWidth).toBeLessThanOrEqual(partyLayout.labelWidth);
    expect(partyLayout.hintScrollWidth).toBeLessThanOrEqual(partyLayout.hintWidth);
    expect(partyLayout.trackWidth).toBeGreaterThanOrEqual(280);
    console.info(`C-0957 PARTY bbox ${JSON.stringify(party.bounds)} layout ${JSON.stringify(partyLayout)}`);

    await page.clock.fastForward(9_850);
    await expect(bar).toHaveAttribute('data-phase', 'REST');
    await expect(bar).toHaveAttribute('aria-label', 'Nghỉ lấy sức, còn 60 giây');
    await expect(bar.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '0');
    const rest = await captureC0957HypeBar(page, 'rest-60s', outputDirectory);
    expect(rest.zoomPath).toContain('c-0957-hype-rest-60s-2x.png');
    const restLayoutAt60 = await readBarLayout();
    expect(restLayoutAt60.labelTrackGap).toBeGreaterThanOrEqual(16);
    expect(restLayoutAt60.trackHintGap).toBeGreaterThanOrEqual(16);
    expect(restLayoutAt60.labelWidth).toBeGreaterThanOrEqual(236);
    expect(restLayoutAt60.labelScrollWidth).toBeLessThanOrEqual(restLayoutAt60.labelWidth);
    expect(restLayoutAt60.hintScrollWidth).toBeLessThanOrEqual(restLayoutAt60.hintWidth);

    await page.clock.fastForward(59_000);
    await expect(bar).toHaveAttribute('aria-label', 'Nghỉ lấy sức, còn 1 giây');
    const restLayoutAt1 = await readBarLayout();
    expect(restLayoutAt1.labelTrackGap).toBeGreaterThanOrEqual(16);
    expect(restLayoutAt1.trackHintGap).toBeGreaterThanOrEqual(16);
    expect(restLayoutAt1.labelWidth).toBe(restLayoutAt60.labelWidth);
    expect(restLayoutAt1.labelTrackGap).toBe(restLayoutAt60.labelTrackGap);
    expect(restLayoutAt1.trackHintGap).toBe(restLayoutAt60.trackHintGap);
    expect(restLayoutAt1.labelScrollWidth).toBeLessThanOrEqual(restLayoutAt1.labelWidth);
    expect(restLayoutAt1.hintScrollWidth).toBeLessThanOrEqual(restLayoutAt1.hintWidth);
    await page.clock.fastForward(1_000);
    await expect(bar).toHaveAttribute('data-phase', 'NORMAL');
    await expect(bar).toHaveAttribute('aria-label', 'Độ cháy, 100%');
    const normal = await captureC0957HypeBar(page, 'normal', outputDirectory);
    expect(normal.bounds!.width).toBeCloseTo(1_000, 0);
    const normalLayout = await readBarLayout();
    expect(normalLayout.labelTrackGap).toBeCloseTo(16, 0);
    expect(normalLayout.trackHintGap).toBeCloseTo(16, 0);
    expect(normalLayout.labelScrollWidth).toBeLessThanOrEqual(normalLayout.labelWidth);
    expect(normalLayout.hintScrollWidth).toBeLessThanOrEqual(normalLayout.hintWidth);
    console.info(`C-0957 REST bbox ${JSON.stringify(rest.bounds)} layout60 ${JSON.stringify(restLayoutAt60)} layout1 ${JSON.stringify(restLayoutAt1)}`);
    console.info(`C-0957 NORMAL bbox ${JSON.stringify(normal.bounds)} layout ${JSON.stringify(normalLayout)}`);

    await page.clock.setSystemTime(startedAtMs + 25_000);
    activeCinemaHype = {
      enabled: true, energy: 70, partyUntilMs: startedAtMs + 10_000,
      restUntilMs: startedAtMs + 70_000, actions: [],
    };
    await page.reload();
    await expect(page.getByTestId('cinema-hype-bar')).toHaveAttribute('data-phase', 'REST');
    await expect(page.getByTestId('cinema-hype-bar')).toHaveAttribute('aria-label', 'Nghỉ lấy sức, còn 45 giây');
  } finally {
    audienceCount = previousAudienceCount;
    activeCinemaHype = previousHype;
  }
});

test('C-0986 keeps the audience hint visible during MV playback with or without Quẩy', async ({ page }) => {
  test.setTimeout(30_000);
  const previousAudienceCount = audienceCount;
  const previousHype = activeCinemaHype;
  const previousMc = activeCinemaMc;
  const startedAtMs = Date.UTC(2026, 11, 7, 0, 0, 0);
  const outputDirectory = resolve('E:/temp/c-0986');
  mkdirSync(outputDirectory, { recursive: true });
  try {
    await page.clock.install({ time: new Date(startedAtMs) });
    await page.setViewportSize({ width: 1_080, height: 1_920 });
    audienceCount = 50;
    activeCinemaHype = { enabled: false, energy: 0, partyUntilMs: null, actions: [] };
    activeCinemaMc = { visible: false, text: null };
    await intercept(page, false, 1_000);
    setCurrentMode('WAITING');
    await page.goto('/?mock=lobby&cinema=1&phase=WAITING');
    await expect(page.getByTestId('cinema-hype-bar')).toHaveCount(0);
    await expect(page.getByTestId('cinema-idle-threshold')).toHaveText('Thả tim để lên rạp · Từ 1000 tim vào hàng chờ');

    activeCinemaHype = { enabled: true, energy: 45, partyUntilMs: null, actions: [] };
    await page.goto('/?mock=lobby&cinema=1&phase=WAITING');
    const waitingBar = page.getByTestId('cinema-hype-bar');
    await expect(waitingBar).toHaveAttribute('data-hint', 'command');
    await expect(waitingBar.locator('[data-hint-copy="command"]')).toHaveText('Gõ "QUẨY"');
    await expect(waitingBar.locator('[data-hint-copy="threshold"]')).toHaveAttribute('aria-hidden', 'true');
    expect(await waitingBar.locator('[data-hint-copy="threshold"]').evaluate((node) => getComputedStyle(node).opacity)).toBe('0');
    await page.screenshot({ path: join(resolve('E:/temp/c-0986'), 'hype-bar-waiting-command.png'), animations: 'disabled' });
    await page.clock.runFor(8_000);
    await expect(waitingBar).toHaveAttribute('data-hint', 'command');

    setCurrentMode('PLAYING');
    await page.goto('/?mock=lobby&cinema=1&phase=PLAYING');

    const bar = page.getByTestId('cinema-hype-bar');
    const command = bar.locator('[data-hint-copy="command"]');
    const threshold = bar.locator('[data-hint-copy="threshold"]');
    await expect(bar).toHaveAttribute('data-hint', 'command');
    await expect(command).toBeVisible();
    await expect(command).toHaveText('Gõ "QUẨY"');
    await page.screenshot({ path: join(resolve('E:/temp/c-0986'), 'hype-bar-playing-command.png'), animations: 'disabled' });
    const initialLayout = await bar.evaluate((node) => {
      const hint = node.querySelector<HTMLElement>('.cinema-hype-hint')!;
      return { bounds: node.getBoundingClientRect().toJSON(), hintWidth: hint.clientWidth, hintScrollWidth: hint.scrollWidth,
        transition: getComputedStyle(hint.firstElementChild!).transitionDuration };
    });
    expect(initialLayout.bounds).toMatchObject({ x: 40, y: 951, width: 1_000, height: 36 });
    expect(initialLayout.hintWidth).toBe(340);
    expect(initialLayout.hintScrollWidth).toBeLessThanOrEqual(initialLayout.hintWidth);
    expect(initialLayout.transition).toBe('0.3s');

    await page.clock.runFor(8_000);
    await expect(bar).toHaveAttribute('data-hint', 'threshold');
    await expect(threshold).toBeVisible();
    await expect(threshold).toHaveText('Đủ 1000 tim là có ghế');
    await page.screenshot({ path: join(resolve('E:/temp/c-0986'), 'hype-bar-playing-threshold.png'), animations: 'disabled' });
    const nextLayout = await bar.evaluate((node) => {
      const hint = node.querySelector<HTMLElement>('.cinema-hype-hint')!;
      return { width: node.getBoundingClientRect().width, hintWidth: hint.clientWidth, hintScrollWidth: hint.scrollWidth };
    });
    expect(nextLayout.width).toBe(1_000);
    expect(nextLayout.hintWidth).toBe(340);
    expect(nextLayout.hintScrollWidth).toBeLessThanOrEqual(nextLayout.hintWidth);

    await page.emulateMedia({ reducedMotion: 'reduce' });
    expect(Number.parseFloat(await command.evaluate((node) => getComputedStyle(node).transitionDuration))).toBeLessThanOrEqual(0.0001);
    await page.clock.runFor(8_000);
    await expect(bar).toHaveAttribute('data-hint', 'command');

    activeCinemaHype = { enabled: false, energy: 0, partyUntilMs: null, actions: [] };
    await page.reload();
    await expect(bar).toHaveCount(1);
    await expect(bar).toHaveClass(/is-prompt-only/u);
    await expect(bar).toHaveText('Thả tim để có ghế · Đủ 1000 tim là vào rạp');
    await page.screenshot({ path: join(resolve('E:/temp/c-0986'), 'hype-bar-playing-off.png'), animations: 'disabled' });
    await expect(bar.getByRole('progressbar')).toHaveCount(0);
    await expect(page.getByTestId('cinema-idle-threshold')).toHaveCount(0);
    const promptBounds = await bar.boundingBox();
    expect(promptBounds).toMatchObject({ x: 40, y: 951, width: 1_000, height: 36 });

    activeCinemaMc = { visible: true, text: 'MC đang nhắc khán giả' };
    await page.reload();
    const bubble = page.locator('.cinema-mc-layer[data-visible="true"] .cinema-mc-bubble');
    await expect(bubble).toBeVisible();
    await bubble.evaluate((node) => {
      const barNode = document.querySelector<HTMLElement>('.cinema-hype-bar');
      if (!barNode) throw new Error('Không tìm thấy dòng nhắc tim khi Quẩy đang tắt.');
      const promptRect = barNode.getBoundingClientRect();
      Object.defineProperty(node, 'getBoundingClientRect', { configurable: true, value: () => promptRect });
    });
    await page.clock.runFor(450);
    await expect(bar).toHaveAttribute('data-yielded', 'true');

    activeCinemaMc = { visible: false, text: null };
    activeCinemaHype = { enabled: true, energy: 80, partyUntilMs: Date.now() + 10_000,
      restUntilMs: Date.now() + 40_000, actions: [] };
    await page.reload();
    await expect(bar).toHaveAttribute('data-phase', 'PARTY');
    await page.screenshot({ path: join(outputDirectory, 'hype-bar-party.png'), animations: 'disabled' });
    const restNow = Date.now();
    activeCinemaHype = { enabled: true, energy: 0, partyUntilMs: restNow - 1_000,
      restUntilMs: restNow + 29_000, actions: [] };
    await page.reload();
    await expect(bar).toHaveAttribute('data-phase', 'REST');
    await expect(bar.locator('.cinema-hype-label')).toHaveText(/NGHỈ LẤY SỨC · (?:29|30)s/u);
    await page.screenshot({ path: join(outputDirectory, 'hype-bar-rest-30s.png'), animations: 'disabled' });
  } finally {
    audienceCount = previousAudienceCount;
    activeCinemaHype = previousHype;
    activeCinemaMc = previousMc;
  }
});

test('C-0986 keeps one exposed light stick above the house dim without changing the audience', async ({ page, browser }) => {
  test.setTimeout(120_000);
  const oldCount = audienceCount, oldHype = activeCinemaHype, oldFx = activeFx, oldMc = activeCinemaMc;
  const oldPoll = activeCinemaPoll, oldMode = currentMode, oldMedia = media, oldDuration = mediaDurationMs;
  const output = resolve('E:/temp/c-0986'), sampleDirectory = process.env.C0990_SAMPLE_DIR?.trim() || '',
    staticVideo = join(getE2eTempDirectory(), 'cinema-overlay-c0986-static.mp4');
  mkdirSync(output, { recursive: true });
  const freeze = () => page.addStyleTag({ content: '*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}' });
  try {
    execFileSync('ffmpeg', ['-hide_banner','-loglevel','error','-y','-f','lavfi','-i','color=c=0x2ba6db:size=640x360:rate=30:duration=70','-an','-c:v','libx264','-preset','ultrafast','-pix_fmt','yuv420p','-movflags','+faststart',staticVideo], { stdio:'pipe' });
    media = readFileSync(staticVideo); mediaDurationMs = 70_000;
    await page.setViewportSize({ width:1080, height:1920 }); await page.emulateMedia({ reducedMotion:'reduce' });
    await page.routeWebSocket('**/ws', socket => { void socket.close(); }); await intercept(page); setCurrentMode('PLAYING');
    for (const count of [1,24,50]) {
      audienceCount = count; activeCinemaHype = { enabled:true, energy:80, partyUntilMs:Date.now()+60_000, actions:[] };
      activeFx = { ...DEFAULT_CINEMA_FX, lightsMode:'MANUAL', manualLightsOn:true, dimPercent:55, sparkleEnabled:false, videoSpillEnabled:false };
      await page.goto('/?mock=lobby&cinema=1&phase=PLAYING'); await freeze();
      await expect(page.getByTestId('cinema-audience-slot')).toHaveCount(count);
      await expect(page.getByTestId('cinema-hype-light-stick')).toHaveCount(count,{timeout:20_000});
      await expect(page.locator('.cinema-hype-person [data-testid="cinema-hype-light-stick"]')).toHaveCount(0);
      await expect(page.getByTestId('cinema-house-dim')).toHaveCSS('opacity','0');
      const geometry = await page.evaluate(() => {
        const sticks=[...document.querySelectorAll<HTMLElement>('[data-testid="cinema-hype-light-stick"]')];
        const pairs=sticks.map(stick=>{
          const r=stick.getBoundingClientRect(), seat=stick.dataset.seatId??'', exposed=Number(stick.dataset.stickExposedHeight);
          const blur=Number.parseFloat(getComputedStyle(stick).getPropertyValue('--hype-stick-blur'))||0, bleed=Math.max(2,Math.ceil(blur*2+3));
          const person=document.querySelector<HTMLElement>('.cinema-hype-person[data-seat-id="'+seat+'"]');
          const expected=[Number(stick.dataset.stickPivotX)-Number(stick.dataset.stickWidth)/2,Number(stick.dataset.stickTop),Number(stick.dataset.stickWidth),exposed];
          const delta=Math.max(Math.abs(r.left-expected[0]!),Math.abs(r.top-expected[1]!),Math.abs(r.width-expected[2]!),Math.abs(r.height-expected[3]!));
          const y=r.top+Math.min(exposed-1,Math.max(1,Math.min(4,exposed/2))), x=r.left+r.width/2;
          const clamp=(a:number,b:number):[number,number]=>[Math.max(3,Math.min(1076,Math.floor(a))),Math.max(3,Math.min(1916,Math.floor(b)))];
          return { seat,row:Number(stick.dataset.row),top:Number(stick.dataset.stickTop),exposed,delta,entered:person?.dataset.entryComplete==='true',
            clip:getComputedStyle(stick).clipPath,mask:getComputedStyle(stick).maskImage,origin:getComputedStyle(stick).transformOrigin,
            z:getComputedStyle(stick.parentElement!).zIndex, sample:[Math.floor(x),Math.floor(r.top+Math.max(1,Math.min(exposed-1,exposed/2)))] as [number,number],
            glow:[4,5,6].flatMap(d=>[{side:'left',point:clamp(r.left-d,y)},{side:'right',point:clamp(r.right+d,y)},{side:'top',point:clamp(x,r.top-d)}]),
            maskRect:{name:'stick-'+seat,x:Math.max(0,Math.floor(r.left-bleed)),y:Math.max(0,Math.floor(r.top-bleed)),width:Math.ceil(r.width+bleed*2),height:Math.ceil(r.height+bleed*2)} };
        });
        const rect=(node:Element,name:string)=>{const r=node.getBoundingClientRect();return {name,x:Math.floor(r.left),y:Math.floor(r.top),width:Math.ceil(r.width),height:Math.ceil(r.height)};};
        const heads=[...document.querySelectorAll('.cinema-audience:not(.cinema-audience-reflection-source) .cinema-person-head')].map(node=>rect(node,'head'));
        const chairs=[...document.querySelectorAll('.cinema-audience:not(.cinema-audience-reflection-source) .cinema-seat')].map(node=>rect(node,'chair'));
        const selected=pairs.filter(pair=>pair.exposed>=4);
        return {pairs,samples:selected.map(pair=>pair.sample),glow:selected.flatMap(pair=>pair.glow),masks:pairs.map(pair=>pair.maskRect),heads,chairs};
      });
      expect(geometry.pairs).toHaveLength(count);
      expect(geometry.pairs.every(pair=>pair.entered&&(pair.row===1||pair.exposed>0)&&pair.delta<=1&&pair.clip==='none'&&pair.mask==='none'
        &&pair.origin.endsWith('px')&&pair.z===String(pair.row)&&(pair.row!==1||pair.top>=994)),JSON.stringify(geometry.pairs)).toBe(true);
      if (count === 50) console.info('C-1014 row-one exposed sticks (reported only; sample A does not require row-one exposure) '
        +JSON.stringify(geometry.pairs.filter((pair) => pair.row === 1).map((pair) => ({ seat: pair.seat, exposed: pair.exposed }))));
      await page.locator('.cinema-nameplates').evaluate(node=>{(node as HTMLElement).style.visibility='hidden';});
      const lightPng=await page.screenshot({path:join(output,'hype-sticks-'+count+'-lights-on.png')});
      if (count === 50 && sampleDirectory) {
        mkdirSync(sampleDirectory, { recursive: true });
        await page.locator('.cinema-nameplates').evaluate((node) => (node as HTMLElement).style.removeProperty('visibility'));
        const tallGeometry = await page.evaluate(() => {
          const results: Array<{ seat: string; row: number; top: number; protrusion: number; required: number }> = [];
          for (const stick of document.querySelectorAll<HTMLElement>('[data-testid="cinema-hype-light-stick"]')) {
            const seat = stick.dataset.seatId ?? '';
            const frame = stick.parentElement;
            const person = document.querySelector<HTMLElement>(`.cinema-hype-person[data-seat-id="${seat}"]`);
            const label = person?.dataset.playerId ? document.querySelector<HTMLElement>(`.cinema-nameplate[data-player-id="${person.dataset.playerId}"]`) : null;
            if (!frame || !person || !label) continue;
            const frameTop = Number.parseFloat(frame.style.top) || 0;
            const labelRect = label.getBoundingClientRect();
            const headWidth = Number(person.dataset.headWidth) || 1;
            const required = headWidth * 0.55;
            const top = Math.max(994, labelRect.top - headWidth * 0.6);
            const oldBottom = (Number.parseFloat(stick.style.top) || 0) + (Number.parseFloat(stick.style.height) || 0);
            const localTop = top - frameTop;
            stick.style.top = `${localTop}px`;
            stick.style.height = `${Math.max(1, oldBottom - localTop)}px`;
            results.push({ seat, row: Number(stick.dataset.row), top, protrusion: labelRect.top - top, required });
          }
          return results;
        });
        expect(tallGeometry.length).toBe(50);
        expect(tallGeometry.every((item) => item.top >= 994 && (item.row === 1 || item.protrusion >= item.required * 0.999)), JSON.stringify(tallGeometry)).toBe(true);
        await page.screenshot({ path: join(sampleDirectory, 'mau-que-A.png') });

        const sideGeometry = await page.evaluate(() => {
          const labels = [...document.querySelectorAll<HTMLElement>('.cinema-nameplate[data-player-id]')];
          const candidates = [...document.querySelectorAll<HTMLElement>('[data-testid="cinema-hype-light-stick"]')].map((stick) => {
            const seat = stick.dataset.seatId ?? '';
            const frame = stick.parentElement;
            const person = document.querySelector<HTMLElement>(`.cinema-hype-person[data-seat-id="${seat}"]`);
            const label = labels.find((node) => node.dataset.playerId === person?.dataset.playerId);
            if (!frame || !person || !label) return null;
            const labelRect = label.getBoundingClientRect();
            const headWidth = Number(person.dataset.headWidth) || 1;
            const frameRect = frame.getBoundingClientRect();
            const width = Number.parseFloat(stick.style.width) || 8;
            const top = Math.max(994, labelRect.top - headWidth * 0.55);
            const bottom = labelRect.top + Math.min(labelRect.height * 0.35, headWidth * 0.2);
            const height = Math.max(1, bottom - top);
            const sides = [labelRect.right + 4, labelRect.left - 4 - width];
            for (const left of sides) {
              const candidate = { left, right: left + width, top, bottom: top + height };
              if (candidate.left < 2 || candidate.right > 1078) continue;
              const collides = labels.some((other) => other !== label && (() => {
                const rect = other.getBoundingClientRect();
                return candidate.left < rect.right && candidate.right > rect.left && candidate.top < rect.bottom && candidate.bottom > rect.top;
              })());
              if (collides) continue;
              const localLeft = left - frameRect.left;
              const localTop = top - frameRect.top;
              stick.style.left = `${localLeft}px`;
              stick.style.top = `${localTop}px`;
              stick.style.height = `${height}px`;
              return { seat, side: left > labelRect.right ? 'right' : 'left', left, labelEdge: left > labelRect.right ? labelRect.right : labelRect.left,
                gap: left > labelRect.right ? left - labelRect.right : labelRect.left - (left + width), top, bottom: top + height, headWidth };
            }
            return null;
          });
          const selected = candidates.find((candidate) => candidate !== null) ?? null;
          if (selected) for (const stick of document.querySelectorAll<HTMLElement>('[data-testid="cinema-hype-light-stick"]'))
            if (stick.dataset.seatId !== selected.seat) stick.style.visibility = 'hidden';
          return { selected, available: candidates.filter((candidate) => candidate !== null).length };
        });
        expect(sideGeometry.selected, JSON.stringify(sideGeometry)).not.toBeNull();
        expect(sideGeometry.selected!.gap).toBeCloseTo(4, 0);
        expect(sideGeometry.selected!.bottom).toBeGreaterThan(sideGeometry.selected!.top);
        await page.screenshot({ path: join(sampleDirectory, 'mau-que-B.png') });
      }
      activeFx={...activeFx,manualLightsOn:false}; await page.reload(); await freeze();
      await expect(page.getByTestId('cinema-hype-light-stick')).toHaveCount(count);
      await expect(page.getByTestId('cinema-house-dim')).toHaveCSS('opacity','0.55');
      await expect(page.locator('.cinema-hype-lit-sticks')).toHaveCSS('opacity','1');
      await page.locator('.cinema-nameplates').evaluate(node=>{(node as HTMLElement).style.visibility='hidden';});
      const darkPng=await page.screenshot({path:join(output,'hype-sticks-'+count+'-dark-55.png')});
      await page.locator('.cinema-hype-lit-sticks').evaluate(node=>{(node as HTMLElement).style.visibility='hidden';});
      const refPng=await page.screenshot({path:join(output,'hype-sticks-'+count+'-dark-reference-55.png')});
      await page.locator('.cinema-hype-lit-sticks').evaluate(node=>{(node as HTMLElement).style.removeProperty('visibility');});
      const light=samplePngRegionMeans(lightPng,geometry.samples), dark=samplePngRegionMeans(darkPng,geometry.samples);
      const ratios=dark.map((v,i)=>v/Math.max(1,light[i]??0)), gl=samplePngRegionMeans(lightPng,geometry.glow.map(x=>x.point));
      const gd=samplePngRegionMeans(darkPng,geometry.glow.map(x=>x.point)), gr=samplePngRegionMeans(refPng,geometry.glow.map(x=>x.point));
      const deltas=gd.map((v,i)=>v-(gr[i]??0));
      const glow=['left','right','top'].map(side=>{const ids=geometry.glow.flatMap((g,i)=>g.side===side?[i]:[]);
        const i=ids.reduce((best,next)=>deltas[next]!>deltas[best]!?next:best,ids[0]??0);return {side,light:gl[i]??0,delta:deltas[i]??0};});
      expect(light.every(v=>v>40),JSON.stringify(light)).toBe(true);
      expect(ratios.every(v=>v>=.95),JSON.stringify(ratios)).toBe(true);
      expect(glow.every(v=>v.light>=12&&v.delta>.05),JSON.stringify(glow)).toBe(true);
      const other=[...geometry.heads,...geometry.chairs,{name:'wall',x:24,y:300,width:32,height:32},{name:'screen',x:500,y:500,width:32,height:32}];
      const raw=samplePngRectDeltas(refPng,darkPng,other), outside=samplePngRectDeltas(refPng,darkPng,other,geometry.masks);
      const maxOther=Math.max(0,...outside.map(v=>v.max));
      expect(maxOther,JSON.stringify({raw,outside})).toBeLessThanOrEqual(2);
      console.info('C-0986 single-stick pixel evidence '+JSON.stringify({count,light,dark,ratios,glow,maxOther}));
    }
    await page.emulateMedia({reducedMotion:'no-preference'}); audienceCount=50;
    activeFx={...DEFAULT_CINEMA_FX,lightsMode:'MANUAL',manualLightsOn:false,dimPercent:55,sparkleEnabled:false,videoSpillEnabled:false};
    activeCinemaHype={enabled:true,energy:80,partyUntilMs:Date.now()+60_000,actions:[]};
    await page.goto('/?mock=lobby&cinema=1&phase=PLAYING');
      await expect(page.locator('.cinema-hype-lit-sticks .cinema-hype-lit-stick')).toHaveCount(50, { timeout: 20_000 });
    await expect(page.locator('.cinema-hype-person[data-entry-complete="true"]')).toHaveCount(50);
    const drift=await page.evaluate(async()=>{
      const people=[...document.querySelectorAll<HTMLElement>('.cinema-hype-person')],sticks=[...document.querySelectorAll<HTMLElement>('.cinema-hype-lit-person')];
      let max=0,worst:unknown=null; for(let f=0;f<36;f++){await new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()));
        for(const person of people){const stick=sticks.find(node=>node.dataset.seatId===person.dataset.seatId);if(!stick)throw new Error('Thiếu stick '+person.dataset.seatId);
          const a=person.getBoundingClientRect(),b=stick.getBoundingClientRect();
          const delta=Math.max(Math.abs(a.left-b.left),Math.abs(a.top-b.top),Math.abs(a.right-b.right),Math.abs(a.bottom-b.bottom));
          if(delta>max){max=delta;worst={seat:person.dataset.seatId,personHopHeight:person.dataset.hopHeight,stickHopHeight:stick.dataset.hopHeight,person:[a.left,a.top,a.right,a.bottom],stick:[b.left,b.top,b.right,b.bottom],
            personStyle:{left:person.style.left,top:person.style.top,width:person.style.width,height:person.style.height,origin:getComputedStyle(person).transformOrigin,transform:getComputedStyle(person).transform,translate:getComputedStyle(person).translate,rotate:getComputedStyle(person).rotate,scale:getComputedStyle(person).scale},
            stickStyle:{left:stick.style.left,top:stick.style.top,width:stick.style.width,height:stick.style.height,origin:getComputedStyle(stick).transformOrigin,transform:getComputedStyle(stick).transform,translate:getComputedStyle(stick).translate,rotate:getComputedStyle(stick).rotate,scale:getComputedStyle(stick).scale},
            personAnimations:person.getAnimations().map(animation=>({duration:animation.effect?.getTiming().duration,startTime:animation.startTime,currentTime:animation.currentTime,frames:(animation.effect as KeyframeEffect|null)?.getKeyframes()})),
            stickAnimations:stick.getAnimations().map(animation=>({duration:animation.effect?.getTiming().duration,startTime:animation.startTime,currentTime:animation.currentTime,frames:(animation.effect as KeyframeEffect|null)?.getKeyframes()}))};}}}
      return {max,worst};
    });
    expect(drift.max,JSON.stringify(drift)).toBeLessThanOrEqual(1);

    const origin=new URL(page.url()).origin, videoContext=await browser.newContext({viewport:{width:1080,height:1920},recordVideo:{dir:output,size:{width:1080,height:1920}}});
    const videoPage=await videoContext.newPage(), recorded=videoPage.video();
    try{await intercept(videoPage);await videoPage.goto(new URL('/?mock=lobby&cinema=1&phase=PLAYING',origin).href);
      await expect(videoPage.getByTestId('cinema-hype-light-stick')).toHaveCount(50, { timeout: 20_000 });
      await expect(videoPage.getByTestId('cinema-house-dim')).toHaveCSS('opacity','0.55');await videoPage.waitForTimeout(12_000);
    }finally{await videoContext.close();}
    const rawVideo=await recorded!.path(),video=join(output,'hype-party-dark-10s-1080x1920.mp4');
    execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-ss','2','-i',rawVideo,'-t','10','-an','-c:v','libx264','-preset','ultrafast','-crf','23','-pix_fmt','yuv420p','-movflags','+faststart',video],{stdio:'pipe'});
    rmSync(rawVideo,{force:true});
    const duration=Number(execFileSync('ffprobe',['-hide_banner','-loglevel','error','-show_entries','format=duration','-of','default=noprint_wrappers=1:nokey=1',video],{encoding:'utf8'}).trim());
    expect(duration).toBeGreaterThanOrEqual(9.9);expect(duration).toBeLessThanOrEqual(10.1);

    const transition=await browser.newContext({viewport:{width:1080,height:1920},reducedMotion:'reduce',recordVideo:{dir:output,size:{width:1080,height:1920}}});
    const transitionPage=await transition.newPage(),transitionVideo=transitionPage.video(),started=Date.now();
    try{activeFx={...DEFAULT_CINEMA_FX,lightsMode:'MANUAL',manualLightsOn:false,dimPercent:55,sparkleEnabled:false,videoSpillEnabled:false};
      await intercept(transitionPage);await transitionPage.goto(new URL('/?mock=lobby&cinema=1&phase=PLAYING',origin).href);
      await transitionPage.addStyleTag({content:'*,*::before,*::after{animation:none!important;transition:none!important}.cinema-house-dim{transition:opacity var(--house-ms,2500ms) ease-in-out!important}.cinema-hype-lit-sticks{opacity:1!important;visibility:visible!important;transition:none!important}'});
      await expect(transitionPage.getByTestId('cinema-hype-light-stick')).toHaveCount(50, { timeout: 20_000 });
      const point: readonly [number, number] = [540, 928];
      await transitionPage.waitForTimeout(400);const offset=(Date.now()-started)/1000;
      activeFx={...activeFx,manualLightsOn:true};activeModeRevision+=1;
      await expect(transitionPage.getByTestId('cinema-stage')).toHaveAttribute('data-lights','on');
      await expect(transitionPage.locator('.cinema-hype-lit-sticks')).toHaveCSS('opacity','1');
      await transitionPage.waitForTimeout(2700);await transition.close();
      const raw=await transitionVideo!.path(),final=join(output,'hype-stick-house-transition-2.5s.mp4');
      const luma=sampleVideoPointLuma(raw,point,offset,2.8),jumps=luma.slice(1).map((v,i)=>Math.abs(v-luma[i]!)/Math.max(20,v,luma[i]!));
      const max=Math.max(0,...jumps);
      const worstIndex=jumps.indexOf(max);
      execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-i',raw,'-an','-c:v','libx264','-preset','ultrafast','-crf','23','-pix_fmt','yuv420p','-movflags','+faststart',final],{stdio:'pipe'});
      rmSync(raw,{force:true});expect(luma.length).toBeGreaterThan(40);expect(max,JSON.stringify({point,offset,worstIndex,window:luma.slice(Math.max(0,worstIndex-2),worstIndex+5)})).toBeLessThanOrEqual(.05);
      console.info('C-0986 house transition '+JSON.stringify({point,frames:luma.length,max,video:final}));
    }finally{if(!transition.pages().every(open=>open.isClosed()))await transition.close();}
  }finally{
    audienceCount=oldCount;activeCinemaHype=oldHype;activeFx=oldFx;activeCinemaMc=oldMc;activeCinemaPoll=oldPoll;
    setCurrentMode(oldMode);media=oldMedia;mediaDurationMs=oldDuration;rmSync(staticVideo,{force:true});
  }
});

test('C-0986 interleaves Chromium CPU samples for origin/main and the party branch', async ({ browser }) => {
  test.setTimeout(240_000);
  const baselineUrl = process.env.C0986_MAIN_OVERLAY_URL?.trim();
  test.skip(!baselineUrl, 'C-0986 CPU comparison requires C0986_MAIN_OVERLAY_URL pointing to a detached origin/main overlay.');
  const branchUrl = `http://127.0.0.1:${Number(process.env.PLAYWRIGHT_OVERLAY_PORT ?? 15_176)}`;
  const logicalCpuCount = cpus().length;
  const previousAudienceCount = audienceCount;
  const previousHype = activeCinemaHype;
  const previousFx = activeFx;
  const previousMode = currentMode;
  const previousMedia = media;
  const previousMediaDuration = mediaDurationMs;
  const readCpu = async () => {
    const cdp = await browser.newBrowserCDPSession();
    try {
      const { processInfo } = await cdp.send('SystemInfo.getProcessInfo') as {
        processInfo: Array<{ id: number; type: string; cpuTime: number }>;
      };
      return new Map(processInfo.map(({ id, type, cpuTime }) => [id, { type, cpuTime }]));
    } finally { await cdp.detach(); }
  };
  const measure = async (label: 'origin/main' | 'codex2', origin: string) => {
    audienceCount = 50;
    const now = Date.now();
    activeCinemaHype = { enabled: true, energy: 100, partyUntilMs: now + 45_000, actions: [] };
    activeFx = { ...DEFAULT_CINEMA_FX, lightsMode: 'MANUAL', manualLightsOn: false, dimPercent: 55,
      sparkleEnabled: false, videoSpillEnabled: false };
    setCurrentMode('PLAYING');
    media = longFxMedia;
    mediaDurationMs = 70_000;
    const context = await browser.newContext({ baseURL: origin, viewport: { width: 1_080, height: 1_920 },
      deviceScaleFactor: 1, reducedMotion: 'no-preference' });
    try {
      const page = await context.newPage();
      await intercept(page);
      await page.goto('/?mock=lobby&cinema=1&phase=PLAYING');
      await expect(page.getByTestId('cinema-audience-slot')).toHaveCount(50);
      await expect(page.locator('[data-testid="cinema-hype-light-stick"]')).toHaveCount(50);
      await expect(page.getByTestId('cinema-house-dim')).toHaveCSS('opacity', '0.55');
      const video = page.getByTestId('cinema-screen-video');
      await expect(video).toBeVisible();
      await waitVideoReady(video);
      await video.evaluate((node: HTMLVideoElement) => { node.muted = true; void node.play().catch(() => undefined); });
      await expect.poll(() => video.evaluate((node: HTMLVideoElement) => node.currentTime)).toBeGreaterThan(0);
      await page.waitForTimeout(1_000);
      const before = await readCpu();
      const startedAt = Date.now();
      await page.waitForTimeout(30_000);
      const elapsedMs = Date.now() - startedAt;
      const after = await readCpu();
      let cpuSeconds = 0;
      const byType: Record<string, number> = {};
      for (const [id, process] of after) {
        const earlier = before.get(id);
        if (!earlier || earlier.type !== process.type) continue;
        const seconds = Math.max(0, process.cpuTime - earlier.cpuTime);
        cpuSeconds += seconds;
        const type = process.type === 'gpu-process' ? 'gpu' : process.type;
        byType[type] = (byType[type] ?? 0) + seconds;
      }
      return { label, elapsedMs, cpuSeconds, cpuPercent: cpuSeconds / (elapsedMs / 1_000) / logicalCpuCount * 100,
        processCpuByType: Object.fromEntries(Object.entries(byType).map(([type, seconds]) =>
          [type, seconds / (elapsedMs / 1_000) / logicalCpuCount * 100])) };
    } finally { await context.close(); }
  };
  try {
    const samples = [];
    for (const label of ['origin/main', 'codex2', 'origin/main', 'codex2'] as const) {
      samples.push(await measure(label, label === 'origin/main' ? baselineUrl! : branchUrl));
    }
    const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / Math.max(values.length, 1);
    const mainMean = mean(samples.filter((sample) => sample.label === 'origin/main').map((sample) => sample.cpuPercent));
    const branchMean = mean(samples.filter((sample) => sample.label === 'codex2').map((sample) => sample.cpuPercent));
    const deltaPp = branchMean - mainMean;
    console.info(`C-0986 interleaved main-vs-branch Chromium CPU (30s each, ${logicalCpuCount} logical CPUs): ${JSON.stringify({
      mainMeanPct: mainMean, branchMeanPct: branchMean, deltaPp, samples,
    })}`);
    expect(deltaPp, `CPU nhánh tăng hơn 1 điểm %; dừng tại đây và báo coordinator, không đổi hướng: ${JSON.stringify(samples)}`)
      .toBeLessThanOrEqual(1);
  } finally {
    audienceCount = previousAudienceCount;
    activeCinemaHype = previousHype;
    activeFx = previousFx;
    currentMode = previousMode;
    media = previousMedia;
    mediaDurationMs = previousMediaDuration;
  }
});

test('C-0990 keeps visible sticks paired with completed seat entries while fifty people arrive', async ({ page }) => {
  test.setTimeout(15_000);
  const oldCount = audienceCount, oldHype = activeCinemaHype, oldFx = activeFx, oldMode = currentMode;
  try {
    audienceCount = 0;
    activeCinemaHype = { enabled: true, energy: 100, partyUntilMs: Date.now() + 45_000, actions: [] };
    activeFx = { ...DEFAULT_CINEMA_FX, lightsMode: 'MANUAL', manualLightsOn: false, dimPercent: 55,
      sparkleEnabled: false, videoSpillEnabled: false };
    setCurrentMode('PLAYING');
    await page.setViewportSize({ width: 1_080, height: 1_920 });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await intercept(page);
    await page.goto('/?mock=lobby&cinema=1&phase=PLAYING');
    await expect(page.getByTestId('cinema-audience-slot')).toHaveCount(0);
    await expect(page.getByTestId('cinema-hype-light-stick')).toHaveCount(0);
    audienceCount = 50;
    activeModeRevision += 1;
    let maxOrphans = 0;
    for (let sample = 0; sample < 60; sample += 1) {
      await page.waitForTimeout(100);
      const orphans = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('[data-testid="cinema-hype-light-stick"]')]
        .filter((stick) => Number.parseFloat(getComputedStyle(stick).opacity) >= 0.9
          && document.querySelector<HTMLElement>('.cinema-hype-person[data-seat-id="' + (stick.dataset.seatId ?? '') + '"]')
            ?.dataset.entryComplete !== 'true').length);
      maxOrphans = Math.max(maxOrphans, orphans);
    }
    await expect(page.getByTestId('cinema-audience-slot')).toHaveCount(50);
    await expect(page.getByTestId('cinema-hype-light-stick')).toHaveCount(50);
    expect(maxOrphans, 'Visible sticks before their person finishes entering').toBe(0);
    console.info('C-0990 arrival orphan samples ' + JSON.stringify({ samples: 60, intervalMs: 100, seconds: 6, maxOrphans }));
  } finally {
    audienceCount = oldCount; activeCinemaHype = oldHype; activeFx = oldFx; setCurrentMode(oldMode);
  }
});

test('C-1011 keeps a new name hidden until its character is ready, then starts both together', async ({ page }) => {
  test.setTimeout(15_000);
  const oldCount = audienceCount;
  const oldHype = activeCinemaHype;
  const oldFx = activeFx;
  const oldMode = currentMode;
  const oldSprites = activeAudienceSpriteIds;
  const firstAudiencePlayerId = `opaque-${CINEMA_SLOT_PRIORITY.A[0]! + 1}`;
  let releaseSprite = () => {};
  const spriteGate = new Promise<void>((resolve) => { releaseSprite = resolve; });
  try {
    audienceCount = 1;
    activeAudienceSpriteIds = { [firstAudiencePlayerId]: 'chibi-002-a124' };
    activeCinemaHype = { enabled: false, energy: 0, partyUntilMs: null, actions: [] };
    activeFx = DEFAULT_CINEMA_FX;
    setCurrentMode('WAITING');
    await page.setViewportSize({ width: 1_080, height: 1_920 });
    await intercept(page);
    await page.route('**/assets/chibi-clean-back/*.png*', async (route) => {
      await spriteGate;
      await route.fulfill({ status: 200, contentType: 'image/svg+xml', body: defaultMcFixture });
    });
    const spriteRequest = page.waitForRequest((request) => request.url().includes('/assets/chibi-clean-back/'));
    await page.goto('/?mock=lobby&cinema=1&phase=WAITING', { waitUntil: 'domcontentloaded' });
    await spriteRequest;

    const nameplate = page.locator(`.cinema-nameplate[data-player-id="${firstAudiencePlayerId}"]`);
    await expect(nameplate).toHaveCount(1);
    await expect(nameplate).toHaveAttribute('data-enter', '');
    await expect(nameplate).not.toHaveAttribute('data-ready', '');
    await expect(nameplate).toHaveCSS('visibility', 'hidden');
    await expect(page.locator(`.cinema-hype-person[data-player-id="${firstAudiencePlayerId}"] .cinema-person-head`)).toHaveCount(0);

    releaseSprite();
    await expect(nameplate).toHaveAttribute('data-ready', '', { timeout: 10_000 });
    const head = page.locator(`.cinema-hype-person[data-player-id="${firstAudiencePlayerId}"] .cinema-person-head`);
    await expect(head).toBeAttached();
    const readStarts = () => page.evaluate((playerId) => {
      const name = document.querySelector<HTMLElement>(`.cinema-nameplate[data-player-id="${playerId}"]`);
      const image = document.querySelector<HTMLElement>(`.cinema-hype-person[data-player-id="${playerId}"] .cinema-person-head`);
      if (!name || !image) return false;
      const animation = (element: HTMLElement) => element.getAnimations().map((entry) => ({
        startTime: entry.startTime,
        currentTime: entry.currentTime,
        duration: entry.effect?.getTiming().duration ?? null,
        delay: entry.effect?.getTiming().delay ?? null,
      }));
      return { name: animation(name), head: animation(image), visibility: getComputedStyle(name).visibility };
    }, firstAudiencePlayerId);
    await expect.poll(async () => {
      const current = await readStarts();
      if (current === false) return false;
      return current.name[0]?.startTime !== null && current.name[0]?.startTime !== undefined
        && current.head[0]?.startTime !== null && current.head[0]?.startTime !== undefined;
    }).toBe(true);
    const starts = await readStarts();
    if (starts === false) throw new Error('Thiếu tên hoặc đầu nhân vật sau khi render hoàn tất.');
    expect(starts.visibility).toBe('visible');
    expect(starts.name).toHaveLength(1);
    expect(starts.head).toHaveLength(1);
    expect(Number(starts.name[0]!.duration)).toBe(480);
    expect(Number(starts.head[0]!.duration)).toBe(480);
    expect(starts.name[0]!.delay).toBe(starts.head[0]!.delay);
    const delta = Math.abs(Number(starts.name[0]!.startTime) - Number(starts.head[0]!.startTime));
    expect(delta, JSON.stringify(starts)).toBeLessThanOrEqual(17);
    console.info(`C-1011 name/head entrance start delta=${delta.toFixed(2)}ms (limit 17ms)`);
  } finally {
    releaseSprite();
    audienceCount = oldCount;
    activeCinemaHype = oldHype;
    activeFx = oldFx;
    activeAudienceSpriteIds = oldSprites;
    setCurrentMode(oldMode);
  }
});

test('C-0921 follows the server six-second action expiry without restarting a repeated dance', async ({ page }) => {
  test.setTimeout(18_000);
  const previousAudienceCount = audienceCount;
  const previousHype = activeCinemaHype;
  try {
    audienceCount = 50;
    activeCinemaHype = { enabled: true, energy: 45, partyUntilMs: null,
      actions: [{ playerId: 'opaque-1', kind: 'QUAY', untilMs: Date.now() + 6_000 }] };
    setCurrentMode('WAITING');
    await page.setViewportSize({ width: 1_080, height: 1_920 });
    await intercept(page);
    await page.goto('/?mock=lobby&cinema=1&phase=WAITING');
    const head = page.locator('[data-testid="cinema-audience-slot"][data-player-id="opaque-1"]');
    await expect(head).toHaveClass(/cinema-hype-dancer/u);
    await head.evaluate((node) => {
      const target = window as typeof window & { __c0921SeatHead?: Element };
      target.__c0921SeatHead = node;
    });
    await page.waitForTimeout(1_400);
    const animationTimeBeforeRepeat = await head.evaluate((node) => Number(node.getAnimations()[0]?.currentTime ?? -1));
    const repeatedAt = Date.now();
    const originalAction = activeCinemaHype.actions[0]!;
    activeCinemaHype = { ...activeCinemaHype, actions: [{ ...originalAction, untilMs: repeatedAt + 6_000 }] };
    await page.waitForTimeout(700);
    const animationTimeAfterRepeat = await head.evaluate((node) => Number(node.getAnimations()[0]?.currentTime ?? -1));
    const sameNode = await head.evaluate((node) => (window as typeof window & { __c0921SeatHead?: Element }).__c0921SeatHead === node);
    expect(sameNode).toBe(true);
    expect(animationTimeBeforeRepeat).toBeGreaterThanOrEqual(1_000);
    expect(animationTimeAfterRepeat - animationTimeBeforeRepeat).toBeGreaterThan(400);
    expect(animationTimeAfterRepeat - animationTimeBeforeRepeat).toBeLessThan(1_200);
    await page.waitForTimeout(4_500);
    await expect(head).toHaveClass(/cinema-hype-dancer/u);
    await page.waitForTimeout(1_200);
    await expect(head).not.toHaveClass(/cinema-hype-dancer/u);
  } finally {
    audienceCount = previousAudienceCount;
    activeCinemaHype = previousHype;
  }
});

test('C-0927 keeps QUAY and DEN independent on one person through opposite action order and expiry', async ({ page }) => {
  test.setTimeout(35_000);
  const previousAudienceCount = audienceCount;
  const previousHype = activeCinemaHype;
  const baseTime = Date.now();
  try {
    audienceCount = 50;
    activeCinemaHype = { enabled: true, energy: 0, partyUntilMs: null, actions: [
      { playerId: 'opaque-1', kind: 'DEN', untilMs: baseTime + 10_000 },
      { playerId: 'opaque-2', kind: 'QUAY', untilMs: baseTime + 10_000 },
    ] };
    setCurrentMode('WAITING');
    await page.setViewportSize({ width: 1_080, height: 1_920 });
    await intercept(page);
    await page.goto('/?mock=lobby&cinema=1&phase=WAITING');

    const firstHead = page.locator('[data-testid="cinema-audience-slot"][data-player-id="opaque-1"]');
    const secondHead = page.locator('[data-testid="cinema-audience-slot"][data-player-id="opaque-2"]');
    const firstStick = page.locator('[data-testid="cinema-hype-light-stick"][data-player-id="opaque-1"]');
    const secondStick = page.locator('[data-testid="cinema-hype-light-stick"][data-player-id="opaque-2"]');
    await expect(firstStick).toHaveCount(1);
    await expect(secondHead).toHaveClass(/cinema-hype-dancer/u);
    await expect(secondStick).toHaveCount(0);
    await page.reload();
    await expect(firstStick).toHaveCount(1);
    await expect(secondHead).toHaveClass(/cinema-hype-dancer/u);
    await expect(secondStick).toHaveCount(0);

    const pairBaseTime = Date.now();
    activeCinemaHype = { ...activeCinemaHype, actions: [
      { playerId: 'opaque-1', kind: 'DEN', untilMs: pairBaseTime + 8_000 },
      { playerId: 'opaque-1', kind: 'QUAY', untilMs: pairBaseTime + 8_000 },
      { playerId: 'opaque-2', kind: 'QUAY', untilMs: pairBaseTime + 8_000 },
      { playerId: 'opaque-2', kind: 'DEN', untilMs: pairBaseTime + 8_000 },
    ] };
    await expect(firstHead).toHaveClass(/cinema-hype-dancer/u);
    await expect(firstStick).toHaveCount(1);
    await expect(secondHead).toHaveClass(/cinema-hype-dancer/u);
    await expect(secondStick).toHaveCount(1);

    const firstNameplate = page.locator('.cinema-nameplate[data-player-id="opaque-1"]');
    const readPhase = (playerId: string) => page.evaluate((id) => {
      const frame = document.querySelector<HTMLElement>(`.cinema-hype-person[data-player-id="${id}"]`);
      const litFrame = document.querySelector<HTMLElement>(`.cinema-hype-lit-person[data-player-id="${id}"]`);
      const nameplate = document.querySelector<HTMLElement>(`.cinema-nameplate[data-player-id="${id}"]`);
      const bodyAnimations = frame?.getAnimations().map((animation) => ({
        duration: Number(animation.effect?.getTiming().duration), startTime: Number(animation.startTime), currentTime: Number(animation.currentTime),
      })) ?? [];
      const stickAnimations = litFrame?.getAnimations().map((animation) => ({
        duration: Number(animation.effect?.getTiming().duration), startTime: Number(animation.startTime), currentTime: Number(animation.currentTime),
      })) ?? [];
      const nameAnimation = nameplate?.getAnimations().map((animation) => ({
        duration: Number(animation.effect?.getTiming().duration), startTime: Number(animation.startTime), currentTime: Number(animation.currentTime),
      })) ?? [];
      return { bodyAnimations, stickAnimations, nameAnimation };
    }, playerId);
    const phaseBeforeRepeat = await readPhase('opaque-1');
    expect(phaseBeforeRepeat.bodyAnimations.map((animation) => animation.duration).sort()).toEqual([475, 950]);
    expect(phaseBeforeRepeat.stickAnimations.map((animation) => animation.duration).sort()).toEqual([475, 950]);
    expect(phaseBeforeRepeat.nameAnimation).toHaveLength(1);
    expect(phaseBeforeRepeat.bodyAnimations.every((animation) => animation.startTime === phaseBeforeRepeat.nameAnimation[0]!.startTime)).toBe(true);
    expect(phaseBeforeRepeat.bodyAnimations.every((animation) => phaseBeforeRepeat.stickAnimations
      .find((candidate) => candidate.duration === animation.duration)?.startTime === animation.startTime)).toBe(true);
    await page.waitForTimeout(700);
    activeCinemaHype = { ...activeCinemaHype, actions: activeCinemaHype.actions.map((action) => ({
      ...action, untilMs: pairBaseTime + 8_000,
    })) };
    await page.waitForTimeout(650);
    const phaseAfterRepeat = await readPhase('opaque-1');
    expect(phaseAfterRepeat.bodyAnimations.map((animation) => animation.startTime)).toEqual(
      phaseBeforeRepeat.bodyAnimations.map((animation) => animation.startTime));
    expect(phaseAfterRepeat.stickAnimations.map((animation) => animation.startTime)).toEqual(
      phaseBeforeRepeat.stickAnimations.map((animation) => animation.startTime));
    expect(phaseAfterRepeat.bodyAnimations.find((animation) => animation.duration === 475)!.currentTime)
      .toBeGreaterThan(phaseBeforeRepeat.bodyAnimations.find((animation) => animation.duration === 475)!.currentTime + 500);
    expect(Math.abs(phaseAfterRepeat.bodyAnimations.find((animation) => animation.duration === 475)!.currentTime
      - phaseAfterRepeat.nameAnimation[0]!.currentTime)).toBeLessThanOrEqual(17);
    const continuity = await page.evaluate<{
      count: number; maxGap: number; maxStep: number; amplitude: number; maxStalledFor: number; worstStep: unknown;
      maxPhaseDelta: number; maxAnchorError: number;
    }, string>(async (playerId) => {
      const frame = document.querySelector<HTMLElement>(`.cinema-hype-person[data-player-id="${playerId}"]`);
      const stickFrame = document.querySelector<HTMLElement>(`.cinema-hype-lit-person[data-player-id="${playerId}"]`);
      const stick = stickFrame?.querySelector<HTMLElement>('[data-testid="cinema-hype-light-stick"]');
      const nameplate = document.querySelector<HTMLElement>(`.cinema-nameplate[data-player-id="${playerId}"]`);
      if (!frame || !stickFrame || !stick || !nameplate) throw new Error('Không tìm thấy khung người, lớp đèn hoặc bảng tên để lấy mẫu.');
      const started = performance.now();
      const samples: Array<{ at: number; top: number; phaseDelta: number; anchorError: number }> = [];
      return new Promise<{
        count: number; maxGap: number; maxStep: number; amplitude: number; maxStalledFor: number; worstStep: unknown;
        maxPhaseDelta: number; maxAnchorError: number;
      }>((resolve) => {
        const sample = (at: number) => {
          const bodyHop = frame.getAnimations().find((animation) => Number(animation.effect?.getTiming().duration) === 475);
          const nameHop = nameplate.getAnimations().find((animation) => Number(animation.effect?.getTiming().duration) === 475);
          const stickFrameLeft = Number.parseFloat(stickFrame.style.left) || 0;
          const stickFrameTop = Number.parseFloat(stickFrame.style.top) || 0;
          const expectedX = Number(stick.dataset.stickPivotX) - stickFrameLeft;
          const expectedY = Number(stick.dataset.stickTop) - stickFrameTop + Number(stick.dataset.stickExposedHeight);
          const stickWidth = Number.parseFloat(stick.style.width) || 0;
          const stickHeight = Number.parseFloat(stick.style.height) || 0;
          const anchorX = (Number.parseFloat(stick.style.left) || 0) + stickWidth / 2;
          const anchorY = (Number.parseFloat(stick.style.top) || 0) + stickHeight;
          const stickHop = stickFrame.getAnimations().find((animation) => Number(animation.effect?.getTiming().duration) === 475);
          samples.push({ at: Number(bodyHop?.currentTime ?? 0), top: stickFrame.getBoundingClientRect().top,
            phaseDelta: Math.max(Math.abs(Number(bodyHop?.currentTime ?? 0) - Number(nameHop?.currentTime ?? 0)),
              Math.abs(Number(bodyHop?.currentTime ?? 0) - Number(stickHop?.currentTime ?? 0))),
            anchorError: Math.max(Math.abs(anchorX - expectedX), Math.abs(anchorY - expectedY)) });
          if (at - started >= 1_900) {
            const deltas = samples.slice(1).map((current, index) => ({
              gap: current.at - samples[index]!.at,
              motion: Math.abs(current.top - samples[index]!.top),
              previous: samples[index], current,
            }));
            const topValues = samples.map((item) => item.top);
            let stalledFor = 0;
            let maxStalledFor = 0;
            for (const delta of deltas) {
              if (delta.motion < 0.15) { stalledFor += delta.gap; maxStalledFor = Math.max(maxStalledFor, stalledFor); }
              else stalledFor = 0;
            }
            const worstStep = deltas.reduce((worst, delta) => delta.motion > worst.motion ? delta : worst, deltas[0]!);
            resolve({ count: samples.length, maxGap: Math.max(...deltas.map((delta) => delta.gap)),
              maxStep: Math.max(...deltas.map((delta) => delta.motion)),
              amplitude: Math.max(...topValues) - Math.min(...topValues), maxStalledFor,
              maxPhaseDelta: Math.max(...samples.map((item) => item.phaseDelta)),
              maxAnchorError: Math.max(...samples.map((item) => item.anchorError)), worstStep });
            return;
          }
          requestAnimationFrame(sample);
        };
        requestAnimationFrame(sample);
      });
    }, 'opaque-1');
    expect(continuity.count).toBeGreaterThanOrEqual(100);
    expect(continuity.amplitude).toBeGreaterThan(0);
    expect(continuity.maxStep, JSON.stringify(continuity)).toBeLessThanOrEqual(continuity.amplitude * 0.12);
    expect(continuity.maxStalledFor, JSON.stringify(continuity)).toBeLessThanOrEqual(50);
    expect(continuity.maxPhaseDelta).toBeLessThanOrEqual(17);
    expect(continuity.maxAnchorError).toBeLessThanOrEqual(0.5);

    activeCinemaHype = { ...activeCinemaHype, actions: [
      { playerId: 'opaque-1', kind: 'DEN', untilMs: pairBaseTime + 4_000 },
      { playerId: 'opaque-1', kind: 'QUAY', untilMs: pairBaseTime + 6_000 },
      { playerId: 'opaque-2', kind: 'QUAY', untilMs: pairBaseTime + 4_000 },
      { playerId: 'opaque-2', kind: 'DEN', untilMs: pairBaseTime + 6_000 },
    ] };
    await page.waitForTimeout(Math.max(0, pairBaseTime + 4_400 - Date.now()));
    await expect(firstStick).toHaveCount(0, { timeout: 2_000 });
    await expect(firstHead).toHaveClass(/cinema-hype-dancer/u);
    await expect(secondHead).not.toHaveClass(/cinema-hype-dancer/u, { timeout: 2_000 });
    await expect(secondStick).toHaveCount(1);

    await page.waitForTimeout(5_000);
    await expect(firstHead).not.toHaveClass(/cinema-hype-dancer/u, { timeout: 2_000 });
    await expect(secondStick).toHaveCount(0, { timeout: 2_000 });
    await expect(page.locator('[data-testid="cinema-hype-light-stick"]')).toHaveCount(0);
    await expect(firstNameplate).not.toHaveClass(/cinema-hype-nameplate-dancer/u);
    audienceCount = 0;
    await expect(page.locator('[data-testid="cinema-audience-slot"]')).toHaveCount(0);
    await expect(page.locator('[data-testid="cinema-hype-light-stick"]')).toHaveCount(0);
  } finally {
    audienceCount = previousAudienceCount;
    activeCinemaHype = previousHype;
  }
});

test('C-1049 paints every stick with its configured colour in all custom LED settings', async ({ page }) => {
  test.setTimeout(80_000);
  const previousAudienceCount = audienceCount;
  const previousHype = activeCinemaHype;
  const auto = ['#ff2f9a', '#12b8ff', '#ffc21a', '#35f05a', '#a24dff'];
  const base = { colorMode: 'AUTO', colorA: '#ffc21a', colorB: '#35f05a', pattern: 'AUTO', speed: 'NORMAL', brightnessPercent: 100, tap: null as null | object };
  const cases = [
    { name: 'mặc định Vừa', led: { ...base, colorA: '#ff2f9a', colorB: '#12b8ff' }, ms: 1_000, allowed: auto, min: 1 },
    { name: 'Nhanh', led: { ...base, speed: 'FAST' }, ms: 10_000, allowed: auto, min: 4 },
    { name: 'Tự đổi + Sáng đều', led: { ...base, pattern: 'STEADY' }, ms: 3_800, allowed: auto, min: 3, uniform: true },
    { name: 'Chậm', led: { ...base, speed: 'SLOW' }, ms: 5_600, allowed: auto, min: 3 },
    { name: 'Gõ nhịp', led: { ...base, speed: 'TAP', tap: { periodMs: 450, anchorServerMs: 0 } }, ms: 4_000, allowed: auto, min: 3 },
    { name: 'độ sáng 60', led: { ...base, brightnessPercent: 60 }, ms: 3_800, allowed: auto, min: 3 },
    ...['STEADY', 'BLINK', 'ALT', 'WAVE', 'TWINKLE', 'AUTO'].flatMap((pattern) => [
      { name: `Một màu ${pattern}`, led: { ...base, colorMode: 'SINGLE', pattern }, ms: 700, allowed: ['#ffc21a'], min: 1 },
      { name: `Hai màu ${pattern}`, led: { ...base, colorMode: 'DUAL', pattern }, ms: 700, allowed: ['#ffc21a', '#35f05a'], min: 2 },
      { name: `Mỗi người ${pattern}`, led: { ...base, colorMode: 'PER_PERSON', pattern }, ms: 700, allowed: auto, min: 5 },
    ]),
  ];
  let led: object = cases[0]!.led;
  try {
    audienceCount = 50;
    activeCinemaHype = { enabled: true, energy: 0, partyUntilMs: null, actions: Array.from({ length: 50 }, (_, index) => ({
      playerId: `opaque-${index + 1}`, kind: 'DEN' as const, untilMs: Date.now() + 120_000,
    })) };
    setCurrentMode('WAITING');
    await page.setViewportSize({ width: 1_080, height: 1_920 });
    await intercept(page);
    await page.unroute('**/api/cinema/state*');
    await page.route('**/api/cinema/state*', (route) => {
      const state = stateFor(currentMode);
      return route.fulfill({ json: { ...state, cinema: { ...state.cinema, hypeLed: led } } });
    });
    await page.goto('/?mock=lobby&cinema=1&phase=WAITING');
    await expect(page.getByTestId('cinema-hype-light-stick')).toHaveCount(48, { timeout: 15_000 });
    for (const item of cases) {
      led = item.led;
      await page.waitForTimeout(900);
      const sampled = await page.evaluate(async (durationMs) => {
        const colours = new Set<string>();
        let mostAtOnce = 0;
        const end = performance.now() + durationMs;
        while (performance.now() < end) {
          const now = new Set<string>();
          for (const node of document.querySelectorAll('[data-testid="cinema-hype-light-stick"] > b')) {
            const rgb = getComputedStyle(node).backgroundImage.match(/rgb\((\d+), (\d+), (\d+)\)/u);
            now.add(rgb ? `#${rgb.slice(1, 4).map((part) => Number(part).toString(16).padStart(2, '0')).join('')}` : 'missing');
          }
          now.forEach((colour) => colours.add(colour));
          mostAtOnce = Math.max(mostAtOnce, now.size);
          await new Promise((resolve) => setTimeout(resolve, 100));
        }
        return { colours: [...colours], mostAtOnce };
      }, item.ms);
      const seen = sampled.colours;
      if ('uniform' in item) expect.soft(sampled.mostAtOnce, `${item.name}: cả rạp phải cùng màu`).toBe(1);
      console.log(`C-1049 ${item.name}: ${seen.join(' ')}`);
      expect.soft(seen.filter((colour) => !item.allowed.includes(colour)), `${item.name}: màu lạ`).toEqual([]);
      expect.soft(seen.length, `${item.name}: số màu thấy được`).toBeGreaterThanOrEqual(item.min);
    }
  } finally {
    audienceCount = previousAudienceCount;
    activeCinemaHype = previousHype;
  }
});

test('C-0927 LED show visits all modes on one shared clock and clears when hype is disabled', async ({ page, browser }) => {
  test.setTimeout(process.env.C0933_VIDEO_OUTPUT_DIR?.trim() ? 60_000 : 25_000);
  const previousAudienceCount = audienceCount;
  const previousHype = activeCinemaHype;
  try {
    audienceCount = 50;
    activeCinemaHype = { enabled: true, energy: 0, partyUntilMs: null, actions: [
      { playerId: 'opaque-1', kind: 'DEN', untilMs: Date.now() + 60_000 },
      { playerId: 'opaque-1', kind: 'QUAY', untilMs: Date.now() + 60_000 },
    ] };
    setCurrentMode('WAITING');
    await page.setViewportSize({ width: 1_080, height: 1_920 });
    await intercept(page);
    await page.goto('/?mock=lobby&cinema=1&phase=WAITING');
    const stage = page.getByTestId('cinema-stage');
    const head = page.locator('[data-testid="cinema-audience-slot"][data-player-id="opaque-1"]');
    const stick = page.locator('[data-testid="cinema-hype-light-stick"][data-player-id="opaque-1"]');
    await expect(page.locator('[data-testid="cinema-hype-light-stick"][data-player-id="opaque-1"]')).toHaveCount(1);
    await expect(head).toHaveClass(/cinema-hype-dancer/u);
    await expect(stage).toHaveAttribute('data-hype-led-mode', /^(same|alt|wave)$/u);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(stick).toHaveAttribute('data-hype-animated', 'false');
    await expect(head).not.toHaveClass(/cinema-hype-dancer/u);
    await expect(stage).toHaveAttribute('data-hype-led-mode', 'same');
    const steadyLedFrame = await stage.evaluate((stageNode) => {
      const light = stageNode.querySelector<HTMLElement>('[data-testid="cinema-hype-light-stick"] > b');
      if (!light) throw new Error('Thiếu lõi đèn khi kiểm reduced motion.');
      const computed = getComputedStyle(light);
      return { mode: stageNode.getAttribute('data-hype-led-mode'), opacity: computed.opacity,
        backgroundImage: computed.backgroundImage, boxShadow: computed.boxShadow, animationCount: light.getAnimations().length };
    });
    expect(steadyLedFrame.mode).toBe('same');
    expect(steadyLedFrame.animationCount).toBe(0);
    await page.waitForTimeout(600);
    await expect(stage).toHaveAttribute('data-hype-led-mode', 'same');
    expect(await stage.evaluate((stageNode) => {
      const light = stageNode.querySelector<HTMLElement>('[data-testid="cinema-hype-light-stick"] > b');
      if (!light) throw new Error('Thiếu lõi đèn khi kiểm reduced motion.');
      const computed = getComputedStyle(light);
      return { mode: stageNode.getAttribute('data-hype-led-mode'), opacity: computed.opacity,
        backgroundImage: computed.backgroundImage, boxShadow: computed.boxShadow, animationCount: light.getAnimations().length };
    })).toEqual(steadyLedFrame);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await expect(head).toHaveClass(/cinema-hype-dancer/u);
    await expect(stage).toHaveAttribute('data-hype-led-mode', /^(same|alt|wave)$/u);
    const modes = new Set<string>();
    for (let index = 0; index < 26; index += 1) {
      const lightRendering = await stage.evaluate((stageNode) => {
        const light = stageNode.querySelector<HTMLElement>('[data-testid="cinema-hype-light-stick"] > b');
        if (!light) throw new Error('Thiếu lớp gậy đèn để kiểm tra compositing.');
        const computed = getComputedStyle(light);
        return {
          mode: stageNode.getAttribute('data-hype-led-mode') ?? 'missing',
          brightness: stageNode.getAttribute('data-hype-led-bright'),
          filter: computed.filter,
          opacity: computed.opacity,
          backgroundImage: computed.backgroundImage,
          boxShadow: computed.boxShadow,
          keyframes: light.getAnimations().flatMap((animation) => (animation.effect as KeyframeEffect | null)?.getKeyframes() ?? [])
            .map((frame) => frame.opacity === undefined ? '' : String(frame.opacity)),
        };
      });
      const mode = lightRendering.mode;
      modes.add(mode);
      expect(lightRendering.filter).toBe('none');
      const stickRgb = lightRendering.backgroundImage.match(/rgb\((\d+),\s*(\d+),\s*(\d+)\)/u);
      const glowSrgb = lightRendering.boxShadow.match(/color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*\/\s*([\d.]+)\)/u);
      expect(stickRgb, `${mode}: màu thân gậy đã tính`).not.toBeNull();
      expect(glowSrgb, `${mode}: màu quầng đã tính: ${lightRendering.boxShadow}`).not.toBeNull();
      expect(glowSrgb!.slice(1, 4).map((channel) => Math.round(Number(channel) * 255)))
        .toEqual(stickRgb!.slice(1, 4).map(Number));
      expect(Number(glowSrgb![4])).toBeCloseTo(0.6, 2);
      if (mode === 'wave') {
        expect(lightRendering.keyframes).toContain('0.5');
        expect(lightRendering.keyframes).toContain('1');
      } else {
        expect(Number(lightRendering.opacity)).toBeCloseTo(lightRendering.brightness === 'low' ? 0.75 : 1, 2);
      }
      await page.waitForTimeout(600);
    }
    expect([...modes].sort()).toEqual(['alt', 'same', 'wave']);

    const videoOutputDirectory = process.env.C0933_VIDEO_OUTPUT_DIR?.trim();
    if (videoOutputDirectory) {
      mkdirSync(videoOutputDirectory, { recursive: true });
      const savedHype = activeCinemaHype;
      const recordContext = await browser.newContext({
        viewport: { width: 1_080, height: 1_920 }, deviceScaleFactor: 1,
        recordVideo: { dir: videoOutputDirectory, size: { width: 1_080, height: 1_920 } },
      });
      let recordContextClosed = false;
      try {
        const recordPage = await recordContext.newPage();
        await intercept(recordPage);
        setCurrentMode('WAITING');
        activeCinemaHype = { enabled: true, energy: 0, partyUntilMs: null, actions: [
          { playerId: 'opaque-2', kind: 'DEN', untilMs: Date.now() + 60_000 },
        ] };
        await recordPage.goto(new URL('/?mock=lobby&cinema=1&phase=WAITING', page.url()).toString());
        await expect(recordPage.locator('[data-testid="cinema-hype-light-stick"]')).toHaveCount(1);
        await recordPage.waitForTimeout(1_200);
        activeCinemaHype = { ...activeCinemaHype, actions: [
          ...activeCinemaHype.actions,
          { playerId: 'opaque-1', kind: 'QUAY', untilMs: Date.now() + 60_000 },
        ] };
        await expect(recordPage.locator('[data-testid="cinema-audience-slot"][data-player-id="opaque-1"]'))
          .toHaveClass(/cinema-hype-dancer/u);
        await recordPage.waitForTimeout(1_200);
        activeCinemaHype = { ...activeCinemaHype, partyUntilMs: Date.now() + 60_000 };
        await expect(recordPage.locator('[data-testid="cinema-hype-light-stick"]')).toHaveCount(50);
        const recordedModes = new Set<string>();
        const modeDeadline = Date.now() + 17_000;
        while (recordedModes.size < 3 && Date.now() < modeDeadline) {
          const mode = await recordPage.getByTestId('cinema-stage').getAttribute('data-hype-led-mode');
          if (mode) recordedModes.add(mode);
          await recordPage.waitForTimeout(250);
        }
        expect([...recordedModes].sort()).toEqual(['alt', 'same', 'wave']);
        activeCinemaHype = { enabled: false, energy: 0, partyUntilMs: null, actions: [] };
        await expect(recordPage.locator('[data-testid="cinema-hype-light-stick"]')).toHaveCount(0, { timeout: 2_000 });
        const recording = recordPage.video();
        await recordContext.close();
        recordContextClosed = true;
        if (!recording) throw new Error('Playwright không tạo được video Quẩy + ba kiểu LED.');
        await recording.saveAs(join(videoOutputDirectory, 'c0933-led-show.webm'));
      } finally {
        activeCinemaHype = savedHype;
        if (!recordContextClosed) await recordContext.close().catch(() => undefined);
      }
    }

    activeCinemaHype = { enabled: false, energy: 0, partyUntilMs: null, actions: [] };
    await expect(page.locator('[data-testid="cinema-hype-light-stick"]')).toHaveCount(0, { timeout: 2_000 });
    await expect(stage).not.toHaveAttribute('data-hype-led-mode', /.+/u);
    await page.waitForTimeout(1_500);
    await expect(stage).not.toHaveAttribute('data-hype-led-mode', /.+/u);
  } finally {
    audienceCount = previousAudienceCount;
    activeCinemaHype = previousHype;
  }
});

test('C-0933 keeps row-six head tilt visible and resumes one dance cycle when its sprite is replaced', async ({ page }) => {
  test.setTimeout(25_000);
  const previousAudienceCount = audienceCount;
  const previousHype = activeCinemaHype;
  const previousSpriteIds = activeAudienceSpriteIds;
  try {
    audienceCount = 50;
    const rowSixSlotIndex = cinemaGoldenLayout.seats.findIndex((seat) => seat.row === 6);
    const rowSixPlayerIndex = CINEMA_SLOT_PRIORITY.A[rowSixSlotIndex]!;
    const playerId = `opaque-${rowSixPlayerIndex + 1}`;
    const baseTime = Date.now();
    activeAudienceSpriteIds = { [playerId]: 'chibi-002-a124' };
    activeCinemaHype = { enabled: true, energy: 0, partyUntilMs: null, actions: [
      { playerId, kind: 'QUAY', untilMs: baseTime + 20_000 },
    ] };
    setCurrentMode('WAITING');
    await page.setViewportSize({ width: 1_080, height: 1_920 });
    await page.route('**/assets/chibi-clean-back/*.png*', (route) => route.fulfill({
      status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="273" height="640"><rect width="273" height="640" fill="#9b43c2"/></svg>',
    }));
    await intercept(page);
    await page.goto('/?mock=lobby&cinema=1&phase=WAITING');

    const frame = page.locator(`[data-testid="cinema-audience-slot"][data-player-id="${playerId}"]`);
    const headImage = frame.locator('.cinema-person-head');
    const nameplate = page.locator(`.cinema-nameplate[data-player-id="${playerId}"]`);
    await expect(frame).toHaveAttribute('data-row', '6');
    await expect(frame).toHaveClass(/cinema-hype-dancer/u);
    await expect(frame).toHaveAttribute('data-sprite-id', 'chibi-002-a124');
    await expect.poll(() => frame.evaluate((node) => node.getAnimations().length)).toBe(2);
    await expect.poll(() => nameplate.evaluate((node) => node.getAnimations().length)).toBe(1);
    await expect.poll(() => headImage.getAttribute('data-dance-clip')).toBe('on');

    const originalPhase = await frame.evaluate((node) => {
      const tilt = node.getAnimations().find((animation) => Number(animation.effect?.getTiming().duration) === 950);
      return { startTime: tilt?.startTime ?? null, currentTime: Number(tilt?.currentTime ?? 0) };
    });
    const originalNameStartTime = await nameplate.evaluate((node) => node.getAnimations()
      .find((animation) => Number(animation.effect?.getTiming().duration) === 475)?.startTime ?? null);
    expect(originalPhase.startTime).not.toBeNull();
    expect(originalNameStartTime).toBe(originalPhase.startTime);
    activeAudienceSpriteIds = { [playerId]: 'chibi-056-suzy' };
    await nameplate.evaluate((node) => node.replaceWith(node.cloneNode(true)));
    await expect(frame).toHaveAttribute('data-sprite-id', 'chibi-056-suzy', { timeout: 4_000 });
    await expect.poll(() => frame.evaluate((node) => {
      const animations = node.getAnimations().map((animation) => Number(animation.effect?.getTiming().duration)).sort((a, b) => a - b);
      return JSON.stringify(animations);
    })).toBe('[475,950]');
    await expect.poll(() => nameplate.evaluate((node) => node.getAnimations().length)).toBe(1);
    const replacedPhase = await frame.evaluate((node) => {
      const tilt = node.getAnimations().find((animation) => Number(animation.effect?.getTiming().duration) === 950);
      const nameHop = document.querySelector<HTMLElement>(`.cinema-nameplate[data-player-id="${node.getAttribute('data-player-id')}"]`)
        ?.getAnimations().find((animation) => Number(animation.effect?.getTiming().duration) === 475);
      return { startTime: tilt?.startTime ?? null, currentTime: Number(tilt?.currentTime ?? 0), nameStartTime: nameHop?.startTime ?? null };
    });
    // Animation startTime is a floating-point DOM value; the shared phase must
    // stay aligned while allowing sub-microsecond representation noise.
    expect(replacedPhase.startTime).not.toBeNull();
    expect(replacedPhase.nameStartTime).not.toBeNull();
    expect(Number(replacedPhase.startTime)).toBeCloseTo(Number(originalPhase.startTime), 6);
    expect(Number(replacedPhase.nameStartTime)).toBeCloseTo(Number(replacedPhase.startTime), 6);
    await page.waitForTimeout(180);
    const advancedPhase = await frame.evaluate((node) => Number(node.getAnimations()
      .find((animation) => Number(animation.effect?.getTiming().duration) === 950)?.currentTime ?? 0));
    expect(advancedPhase).toBeGreaterThan(replacedPhase.currentTime + 100);

    const headTopCenterSamples = await page.evaluate(async (id) => {
      const frameNode = document.querySelector<HTMLElement>(`.cinema-hype-person[data-player-id="${id}"]`);
      const stageNode = document.querySelector<HTMLElement>('[data-testid="cinema-stage"]');
      if (!frameNode || !stageNode) throw new Error('Không tìm thấy khung người row 6 hoặc sân khấu.');
      const baseline = Number(frameNode.dataset.pivotX);
      const stageScale = stageNode.getBoundingClientRect().width / Math.max(1, stageNode.offsetWidth);
      const samples: number[] = [];
      await new Promise<void>((resolve) => {
        const start = performance.now();
        const sample = () => {
          const style = getComputedStyle(frameNode);
          const origin = style.transformOrigin.split(/\s+/u).map((part) => Number.parseFloat(part));
          const scale = style.scale === 'none' ? [1, 1] : style.scale.split(/\s+/u).map(Number);
          const translation = style.translate === 'none' ? [0, 0] : style.translate.split(/\s+/u).map((part) => Number.parseFloat(part));
          const angle = Number.parseFloat(style.rotate) * Math.PI / 180;
          const frameLeft = Number.parseFloat(frameNode.style.left) || 0;
          const frameTop = Number.parseFloat(frameNode.style.top) || 0;
          const pointX = Number(frameNode.dataset.headLeft) - frameLeft + Number(frameNode.dataset.headWidth) / 2;
          const pointY = Number(frameNode.dataset.headTop) - frameTop;
          const originX = origin[0] || 0;
          const originY = origin[1] || 0;
          const scaledX = originX + (pointX - originX) * (scale[0] ?? 1);
          const scaledY = originY + (pointY - originY) * (scale[1] ?? 1);
          const transformedX = originX + (scaledX - originX) * Math.cos(angle) - (scaledY - originY) * Math.sin(angle)
            + (translation[0] || 0);
          const stageLeft = stageNode.getBoundingClientRect().left;
          samples.push(stageLeft + (frameLeft + transformedX) * stageScale);
          if (performance.now() - start >= 1_200) { resolve(); return; }
          requestAnimationFrame(sample);
        };
        requestAnimationFrame(sample);
      });
      return { baseline: stageNode.getBoundingClientRect().left + baseline * stageScale,
        left: Math.min(...samples), right: Math.max(...samples), count: samples.length };
    }, playerId);
    expect(headTopCenterSamples.count).toBeGreaterThan(40);
    expect(headTopCenterSamples.left, JSON.stringify(headTopCenterSamples)).toBeLessThanOrEqual(headTopCenterSamples.baseline - 6);
    expect(headTopCenterSamples.right, JSON.stringify(headTopCenterSamples)).toBeGreaterThanOrEqual(headTopCenterSamples.baseline + 6);

    activeCinemaHype = { enabled: false, energy: 0, partyUntilMs: null, actions: [] };
    await expect(frame).not.toHaveClass(/cinema-hype-dancer/u, { timeout: 2_000 });
    await expect.poll(() => headImage.getAttribute('data-dance-clip')).toBe('off');
  } finally {
    audienceCount = previousAudienceCount;
    activeCinemaHype = previousHype;
    activeAudienceSpriteIds = previousSpriteIds;
  }
});

test('C-0936 keeps torso clipping 100 ms after QUAY expiry and clears it after the final tilt', async ({ page }) => {
  test.setTimeout(15_000);
  const previousAudienceCount = audienceCount;
  const previousHype = activeCinemaHype;
  const previousSpriteIds = activeAudienceSpriteIds;
  try {
    audienceCount = 50;
    const rowSixSlotIndex = cinemaGoldenLayout.seats.findIndex((seat) => seat.row === 6);
    const rowSixPlayerIndex = CINEMA_SLOT_PRIORITY.A[rowSixSlotIndex]!;
    const playerId = `opaque-${rowSixPlayerIndex + 1}`;
    activeAudienceSpriteIds = { [playerId]: 'chibi-002-a124' };
    activeCinemaHype = { enabled: true, energy: 0, partyUntilMs: null, actions: [
      { playerId, kind: 'QUAY', untilMs: Date.now() + 60_000 },
    ] };
    setCurrentMode('WAITING');
    await page.setViewportSize({ width: 1_080, height: 1_920 });
    await page.route('**/assets/chibi-clean-back/*.png*', (route) => route.fulfill({
      status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="273" height="640"><rect width="273" height="640" fill="#9b43c2"/></svg>',
    }));
    await intercept(page);
    await page.goto('/?mock=lobby&cinema=1&phase=WAITING');

    const frame = page.locator(`[data-testid="cinema-audience-slot"][data-player-id="${playerId}"]`);
    const headImage = frame.locator('.cinema-person-head');
    await expect(frame).toHaveAttribute('data-hype-dance', 'on');
    await expect.poll(() => headImage.getAttribute('data-dance-clip')).toBe('on');
    const phaseMs = await frame.evaluate((node) => Number(node.getAnimations()
      .find((animation) => Number(animation.effect?.getTiming().duration) === 950)?.currentTime ?? 0));
    const phaseInCycleMs = ((phaseMs % 950) + 950) % 950;
    let delayUntilExpiryMs = 950 - phaseInCycleMs + 250;
    while (delayUntilExpiryMs < 1_800) delayUntilExpiryMs += 950;
    const untilMs = Date.now() + delayUntilExpiryMs;
    const updatedState = page.waitForResponse(async (response) => {
      if (!response.url().includes('/api/cinema/state')) return false;
      try {
        const body = await response.json() as { cinema?: { hype?: CinemaHypeState } };
        return body.cinema?.hype?.actions.some((action) => action.playerId === playerId && action.untilMs === untilMs) ?? false;
      } catch { return false; }
    });
    activeCinemaHype = { ...activeCinemaHype, actions: [{ playerId, kind: 'QUAY', untilMs }] };
    await updatedState;
    await expect(frame).toHaveAttribute('data-hype-dance', 'off', { timeout: delayUntilExpiryMs + 1_000 });
    await page.waitForTimeout(100);
    expect(await headImage.getAttribute('data-dance-clip')).toBe('on');
    await expect.poll(() => headImage.getAttribute('data-dance-clip'), { timeout: 1_500 }).toBe('off');
  } finally {
    audienceCount = previousAudienceCount;
    activeCinemaHype = previousHype;
    activeAudienceSpriteIds = previousSpriteIds;
  }
});

test('C-0830 polls Cinema at 500 ms and shows RESULT within 1000 ms without pushes', async ({ page }) => {
  test.setTimeout(15_000);
  const originalAudienceCount = audienceCount;
  audienceCount = 0;
  try {
    await page.setViewportSize({ width: 640, height: 360 });
    activeFx = DEFAULT_CINEMA_FX;
    activeCinemaPoll = { state: 'IDLE' };
    setCurrentMode('PLAYING');
    let stateRequests = 0;
    let endedAt = 0;
    let firstPollStartedPlayback = false;
    let stateMode: Mode = 'PLAYING';
    await intercept(page);
    await page.unroute('**/api/cinema/state*');
    await page.route('**/api/cinema/state*', async (route) => {
      const responseState = stateFor(stateMode);
      await route.fulfill({ json: responseState });
      stateRequests += 1;
      if (stateRequests !== 1) return;
      firstPollStartedPlayback = responseState.cinema.media.state === 'PLAYING';
      endedAt = Date.now();
      activeCinemaPoll = resultPollFixture(['Đỏ', 'Vàng'], [12, 8]);
      stateMode = 'RESULT';
      setCurrentMode('RESULT');
    });

    await page.goto('/?mock=lobby&cinema=1');
    await expect.poll(() => firstPollStartedPlayback, { timeout: 5_000 }).toBe(true);
    const readResultStage = () => page.evaluate(() => {
      const stage = document.querySelector<HTMLElement>('[data-testid="cinema-stage"]');
      return {
        view: stage?.dataset.state,
        lighting: stage?.dataset.lighting,
        lights: stage?.dataset.lights,
        resultBoard: Boolean(document.querySelector('[data-testid="cinema-screen-result"]')),
      };
    });
    await expect.poll(readResultStage, { timeout: 1_000, intervals: [25, 50, 75, 100] }).toEqual({
      view: 'RESULT', lighting: 'RESULT', lights: 'on', resultBoard: true,
    });
    expect(Date.now() - endedAt).toBeLessThanOrEqual(1_000);

    await page.waitForTimeout(Math.max(0, 10_000 - (Date.now() - endedAt)));
    expect(stateRequests, 'GET /api/cinema/state trong 10 giây').toBeLessThanOrEqual(22);
  } finally {
    audienceCount = originalAudienceCount;
    activeCinemaPoll = { state: 'IDLE' };
  }
});

test('C-0896 compact poll countdown ticks and manual close keeps the same local video under an eight-second result', async ({ page }) => {
  test.setTimeout(35_000);
  const savedMedia = media;
  const savedDuration = mediaDurationMs;
  const savedPoll = activeCinemaPoll;
  const savedMode = currentMode;
  await page.setViewportSize({ width: 1080, height: 1920 });
  try {
    const cinema = await openC0896LocalPoll(page, 'COMPACT', { closesInMs: 30_000 });
    const timer = page.getByTestId('cinema-poll-timer');
    const readings: number[] = [];
    for (let reading = 0; reading < 3; reading += 1) {
      const [minutes, seconds] = (await timer.innerText()).split(':').map(Number);
      readings.push((minutes ?? 0) * 60 + (seconds ?? 0));
      if (reading < 2) await page.waitForTimeout(1_050);
    }
    expect(readings[1]).toBeLessThan(readings[0]!);
    expect(readings[2]).toBeLessThan(readings[1]!);

    await cinema.video.evaluate((node: HTMLVideoElement) => {
      (window as Window & { __c0896SavedVideo?: HTMLVideoElement }).__c0896SavedVideo = node;
    });
    const beforeClose = await cinema.video.evaluate((node: HTMLVideoElement) => node.currentTime);
    cinema.closeManually();
    await expect(page.getByTestId('cinema-poll-heading')).toHaveText('KẾT QUẢ');
    await expect(page.getByTestId('cinema-poll-question')).toHaveText(cinema.poll.title);
    await expect(page.locator('[data-testid="cinema-poll-compact-option"].is-lead')).toHaveText(/^1Đỏ\d+%$/u);
    await expect(page.getByTestId('cinema-poll-timer')).toHaveCount(0);
    await expect(page.getByTestId('cinema-screen-result')).toHaveCount(0);
    const continuity = await page.evaluate(() => {
      const saved = (window as Window & { __c0896SavedVideo?: HTMLVideoElement }).__c0896SavedVideo;
      const current = document.querySelector<HTMLVideoElement>('[data-testid="cinema-screen-video"]');
      return { sameElement: Boolean(saved && current === saved), currentTime: current?.currentTime, muted: current?.muted };
    });
    expect(continuity.sameElement).toBe(true);
    expect(continuity.currentTime).toBeGreaterThan(beforeClose);
    expect(continuity.muted).toBe(false);

    await page.waitForTimeout(7_250);
    await expect(page.getByTestId('cinema-poll-heading')).toHaveText('KẾT QUẢ');
    await page.waitForTimeout(1_200);
    await expect(page.getByTestId('cinema-screen-poll')).toHaveCount(0);
    await expect(page.getByTestId('cinema-screen-result')).toHaveCount(0);
    expect(await page.evaluate(() => {
      const saved = (window as Window & { __c0896SavedVideo?: HTMLVideoElement }).__c0896SavedVideo;
      const current = document.querySelector<HTMLVideoElement>('[data-testid="cinema-screen-video"]');
      return Boolean(saved && current === saved && current.currentTime > 0 && !current.muted);
    })).toBe(true);
  } finally {
    media = savedMedia;
    mediaDurationMs = savedDuration;
    activeCinemaPoll = savedPoll;
    setCurrentMode(savedMode);
  }
});

test('C-0896 poll expiry also keeps the local video and returns to it after the compact result', async ({ page }) => {
  test.setTimeout(35_000);
  const savedMedia = media;
  const savedDuration = mediaDurationMs;
  const savedPoll = activeCinemaPoll;
  const savedMode = currentMode;
  await page.setViewportSize({ width: 1080, height: 1920 });
  try {
    const cinema = await openC0896LocalPoll(page, 'COMPACT', { closesInMs: 7_000, closeOnExpiry: true });
    const timer = page.getByTestId('cinema-poll-timer');
    const readTimerSeconds = async () => {
      const [minutes, seconds] = (await timer.innerText()).split(':').map(Number);
      return (minutes ?? 0) * 60 + (seconds ?? 0);
    };
    const firstReading = await readTimerSeconds();
    await expect.poll(readTimerSeconds, { timeout: 2_400, intervals: [50, 100, 200, 300] }).toBeLessThan(firstReading);
    const secondReading = await readTimerSeconds();
    await expect.poll(readTimerSeconds, { timeout: 2_400, intervals: [50, 100, 200, 300] }).toBeLessThan(secondReading);
    await cinema.video.evaluate((node: HTMLVideoElement) => {
      (window as Window & { __c0896SavedVideo?: HTMLVideoElement }).__c0896SavedVideo = node;
    });
    const beforeClose = await cinema.video.evaluate((node: HTMLVideoElement) => node.currentTime);
    await expect(page.getByTestId('cinema-poll-heading')).toHaveText('KẾT QUẢ', { timeout: 5_000 });
    await expect(page.getByTestId('cinema-screen-result')).toHaveCount(0);
    const continuity = await page.evaluate(() => {
      const saved = (window as Window & { __c0896SavedVideo?: HTMLVideoElement }).__c0896SavedVideo;
      const current = document.querySelector<HTMLVideoElement>('[data-testid="cinema-screen-video"]');
      return { sameElement: Boolean(saved && current === saved), currentTime: current?.currentTime, muted: current?.muted };
    });
    expect(continuity.sameElement).toBe(true);
    expect(continuity.currentTime).toBeGreaterThan(beforeClose);
    expect(continuity.muted).toBe(false);
    await page.waitForTimeout(7_250);
    await expect(page.getByTestId('cinema-poll-heading')).toHaveText('KẾT QUẢ');
    await page.waitForTimeout(1_200);
    await expect(page.getByTestId('cinema-screen-poll')).toHaveCount(0);
    expect(await page.evaluate(() => {
      const saved = (window as Window & { __c0896SavedVideo?: HTMLVideoElement }).__c0896SavedVideo;
      const current = document.querySelector<HTMLVideoElement>('[data-testid="cinema-screen-video"]');
      return Boolean(saved && current === saved && current.currentTime > 0 && !current.muted);
    })).toBe(true);
  } finally {
    media = savedMedia;
    mediaDurationMs = savedDuration;
    activeCinemaPoll = savedPoll;
    setCurrentMode(savedMode);
  }
});

test('C-0896 closing a full poll over video returns to the compact result, while no-video results stay large', async ({ page }) => {
  test.setTimeout(20_000);
  const savedMedia = media;
  const savedDuration = mediaDurationMs;
  const savedPoll = activeCinemaPoll;
  const savedMode = currentMode;
  await page.setViewportSize({ width: 1080, height: 1920 });
  try {
    const cinema = await openC0896LocalPoll(page, 'FULL', { closesInMs: 30_000 });
    await expect(page.getByTestId('cinema-screen-poll')).toBeVisible();
    await cinema.video.evaluate((node: HTMLVideoElement) => {
      (window as Window & { __c0896SavedVideo?: HTMLVideoElement }).__c0896SavedVideo = node;
    });
    cinema.closeManually();
    await expect(page.getByTestId('cinema-poll-heading')).toHaveText('KẾT QUẢ');
    await expect(page.getByTestId('cinema-screen-poll')).toBeVisible();
    await expect(page.locator('[data-testid="cinema-poll-compact-option"].is-lead')).toHaveText(/^1Đỏ\d+%$/u);
    await expect(page.getByTestId('cinema-screen-result')).toHaveCount(0);
    await expect.poll(() => page.evaluate((serverStartAtMs: number) => {
      const saved = (window as Window & { __c0896SavedVideo?: HTMLVideoElement }).__c0896SavedVideo;
      const current = document.querySelector<HTMLVideoElement>('[data-testid="cinema-screen-video"]');
      if (!saved || current !== saved || current.paused || current.muted) return false;
      const serverPositionSeconds = Math.max(0, (Date.now() - serverStartAtMs) / 1_000);
      return Math.abs(current.currentTime - serverPositionSeconds) <= 1;
    }, cinema.serverStartAtMs), {
      timeout: 1_500,
      message: 'Video cùng phần tử phải bỏ pause, bật tiếng và khớp giờ máy chủ trong 1 giây sau khi đóng poll FULL.',
    }).toBe(true);

    activeCinemaPoll = resultPollFixture(['Đỏ', 'Vàng'], [12, 8]);
    setCurrentMode('WAITING');
    await page.goto('/?mock=lobby&cinema=1');
    await expect(page.getByTestId('cinema-screen-result')).toBeVisible();
    await expect(page.getByTestId('cinema-poll-heading')).toHaveCount(0);
  } finally {
    media = savedMedia;
    mediaDurationMs = savedDuration;
    activeCinemaPoll = savedPoll;
    setCurrentMode(savedMode);
  }
});

test('C-0896 saves 1080x1920 and three-times compact poll references on E:', async ({ page }) => {
  test.setTimeout(25_000);
  const savedMedia = media;
  const savedDuration = mediaDurationMs;
  const savedPoll = activeCinemaPoll;
  const savedMode = currentMode;
  await page.setViewportSize({ width: 1080, height: 1920 });
  const outputDirectory = 'E:/temp/c-0896';
  mkdirSync(outputDirectory, { recursive: true });
  try {
    await openC0896LocalPoll(page, 'COMPACT', { closesInMs: 30_000 });
    await captureC0896CompactScreenshots(page, 'active-poll', outputDirectory);

    const options = page.getByTestId('cinema-poll-compact-option');
    const expectInsideCard = async () => {
      const outside = await page.getByTestId('cinema-poll-card').evaluate((card) => {
        const bounds = card.getBoundingClientRect();
        return [...card.querySelectorAll('[data-testid="cinema-poll-compact-option"], [data-testid="cinema-poll-compact-option"] > *, .cinema-poll-compact-head > *')]
          .filter((node) => {
            const box = node.getBoundingClientRect();
            return box.left < bounds.left || box.right > bounds.right || box.top < bounds.top || box.bottom > bounds.bottom;
          }).map((node) => node.textContent);
      });
      expect(outside).toEqual([]);
    };
    const longTiedLeader = 'D'.repeat(72);
    activeCinemaPoll = resultPollFixture(['Xanh', longTiedLeader, 'Tím', 'Vàng'], [4, 12, 1, 12]);
    await expect(page.getByTestId('cinema-poll-heading')).toHaveText('KẾT QUẢ');
    await expect.poll(() => options.evaluateAll((nodes) => nodes.map((node) => Number((node as HTMLElement).dataset.count)))).toEqual([12, 12, 4, 1]);
    await expect(options.locator('b')).toHaveText(['1', '2', '3', '4']);
    await expect(page.locator('[data-testid="cinema-poll-compact-option"].is-lead')).toHaveCount(2);
    await expect(page.getByTestId('cinema-poll-compact-total')).toHaveText('29 phiếu');
    await expectInsideCard();
    await captureC0896CompactScreenshots(page, 'result-with-votes', outputDirectory);

    activeCinemaPoll = resultPollFixture(['A'.repeat(30), 'B', 'C', 'D', 'E', 'F'], [12_345, 0, 0, 0, 0, 0]);
    await expect(options).toHaveCount(6);
    await expectInsideCard();
    await captureC0896CompactScreenshots(page, 'result-six-options', outputDirectory);

    for (const count of [4, 6]) {
      activeCinemaPoll = resultPollFixture(['A', 'B', 'C', 'D', 'E', 'F'].slice(0, count), [6, 5, 4, 3, 2, 1].slice(0, count));
      activeCinemaMc = { visible: true, text: 'Bình chọn đã đóng, cùng xem ai đang dẫn đầu nhé cả nhà!' };
      await expect(options).toHaveCount(count);
      await expect(page.getByTestId('cinema-mc-bubble')).toBeVisible();
      await page.waitForTimeout(400);
      const bubble = await page.getByTestId('cinema-mc-bubble').boundingBox();
      const avatar = await page.getByTestId('cinema-mc-avatar').boundingBox();
      const card = await page.getByTestId('cinema-poll-card').boundingBox();
      expect(bubble!.y + bubble!.height, `${count} lựa chọn: bong bóng MC đè thanh`).toBeLessThanOrEqual(card!.y - 8);
      expect(card!.x + card!.width, `${count} lựa chọn: thanh đè MC`).toBeLessThanOrEqual(avatar!.x);
      await captureC0896CompactScreenshots(page, `result-mc-${count}`, outputDirectory);
    }
    activeCinemaMc = { visible: false, text: null };

    activeCinemaPoll = resultPollFixture(['Có', 'Không'], [0, 0]);
    await expect(options).toHaveCount(2);
    await expect(page.locator('[data-testid="cinema-poll-compact-option"].is-lead')).toHaveCount(0);
    await captureC0896CompactScreenshots(page, 'result-zero-votes', outputDirectory);
  } finally {
    media = savedMedia;
    mediaDurationMs = savedDuration;
    activeCinemaPoll = savedPoll;
    setCurrentMode(savedMode);
  }
});

test('defaults the idle audience threshold when like rules are missing', async ({ page }) => {
  await page.setViewportSize({ width: 1080, height: 1920 });
  await intercept(page, false, null);
  await openMode(page, 'WAITING');

  await expect(page.getByTestId('cinema-screen-idle')).toBeVisible();
  await expect(page.getByTestId('cinema-idle-threshold')).toContainText('Từ 100 tim');
});

test('renders the configured idle audience threshold without overflowing its subtitle', async ({ page }) => {
  await page.setViewportSize({ width: 1080, height: 1920 });
  await intercept(page, false, 1_000);
  await openMode(page, 'WAITING');

  await expect(page.getByTestId('cinema-idle-threshold')).toContainText('Từ 1000 tim');
  const subtitle = page.getByTestId('cinema-idle-subtitle');
  const dimensions = await subtitle.evaluate((element) => ({
    scrollWidth: element.scrollWidth,
    clientWidth: element.clientWidth,
  }));
  expect(dimensions.scrollWidth).toBeLessThanOrEqual(dimensions.clientWidth);
});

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

async function measureUnusedFloorEdge(page: Page, screenshot: Buffer) {
  return page.evaluate(async (base64) => {
    const image = new Image();
    image.src = `data:image/png;base64,${base64}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Không tạo được canvas để đo mép sàn thừa.');
    context.drawImage(image, 0, 0);

    const silk = document.querySelector<HTMLImageElement>('[data-testid="cinema-silk-image"]');
    const silkMask = document.createElement('canvas');
    silkMask.width = image.width;
    silkMask.height = image.height;
    const silkContext = silkMask.getContext('2d');
    if (!silkContext) throw new Error('Không tạo được mask để bỏ qua vùng lụa.');
    if (silk) {
      await silk.decode().catch(() => undefined);
      if (silk.naturalWidth > 0) {
        const bounds = silk.getBoundingClientRect();
        silkContext.drawImage(silk, bounds.x, bounds.y, bounds.width, bounds.height);
      }
    }

    const region = { x: 0, y: 1735, width: 1080, height: 8 };
    const pixels = context.getImageData(region.x, region.y, region.width, region.height).data;
    const silkPixels = silkContext.getImageData(region.x, region.y, region.width, region.height).data;
    let sum = 0;
    let count = 0;
    for (let index = 0; index < pixels.length; index += 4) {
      if (silkPixels[index + 3]! > 0) continue;
      sum += (pixels[index]! + pixels[index + 1]! + pixels[index + 2]!) / 3;
      count += 1;
    }
    return { mean: count > 0 ? sum / count : 0, count };
  }, screenshot.toString('base64'));
}

async function waitVideoReady(video: Locator, timeoutMs = 15_000) {
  await video.evaluate(async (node: HTMLVideoElement, maxWaitMs: number) => {
    node.preload = 'auto';
    if (node.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) return;

    await new Promise<void>((resolve, reject) => {
      let timeoutId: number | undefined;
      const details = () => `readyState=${node.readyState}, networkState=${node.networkState}, error.code=${node.error?.code ?? 'none'}, currentSrc=${node.currentSrc || '(empty)'}`;
      const cleanup = () => {
        window.clearTimeout(timeoutId);
        node.removeEventListener('loadeddata', ready);
        node.removeEventListener('canplay', ready);
        node.removeEventListener('error', failed);
      };
      const ready = () => {
        if (node.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return;
        cleanup();
        resolve();
      };
      const failed = () => {
        cleanup();
        reject(new Error(`Cinema video failed to load: ${details()}`));
      };

      node.addEventListener('loadeddata', ready);
      node.addEventListener('canplay', ready);
      node.addEventListener('error', failed);
      timeoutId = window.setTimeout(() => {
        cleanup();
        reject(new Error(`Cinema video readiness timed out after ${maxWaitMs}ms: ${details()}`));
      }, maxWaitMs);
      ready();
      if (node.readyState < HTMLMediaElement.HAVE_CURRENT_DATA && node.networkState === HTMLMediaElement.NETWORK_EMPTY) {
        node.load();
      }
    });
  }, timeoutMs);
}

function samplePngPixels(png: Buffer, points: Array<[number, number]>) {
  const rgb = execFileSync('ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-i', 'pipe:0', '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', 'pipe:1',
  ], { input: png, maxBuffer: 1080 * 1920 * 3 + 1024 });
  return points.map(([x, y]) => {
    const offset = (y * 1080 + x) * 3;
    return [rgb[offset]!, rgb[offset + 1]!, rgb[offset + 2]!] as const;
  });
}

function samplePngRegionMeans(png: Buffer, points: Array<[number, number]>, radius = 2) {
  const rgb = execFileSync('ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-i', 'pipe:0', '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', 'pipe:1',
  ], { input: png, maxBuffer: 1080 * 1920 * 3 + 1024 });
  return points.map(([centerX, centerY]) => {
    let total = 0;
    let count = 0;
    for (let y = centerY - radius; y <= centerY + radius; y += 1) {
      for (let x = centerX - radius; x <= centerX + radius; x += 1) {
        const offset = (y * 1080 + x) * 3;
        total += (rgb[offset]! + rgb[offset + 1]! + rgb[offset + 2]!) / 3;
        count += 1;
      }
    }
    return total / count;
  });
}

function sampleVideoPointLuma(videoPath: string, point: readonly [number, number], startSeconds: number, durationSeconds: number) {
  const cropX = Math.max(0, Math.min(1_071, Math.floor(point[0] - 4)));
  const cropY = Math.max(0, Math.min(1_911, Math.floor(point[1] - 4)));
  const raw = execFileSync('ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-ss', startSeconds.toFixed(3), '-i', videoPath,
    '-t', durationSeconds.toFixed(3), '-vf', `fps=30,crop=9:9:${cropX}:${cropY}`,
    '-f', 'rawvideo', '-pix_fmt', 'rgb24', 'pipe:1',
  ], { maxBuffer: Math.ceil(durationSeconds * 30 * 9 * 9 * 3) + 1_024 });
  const frameBytes = 9 * 9 * 3;
  const frames = Math.floor(raw.length / frameBytes);
  return Array.from({ length: frames }, (_, frame) => {
    let luma = 0;
    const offset = frame * frameBytes;
    for (let pixel = 0; pixel < 81; pixel += 1) {
      const index = offset + pixel * 3;
      luma += 0.2126 * raw[index]! + 0.7152 * raw[index + 1]! + 0.0722 * raw[index + 2]!;
    }
    return luma / 81;
  });
}

function samplePngRectMeans(png: Buffer, rects: Array<{ name: string; x: number; y: number; width: number; height: number }>) {
  const rgb = execFileSync('ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-i', 'pipe:0', '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', 'pipe:1',
  ], { input: png, maxBuffer: 1080 * 1920 * 3 + 1024 });
  return rects.map(({ name, x, y, width, height }) => {
    let total = 0;
    let count = 0;
    for (let row = y; row < y + height; row += 1) {
      for (let column = x; column < x + width; column += 1) {
        const offset = (row * 1080 + column) * 3;
        total += (rgb[offset]! + rgb[offset + 1]! + rgb[offset + 2]!) / 3;
        count += 1;
      }
    }
    return { name, mean: total / count };
  });
}

function samplePngRectDeltas(
  reference: Buffer,
  actual: Buffer,
  rects: Array<{ name: string; x: number; y: number; width: number; height: number }>,
  excludedRects: Array<{ x: number; y: number; width: number; height: number }> = [],
) {
  const decode = (png: Buffer) => execFileSync('ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-i', 'pipe:0', '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', 'pipe:1',
  ], { input: png, maxBuffer: 1080 * 1920 * 3 + 1024 });
  const before = decode(reference);
  const after = decode(actual);
  return rects.map(({ name, x, y, width, height }) => {
    let total = 0;
    let count = 0;
    let max = 0;
    let maxAt: { x: number; y: number; channel: number } | null = null;
    let excludedPixelCount = 0;
    for (let row = y; row < y + height; row += 1) {
      for (let column = x; column < x + width; column += 1) {
        if (excludedRects.some((excluded) => column >= excluded.x && column < excluded.x + excluded.width
          && row >= excluded.y && row < excluded.y + excluded.height)) {
          excludedPixelCount += 1;
          continue;
        }
        const offset = (row * 1080 + column) * 3;
        for (let channel = 0; channel < 3; channel += 1) {
          const delta = Math.abs(before[offset + channel]! - after[offset + channel]!);
          total += delta;
          count += 1;
          if (delta > max) {
            max = delta;
            maxAt = { x: column, y: row, channel };
          }
        }
      }
    }
    return { name, mean: count ? total / count : 0, max, maxAt, excludedPixelCount };
  });
}

function expectC0879UniformAperture(png: Buffer, label: string, centerY = 640) {
  const means = samplePngRectMeans(png, [
    { name: 'top-3-to-8px', x: 55, y: 341, width: 970, height: 6 },
    { name: 'bottom-3-to-8px', x: 55, y: 935, width: 970, height: 6 },
    { name: 'left-3-to-8px', x: 26, y: 370, width: 6, height: 541 },
    { name: 'right-3-to-8px', x: 1047, y: 370, width: 6, height: 541 },
    { name: 'video-center-reference', x: 530, y: centerY - 10, width: 20, height: 20 },
  ]);
  const center = means[4]?.mean ?? 0;
  console.log(`C-0879 ${label}: ${JSON.stringify(means.map(({ name, mean }) => ({ name, mean: Number(mean.toFixed(2)) })))}`);
  for (const { name, mean } of means.slice(0, 4)) {
    const delta = Math.abs(mean - center) / Math.max(center, 1);
    expect(delta, `${label} ${name}: lệch ${(delta * 100).toFixed(2)}% so với vùng tham chiếu video`).toBeLessThanOrEqual(0.05);
  }
}

// Playwright waits for this async hook to finish before starting any test or navigating to the overlay.
test.beforeAll(async () => {
  mkdirSync(getE2eTempDirectory(), { recursive: true });
  execFileSync('ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=size=640x360:rate=30:duration=10',
    '-an', '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', mediaPath,
  ], { stdio: 'pipe' });
  media = readFileSync(mediaPath);
  execFileSync('ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=size=640x360:rate=30:duration=70',
    '-an', '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', longFxMediaPath,
  ], { stdio: 'pipe' });
  longFxMedia = readFileSync(longFxMediaPath);
});

test.afterAll(() => { rmSync(mediaPath, { force: true }); rmSync(longFxMediaPath, { force: true }); });

test('Drive retries an aborted stream once without reporting a player error', async ({ page }) => {
  const drive = await openDriveRetryPage(page);

  await expect.poll(() => drive.loadCalls()).toBe(1);
  await expect(page.getByTestId('cinema-drive-video')).toBeVisible();
  expect(drive.playerErrors).toBe(0);
});

test('Drive recovers after two source errors at the server-clock position without player-error', async ({ page }) => {
  test.setTimeout(30_000);
  const drive = await openDriveRetryPage(page, false, 2);
  const video = page.getByTestId('cinema-drive-video');

  await expect.poll(() => drive.streamRequests, { timeout: 15_000 }).toBe(3);
  await expect.poll(() => video.evaluate((node: HTMLVideoElement) => node.readyState >= 2 && node.currentTime > 0))
    .toBe(true);
  const currentTime = await video.evaluate((node: HTMLVideoElement) => node.currentTime);
  expect(Math.abs(currentTime - drive.expectedServerPositionSeconds)).toBeLessThanOrEqual(1);
  expect(drive.playerErrors).toBe(0);
});

test('Drive can retry a later abort after fifteen seconds of active playback', async ({ page }) => {
  const drive = await openDriveRetryPage(page);
  await expect.poll(() => drive.loadCalls()).toBe(1);
  const video = page.getByTestId('cinema-drive-video');

  await markDriveRetryStable(page, video);
  const before = await drive.loadCalls();
  drive.failNextRequest();
  await triggerDriveFailure(video);

  await expect.poll(() => drive.loadCalls()).toBe(before + 2);
  await expect(video).toBeVisible();
  expect(drive.playerErrors).toBe(0);
});

test('Drive reports a player error after three consecutive retries fail', async ({ page }) => {
  test.setTimeout(30_000);
  const drive = await openDriveRetryPage(page, true);

  await expect.poll(() => drive.streamRequests, { timeout: 20_000 }).toBe(4);
  await expect.poll(() => drive.playerErrors, { timeout: 5_000 }).toBe(1);
  expect(drive.streamRequests, 'one initial attempt plus exactly three retries').toBe(4);
  expect(drive.playerErrors).toBe(1);
});

test('Drive stops retrying after five stable retry attempts for one media item', async ({ page }) => {
  const drive = await openDriveRetryPage(page);
  await expect.poll(() => drive.loadCalls()).toBe(1);
  const video = page.getByTestId('cinema-drive-video');

  for (let error = 2; error <= 5; error += 1) {
    await markDriveRetryStable(page, video);
    const before = await drive.loadCalls();
    drive.failNextRequest();
    await triggerDriveFailure(video);
    await expect.poll(() => drive.loadCalls()).toBe(before + 2);
  }

  await markDriveRetryStable(page, video);
  const beforeSixthError = await drive.loadCalls();
  drive.failNextRequest();
  await triggerDriveFailure(video);

  await expect.poll(() => drive.playerErrors).toBe(1);
  expect(await drive.loadCalls()).toBe(beforeSixthError + 1);
});

test('changing Drive media resets its retry limit', async ({ page }) => {
  const drive = await openDriveRetryPage(page);
  await expect.poll(() => drive.loadCalls()).toBe(1);
  const video = page.getByTestId('cinema-drive-video');

  for (let error = 2; error <= 5; error += 1) {
    await markDriveRetryStable(page, video);
    const before = await drive.loadCalls();
    drive.failNextRequest();
    await triggerDriveFailure(video);
    await expect.poll(() => drive.loadCalls()).toBe(before + 2);
  }

  await drive.changeMedia();
  await page.clock.fastForward(500);
  const nextVideo = page.getByTestId('cinema-drive-video');
  await expect(nextVideo).toHaveAttribute('src', '/cinema/stream/cinema-drive-retry-b');
  const beforeNewMediaError = await drive.loadCalls();
  drive.failNextRequest();
  await triggerDriveFailure(nextVideo);

  await expect.poll(() => drive.loadCalls()).toBe(beforeNewMediaError + 2);
  await expect(nextVideo).toBeVisible();
  expect(drive.playerErrors).toBe(0);
});

test('keeps P1 local video behavior and renders the seated audience without geometry drift', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1080, height: 1920 });
  activeFx = { ...DEFAULT_CINEMA_FX, lightsMode: 'MANUAL', manualLightsOn: true, sparkleEnabled: false };
  await intercept(page, true);
  await routeCinemaReviewAssets(page);

  audienceCount = 50;
  await openMode(page, 'PLAYING');
  const video = page.getByTestId('cinema-screen-video');
  const videoBox = await video.boundingBox();
  expect(videoBox).toMatchObject({ x: 23, y: 338, width: 1032, height: 605 });
  await waitVideoReady(video);
  await video.evaluate(async (node: HTMLVideoElement) => { await node.play().catch(() => undefined); });
  await expect.poll(() => video.evaluate((node: HTMLVideoElement) => !node.paused && node.currentTime > 0), { timeout: 5_000 }).toBe(true);
  const videoScreenshot = await captureCinemaComparison(page, 'video');
  expect(videoScreenshot).toBeDefined();
  const floorLine = await measureFloorLine(page, videoScreenshot!);
  console.log(`C-0518 floor line brightest y=${floorLine.y}, mean=${floorLine.mean.toFixed(1)}`);
  expect(Math.abs(floorLine.y - 1714)).toBeLessThanOrEqual(1);
  expect(floorLine.mean).toBeGreaterThanOrEqual(180);
  const unusedFloorEdge = await measureUnusedFloorEdge(page, videoScreenshot!);
  console.log(`C-0556 unused floor edge y=1735-1742 mean=${unusedFloorEdge.mean.toFixed(1)} samples=${unusedFloorEdge.count}`);
  expect(unusedFloorEdge.count).toBeGreaterThan(0);
  expect(unusedFloorEdge.mean).toBeLessThan(25);
  await expect(page.getByTestId('cinema-seat')).toHaveCount(50);
  await expect(page.getByTestId('cinema-nameplate')).toHaveCount(50);
  await expect(page.locator('.cinema-nameplate[data-tier="top"]')).toHaveCount(3);
  await expect(page.locator('.cinema-nameplate[data-tier="vip"]')).toHaveCount(12);
  await expect(page.locator('.cinema-nameplate[data-tier="audience"]')).toHaveCount(35);
  await expect(page.locator('.cinema-nameplate[data-tier="audience"] .cinema-nameplate-crown')).toHaveCount(0);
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
      scrollHeight: text.scrollHeight,
      clientHeight: text.clientHeight,
    };
  }));
  expect(plates.map(({ seatId, text }) => ({ seatId, text }))).toEqual(cinemaTier3Layout.seats.map(({ seatId, name }) => ({ seatId, text: name })));
  for (const plate of plates) {
    const golden = cinemaTier3Layout.seats.find((seat) => seat.seatId === plate.seatId)!;
    const [x, y, width, height] = golden.plate;
    expect(plate.scrollWidth, `${plate.seatId} text should fit`).toBeLessThanOrEqual(plate.clientWidth);
    expect(plate.scrollHeight, `${plate.seatId} descenders should not be clipped`).toBeLessThanOrEqual(plate.clientHeight);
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
  await expect(silk).toHaveCount(1);
  await expect(silk).toHaveAttribute('src', /silk-bottom-clean\.png$/);
  expect(await page.getByTestId('cinema-silk').evaluate((node) => getComputedStyle(node).zIndex)).toBe('7');
  expect(await silk.boundingBox()).toMatchObject({ x: 0, y: 1672, width: 1080, height: 248 });
  const silkOutputPath = process.env.CINEMA_SILK_OUTPUT_PATH?.trim();
  if (silkOutputPath) {
    mkdirSync(dirname(silkOutputPath), { recursive: true });
    await page.screenshot({ path: silkOutputPath, animations: 'disabled' });
  }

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

  setCurrentMode('WAITING');
  await page.goto('/?mock=lobby&cinema=1&phase=POLL');
  await expect(page.getByTestId('cinema-screen-poll')).toBeVisible();
  await captureCinemaComparison(page, 'poll');
  setCurrentMode('PLAYING');
  await page.goto('/?mock=lobby&cinema=1&phase=POLLC');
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

test('C-0525 preserves seat centers and displays the 3-tier audience sample', async ({ page }) => {
  await page.setViewportSize({ width: 1080, height: 1920 });
  activeFx = DEFAULT_CINEMA_FX;
  audienceCount = 50;
  await intercept(page, true);
  await openMode(page, 'PLAYING');
  await waitForCinemaVisuals(page);
  await expect(page.getByTestId('cinema-nameplate')).toHaveCount(50);
  await expect(page.locator('.cinema-nameplate[data-tier="top"]')).toHaveCount(3);
  await expect(page.locator('.cinema-nameplate[data-tier="vip"]')).toHaveCount(12);
  await expect(page.locator('.cinema-nameplate[data-tier="audience"]')).toHaveCount(35);
  await expect(page.locator('.cinema-nameplate[data-tier="audience"] .cinema-nameplate-crown')).toHaveCount(0);
  await expect(page.locator('.cinema-nameplate[data-seat-id="R4-04"] > b')).toHaveText('HieuTH');
  await expect(page.locator('.cinema-nameplate[data-seat-id="R4-05"] > b')).toHaveText('PhatLoc');
  await expect(page.locator('.cinema-nameplate[data-seat-id="R5-04"] > b')).toHaveText('ChiPu');
  await expect(page.locator('.cinema-nameplate[data-seat-id="R3-01"] > b')).toHaveText('QuanSniper');
  await expect(page.locator('.cinema-nameplate[data-seat-id="R3-06"] > b')).toHaveText('DungRong');
  const boxes = await page.getByTestId('cinema-nameplate').evaluateAll((nodes) => nodes.map((node) => {
    const box = node.getBoundingClientRect();
    return { seatId: node.getAttribute('data-seat-id')!, x: box.x, y: box.y, width: box.width, height: box.height };
  }));
  for (const box of boxes) {
    const [x, y, width, height] = cinemaGoldenLayout.seats.find((seat) => seat.seatId === box.seatId)!.plate;
    expect(Math.abs(box.x + box.width / 2 - (x + width / 2)), `${box.seatId} center`).toBeLessThanOrEqual(2);
    expect(Math.abs(box.y - y), `${box.seatId} top`).toBeLessThanOrEqual(2);
    expect(Math.abs(box.y + box.height - (y + height)), `${box.seatId} bottom`).toBeLessThanOrEqual(2);
  }
  const outputPath = process.env.CINEMA_TIER3_OUTPUT_PATH?.trim() || 'E:\\Temp\\C-cinema-like\\tier3-render.png';
  mkdirSync(dirname(outputPath), { recursive: true });
  await page.screenshot({ path: outputPath, animations: 'disabled' });
});

test('uses CSS fallbacks when Cinema chair and character assets are missing', async ({ page }) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 1080, height: 1920 });
  setCurrentMode('WAITING');
  audienceCount = 2;
  await intercept(page);
  await page.route('**/assets/cinema-ffa/v2-seated50/**', (route) => route.fulfill({ status: 404, body: 'asset pending' }));
  await page.route('**/assets/cinema-ffa/v2-seated50/fx/silk-bottom-clean.png', (route) => route.fulfill({ status: 404, body: 'silk asset pending' }));
  await page.route('**/assets/cinema-ffa/front-row/**', (route) => route.fulfill({ status: 404, body: 'asset pending' }));
  await page.route('**/assets/chibi-clean-back/**', (route) => route.fulfill({ status: 404, body: 'asset pending' }));
  await page.route('**/cinema-static/seated50-dev-placeholder/**', (route) => route.fulfill({ status: 404, body: 'temporary crop not committed' }));
  await page.goto('/?mock=lobby&cinema=1');
  await expect(page.getByTestId('cinema-seat')).toHaveCount(50);
  await expect(page.getByTestId('cinema-seat-fallback')).toHaveCount(50);
  await expect(page.getByTestId('cinema-head-fallback')).toHaveCount(2);
  await expect(page.getByTestId('cinema-silk-image')).toHaveCount(1);
  expect(await page.getByTestId('cinema-silk-image').evaluate((node: HTMLImageElement) => node.naturalWidth)).toBe(0);
  await expect(page.locator('.cinema-seat img, .cinema-occupant img')).toHaveCount(0);
});

test('C-0505 samples video color into the spill layer and only shows it with lights off', async ({ page }) => {
  test.setTimeout(45_000);
  await page.setViewportSize({ width: 1080, height: 1920 });
  setCurrentMode('PLAYING');
  audienceCount = 1;
  activeFx = { ...DEFAULT_CINEMA_FX, lightsMode: 'MANUAL', manualLightsOn: false, videoSpillEnabled: true };
  await intercept(page);
  await page.goto('/?mock=lobby&cinema=1&phase=PLAYING');
  const video = page.getByTestId('cinema-screen-video');
  await video.evaluate((node: HTMLVideoElement) => { node.muted = true; });
  await waitVideoReady(video);
  await video.evaluate((node: HTMLVideoElement) => { void node.play().catch(() => undefined); });
  const spill = page.getByTestId('cinema-video-spill');
  await expect(page.getByTestId('cinema-stage')).toHaveAttribute('data-spill', 'on');
  await expect.poll(() => spill.getAttribute('style'), { timeout: 5_000 }).toMatch(/--spill:\s*rgb\(/u);
  await expect.poll(() => spill.evaluate((node) => Number.parseFloat(getComputedStyle(node).opacity)), { timeout: 5_000 }).toBeCloseTo(1, 2);
  await expect(spill).not.toHaveAttribute('data-disabled', 'true');

  activeFx = { ...activeFx, manualLightsOn: true };
  await page.goto('/?mock=lobby&cinema=1&phase=PLAYING');
  await expect(page.getByTestId('cinema-stage')).toHaveAttribute('data-lights', 'on');
  await expect.poll(() => spill.evaluate((node) => Number.parseFloat(getComputedStyle(node).opacity)), { timeout: 3_000 }).toBeCloseTo(0, 2);
});

test('C-0505 applies a 60% dim update within one second and finishes the transition', async ({ page }) => {
  test.setTimeout(20_000);
  await page.setViewportSize({ width: 1080, height: 1920 });
  setCurrentMode('PLAYING');
  audienceCount = 50;
  activeFx = { ...DEFAULT_CINEMA_FX, lightsMode: 'MANUAL', manualLightsOn: false, dimPercent: 35 };
  const state = await intercept(page);
  await page.goto('/?mock=lobby&cinema=1&phase=PLAYING');
  const dimLayer = page.getByTestId('cinema-house-dim');
  await expect.poll(() => dimLayer.evaluate((node) => Number.parseFloat(getComputedStyle(node).opacity)), { timeout: 5_000 }).toBeCloseTo(0.35, 2);
  const initialStateRequestCount = state.stateRequestCount();
  await expect.poll(() => state.stateRequestCount(), { timeout: 3_000, intervals: [100] }).toBeGreaterThan(initialStateRequestCount + 1);
  console.log(`C-0505 state polling warmed with ${state.stateRequestCount() - initialStateRequestCount} responses before measurement`);
  await dimLayer.evaluate((node) => {
    node.removeAttribute('data-opacity-transition-started-at');
    node.addEventListener('transitionrun', (event) => {
      if ((event as TransitionEvent).propertyName === 'opacity') node.dataset.opacityTransitionStartedAt = String(Date.now());
    });
  });

  const acknowledgedAt = Date.now();
  activeFx = { ...activeFx, dimPercent: 60 };
  await expect.poll(() => dimLayer.getAttribute('data-opacity-transition-started-at'), {
    timeout: 3_000,
    intervals: [100],
  }).not.toBeNull();
  const opacityStartedMs = Number(await dimLayer.getAttribute('data-opacity-transition-started-at')) - acknowledgedAt;
  console.log(`C-0505 dim update acknowledged-to-opacity-start=${opacityStartedMs}ms (limit 1000ms)`);
  expect(opacityStartedMs).toBeLessThanOrEqual(1_000);
  await expect.poll(() => dimLayer.evaluate((node) => Number.parseFloat(getComputedStyle(node).opacity)), {
    timeout: 4_000,
    intervals: [50, 100, 200],
  }).toBeCloseTo(0.6, 2);
  console.log('C-0505 dim transition settled at opacity=0.60');
});

test('C-0505 applies independent house lights and keeps FX away from all 50 nameplates and the screen', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1080, height: 1920 });
  audienceCount = 50;
  setCurrentMode('PLAYING');
  activeFx = { ...DEFAULT_CINEMA_FX, dimPercent: 35 };
  await intercept(page);
  const firstPageOpenedAt = Date.now();
  await page.goto('/?mock=lobby&cinema=1&phase=PLAYING');
  await waitForReadyCinemaNameplates(page);
  console.info(`C-1011 first page open to 50 ready nameplates=${Date.now() - firstPageOpenedAt}ms`);
  await expect(page.getByTestId('cinema-house-dim')).toBeAttached();
  await page.waitForTimeout(2_600);
  const autoPlayingOpacity = await page.getByTestId('cinema-house-dim').evaluate((node) => Number.parseFloat(getComputedStyle(node).opacity));
  console.log(`C-0505 AUTO PLAYING opacity=${autoPlayingOpacity.toFixed(2)} after=2600ms`);
  expect(autoPlayingOpacity).toBeCloseTo(0.35, 2);
  const outputDirectory = process.env.CINEMA_FX_OUTPUT_DIR?.trim() || 'E:\\Temp\\C-cinema-fx\\nop';
  mkdirSync(outputDirectory, { recursive: true });
  await page.screenshot({ path: join(outputDirectory, 'playing-auto-dark-35.png') });

  await page.goto('/?mock=lobby&cinema=1&phase=POLL');
  await expect(page.getByTestId('cinema-stage')).toHaveAttribute('data-state', 'POLL');
  await waitForReadyCinemaNameplates(page);
  const autoPollDim = page.getByTestId('cinema-house-dim');
  await expect.poll(() => autoPollDim.evaluate((node) => Number.parseFloat(getComputedStyle(node).opacity)), {
    timeout: 1_700,
    intervals: [20, 40, 60, 100],
  }).toBeCloseTo(0, 2);
  await expect(autoPollDim).toHaveCSS('transition-duration', '1.5s');
  console.log('C-0505 AUTO POLL opacity=0; CSS transition=1.5s; deadline=1700ms from rendered POLL state');
  await expect(page.getByTestId('cinema-nameplate')).toHaveCount(50);
  const nameplateEvidencePath = process.env.C1010_SCREENSHOT_PATH?.trim();
  if (nameplateEvidencePath) {
    mkdirSync(dirname(nameplateEvidencePath), { recursive: true });
    await page.screenshot({ path: nameplateEvidencePath });
  }
  const brightNameplates = await page.getByTestId('cinema-nameplate').evaluateAll((nodes) => nodes.map((node) => {
    const box = node.getBoundingClientRect();
    const center = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    const style = getComputedStyle(node);
    return {
      center,
      playerId: node.getAttribute('data-player-id') ?? '',
      testId: node.getAttribute('data-testid'),
      className: node.className,
      bbox: { x: box.x, y: box.y, width: box.width, height: box.height },
      zIndex: style.zIndex,
      opacity: style.opacity,
      pointerEvents: style.pointerEvents,
      visibility: style.visibility,
      dataEnter: node.getAttribute('data-enter'),
      dataReady: node.getAttribute('data-ready'),
      ancestors: (() => {
        const ancestors: Array<{ tag: string; testId: string | null; className: string; pointerEvents: string; zIndex: string; opacity: string }> = [];
        for (let current: Element | null = node; current && ancestors.length < 6; current = current.parentElement) {
          const currentStyle = getComputedStyle(current);
          ancestors.push({
            tag: current.tagName.toLowerCase(),
            testId: current.getAttribute('data-testid'),
            className: typeof current.className === 'string' ? current.className : String(current.className),
            pointerEvents: currentStyle.pointerEvents,
            zIndex: currentStyle.zIndex,
            opacity: currentStyle.opacity,
          });
        }
        return ancestors;
      })(),
      color: getComputedStyle(node.querySelector('b')!).color,
    };
  }));
  const brightHitDiagnostics = await page.evaluate((nameplates) => nameplates.flatMap((nameplate) => {
    const stack = document.elementsFromPoint(nameplate.center.x, nameplate.center.y);
    const isTargetHit = (node: Element) => node.closest(`.cinema-nameplate[data-player-id="${CSS.escape(nameplate.playerId)}"]`) !== null;
    if (stack.some(isTargetHit)) return [];
    return [{
      nameplate,
      stack: stack.slice(0, 8).map((node) => {
        const box = node.getBoundingClientRect();
        const style = getComputedStyle(node);
        return {
          tag: node.tagName.toLowerCase(),
          id: node.id,
          testId: node.getAttribute('data-testid'),
          className: typeof node.className === 'string' ? node.className : String(node.className),
          bbox: { x: box.x, y: box.y, width: box.width, height: box.height },
          zIndex: style.zIndex,
          opacity: style.opacity,
          pointerEvents: style.pointerEvents,
          visibility: style.visibility,
          backgroundColor: style.backgroundColor,
        };
      }),
    }];
  }), brightNameplates);
  if (brightHitDiagnostics.length) {
    console.log(`C-1010 blocked nameplate hit targets=${JSON.stringify(brightHitDiagnostics.map(({ nameplate, stack }) => ({
      playerId: nameplate.playerId,
      bbox: nameplate.bbox,
      visibility: nameplate.visibility,
      dataEnter: nameplate.dataEnter,
      dataReady: nameplate.dataReady,
      blocker: stack[0] ?? null,
    })))}`);
  }
  const brightHitTargets = await page.evaluate((centers) => centers.map(({ x, y }) => Boolean(
    document.elementFromPoint(x, y)?.closest('.cinema-nameplate'))), brightNameplates.map(({ center }) => center));
  expect(brightHitTargets.every(Boolean)).toBe(true);
  const brightSeatGeometry = await page.getByTestId('cinema-seat').evaluateAll((nodes) => nodes.map((node) => {
    const box = node.getBoundingClientRect();
    return [node.getAttribute('data-seat-id'), box.x, box.y, box.width, box.height];
  }));

  activeFx = { ...DEFAULT_CINEMA_FX, lightsMode: 'MANUAL', manualLightsOn: false, dimPercent: 35 };
  for (const phase of ['PLAYING', 'POLL', 'RESULT', 'PLAYING'] as const) {
    await page.goto(`/?mock=lobby&cinema=1&phase=${phase}`, { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('cinema-stage')).toHaveAttribute('data-lights', 'off');
    await page.waitForTimeout(3_000);
    const opacity = await page.getByTestId('cinema-house-dim').evaluate((node) => Number.parseFloat(getComputedStyle(node).opacity));
    console.log(`C-0505 MANUAL dim=35 phase=${phase} opacity=${opacity.toFixed(2)} after=3000ms`);
    expect(opacity).toBeCloseTo(0.35, 2);
  }

  activeFx = { ...DEFAULT_CINEMA_FX, lightsMode: 'MANUAL', manualLightsOn: true, dimPercent: 35 };
  await page.goto('/?mock=lobby&cinema=1&phase=PLAYING');
  await expect(page.getByTestId('cinema-stage')).toHaveAttribute('data-lights', 'on');
  await expect.poll(() => page.getByTestId('cinema-house-dim').evaluate((node) => Number.parseFloat(getComputedStyle(node).opacity)), { timeout: 3_000 }).toBeCloseTo(0, 2);
  await page.screenshot({ path: join(outputDirectory, 'playing-manual-lights-on.png') });

  activeFx = { ...DEFAULT_CINEMA_FX, lightsMode: 'MANUAL', manualLightsOn: false, dimPercent: 60 };
  let darkScreenshotTaken = false;
  for (const phase of ['PLAYING', 'POLL', 'RESULT', 'PLAYING'] as const) {
    await page.goto(`/?mock=lobby&cinema=1&phase=${phase}`);
    await expect(page.getByTestId('cinema-stage')).toHaveAttribute('data-lights', 'off');
    await expect.poll(() => page.getByTestId('cinema-house-dim').evaluate((node) => Number.parseFloat(getComputedStyle(node).opacity)), { timeout: 4_000 }).toBeCloseTo(0.6, 2);
    if (phase === 'PLAYING' && !darkScreenshotTaken) {
      await page.screenshot({ path: join(outputDirectory, 'playing-manual-dark-60.png') });
      darkScreenshotTaken = true;
    }
    if (phase === 'POLL') await page.screenshot({ path: join(outputDirectory, 'poll-manual-dark.png') });
  }
  await page.reload();
  await waitForReadyCinemaNameplates(page);
  await expect(page.getByTestId('cinema-stage')).toHaveAttribute('data-lights', 'off');
  await expect.poll(() => page.getByTestId('cinema-house-dim').evaluate((node) => Number.parseFloat(getComputedStyle(node).opacity)), { timeout: 4_000 }).toBeCloseTo(0.6, 2);
  const darkNameplates = await page.getByTestId('cinema-nameplate').evaluateAll((nodes) => nodes.map((node) => getComputedStyle(node.querySelector('b')!).color));
  expect(darkNameplates).toHaveLength(brightNameplates.length);
  expect(darkNameplates.every((color, index) => color === brightNameplates[index]?.color)).toBe(true);
  const darkHitTargets = await page.evaluate((centers) => centers.map(({ x, y }) => Boolean(document.elementFromPoint(x, y)?.closest('.cinema-nameplate'))), brightNameplates.map(({ center }) => center));
  expect(darkHitTargets.every(Boolean)).toBe(true);
  expect(await page.getByTestId('cinema-seat').evaluateAll((nodes) => nodes.map((node) => {
    const box = node.getBoundingClientRect();
    return [node.getAttribute('data-seat-id'), box.x, box.y, box.width, box.height];
  }))).toEqual(brightSeatGeometry);

  activeFx = { ...DEFAULT_CINEMA_FX, lightsMode: 'MANUAL', manualLightsOn: true, sparkleEnabled: true };
  await page.goto('/?mock=lobby&cinema=1&phase=PLAYING&fxSeed=1&fxFast=1');
  await expect(page.getByTestId('cinema-stage')).toHaveAttribute('data-lights', 'on');
  for (let sample = 0; sample < 300; sample += 1) {
    const current = await page.getByTestId('cinema-fx-layer').evaluate((layer) => {
      const glints = Array.from(layer.querySelectorAll<HTMLElement>('.cinema-glint'));
      const screen = document.querySelector('.cinema-screen-surface')!.getBoundingClientRect();
      const nameplates = Array.from(document.querySelectorAll<HTMLElement>('.cinema-nameplate')).map((node) => node.getBoundingClientRect());
      return {
        glints: glints.map((node) => {
          const box = node.getBoundingClientRect();
          return { id: node.dataset.anchorId, box: { x: box.x, y: box.y, width: box.width, height: box.height } };
        }), screen: { x: screen.x, y: screen.y, width: screen.width, height: screen.height }, nameplates: nameplates.map(({ x, y, width, height }) => ({ x, y, width, height })),
      };
    });
    expect(current.glints.length).toBeLessThanOrEqual(1);
    for (const glint of current.glints) {
      const anchor = GLINT_ANCHORS.find((candidate) => candidate.id === glint.id);
      expect(anchor).toBeDefined();
      expect(Math.abs(glint.box.x + glint.box.width / 2 - anchor!.x)).toBeLessThanOrEqual(0.5);
      expect(Math.abs(glint.box.y + glint.box.height / 2 - anchor!.y)).toBeLessThanOrEqual(0.5);
      const core = { x: anchor!.x - anchor!.size / 2, y: anchor!.y - anchor!.size / 2, width: anchor!.size, height: anchor!.size };
      const intersects = (a: { x: number; y: number; width: number; height: number }, b: { x: number; y: number; width: number; height: number }) => a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
      expect(intersects(core, current.screen), `glint ${glint.id} core overlaps the cinema screen`).toBe(false);
      expect(current.nameplates.some((plate) => intersects(core, plate)), `glint ${glint.id} core overlaps a nameplate`).toBe(false);
    }
    await page.waitForTimeout(100);
  }

  const assertSparklesDisabled = async (query: string, reducedMotion = false) => {
    activeFx = { ...DEFAULT_CINEMA_FX, lightsMode: 'MANUAL', manualLightsOn: true, sparkleEnabled: true };
    if (reducedMotion) await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(`/?mock=lobby&cinema=1&phase=PLAYING&fxFast=1${query}`);
    await page.waitForTimeout(6_500);
    await expect(page.getByTestId('cinema-glint')).toHaveCount(0);
    await expect(page.getByTestId('cinema-sweep')).toHaveCount(0);
  };
  await assertSparklesDisabled('&effects=0');
  await assertSparklesDisabled('', true);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  activeFx = { ...DEFAULT_CINEMA_FX, lightsMode: 'MANUAL', manualLightsOn: false, sparkleEnabled: true };
  await page.goto('/?mock=lobby&cinema=1&phase=PLAYING&fxFast=1');
  await waitForReadyCinemaNameplates(page);
  await page.waitForTimeout(6_500);
  await expect(page.getByTestId('cinema-glint')).toHaveCount(0);
  await expect(page.getByTestId('cinema-sweep')).toHaveCount(0);
  activeFx = { ...DEFAULT_CINEMA_FX, lightsMode: 'MANUAL', manualLightsOn: true, sparkleEnabled: false };
  await page.goto('/?mock=lobby&cinema=1&phase=PLAYING&fxFast=1');
  await page.waitForTimeout(6_500);
  await expect(page.getByTestId('cinema-glint')).toHaveCount(0);
  await expect(page.getByTestId('cinema-sweep')).toHaveCount(0);
});

test('C-0800 captures automatic/manual house-light states for visual review', async ({ page }) => {
  test.setTimeout(45_000);
  const outputDirectory = process.env.CINEMA_LIGHTS_REVIEW_DIR?.trim() || 'E:\\temp\\c-0800-lights';
  mkdirSync(outputDirectory, { recursive: true });
  await intercept(page, false);

  const captures: Array<{ label: string; data: string }> = [];
  const capture = async (
    label: string,
    mode: Mode,
    fx: typeof DEFAULT_CINEMA_FX,
    expectedLights: 'on' | 'off',
    expectedDim: number,
  ) => {
    activeFx = fx;
    await openMode(page, mode);
    const stage = page.getByTestId('cinema-stage');
    await expect(stage).toHaveAttribute('data-lights', expectedLights);
    await expect.poll(() => page.getByTestId('cinema-house-dim').evaluate((node) => Number.parseFloat(getComputedStyle(node).opacity)), { timeout: 3_000 })
      .toBeCloseTo(expectedDim, 2);
    const screenshot = await stage.screenshot({ animations: 'disabled' });
    writeFileSync(join(outputDirectory, `${label}.png`), screenshot);
    captures.push({ label, data: screenshot.toString('base64') });
  };

  await capture('auto-on', 'WAITING', { ...DEFAULT_CINEMA_FX, lightsMode: 'AUTO', sparkleEnabled: false }, 'on', 0);
  await capture('manual-on', 'WAITING', { ...DEFAULT_CINEMA_FX, lightsMode: 'MANUAL', manualLightsOn: true, sparkleEnabled: false }, 'on', 0);
  await capture('manual-off-dim-10', 'WAITING', { ...DEFAULT_CINEMA_FX, lightsMode: 'MANUAL', manualLightsOn: false, dimPercent: 10, sparkleEnabled: false }, 'off', 0.1);
  await capture('manual-off-dim-60', 'WAITING', { ...DEFAULT_CINEMA_FX, lightsMode: 'MANUAL', manualLightsOn: false, dimPercent: 60, sparkleEnabled: false }, 'off', 0.6);

  const panels = captures.map(({ label, data }) => `<figure><figcaption>${label}</figcaption><img alt="${label}" src="data:image/png;base64,${data}"></figure>`).join('');
  await page.setViewportSize({ width: 1_080, height: 1_920 });
  await page.setContent(`<!doctype html><html><head><style>
    *{box-sizing:border-box}html,body{margin:0;background:#16120d;color:#fff;font:20px/1.2 Segoe UI,sans-serif}
    main{display:grid;grid-template-columns:repeat(2,540px);grid-template-rows:repeat(2,960px)}
    figure{position:relative;width:540px;height:960px;margin:0;overflow:hidden;background:#08080c}
    img{display:block;width:100%;height:100%;object-fit:contain}figcaption{position:absolute;z-index:1;top:8px;left:8px;padding:6px 10px;border-radius:5px;background:#17120dcc;color:#fff}
  </style></head><body><main>${panels}</main></body></html>`);
  await page.screenshot({ path: join(outputDirectory, 'cinema-light-states-contact-sheet.png'), fullPage: true });
});

test('C-0800 runs the floor sweep with house lights on while sparkle remains disabled', async ({ page }) => {
  test.setTimeout(12_000);
  activeFx = { ...DEFAULT_CINEMA_FX, lightsMode: 'MANUAL', manualLightsOn: true, sparkleEnabled: false };
  activeCinemaMc = { visible: false, text: null };
  activeCinemaTheme = 'default';
  activeCinemaPoll = { state: 'IDLE' };
  setCurrentMode('WAITING');
  await intercept(page, false);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/?mock=lobby&cinema=1&phase=IDLE&fxFast=1');
  await expect(page.getByTestId('cinema-stage')).toHaveAttribute('data-lights', 'on');
  await expect(page.getByTestId('cinema-glint')).toHaveCount(0);
  await expect(page.getByTestId('cinema-sweep')).toHaveCount(0);
  await expect(page.getByTestId('cinema-floor-sweep')).toBeVisible({ timeout: 5_000 });
});

async function recordCinemaFxClip(browser: Browser, options: { filename: string; phase: 'PLAYING' | 'IDLE'; fx: typeof DEFAULT_CINEMA_FX; query?: string }) {
  const outputDirectory = process.env.CINEMA_FX_OUTPUT_DIR?.trim() || 'E:\\Temp\\C-cinema-fx\\nop';
  mkdirSync(outputDirectory, { recursive: true });
  setCurrentMode(options.phase === 'PLAYING' ? 'PLAYING' : 'WAITING');
  audienceCount = 50;
  activeFx = options.fx;
  if (options.phase === 'PLAYING') { media = longFxMedia; mediaDurationMs = 70_000; }
  const overlayPort = Number(process.env.PLAYWRIGHT_OVERLAY_PORT ?? 15176);
  const context = await browser.newContext({
    baseURL: `http://127.0.0.1:${overlayPort}`,
    viewport: { width: 1080, height: 1920 },
    deviceScaleFactor: 1,
    reducedMotion: 'no-preference',
    recordVideo: { dir: outputDirectory, size: { width: 1080, height: 1920 } },
  });
  const page = await context.newPage();
  const recording = page.video();
  await intercept(page);
  await page.goto(`/?mock=lobby&cinema=1&phase=${options.phase}${options.query ?? ''}`);
  if (options.phase === 'PLAYING') {
    const video = page.getByTestId('cinema-screen-video');
    await expect(video).toBeVisible();
    await waitVideoReady(video);
    await video.evaluate((node: HTMLVideoElement) => { node.muted = true; void node.play().catch(() => undefined); });
    await expect(page.getByTestId('cinema-stage')).toHaveAttribute('data-lights', 'off');
    await expect(page.getByTestId('cinema-stage')).toHaveAttribute('data-spill', 'on');
    await expect.poll(() => page.getByTestId('cinema-video-spill').getAttribute('style'), { timeout: 5_000 }).toMatch(/--spill:\s*rgb\(/u);
  } else {
    await expect(page.getByTestId('cinema-screen-idle')).toBeVisible();
    await expect(page.getByTestId('cinema-stage')).toHaveAttribute('data-lights', 'on');
    await expect(page.getByTestId('cinema-stage')).toHaveAttribute('data-sparkle', 'on');
  }
  if (options.phase === 'PLAYING') await page.waitForTimeout(60_000);
  else {
    let previousGlint = false;
    let previousSweep = false;
    let glintEvents = 0;
    let sweepEvents = 0;
    for (let sample = 0; sample < 600; sample += 1) {
      const visible = await page.evaluate(() => ({
        glint: document.querySelectorAll('.cinema-glint').length > 0,
        sweep: document.querySelectorAll('.cinema-sweep').length > 0,
      }));
      if (visible.glint && !previousGlint) glintEvents += 1;
      if (visible.sweep && !previousSweep) sweepEvents += 1;
      previousGlint = visible.glint;
      previousSweep = visible.sweep;
      await page.waitForTimeout(100);
    }
    console.log(`C-0505 waiting clip events: glints=${glintEvents}, sweeps=${sweepEvents}`);
    expect(glintEvents).toBeGreaterThan(0);
    expect(sweepEvents).toBeGreaterThan(0);
  }
  await context.close();
  if (!recording) throw new Error('Playwright không bật ghi hình cho page Cinema FX.');
  await recording.saveAs(join(outputDirectory, options.filename));
}

test('C-0505 records 60-second examples for video spill and sparse glints/sweeps', async ({ browser }) => {
  test.setTimeout(180_000);
  await recordCinemaFxClip(browser, {
    filename: 'auto-playing-video-spill-60s.webm', phase: 'PLAYING',
    fx: { ...DEFAULT_CINEMA_FX, videoSpillEnabled: true },
  });
  await recordCinemaFxClip(browser, {
    filename: 'waiting-glints-sweeps-60s.webm', phase: 'IDLE',
    fx: { ...DEFAULT_CINEMA_FX, sparkleEnabled: true }, query: '&fxSeed=5',
  });
});

test('C-0505 keeps Edge CPU delta below 3pp and late frames at or below 1% during PLAYING', async ({ browser }) => {
  test.setTimeout(150_000);
  const overlayPort = Number(process.env.PLAYWRIGHT_OVERLAY_PORT ?? 15176);
  const measure = async (fx: typeof DEFAULT_CINEMA_FX, toggleLights = false) => {
    setCurrentMode('PLAYING');
    audienceCount = 50;
    media = longFxMedia;
    mediaDurationMs = 70_000;
    activeFx = fx;
    const context = await browser.newContext({
      baseURL: `http://127.0.0.1:${overlayPort}`,
      viewport: { width: 1080, height: 1920 },
      deviceScaleFactor: 1,
      reducedMotion: 'no-preference',
    });
    try {
      const page = await context.newPage();
      await intercept(page);
      await page.goto('/?mock=lobby&cinema=1&phase=PLAYING');
      const video = page.getByTestId('cinema-screen-video');
      await expect(video).toBeVisible();
      await waitVideoReady(video);
      await video.evaluate((node: HTMLVideoElement) => { node.muted = true; void node.play().catch(() => undefined); });
      await waitForCinemaVisuals(page);
      await expect(page.getByTestId('cinema-stage')).toHaveAttribute('data-lights', fx.manualLightsOn ? 'on' : 'off');

      const cdp = await browser.newBrowserCDPSession();
      try {
        const readCpu = async () => {
          const { processInfo } = await cdp.send('SystemInfo.getProcessInfo') as {
            processInfo: Array<{ id: number; type: string; cpuTime: number }>;
          };
          return new Map(processInfo.map((process) => [process.id, process.cpuTime]));
        };
        const beforeCpu = await readCpu();
        await page.evaluate(() => {
          const target = window as typeof window & { __cinemaFxFrameTimes?: number[]; __cinemaFxLastFrame?: number; __cinemaFxFrameMonitor?: number };
          target.__cinemaFxFrameTimes = [];
          target.__cinemaFxLastFrame = undefined;
          const record = (timestamp: number) => {
            const previous = target.__cinemaFxLastFrame;
            if (previous !== undefined) target.__cinemaFxFrameTimes?.push(timestamp - previous);
            target.__cinemaFxLastFrame = timestamp;
            target.__cinemaFxFrameMonitor = requestAnimationFrame(record);
          };
          target.__cinemaFxFrameMonitor = requestAnimationFrame(record);
        });
        const startedAt = Date.now();
        const changes: ReturnType<typeof setTimeout>[] = [];
        if (toggleLights) {
          changes.push(setTimeout(() => { activeFx = { ...fx, manualLightsOn: true }; }, 20_000));
          changes.push(setTimeout(() => { activeFx = { ...fx, manualLightsOn: false }; }, 40_000));
        }
        await page.waitForTimeout(60_000);
        changes.forEach(clearTimeout);
        const elapsedMs = Date.now() - startedAt;
        const frameTimes = await page.evaluate(() => {
          const target = window as typeof window & { __cinemaFxFrameTimes?: number[]; __cinemaFxFrameMonitor?: number };
          if (target.__cinemaFxFrameMonitor !== undefined) cancelAnimationFrame(target.__cinemaFxFrameMonitor);
          return target.__cinemaFxFrameTimes ?? [];
        });
        const afterCpu = await readCpu();
        const cpuSeconds = [...afterCpu].reduce((sum, [id, after]) => sum + Math.max(0, after - (beforeCpu.get(id) ?? after)), 0);
        const logicalProcessors = cpus().length;
        const cpuPercent = cpuSeconds / (elapsedMs / 1000) / logicalProcessors * 100;
        const lateFrames = frameTimes.filter((delta) => delta > 50).length;
        const lateFramePercent = frameTimes.length === 0 ? 100 : lateFrames / frameTimes.length * 100;
        return { cpuPercent, lateFramePercent, lateFrames, frameCount: frameTimes.length, elapsedMs, processCount: afterCpu.size };
      } finally {
        await cdp.detach();
      }
    } finally {
      await context.close();
    }
  };

  const off = await measure({ ...DEFAULT_CINEMA_FX, lightsMode: 'MANUAL', manualLightsOn: true, sparkleEnabled: false, videoSpillEnabled: false });
  const on = await measure({ ...DEFAULT_CINEMA_FX, lightsMode: 'MANUAL', manualLightsOn: false, sparkleEnabled: true, videoSpillEnabled: true }, true);
  const cpuDelta = Math.abs(on.cpuPercent - off.cpuPercent);
  console.log(`C-0505 Edge process tree / 60s PLAYING: off=${off.cpuPercent.toFixed(2)}% on=${on.cpuPercent.toFixed(2)}% absDelta=${cpuDelta.toFixed(2)}pp; lateFrames=${off.lateFrames}/${off.frameCount} (${off.lateFramePercent.toFixed(3)}%) vs ${on.lateFrames}/${on.frameCount} (${on.lateFramePercent.toFixed(3)}%); processCounts=${off.processCount}/${on.processCount}; elapsedMs=${off.elapsedMs}/${on.elapsedMs}`);
  expect(cpuDelta, 'Edge CPU utilization difference, normalized across logical processors').toBeLessThan(3);
  expect(off.lateFramePercent, 'FX-off frames delayed over 50ms').toBeLessThanOrEqual(1);
  expect(on.lateFramePercent, 'FX-on frames delayed over 50ms').toBeLessThanOrEqual(1);
});

test('renders Cinema MC at position A, moves cards, pages speech, and keeps text unclipped', async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1080, height: 1920 });
  await intercept(page);
  setCurrentMode('RESULT');
  activeCinemaTheme = 'default';
  activeCinemaMc = { visible: false, text: null };
  await page.goto('/?mock=lobby&cinema=1&phase=RESULT');
  await expect(page.getByTestId('cinema-screen-result')).toBeVisible();
  await expect(page.getByTestId('cinema-mc-layer')).toHaveAttribute('data-visible', 'false');
  await expect(page.getByTestId('cinema-mc-avatar')).toBeHidden();
  await expect(page.getByTestId('cinema-mc-bubble')).toHaveCount(0);
  const resultCard = page.getByTestId('cinema-result-card-shell');
  await page.waitForTimeout(300);
  await expectCinemaBox(resultCard, cinemaMcLayout.cardsWhenMc.RESULT.from);

  activeCinemaMc = { visible: true, text: null };
  await expect(page.getByTestId('cinema-mc-layer')).toHaveAttribute('data-visible', 'true');
  await expect(page.getByTestId('cinema-mc-avatar')).toBeVisible();
  await expect(page.getByTestId('cinema-mc-bubble')).toHaveCount(0);
  await expectCinemaBox(page.getByTestId('cinema-mc-avatar'), cinemaMcLayout.mc.box);
  await expectCinemaMcCropToSurviveFrameChange(page);
  const cardTransition = await resultCard.evaluate((node) => getComputedStyle(node).transitionDuration.split(',')
    .map((value) => Number.parseFloat(value) * (value.trim().endsWith('ms') ? 1 : 1_000)));
  expect(cardTransition).toContain(250);
  await page.waitForTimeout(300);
  await expectCinemaBox(resultCard, cinemaMcLayout.cardsWhenMc.RESULT.to);

  activeCinemaMc = { visible: false, text: null };
  await expect(page.getByTestId('cinema-mc-layer')).toHaveAttribute('data-visible', 'false');
  await page.waitForTimeout(300);
  await expectCinemaBox(resultCard, cinemaMcLayout.cardsWhenMc.RESULT.from);

  activeCinemaMc = { visible: true, text: 'Hãy bình luận để trả lời ngay!' };
  await expect(page.getByTestId('cinema-mc-layer')).toHaveAttribute('data-visible', 'true');
  await expect(page.getByTestId('cinema-mc-bubble')).toBeVisible();
  await expect(page.getByTestId('cinema-mc-text')).toHaveAttribute('data-page-count', '1');
  await expectCinemaMcTextFits(page);
  await expectCinemaBox(page.getByTestId('cinema-mc-bubble'), cinemaMcLayout.text.default);
  await page.waitForTimeout(80);
  activeCinemaMc = { visible: false, text: 'Hãy bình luận để trả lời ngay!' };
  await expect(page.getByTestId('cinema-mc-layer')).toHaveAttribute('data-visible', 'false');
  await expect(page.getByTestId('cinema-mc-bubble')).toBeHidden();
  await page.waitForTimeout(300);
  await expectCinemaBox(resultCard, [76, 392, 928, 496]);

  activeCinemaMc = { visible: true, text: 'Một dòng lời dẫn.' };
  await expect(page.getByTestId('cinema-mc-text')).toHaveAttribute('data-page-count', '1');
  await expect(page.getByTestId('cinema-mc-text')).toHaveText('Một dòng lời dẫn.');
  activeCinemaMc = { visible: true, text: 'Dòng đầu tiên.\nDòng thứ hai.' };
  await expect(page.getByTestId('cinema-mc-text')).toHaveAttribute('data-page-count', '1');
  await expect(page.getByTestId('cinema-mc-text')).toHaveText('Dòng đầu tiên.\nDòng thứ hai.');
  await expectCinemaMcTextFits(page);
  activeCinemaMc = { visible: true, text: 'Dòng một\nDòng hai\nDòng ba\nDòng bốn\nDòng năm' };
  const pagedText = page.getByTestId('cinema-mc-text');
  await expect(pagedText).toHaveAttribute('data-page-count', '3');
  await expect(pagedText).toHaveAttribute('data-page-index', '0');
  await expect(pagedText).toHaveText('Dòng một\nDòng hai');
  await expect(pagedText).toHaveAttribute('data-page-index', '1', { timeout: 5_000 });
  await expect(pagedText).toHaveText('Dòng ba\nDòng bốn');

  const outputDirectory = process.env.C0599_OUTPUT_DIR?.trim() || 'E:\\temp\\c-0599';
  mkdirSync(outputDirectory, { recursive: true });
  const themes: Array<'default' | 'winterlands'> = ['default', 'winterlands'];
  const phases: Array<'PLAYING' | 'RESULT' | 'POLL' | 'POLLC' | 'IDLE'> = ['PLAYING', 'RESULT', 'POLL', 'POLLC', 'IDLE'];
  useLocalCinemaMcAssetsForScreenshots = process.env.C0599_USE_LOCAL_MC_ASSETS === '1';
  try {
    for (const theme of themes) {
      const screenshots: string[] = [];
      for (const phase of phases) {
        await openCinemaView(page, phase, theme);
        const image = page.getByTestId('cinema-mc-avatar').locator('img');
        const expectedSrc = theme === 'winterlands'
          ? '/themes/winterlands/assets/V-nhan-vat/V04-mc-anh-tinh/kelly.png?v=1'
          : '/assets/mc/kelly.png';
        await expect(image).toHaveAttribute('src', expectedSrc);
        await expect.poll(() => image.evaluate((node) => (node as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
        const filename = join(outputDirectory, `mc-a-${theme}-${phase.toLowerCase()}.png`);
        await page.screenshot({ path: filename, animations: 'disabled' });
        screenshots.push(filename);
      }
      for (const phase of phases) await transitionCinemaView(page, phase);
      writeCinemaMcContactSheet(outputDirectory, theme, screenshots);
    }
  } finally {
    useLocalCinemaMcAssetsForScreenshots = false;
  }
});

test('C-0676 keeps live poll result counts inside their rows', async ({ page }) => {
  test.setTimeout(90_000);
  activeCinemaMc = { visible: false, text: null };
  await page.setViewportSize({ width: 1080, height: 1920 });
  await intercept(page);
  const outputDirectory = process.env.C0676_OUTPUT_DIR?.trim() || 'E:\\temp\\c-0620';
  mkdirSync(outputDirectory, { recursive: true });

  const scenarios = [
    { name: '2-options', labels: ['Có', 'Không'], votes: [1, 1], expected: '1 (50%)' },
    { name: '6-options-long-name', labels: ['A'.repeat(30), 'B', 'C', 'D', 'E', 'F'], votes: [12_345, 0, 0, 0, 0, 0], expected: '12.345 (100%)' },
    { name: '4-options', labels: ['Đỏ', 'Vàng', 'Xanh', 'Tím'], votes: [4, 3, 2, 1], expected: '4 (40%)' },
  ];

  for (const scenario of scenarios) {
    activeCinemaMc = { visible: false, text: null };
    activeCinemaPoll = resultPollFixture(scenario.labels, scenario.votes);
    setCurrentMode('RESULT');
    await page.goto('/?mock=lobby&cinema=1&phase=RESULT');
    await expect(page.getByTestId('cinema-screen-result')).toBeVisible();
    await page.evaluate(async () => { await document.fonts.ready; });
    const rows = page.getByTestId('cinema-result-card');
    await expect(rows).toHaveCount(scenario.labels.length);
    await expect(rows.first().getByTestId('cinema-result-vote-count')).toHaveText(scenario.expected);

    let minRightGap = Number.POSITIVE_INFINITY;
    for (let index = 0; index < scenario.labels.length; index += 1) {
      const row = rows.nth(index);
      const vote = row.getByTestId('cinema-result-vote-count');
      const bar = row.getByTestId('cinema-result-bar');
      const name = row.locator('.cinema-result-name');
      const rowBox = await row.boundingBox();
      const voteBox = await vote.boundingBox();
      const barBox = await bar.boundingBox();
      const nameBox = await name.boundingBox();
      expect(rowBox, `${scenario.name} row ${index} bbox`).not.toBeNull();
      expect(voteBox, `${scenario.name} vote ${index} bbox`).not.toBeNull();
      expect(barBox, `${scenario.name} bar ${index} bbox`).not.toBeNull();
      expect(nameBox, `${scenario.name} name ${index} bbox`).not.toBeNull();
      const borders = await row.evaluate((node) => Number.parseFloat(getComputedStyle(node).borderRightWidth));
      const rightGap = rowBox!.x + rowBox!.width - borders - voteBox!.x - voteBox!.width;
      minRightGap = Math.min(minRightGap, rightGap);
      expect(rightGap, `${scenario.name} row ${index} vote right gap`).toBeGreaterThanOrEqual(16);
      expect(voteBox!.x, `${scenario.name} row ${index} vote must follow the bar`).toBeGreaterThanOrEqual(barBox!.x + barBox!.width);
      expect(nameBox!.x + nameBox!.width, `${scenario.name} row ${index} name must end before the bar`).toBeLessThanOrEqual(barBox!.x);
    }
    console.log(`C-0676 ${scenario.name}: rows=${scenario.labels.length}, minimum vote-count right gap=${minRightGap.toFixed(1)}px`);

    await page.screenshot({ path: join(outputDirectory, `overlay-result-${scenario.name}.png`), animations: 'disabled' });
    const firstRow = await rows.first().boundingBox();
    expect(firstRow).not.toBeNull();
    const cropX = Math.max(0, Math.floor(firstRow!.x + firstRow!.width - 370));
    const cropRight = Math.min(1080, Math.ceil(firstRow!.x + firstRow!.width + 8));
    const cropY = Math.max(0, Math.floor(firstRow!.y - 6));
    await page.screenshot({
      path: join(outputDirectory, `overlay-result-${scenario.name}-zoom-votes.png`),
      clip: { x: cropX, y: cropY, width: cropRight - cropX, height: Math.ceil(firstRow!.height + 12) },
      animations: 'disabled',
    });
  }

});

function boxesOverlap(a: { x: number; y: number; width: number; height: number } | null,
  b: { x: number; y: number; width: number; height: number } | null) {
  if (!a || !b) return false;
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

test('C-0679 shows readable ordered poll tally rows and numbered compact options', async ({ page }) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1080, height: 1920 });
  await intercept(page);
  const outputDirectory = process.env.C0679_OUTPUT_DIR?.trim() || 'E:\\temp\\c-0620';
  mkdirSync(outputDirectory, { recursive: true });

  const scenarios = [
    { name: '2-options-zero-votes', labels: ['Có', 'Không'], votes: [0, 0], other: 0 },
    { name: '4-options', labels: ['Đỏ', 'Vàng', 'Xanh', 'Tím'], votes: [12, 8, 4, 1], other: 3 },
    { name: '6-options-long-name', labels: ['A'.repeat(30), 'B', 'C', 'D', 'E', 'F'], votes: [12_345, 0, 0, 0, 0, 0], other: 0 },
  ];
  const failures: string[] = [];

  for (const scenario of scenarios) {
    for (const display of ['FULL', 'COMPACT'] as const) {
      activeCinemaPoll = openPollFixture(display, scenario.labels, scenario.votes, scenario.other);
      setCurrentMode('WAITING');
      const phase = display === 'FULL' ? 'POLL' : 'POLLC';
      await page.goto(`/?mock=lobby&cinema=1&phase=${phase}`, { waitUntil: 'domcontentloaded' });
      await expect(page.getByTestId('cinema-screen-poll')).toBeVisible();

      const title = page.getByTestId('cinema-poll-heading');
      const question = page.getByTestId('cinema-poll-question');
      const timer = page.getByTestId('cinema-poll-timer');
      if (display === 'FULL') {
        const rows = page.getByTestId('cinema-poll-tally-row');
        const rowCount = await rows.count();
        const legacyTally = page.getByTestId('cinema-poll-tally');
        if (rowCount === 0) {
          const legacyBox = await legacyTally.boundingBox();
          const subtitleBox = await page.getByTestId('cinema-poll-subheading').boundingBox();
          const legacyFont = await legacyTally.evaluate((node) => Number.parseFloat(getComputedStyle(node).fontSize));
          const questionBox = await question.boundingBox();
          const timerBox = await timer.boundingBox();
          const subtitleGap = legacyBox && subtitleBox ? legacyBox.y - (subtitleBox.y + subtitleBox.height) : Number.NaN;
          console.log(`C-0679 baseline large ${scenario.name}: legacyFont=${legacyFont}px, rows=${rowCount}, subtitle-to-tally-gap=${subtitleGap}px, question/timer=${JSON.stringify([questionBox, timerBox])}`);
          if (legacyFont < 26) failures.push(`large ${scenario.name}: legacy tally font ${legacyFont}px < 26px`);
          failures.push(`large ${scenario.name}: no result-style tally rows`);
        } else {
          const tally = page.getByTestId('cinema-poll-result-tally');
          const tallyBox = await tally.boundingBox();
          const questionBox = await question.boundingBox();
          const timerBox = await timer.boundingBox();
          const footerBox = await page.getByTestId('cinema-poll-result-footer').boundingBox();
          const actualOrder = await rows.evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-option-index')));
          const expectedOrder = scenario.labels.map((_, index) => String(index));
          if (rowCount !== scenario.labels.length) failures.push(`large ${scenario.name}: ${rowCount} rows, expected ${scenario.labels.length}`);
          if (JSON.stringify(actualOrder) !== JSON.stringify(expectedOrder)) failures.push(`large ${scenario.name}: option order ${JSON.stringify(actualOrder)}`);
          if (boxesOverlap(tallyBox, questionBox)) failures.push(`large ${scenario.name}: tally overlaps question`);
          if (boxesOverlap(tallyBox, timerBox)) failures.push(`large ${scenario.name}: tally overlaps timer`);
          if (boxesOverlap(tallyBox, footerBox)) failures.push(`large ${scenario.name}: tally overlaps footer`);

          let minFont = Number.POSITIVE_INFINITY;
          let minRightGap = Number.POSITIVE_INFINITY;
          let rowOverlaps = 0;
          let previousBottom = Number.NEGATIVE_INFINITY;
          const validVotes = scenario.votes.reduce((sum, count) => sum + count, 0);
          for (let index = 0; index < rowCount; index += 1) {
            const row = rows.nth(index);
            const rowBox = await row.boundingBox();
            const rank = row.locator('.cinema-result-rank');
            const name = row.locator('.cinema-result-name');
            const bar = row.getByTestId('cinema-poll-tally-bar');
            const count = row.getByTestId('cinema-poll-tally-votes');
            const rankBox = await rank.boundingBox();
            const nameBox = await name.boundingBox();
            const barBox = await bar.boundingBox();
            const countBox = await count.boundingBox();
            const votes = scenario.votes[index] ?? 0;
            const percent = validVotes ? Math.round((votes / validVotes) * 100) : 0;
            if (await row.getAttribute('data-count') !== String(votes)) failures.push(`large ${scenario.name} row ${index}: vote count mismatch`);
            if ((await count.textContent())?.trim() !== `${votes.toLocaleString('vi-VN')} (${percent}%)`) failures.push(`large ${scenario.name} row ${index}: percentage/count text mismatch`);
            const sizes = await row.locator('.cinema-result-rank, .cinema-result-name, [data-testid="cinema-poll-tally-votes"]').evaluateAll((nodes) => nodes.map((node) => Number.parseFloat(getComputedStyle(node).fontSize)));
            minFont = Math.min(minFont, ...sizes);
            if (rowBox) {
              if (rowBox.y < previousBottom) rowOverlaps += 1;
              previousBottom = rowBox.y + rowBox.height;
            }
            if (!rowBox || !rankBox || !nameBox || !barBox || !countBox) {
              failures.push(`large ${scenario.name} row ${index}: missing bbox`);
              continue;
            }
            const border = await row.evaluate((node) => Number.parseFloat(getComputedStyle(node).borderRightWidth));
            const rightGap = rowBox.x + rowBox.width - border - countBox.x - countBox.width;
            minRightGap = Math.min(minRightGap, rightGap);
            if (rightGap < 16) failures.push(`large ${scenario.name} row ${index}: right gap ${rightGap}px < 16px`);
            if (countBox.x < barBox.x + barBox.width) failures.push(`large ${scenario.name} row ${index}: count overlaps bar`);
            if (nameBox.x + nameBox.width > barBox.x) failures.push(`large ${scenario.name} row ${index}: name overlaps bar`);
            if (sizes.some((size) => size < 26)) failures.push(`large ${scenario.name} row ${index}: text size below 26px`);
          }
          if (rowOverlaps) failures.push(`large ${scenario.name}: ${rowOverlaps} rows overlap`);
          const tabular = await rows.first().getByTestId('cinema-poll-tally-votes').evaluate((node) => getComputedStyle(node).fontVariantNumeric);
          if (!tabular.includes('tabular-nums')) failures.push(`large ${scenario.name}: vote counts do not use tabular numerals`);
          const totalVotes = validVotes + scenario.other;
          const otherPercent = totalVotes ? Math.round((scenario.other / totalVotes) * 100) : 0;
          const footerOther = page.getByTestId('cinema-poll-tally-other');
          const footerText = await page.getByTestId('cinema-poll-result-footer').textContent();
          if (await footerOther.getAttribute('data-count') !== String(scenario.other)
            || !footerText?.includes(`${totalVotes} người bình chọn · Khác ${scenario.other} (${otherPercent}%)`)) {
            failures.push(`large ${scenario.name}: total/other footer mismatch`);
          }
          console.log(`C-0679 large ${scenario.name}: rows=${rowCount}, minText=${minFont}px, minRightGap=${minRightGap}px, overlaps=${rowOverlaps}, order=${actualOrder.join(',')}`);

          await page.screenshot({ path: join(outputDirectory, `overlay-poll-open-large-${scenario.name}.png`), animations: 'disabled' });
          const firstRow = await rows.first().boundingBox();
          if (firstRow) {
            const cropX = Math.max(0, Math.floor(firstRow.x + firstRow.width - 370));
            const cropRight = Math.min(1080, Math.ceil(firstRow.x + firstRow.width + 8));
            await page.screenshot({
              path: join(outputDirectory, `overlay-poll-open-large-${scenario.name}-zoom.png`),
              clip: { x: cropX, y: Math.max(0, Math.floor(firstRow.y - 6)), width: cropRight - cropX, height: Math.ceil(firstRow.height + 12) },
              animations: 'disabled',
            });
          }
        }
      } else {
        const options = page.getByTestId('cinema-poll-compact-option');
        const seen = await options.evaluateAll((nodes) => nodes.map((node) => {
          const name = node.querySelector('span')!;
          return { badge: node.querySelector('b')!.textContent, index: Number((node as HTMLElement).dataset.optionIndex),
            votes: Number((node as HTMLElement).dataset.count), lead: node.classList.contains('is-lead'),
            minFont: Math.min(...[...node.children].map((child) => Number.parseFloat(getComputedStyle(child).fontSize))),
            nameWidth: name.clientWidth };
        }));
        // Đang mở phải giữ thứ tự 1, 2, 3… vì người xem gõ đúng số này.
        if (seen.map((item) => item.badge).join() !== scenario.labels.map((_, index) => index + 1).join()) failures.push(`compact ${scenario.name}: badges ${JSON.stringify(seen)}`);
        if (seen.map((item) => item.index).join() !== scenario.labels.map((_, index) => index).join()) failures.push(`compact ${scenario.name}: option order changed`);
        if (seen.map((item) => item.votes).join() !== scenario.votes.join()) failures.push(`compact ${scenario.name}: votes mismatch`);
        const top = Math.max(...scenario.votes);
        if (seen.some((item, index) => item.lead !== (top > 0 && scenario.votes[index] === top))) failures.push(`compact ${scenario.name}: wrong leader`);
        if (Math.min(...seen.map((item) => item.minFont)) < 24) failures.push(`compact ${scenario.name}: option text under 24px`);
        if (Math.min(...seen.map((item) => item.nameWidth)) < 60) failures.push(`compact ${scenario.name}: option name too narrow`);
        const boxes = await Promise.all([title, question, timer].map((locator) => locator.boundingBox()));
        if (boxesOverlap(boxes[0]!, boxes[1]!) || boxesOverlap(boxes[1]!, boxes[2]!)) failures.push(`compact ${scenario.name}: heading overlaps`);
        console.log(`C-0679 compact ${scenario.name}: ${JSON.stringify(seen)}`);
        await page.screenshot({ path: join(outputDirectory, `overlay-poll-open-compact-${scenario.name}.png`), animations: 'disabled' });
        const pollTitle = await question.textContent();
        if (pollTitle !== 'Màu bạn chọn?') failures.push(`compact ${scenario.name}: question title missing`);
      }
    }
  }

  expect(failures, `C-0679 layout metrics: ${failures.join('; ')}`).toEqual([]);
});

test('animates Cinema additive light layers and honors static/reduced-motion switches', async ({ page, browser }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1080, height: 1920 });
  activeFx = { ...DEFAULT_CINEMA_FX, lightsMode: 'MANUAL', manualLightsOn: true, sparkleEnabled: false };
  await intercept(page, true);
  await routeCinemaReviewAssets(page);
  await openMode(page, 'WAITING');
  await page.goto('/?mock=lobby&cinema=1&phase=IDLE&role=program&fx=live');
  await waitForCinemaVisuals(page);

  const stage = page.getByTestId('cinema-stage');
  await expect(stage).toHaveAttribute('data-light-fx', 'on');
  await expect(stage).toHaveAttribute('data-sparkle', 'off');
  const silkImage = page.getByTestId('cinema-silk-image');
  const silkDiagnostics = await silkImage.evaluate((element) => {
    const image = element as HTMLImageElement;
    image.style.pointerEvents = 'auto';
    const parent = image.parentElement;
    if (!parent) throw new Error('Thiếu wrapper lụa đáy.');
    const seatBottoms = Array.from(document.querySelectorAll<HTMLElement>('.cinema-audience:not(.cinema-audience-reflection-source) .cinema-seat'), (seat) => seat.getBoundingClientRect().bottom);
    const points = [{ x: 120, y: 1850 }, { x: 960, y: 1850 }];
    return {
      complete: image.complete,
      naturalWidth: image.naturalWidth,
      naturalHeight: image.naturalHeight,
      opacity: getComputedStyle(image).opacity,
      visibility: getComputedStyle(image).visibility,
      wrapperZIndex: getComputedStyle(parent).zIndex,
      rect: (() => { const { x, y, width, height } = image.getBoundingClientRect(); return { x, y, width, height }; })(),
      maxSeatBottom: Math.max(0, ...seatBottoms),
      hits: points.map(({ x, y }) => document.elementFromPoint(x, y) === image),
    };
  });
  console.log(`C-0842 silk overlay diagnostics: ${JSON.stringify(silkDiagnostics)}`);
  expect(silkDiagnostics.complete).toBe(true);
  expect(silkDiagnostics.naturalWidth).toBeGreaterThan(0);
  expect(silkDiagnostics.opacity).toBe('1');
  expect(silkDiagnostics.visibility).toBe('visible');
  expect(silkDiagnostics.wrapperZIndex).toBe('7');
  expect(silkDiagnostics.rect).toMatchObject({ x: 0, y: 1672, width: 1080, height: 248 });
  expect(silkDiagnostics.maxSeatBottom).toBeLessThanOrEqual(1740);
  expect(silkDiagnostics.hits).toEqual([true, true]);
  const boosts = page.getByTestId('cinema-light-boost');
  await expect(boosts).toHaveCount(6);
  const boostGroups = await boosts.evaluateAll((nodes) => nodes.map((node) => ({
    group: node.getAttribute('data-light-group'),
    animation: getComputedStyle(node).animationName,
    duration: getComputedStyle(node).animationDuration,
    opacity: getComputedStyle(node).opacity,
  })));
  expect(boostGroups.map(({ group }) => group)).toEqual(['frame', 'top-left', 'top-right', 'floor', 'silk-left', 'silk-right']);
  const hallBoosts = boostGroups.filter(({ group }) => !group?.startsWith('silk-'));
  expect(hallBoosts.every(({ animation }) => animation === 'cinema-light-breathe')).toBe(true);
  expect(hallBoosts.every(({ duration }) => Number.parseFloat(duration) >= 6 && Number.parseFloat(duration) <= 10)).toBe(true);
  expect(boostGroups.filter(({ group }) => group?.startsWith('silk-')).map(({ group, animation, opacity }) => ({ group, animation, opacity })))
    .toEqual([{ group: 'silk-left', animation: 'none', opacity: '0' }, { group: 'silk-right', animation: 'none', opacity: '0' }]);
  await expect(page.getByTestId('cinema-light-sweep')).toHaveCount(2);
  expect(await page.getByTestId('cinema-light-sweep').first().evaluate((node) => getComputedStyle(node).animationName)).toBe('cinema-light-sweep-visible');
  expect((await page.getByTestId('cinema-light-sweep').first().evaluate((node) => getComputedStyle(node).maskImage)).startsWith('url(')).toBe(true);

  const outputDir = process.env.CINEMA_B2_OUTPUT_DIR?.trim();
  if (outputDir) {
    mkdirSync(outputDir, { recursive: true });
    const recordContext = await browser.newContext({
      viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1,
      recordVideo: { dir: outputDir, size: { width: 1080, height: 1920 } },
    });
    let recordPage: Page | null = null;
    let recordContextClosed = false;
    try {
      recordPage = await recordContext.newPage();
      await intercept(recordPage, true);
      await routeCinemaReviewAssets(recordPage);
      setCurrentMode('WAITING');
      await recordPage.goto(`${new URL('/?mock=lobby&cinema=1&phase=IDLE&role=program&fx=live', page.url()).toString()}`);
      await expect(recordPage.getByTestId('cinema-stage')).toHaveAttribute('data-light-fx', 'on');
      await waitForCinemaVisuals(recordPage);
      for (const [index, label] of ['t0', 't2_5', 't5', 't7_5'].entries()) {
        if (index > 0) await recordPage.waitForTimeout(2_500);
        await recordPage.screenshot({ path: join(outputDir, `cinema-b2-${label}.png`) });
      }
      await recordPage.waitForTimeout(2_500);
      const recording = recordPage.video();
      await recordContext.close();
      recordContextClosed = true;
      if (!recording) throw new Error('Playwright không tạo được bản ghi video B2.');
      const rawVideo = join(outputDir, 'cinema-b2-motion-raw.webm');
      const finalVideo = join(outputDir, 'cinema-b2-motion-10s.webm');
      await recording.saveAs(rawVideo);
      execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', rawVideo, '-t', '10', '-c', 'copy', finalVideo], { stdio: 'pipe' });
      rmSync(rawVideo, { force: true });
    } finally {
      if (!recordContextClosed) await recordContext.close().catch(() => undefined);
    }
  }

  await page.emulateMedia({ reducedMotion: 'reduce' });
  const firstBoost = boosts.first();
  await expect.poll(() => firstBoost.evaluate((node) => getComputedStyle(node).opacity)).toBe('0');
  await expect.poll(() => firstBoost.evaluate((node) => getComputedStyle(node).animationName)).toBe('none');
  const firstSweep = page.getByTestId('cinema-light-sweep').first();
  await expect.poll(() => firstSweep.evaluate((node) => getComputedStyle(node).opacity)).toBe('0');
  await expect.poll(() => firstSweep.evaluate((node) => getComputedStyle(node).animationName)).toBe('none');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/?mock=lobby&cinema=1&phase=IDLE&fx=static');
  await expect(page.getByTestId('cinema-stage')).toHaveAttribute('data-light-fx', 'off');
  await expect.poll(() => firstBoost.evaluate((node) => getComputedStyle(node).opacity)).toBe('0');
  await page.goto('/?mock=lobby&cinema=1&phase=IDLE&effects=0');
  await expect(page.getByTestId('cinema-stage')).toHaveAttribute('data-light-fx', 'off');
  await expect.poll(() => firstBoost.evaluate((node) => getComputedStyle(node).animationName)).toBe('none');
  await expect.poll(() => firstSweep.evaluate((node) => getComputedStyle(node).animationName)).toBe('none');
});

test('C-0843 verifies served B1 silk and isolates overlay sources on program role', async ({ page }) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 1080, height: 1920 });
  activeFx = { ...DEFAULT_CINEMA_FX, lightsMode: 'MANUAL', manualLightsOn: true, sparkleEnabled: false };
  await intercept(page, true);
  setCurrentMode('WAITING');
  await page.goto('/?mock=lobby&cinema=1&phase=IDLE&role=program&fx=live');
  await expect(page.getByTestId('cinema-stage')).toBeVisible();
  await waitForCinemaVisuals(page);

  const silkUrl = '/assets/cinema-ffa/v2-seated50/fx/silk-bottom-clean.png';
  const silkPath = join(getE2eAssetDirectory(), 'cinema-ffa', 'v2-seated50', 'fx', 'silk-bottom-clean.png');
  const fixedSha256 = '73b294bdd78a7d6978c3590f560c9aa7a60549dd0abbb2ded0cedd165af7e69a';
  const sourceSha256 = createHash('sha256').update(readFileSync(silkPath)).digest('hex');
  const served = await page.evaluate(async (url) => {
    const response = await fetch(url, { cache: 'no-store' });
    const bytes = await response.arrayBuffer();
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    const sha256 = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
    return { status: response.status, contentType: response.headers.get('content-type'), sha256, bytes: bytes.byteLength };
  }, silkUrl);
  const silkImage = await page.getByTestId('cinema-silk-image').evaluate((element) => {
    const image = element as HTMLImageElement;
    return { src: new URL(image.currentSrc).pathname, complete: image.complete, naturalWidth: image.naturalWidth, naturalHeight: image.naturalHeight };
  });
  console.log(`C-0843 served silk: ${JSON.stringify({ served, sourceSha256, fixedSha256, silkImage })}`);
  expect(sourceSha256).toBe(fixedSha256);
  expect(served.status).toBe(200);
  expect(served.contentType).toContain('image/png');
  expect(served.sha256).toBe(fixedSha256);
  expect(silkImage).toMatchObject({ src: silkUrl, complete: true, naturalWidth: 1080, naturalHeight: 248 });
  const silkBoosts = await page.getByTestId('cinema-light-boost').evaluateAll((elements) =>
    elements.filter((element) => element.getAttribute('data-light-group')?.startsWith('silk-'))
      .map((element) => ({ opacity: getComputedStyle(element).opacity, animationName: getComputedStyle(element).animationName })));
  expect(silkBoosts).toEqual([{ opacity: '0', animationName: 'none' }, { opacity: '0', animationName: 'none' }]);

  const outputDir = process.env.CINEMA_C0843_OUTPUT_DIR?.trim();
  if (!outputDir) return;
  mkdirSync(outputDir, { recursive: true });
  const captureCrop = async (name: string, css = '') => {
    const style = css ? await page.addStyleTag({ content: css }) : null;
    const rawPath = join(outputDir, `${name}.png`);
    const scaledPath = join(outputDir, `${name}-2x.png`);
    const scaled4xPath = join(outputDir, `${name}-4x.png`);
    try {
      await page.screenshot({ path: rawPath, clip: { x: 0, y: 1600, width: 1080, height: 320 } });
      execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', rawPath, '-vf', 'scale=2160:640:flags=lanczos', '-frames:v', '1', scaledPath], { stdio: 'pipe' });
      execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', rawPath, '-vf', 'scale=4320:1280:flags=lanczos', '-frames:v', '1', scaled4xPath], { stdio: 'pipe' });
    } finally {
      if (style) await style.evaluate((node) => (node as HTMLStyleElement).remove());
      rmSync(rawPath, { force: true });
    }
  };
  await captureCrop('a-served-program');
  await captureCrop('b-base-only', '.cinema-silk-light-boosts { display: none !important; }');
  await captureCrop('b-boost-left-only', [
    '.cinema-silk img { visibility: hidden !important; }',
    '.cinema-silk-light-boosts .cinema-light-boost--silk-right { animation: none !important; opacity: 0 !important; }',
    '.cinema-light-sweep--silk { animation: none !important; opacity: 0 !important; }',
    '.cinema-silk-light-boosts .cinema-light-boost--silk-left { animation: none !important; opacity: .6 !important; }',
  ].join('\n'));
  await captureCrop('b-boost-right-only', [
    '.cinema-silk img { visibility: hidden !important; }',
    '.cinema-silk-light-boosts .cinema-light-boost--silk-left { animation: none !important; opacity: 0 !important; }',
    '.cinema-light-sweep--silk { animation: none !important; opacity: 0 !important; }',
    '.cinema-silk-light-boosts .cinema-light-boost--silk-right { animation: none !important; opacity: .6 !important; }',
  ].join('\n'));
  await captureCrop('b-sweep-only', [
    '.cinema-silk img, .cinema-silk-light-boosts .cinema-light-boost--silk-left, .cinema-silk-light-boosts .cinema-light-boost--silk-right { animation: none !important; opacity: 0 !important; }',
    '.cinema-light-sweep--silk { animation: none !important; opacity: .9 !important; }',
    '.cinema-light-sweep--silk::before { animation: none !important; transform: translateX(420px) !important; }',
  ].join('\n'));
  await captureCrop('c-no-silk-layers', '.cinema-silk, .cinema-silk-light-boosts { display: none !important; }');
});

test('C-0853 measures B2 renderer and GPU CPU for default FX vs FX off', async ({ page, browser }) => {
  const seconds = Number(process.env.CINEMA_B2_CPU_SECONDS ?? 0);
  test.skip(seconds !== 120, 'Đặt CINEMA_B2_CPU_SECONDS=120 để chạy 3 lượt × 120 giây cho mỗi cấu hình.');
  const trialsPerConfig = 3;
  const configurations = [
    { name: 'fx-on-default', query: '' },
    { name: 'fx-off', query: '&effects=0' },
  ] as const;
  test.setTimeout((seconds + 30) * trialsPerConfig * configurations.length * 1_000 + 120_000);
  await page.setViewportSize({ width: 1080, height: 1920 });
  activeFx = { ...DEFAULT_CINEMA_FX, lightsMode: 'MANUAL', manualLightsOn: true, sparkleEnabled: false };
  await intercept(page, true);
  await routeCinemaReviewAssets(page);
  const session = await browser.newBrowserCDPSession();
  const readProcessCpu = async () => {
    const result = await session.send('SystemInfo.getProcessInfo') as {
      processInfo: Array<{ id: number; type: string; cpuTime: number }>;
    };
    return new Map(result.processInfo.map(({ id, type, cpuTime }) => [id, { type, cpuTime }]));
  };
  const readSystemCpu = () => {
    const samples = cpus();
    return samples.reduce((totals, cpu) => ({
      idleMs: totals.idleMs + cpu.times.idle,
      totalMs: totals.totalMs + cpu.times.user + cpu.times.nice + cpu.times.sys + cpu.times.idle + cpu.times.irq,
    }), { idleMs: 0, totalMs: 0 });
  };
  const summarize = (values: number[]) => {
    const sorted = [...values].sort((a, b) => a - b);
    const p95 = sorted[Math.max(0, Math.ceil(sorted.length * 0.95) - 1)] ?? 0;
    return {
      meanPct: Number((values.reduce((sum, value) => sum + value, 0) / Math.max(1, values.length)).toFixed(3)),
      p95Pct: Number(p95.toFixed(3)),
      samples: values.length,
    };
  };
  const aggregate: Record<(typeof configurations)[number]['name'], { renderer: number[]; gpu: number[]; combined: number[]; system: number[] }> = {
    'fx-on-default': { renderer: [], gpu: [], combined: [], system: [] },
    'fx-off': { renderer: [], gpu: [], combined: [], system: [] },
  };
  const trials: Array<Record<string, unknown>> = [];
  try {
    for (let trial = 1; trial <= trialsPerConfig; trial += 1) {
      for (const configuration of configurations) {
        setCurrentMode('WAITING');
        await page.goto(`/?mock=lobby&cinema=1&phase=IDLE&role=program${configuration.query}`);
        await expect(page.getByTestId('cinema-stage')).toBeVisible();
        await expect(page.getByTestId('cinema-stage')).toHaveAttribute('data-light-fx', configuration.name === 'fx-off' ? 'off' : 'on');
        await waitForCinemaVisuals(page);
        await page.evaluate(async () => {
          await document.fonts.ready;
          await Promise.all(Array.from(document.images, (image) => image.decode().catch(() => undefined)));
        });
        // Exclude navigation, image decode, and first-frame setup from the CPU sample.
        await page.waitForTimeout(3_000);
        let previousProcesses = await readProcessCpu();
        let previousSystem = readSystemCpu();
        let previousAt = Date.now();
        const rendererSamples: number[] = [];
        const gpuSamples: number[] = [];
        const systemSamples: number[] = [];
        for (let sampleIndex = 0; sampleIndex < seconds; sampleIndex += 1) {
          await page.waitForTimeout(1_000);
          const currentProcesses = await readProcessCpu();
          const currentSystem = readSystemCpu();
          const currentAt = Date.now();
          const elapsedSeconds = Math.max(0.001, (currentAt - previousAt) / 1_000);
          let rendererCpuSeconds = 0;
          let gpuCpuSeconds = 0;
          for (const [id, current] of currentProcesses) {
            const previous = previousProcesses.get(id);
            if (!previous || previous.type !== current.type) continue;
            const delta = Math.max(0, current.cpuTime - previous.cpuTime);
            const processType = current.type.toLowerCase();
            if (processType === 'renderer') rendererCpuSeconds += delta;
            if (processType === 'gpu' || processType === 'gpu-process') gpuCpuSeconds += delta;
          }
          const rendererPct = rendererCpuSeconds / elapsedSeconds / cpus().length * 100;
          const gpuPct = gpuCpuSeconds / elapsedSeconds / cpus().length * 100;
          const systemTotalDelta = currentSystem.totalMs - previousSystem.totalMs;
          const systemIdleDelta = currentSystem.idleMs - previousSystem.idleMs;
          const systemPct = systemTotalDelta > 0 ? Math.max(0, (systemTotalDelta - systemIdleDelta) / systemTotalDelta * 100) : 0;
          rendererSamples.push(rendererPct);
          gpuSamples.push(gpuPct);
          systemSamples.push(systemPct);
          aggregate[configuration.name].renderer.push(rendererPct);
          aggregate[configuration.name].gpu.push(gpuPct);
          aggregate[configuration.name].combined.push(rendererPct + gpuPct);
          aggregate[configuration.name].system.push(systemPct);
          previousProcesses = currentProcesses;
          previousSystem = currentSystem;
          previousAt = currentAt;
        }
        trials.push({
          trial,
          configuration: configuration.name,
          seconds,
          rendererCpu: summarize(rendererSamples),
          gpuProcessCpu: summarize(gpuSamples),
          rendererPlusGpuCpu: summarize(rendererSamples.map((value, index) => value + (gpuSamples[index] ?? 0))),
          systemCpuReference: summarize(systemSamples),
        });
        console.log(`C-0853 B2 CPU trial ${JSON.stringify(trials[trials.length - 1])}`);
      }
    }
  } finally {
    await session.detach();
  }
  const summary = Object.fromEntries(configurations.map(({ name }) => [name, {
    rendererCpu: summarize(aggregate[name].renderer),
    gpuProcessCpu: summarize(aggregate[name].gpu),
    rendererPlusGpuCpu: summarize(aggregate[name].combined),
    systemCpuReference: summarize(aggregate[name].system),
  }]));
  const fxIncrease = aggregate['fx-on-default'].combined.reduce((sum, value) => sum + value, 0) / aggregate['fx-on-default'].combined.length
    - aggregate['fx-off'].combined.reduce((sum, value) => sum + value, 0) / aggregate['fx-off'].combined.length;
  console.log(`C-0853 B2 CPU summary ${JSON.stringify({ browser: 'Playwright chromium', headless: true, viewport: '1080x1920', trialsPerConfig, secondsPerTrial: seconds, summary, fxIncreaseMeanPercentagePoints: Number(fxIncrease.toFixed(3)) })}`);
  expect(fxIncrease, 'FX-enabled renderer + GPU process mean CPU increase must be <= 3 percentage points vs FX-off').toBeLessThanOrEqual(3);
});

test('C-0857 YouTube giữ player mounted nhưng về màn chờ khi tạm dừng và tiếp tục từ vị trí', async ({ page }) => {
  test.setTimeout(30_000);
  const remote = await openC0857RemotePlayer(page, 'YOUTUBE');
  const iframe = page.locator('[data-c0857-player]');
  const playerId = await iframe.getAttribute('data-c0857-player');
  await expect.poll(() => page.evaluate(() => (window as Window & { __c0857YtState?: { time: number; playing: boolean } }).__c0857YtState?.time ?? 0)).toBeGreaterThan(2);

  remote.setPaused(true);
  await expect(page.getByTestId('cinema-idle-title')).toHaveText('CHƯƠNG TRÌNH SẮP BẮT ĐẦU');
  await expect(page.getByTestId('cinema-screen-retained-player')).toBeAttached();
  await expect(iframe).toBeHidden();
  const pausedPosition = await page.evaluate(() => (window as Window & { __c0857YtState?: { time: number } }).__c0857YtState?.time ?? 0);
  expect(Math.abs(pausedPosition - 2.5)).toBeLessThanOrEqual(1);

  remote.setPaused(false);
  await expect(remote.player).toBeVisible();
  await expect(iframe).toHaveAttribute('data-c0857-player', playerId ?? '');
  await expect.poll(() => page.evaluate(() => (window as Window & { __c0857YtState?: { time: number; playing: boolean } }).__c0857YtState?.playing ?? false)).toBe(true);
  await expect.poll(() => page.evaluate(() => (window as Window & { __c0857YtState?: { time: number } }).__c0857YtState?.time ?? 0)).toBeGreaterThan(pausedPosition);
  const resumedPosition = await page.evaluate(() => (window as Window & { __c0857YtState?: { time: number } }).__c0857YtState?.time ?? 0);
  expect(Math.abs(resumedPosition - pausedPosition)).toBeLessThanOrEqual(1);
});

test('C-0857 Drive giữ video mounted nhưng về màn chờ khi tạm dừng và tiếp tục từ vị trí', async ({ page }) => {
  test.setTimeout(30_000);
  const remote = await openC0857RemotePlayer(page, 'DRIVE');
  const video = remote.player;
  await video.evaluate((node) => {
    (window as Window & { __c0857DriveNode?: HTMLVideoElement }).__c0857DriveNode = node as HTMLVideoElement;
  });
  await expect.poll(() => video.evaluate((node: HTMLVideoElement) => node.currentTime)).toBeGreaterThan(2);
  remote.setPaused(true);
  await expect(page.getByTestId('cinema-idle-title')).toHaveText('CHƯƠNG TRÌNH SẮP BẮT ĐẦU');
  await expect(page.getByTestId('cinema-screen-retained-player')).toBeAttached();
  await expect(video).toBeHidden();
  expect(await page.evaluate(() => {
    const original = (window as Window & { __c0857DriveNode?: HTMLVideoElement }).__c0857DriveNode;
    return original === document.querySelector<HTMLVideoElement>('[data-testid="cinema-drive-video"]');
  })).toBe(true);
  const pausedPosition = await video.evaluate((node: HTMLVideoElement) => node.currentTime);
  expect(Math.abs(pausedPosition - 2.5)).toBeLessThanOrEqual(1);

  remote.setPaused(false);
  await expect(video).toBeVisible();
  await expect.poll(() => video.evaluate((node: HTMLVideoElement) => node.currentTime)).toBeGreaterThan(pausedPosition);
  const resumedPosition = await video.evaluate((node: HTMLVideoElement) => node.currentTime);
  expect(Math.abs(resumedPosition - pausedPosition)).toBeLessThanOrEqual(1);
});

test('C-0867 Drive retained player tắt tiếng dưới poll FULL và bật lại khi poll đóng', async ({ page }) => {
  test.setTimeout(30_000);
  const remote = await openC0857RemotePlayer(page, 'DRIVE');
  const video = remote.player;
  await expect(video).toBeVisible();
  await expect.poll(() => video.evaluate((node: HTMLVideoElement) => node.muted)).toBe(false);
  const beforePoll = await video.evaluate((node: HTMLVideoElement) => node.currentTime);

  remote.setPoll(openPollFixture('FULL'));
  await expect(page.getByTestId('cinema-screen-poll')).toBeVisible();
  await expect(video).toBeHidden();
  await expect.poll(() => video.evaluate((node: HTMLVideoElement) => node.muted)).toBe(true);
  const whileHidden = await video.evaluate((node: HTMLVideoElement) => node.currentTime);
  expect(whileHidden).toBeGreaterThan(beforePoll);

  remote.setPoll({ state: 'IDLE' });
  await expect(video).toBeVisible();
  await expect.poll(() => video.evaluate((node: HTMLVideoElement) => node.muted)).toBe(false);
  await expect.poll(() => video.evaluate((node: HTMLVideoElement) => node.currentTime)).toBeGreaterThan(whileHidden);
});

test('C-0867 YouTube retained player mutes and unmutes through the IFrame API', async ({ page }) => {
  test.setTimeout(30_000);
  const remote = await openC0857RemotePlayer(page, 'YOUTUBE');
  await expect(remote.player).toBeVisible();
  const initial = await page.evaluate(() => (window as Window & { __c0857YtState?: { time: number; muteCalls: number; unMuteCalls: number } }).__c0857YtState!);
  const startTime = initial.time;

  remote.setPoll(openPollFixture('FULL'));
  await expect(page.getByTestId('cinema-screen-poll')).toBeVisible();
  await expect(remote.player).toBeHidden();
  await expect.poll(() => page.evaluate(() => (window as Window & { __c0857YtState?: { muted: boolean } }).__c0857YtState?.muted ?? false)).toBe(true);
  await expect.poll(() => page.evaluate(() => (window as Window & { __c0857YtState?: { time: number } }).__c0857YtState?.time ?? 0)).toBeGreaterThan(startTime);
  const mutedCounts = await page.evaluate(() => (window as Window & { __c0857YtState?: { time: number; muteCalls: number; unMuteCalls: number } }).__c0857YtState!);
  expect(mutedCounts.muteCalls).toBeGreaterThan(initial.muteCalls);

  remote.setPoll({ state: 'IDLE' });
  await expect(remote.player).toBeVisible();
  await expect.poll(() => page.evaluate(() => (window as Window & { __c0857YtState?: { muted: boolean } }).__c0857YtState?.muted ?? true)).toBe(false);
  await expect.poll(() => page.evaluate(() => (window as Window & { __c0857YtState?: { time: number } }).__c0857YtState?.time ?? 0)).toBeGreaterThan(mutedCounts.time);
  const unmutedCounts = await page.evaluate(() => (window as Window & { __c0857YtState?: { time: number; muteCalls: number; unMuteCalls: number } }).__c0857YtState!);
  expect(unmutedCounts.unMuteCalls).toBeGreaterThan(initial.unMuteCalls);
});

test('C-0870 Drive retained player stays aligned in compact poll', async ({ page }) => {
  test.setTimeout(30_000);
  await page.setViewportSize({ width: 1080, height: 1920 });
  const outputDirectory = process.env.C0870_OUTPUT_DIR?.trim() || 'E:/temp/c-0870';
  mkdirSync(outputDirectory, { recursive: true });
  setCurrentMode('PLAYING');
  const remote = await openC0857RemotePlayer(page, 'DRIVE');
  const video = remote.player;
  remote.setPoll(openPollFixture('COMPACT'));
  await expect(page.getByTestId('cinema-screen-poll')).toBeVisible();
  await expect(video).toBeVisible();
  await expect.poll(() => video.evaluate((node: HTMLVideoElement) => node.paused)).toBe(false);
  await expect.poll(() => video.evaluate((node: HTMLVideoElement) => node.muted)).toBe(false);
  await expectCinemaBox(video, [23, 338, 1032, 605], 1);
  await page.screenshot({ path: join(outputDirectory, 'drive-poll-compact.png'), animations: 'disabled' });
});

test('C-0870 YouTube retained player stays aligned in compact poll', async ({ page }) => {
  test.setTimeout(30_000);
  await page.setViewportSize({ width: 1080, height: 1920 });
  const outputDirectory = process.env.C0870_OUTPUT_DIR?.trim() || 'E:/temp/c-0870';
  mkdirSync(outputDirectory, { recursive: true });
  setCurrentMode('PLAYING');
  const remote = await openC0857RemotePlayer(page, 'YOUTUBE');
  const player = remote.player;
  remote.setPoll(openPollFixture('COMPACT'));
  await expect(page.getByTestId('cinema-screen-poll')).toBeVisible();
  await expect(player).toBeVisible();
  await expect.poll(() => page.evaluate(() => (window as Window & { __c0857YtState?: { playing: boolean; muted: boolean } }).__c0857YtState?.playing ?? false)).toBe(true);
  await expect.poll(() => page.evaluate(() => (window as Window & { __c0857YtState?: { muted: boolean } }).__c0857YtState?.muted ?? true)).toBe(false);
  await expectCinemaBox(player, [23, 338, 1032, 605], 1);
  await page.screenshot({ path: join(outputDirectory, 'youtube-poll-compact.png'), animations: 'disabled' });
});

test('C-0870 LOCAL poll compact keeps the legacy global video position', async ({ page }) => {
  await page.setViewportSize({ width: 1080, height: 1920 });
  setCurrentMode('PLAYING');
  activeCinemaPoll = openPollFixture('COMPACT');
  await intercept(page);
  await page.goto('/?mock=lobby&cinema=1&phase=POLLC');
  const video = page.getByTestId('cinema-screen-video');
  await expect(page.getByTestId('cinema-screen-poll')).toBeVisible();
  await expect(video).toBeVisible();
  await expectCinemaBox(video, [23, 338, 1032, 605], 1);
});

test('C-0871/C-0872: video nền nằm dưới chữ, media phủ kín lòng khung và mask sweep không loé', async ({ page }) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 1080, height: 1920 });
  const outputDirectory = resolve(process.env.CINEMA_C0871_OUTPUT_DIR?.trim() || 'E:/temp/c-0871');
  mkdirSync(outputDirectory, { recursive: true });
  const savedFx = activeFx;
  const savedPoll = activeCinemaPoll;
  const savedBackgroundMediaId = activeCinemaBackgroundMediaId;
  const savedMode = currentMode;
  const savedMc = activeCinemaMc;
  const savedTheme = activeCinemaTheme;
  const savedMedia = media;
  const savedDuration = mediaDurationMs;
  const outsideChamfer = [[25, 340], [1052, 340], [25, 940], [1052, 940]] as Array<[number, number]>;
  try {
    activeFx = { ...DEFAULT_CINEMA_FX, lightsMode: 'MANUAL', manualLightsOn: false, dimPercent: 60 };
    activeCinemaPoll = { state: 'IDLE' };
    mediaDurationMs = 10_000;
    media = bright16x9Media;
    await intercept(page);
    await routeCinemaReviewAssets(page);
    await openMode(page, 'WAITING');
    await expect.poll(() => page.locator('.cinema-house-dim').evaluate((node) => Number.parseFloat(getComputedStyle(node).opacity)))
      .toBeCloseTo(0.6, 2);

    const idleFallback = await page.screenshot({ path: join(outputDirectory, 'idle-black-fallback.png'), animations: 'disabled' });
    const fallbackPixel = samplePngPixels(idleFallback, [[540, 500]])[0]!;
    expect(fallbackPixel).toEqual([6, 7, 14]);

    activeCinemaBackgroundMediaId = 'cinema-bright-background';
    const background = page.getByTestId('cinema-background-video');
    await expect(background).toBeVisible();
    await waitVideoReady(background);
    await expectCinemaBox(background, [23, 338, 1032, 605], 1);
    await expect.poll(() => background.evaluate((node: HTMLVideoElement) => !node.paused && node.currentTime > 0)).toBe(true);
    const firstTime = await background.evaluate((node: HTMLVideoElement) => node.currentTime);
    await page.waitForTimeout(350);
    expect(await background.evaluate((node: HTMLVideoElement) => node.currentTime)).toBeGreaterThan(firstTime);
    const hitTargets = await page.evaluate(() => {
      const title = document.querySelector<HTMLElement>('[data-testid="cinema-idle-title"]');
      if (!title) throw new Error('Không thấy chữ màn chờ Cinema.');
      const titleBox = title.getBoundingClientRect();
      const titleHit = document.elementFromPoint(titleBox.left + titleBox.width / 2, titleBox.top + titleBox.height / 2);
      const blankHit = document.elementFromPoint(180, 500);
      return {
        title: titleHit?.closest('[data-testid]')?.getAttribute('data-testid') ?? titleHit?.className,
        blank: blankHit?.getAttribute('data-testid'),
      };
    });
    expect(hitTargets).toEqual({ title: 'cinema-idle-title', blank: 'cinema-background-video' });
    const idleVideoScreenshot = await page.screenshot({ path: join(outputDirectory, 'idle-background-video.png'), animations: 'disabled' });
    expectC0879UniformAperture(idleVideoScreenshot, 'video nền khi tắt đèn');
    for (const brightness of samplePngRegionMeans(idleVideoScreenshot, [[540, 341], [540, 940], [25, 640], [1052, 640]])) {
      expect(brightness, 'video nền phải phủ pixel sáng sát cạnh, không có dải đen').toBeGreaterThan(80);
    }

    setCurrentMode('PLAYING');
    await page.goto('/?mock=lobby&cinema=1&phase=PLAYING');
    await expect(page.getByTestId('cinema-screen-video')).toBeVisible();
    await expect(background).toHaveCount(0);
    const video16x9 = page.getByTestId('cinema-screen-video');
    await waitVideoReady(video16x9);
    await expectCinemaBox(video16x9, [23, 338, 1032, 605], 1);
    const videoFit = await video16x9.evaluate((node: HTMLVideoElement) => ({ fit: getComputedStyle(node).objectFit, width: node.videoWidth, height: node.videoHeight }));
    expect(videoFit).toEqual({ fit: 'cover', width: 640, height: 360 });
    await video16x9.evaluate(async (node: HTMLVideoElement) => { await node.play(); });
    await expect.poll(() => video16x9.evaluate((node: HTMLVideoElement) => !node.paused && node.currentTime > 0)).toBe(true);
    const video16x9Screenshot = await page.screenshot({ path: join(outputDirectory, 'local-video-16x9.png'), animations: 'disabled' });
    expect(samplePngPixels(video16x9Screenshot, outsideChamfer)).toEqual(samplePngPixels(idleFallback, outsideChamfer));
    expectC0879UniformAperture(video16x9Screenshot, 'video 16:9 khi tắt đèn');
    for (const brightness of samplePngRegionMeans(video16x9Screenshot, [[540, 341], [540, 940], [25, 640], [1052, 640]])) {
      expect(brightness, 'video 16:9 không được hở đen ở sát cạnh').toBeGreaterThan(80);
    }

    media = bright4x3Media;
    await openMode(page, 'PLAYING');
    const video4x3 = page.getByTestId('cinema-screen-video');
    await waitVideoReady(video4x3);
    await expectCinemaBox(video4x3, [23, 338, 1032, 605], 1);
    const video4x3Fit = await video4x3.evaluate((node: HTMLVideoElement) => ({ fit: getComputedStyle(node).objectFit, width: node.videoWidth, height: node.videoHeight }));
    expect(video4x3Fit).toEqual({ fit: 'cover', width: 320, height: 240 });
    await video4x3.evaluate(async (node: HTMLVideoElement) => { await node.play(); });
    await expect.poll(() => video4x3.evaluate((node: HTMLVideoElement) => !node.paused && node.currentTime > 0)).toBe(true);
    const video4x3Screenshot = await page.screenshot({ path: join(outputDirectory, 'local-video-4x3-cover.png'), animations: 'disabled' });
    expectC0879UniformAperture(video4x3Screenshot, 'video 4:3 khi tắt đèn');
    for (const brightness of samplePngRegionMeans(video4x3Screenshot, [[540, 341], [540, 940], [25, 640], [1052, 640]])) {
      expect(brightness, 'video 4:3 phải cover hết khung ở sát cạnh').toBeGreaterThan(80);
    }

    activeFx = { ...DEFAULT_CINEMA_FX, lightsMode: 'MANUAL', manualLightsOn: true, dimPercent: 0 };
    const drive = await openC0857RemotePlayer(page, 'DRIVE');
    drive.setPoll(openPollFixture('FULL'));
    await expect(page.getByTestId('cinema-screen-poll')).toBeVisible();
    await expect(page.getByTestId('cinema-screen-dim')).toBeVisible();
    await expect(page.getByTestId('cinema-poll-card')).toBeVisible();
    await page.addStyleTag({ content: '.cinema-screen-retained-player { visibility: visible !important; }' });
    await expect(drive.player).toBeVisible();
    await expect.poll(() => drive.player.evaluate((node: HTMLVideoElement) => node.readyState)).toBeGreaterThanOrEqual(2);
    await expect.poll(() => drive.player.evaluate((node: HTMLVideoElement) => node.paused)).toBe(true);
    const fullPollPosition = await drive.player.evaluate((node: HTMLVideoElement) => node.currentTime);
    const pollVideoScreenshot = await page.screenshot({ path: join(outputDirectory, 'poll-full-video-dim.png'), animations: 'disabled' });
    // Keep the live POLL/dim layer active while sampling its full media aperture, without card text or the separate floor reflection tint.
    const measurementStyle = await page.addStyleTag({ content: '.cinema-poll-card, .cinema-under-screen { visibility: hidden !important; }' });
    const pollMeasurementScreenshot = await page.screenshot({ animations: 'disabled' });
    expectC0879UniformAperture(pollMeasurementScreenshot, 'video Drive dưới poll FULL');
    expect(pollVideoScreenshot.length).toBeGreaterThan(0);
    await measurementStyle.evaluate((node) => node.remove());
    drive.setPoll(openPollFixture('COMPACT'));
    await expect(page.getByTestId('cinema-stage')).toHaveAttribute('data-state', 'POLLC');
    await expect(page.getByTestId('cinema-poll-card')).toBeVisible();
    await expect.poll(() => drive.player.evaluate((node: HTMLVideoElement, pausedPosition: number) =>
      !node.paused && !node.muted && node.currentTime > pausedPosition, fullPollPosition), {
      timeout: 1_500,
      message: 'Drive phải phát lại trong vòng 1,5 giây sau khi poll FULL chuyển sang COMPACT.',
    }).toBe(true);

    await openMode(page, 'WAITING');
    await page.addStyleTag({ content: `
      .cinema-light-sweep--frame, .cinema-light-sweep--frame::before { animation-delay: -1.96s !important; animation-play-state: paused !important; }
      .cinema-light-sweep--silk, .cinema-light-sweep--silk::before { animation-delay: -2.24s !important; animation-play-state: paused !important; }
    ` });
    await expect(page.locator('.cinema-light-sweep--frame')).toHaveCSS('mask-image', /light-frame-sweep-mask\.png/u);
    await expect(page.locator('.cinema-light-sweep--silk')).toHaveCSS('mask-image', /silk-bottom-sweep-mask\.png/u);
    await page.screenshot({ path: join(outputDirectory, 'sweeps-frame-and-silk-paused-14pct.png') });
  } finally {
    activeFx = savedFx;
    activeCinemaPoll = savedPoll;
    activeCinemaBackgroundMediaId = savedBackgroundMediaId;
    setCurrentMode(savedMode);
    activeCinemaMc = savedMc;
    activeCinemaTheme = savedTheme;
    media = savedMedia;
    mediaDurationMs = savedDuration;
  }
});

for (const kind of ['YOUTUBE', 'DRIVE'] as const) {
  test(`C-0883 ${kind}: video remote pause vẫn có nền màn chờ dưới poll POLLC`, async ({ page }) => {
    test.setTimeout(30_000);
    await page.setViewportSize({ width: 1080, height: 1920 });
    const outputDirectory = resolve(process.env.CINEMA_C0871_OUTPUT_DIR?.trim() || 'E:/temp/c-0871');
    mkdirSync(outputDirectory, { recursive: true });
    const savedFx = activeFx;
    const savedPoll = activeCinemaPoll;
    const savedMode = currentMode;
    const savedMc = activeCinemaMc;
    const savedTheme = activeCinemaTheme;
    const savedBackgroundMediaId = activeCinemaBackgroundMediaId;
    const savedMedia = media;
    const savedDuration = mediaDurationMs;
    try {
      activeFx = { ...DEFAULT_CINEMA_FX, lightsMode: 'MANUAL', manualLightsOn: true, dimPercent: 0 };
      activeCinemaMc = { visible: false, text: null };
      activeCinemaTheme = 'default';
      activeCinemaBackgroundMediaId = 'cinema-bright-background';
      media = bright16x9Media;
      mediaDurationMs = 10_000;
      setCurrentMode('PLAYING');
      const remote = await openC0857RemotePlayer(page, kind);
      const background = page.getByTestId('cinema-background-video');
      const player = remote.player;
      const originalPlayerId = kind === 'YOUTUBE' ? await page.locator('[data-c0857-player]').getAttribute('data-c0857-player') : null;
      if (kind === 'YOUTUBE') {
        await expect.poll(() => page.evaluate(() => (window as Window & { __c0857YtState?: { time: number } }).__c0857YtState?.time ?? 0))
          .toBeGreaterThan(2);
      } else {
        await expect.poll(() => player.evaluate((node: HTMLVideoElement) => node.currentTime)).toBeGreaterThan(2);
      }

      remote.setPaused(true);
      await expect(page.getByTestId('cinema-screen-idle')).toBeVisible();
      await expect(page.getByTestId('cinema-idle-title')).toBeVisible();
      await expect(page.getByTestId('cinema-screen-retained-player')).toBeAttached();
      await expect(player).toBeHidden();
      await expect(background).toBeVisible();
      await waitVideoReady(background);
      const backgroundTime = await background.evaluate((node: HTMLVideoElement) => node.currentTime);
      await page.waitForTimeout(300);
      expect(await background.evaluate((node: HTMLVideoElement) => node.currentTime)).toBeGreaterThan(backgroundTime);
      const pausedPosition = kind === 'YOUTUBE'
        ? await page.evaluate(() => (window as Window & { __c0857YtState?: { time: number } }).__c0857YtState?.time ?? 0)
        : await player.evaluate((node: HTMLVideoElement) => node.currentTime);

      remote.setPoll(openPollFixture('COMPACT'));
      await expect(page.getByTestId('cinema-stage')).toHaveAttribute('data-state', 'POLLC');
      await expect(page.getByTestId('cinema-screen-poll')).toBeVisible();
      await expect(page.getByTestId('cinema-poll-card')).toBeVisible();
      await expect(page.getByTestId('cinema-idle-screen')).toBeVisible();
      await expect(page.getByTestId('cinema-idle-title')).toBeVisible();
      await expect(page.getByTestId('cinema-idle-subtitle')).toBeVisible();
      await expect(background).toBeVisible();
      const compactBackgroundTime = await background.evaluate((node: HTMLVideoElement) => node.currentTime);
      await page.waitForTimeout(300);
      expect(await background.evaluate((node: HTMLVideoElement) => node.currentTime)).toBeGreaterThan(compactBackgroundTime);
      await expect(page.getByTestId('cinema-screen-retained-player')).toBeAttached();
      await expect(player).toBeHidden();
      if (kind === 'YOUTUBE') {
        await expect.poll(() => page.evaluate(() => (window as Window & { __c0857YtState?: { muted: boolean } }).__c0857YtState?.muted ?? false)).toBe(true);
        await expect(page.locator('[data-c0857-player]')).toHaveAttribute('data-c0857-player', originalPlayerId ?? '');
      } else {
        await expect.poll(() => player.evaluate((node: HTMLVideoElement) => node.muted)).toBe(true);
      }
      const textBoxes = await Promise.all([
        page.getByTestId('cinema-idle-title').boundingBox(),
        page.getByTestId('cinema-idle-divider').boundingBox(),
        page.getByTestId('cinema-idle-subtitle').boundingBox(),
      ]);
      const pollBox = await page.getByTestId('cinema-poll-card').boundingBox();
      expect(pollBox).not.toBeNull();
      expect(textBoxes.every((box) => box && pollBox
        && (box.x + box.width <= pollBox.x || pollBox.x + pollBox.width <= box.x
          || box.y + box.height <= pollBox.y || pollBox.y + pollBox.height <= box.y)))
        .toBe(true);
      const pausedPollScreenshot = await page.screenshot({
        path: join(outputDirectory, `${kind.toLowerCase()}-paused-pollc-waiting-screen.png`), animations: 'disabled',
      });
      expect(pausedPollScreenshot.length).toBeGreaterThan(0);
      expect(pausedPosition).toBeGreaterThan(2);

      remote.setPoll({ state: 'IDLE' });
      await expect(page.getByTestId('cinema-stage')).toHaveAttribute('data-state', 'IDLE');
      await expect(page.getByTestId('cinema-poll-card')).toHaveCount(0);
      await expect(page.getByTestId('cinema-idle-title')).toBeVisible();
      remote.setPaused(false);
      await expect(page.getByTestId('cinema-stage')).toHaveAttribute('data-state', 'PLAYING');
      await expect(player).toBeVisible();
      if (kind === 'YOUTUBE') {
        await expect(page.locator('[data-c0857-player]')).toHaveAttribute('data-c0857-player', originalPlayerId ?? '');
        await expect.poll(() => page.evaluate((position) => {
          const state = (window as Window & { __c0857YtState?: { time: number; playing: boolean } }).__c0857YtState;
          return Boolean(state?.playing && state.time > position);
        }, pausedPosition)).toBe(true);
      } else {
        await expect.poll(() => player.evaluate((node: HTMLVideoElement) => node.currentTime)).toBeGreaterThan(pausedPosition);
      }
      await expect(background).toHaveCount(0);
    } finally {
      activeFx = savedFx;
      activeCinemaPoll = savedPoll;
      setCurrentMode(savedMode);
      activeCinemaMc = savedMc;
      activeCinemaTheme = savedTheme;
      activeCinemaBackgroundMediaId = savedBackgroundMediaId;
      media = savedMedia;
      mediaDurationMs = savedDuration;
    }
  });
}

test('C-0903 LOCAL pause shows a moving background, including compact poll, then resumes at its old position', async ({ page }) => {
  test.setTimeout(45_000);
  await page.setViewportSize({ width: 1080, height: 1920 });
  const savedFx = activeFx;
  const savedPoll = activeCinemaPoll;
  const savedMode = currentMode;
  const savedBackgroundMediaId = activeCinemaBackgroundMediaId;
  const savedMedia = media;
  const savedDuration = mediaDurationMs;
  let paused = false;
  let positionMs = 0;
  let resumedAtServerMs = 0;
  try {
    activeFx = DEFAULT_CINEMA_FX;
    activeCinemaPoll = { state: 'IDLE' };
    activeCinemaBackgroundMediaId = 'cinema-bright-background';
    media = bright16x9Media;
    mediaDurationMs = 10_000;
    setCurrentMode('PLAYING');
    await intercept(page);
    await page.route('**/api/cinema/state*', (route) => {
      const base = stateFor('PLAYING');
      return route.fulfill({ json: {
        ...base,
        cinema: {
          ...base.cinema,
          lighting: paused ? 'WAITING' : 'PLAYING',
          media: {
            ...base.cinema.media,
            state: paused ? 'PAUSED' : 'PLAYING',
            mediaId: 'cinema-p1-test',
            kind: 'LOCAL',
            positionMs,
            startsAtServerMs: paused ? null : (resumedAtServerMs || playbackStartedAtServerMs),
            paused,
            durationMs: mediaDurationMs,
          },
        },
      } });
    });
    await page.goto('/?mock=lobby&cinema=1');
    const video = page.getByTestId('cinema-screen-video');
    await expect(video).toBeVisible();
    await waitVideoReady(video);
    await expect.poll(() => video.evaluate((node: HTMLVideoElement) => !node.paused && node.currentTime > 0.5)).toBe(true);
    positionMs = Math.floor((await video.evaluate((node: HTMLVideoElement) => node.currentTime)) * 1_000);
    paused = true;

    const background = page.getByTestId('cinema-background-video');
    await expect(page.getByTestId('cinema-screen-idle')).toBeVisible();
    await expect(video).toHaveCount(0);
    await expect(background).toBeVisible();
    await waitVideoReady(background);
    const idleBackgroundTime = await background.evaluate((node: HTMLVideoElement) => node.currentTime);
    await page.waitForTimeout(300);
    expect(await background.evaluate((node: HTMLVideoElement) => node.currentTime)).toBeGreaterThan(idleBackgroundTime);

    activeCinemaPoll = openPollFixture('COMPACT');
    await expect(page.getByTestId('cinema-stage')).toHaveAttribute('data-state', 'POLLC');
    await expect(page.getByTestId('cinema-poll-card')).toBeVisible();
    await expect(background).toBeVisible();
    const compactBackgroundTime = await background.evaluate((node: HTMLVideoElement) => node.currentTime);
    await page.waitForTimeout(300);
    expect(await background.evaluate((node: HTMLVideoElement) => node.currentTime)).toBeGreaterThan(compactBackgroundTime);

    paused = false;
    resumedAtServerMs = Date.now();
    await expect(video).toBeVisible();
    await expect(background).toHaveCount(0);
    await expect.poll(() => video.evaluate((node: HTMLVideoElement) => node.currentTime)).toBeGreaterThan(positionMs / 1_000);
  } finally {
    activeFx = savedFx;
    activeCinemaPoll = savedPoll;
    setCurrentMode(savedMode);
    activeCinemaBackgroundMediaId = savedBackgroundMediaId;
    media = savedMedia;
    mediaDurationMs = savedDuration;
  }
});

test('C-0903 YouTube code 5 retries at the current server position and resumes', async ({ page }) => {
  test.setTimeout(30_000);
  const remote = await openC0857RemotePlayer(page, 'YOUTUBE');
  const errorReports: Array<{ code?: number; positionMs?: number }> = [];
  await page.route('**/api/cinema/media/*/player-error', async (route) => {
    errorReports.push(route.request().postDataJSON() as { code?: number; positionMs?: number });
    await route.fulfill({ status: 200, json: { ok: true, code: 'CINEMA_REMOTE_PLAYER_FAILED' } });
  });
  await page.evaluate(() => (window as Window & { __c0903TriggerYtError?: (code: number) => void }).__c0903TriggerYtError?.(5));
  await expect.poll(() => page.evaluate(() => (window as Window & { __c0857YtState?: { loadStarts: number[]; playing: boolean } }).__c0857YtState?.loadStarts.length ?? 0)).toBe(1);
  const retryStart = await page.evaluate(() => (window as Window & { __c0857YtState?: { loadStarts: number[] } }).__c0857YtState?.loadStarts[0] ?? 0);
  expect(retryStart).toBeGreaterThan(2);
  await expect.poll(() => page.evaluate(() => (window as Window & { __c0857YtState?: { playing: boolean } }).__c0857YtState?.playing ?? false)).toBe(true);
  await expect(remote.player).toBeVisible();
  expect(errorReports).toEqual([]);
});

test('C-0903 YouTube code 5 stops after exactly three retries and reports code plus position', async ({ page }) => {
  test.setTimeout(45_000);
  await openC0857RemotePlayer(page, 'YOUTUBE');
  const errorReports: Array<{ code?: number; positionMs?: number }> = [];
  await page.route('**/api/cinema/media/*/player-error', async (route) => {
    errorReports.push(route.request().postDataJSON() as { code?: number; positionMs?: number });
    await route.fulfill({ status: 200, json: { ok: true, code: 'CINEMA_REMOTE_PLAYER_FAILED' } });
  });
  const retryStarts = () => page.evaluate(() => (window as Window & { __c0857YtState?: { loadStarts: number[] } }).__c0857YtState?.loadStarts.length ?? 0);
  for (let retry = 1; retry <= 3; retry += 1) {
    await page.evaluate(() => (window as Window & { __c0903TriggerYtError?: (code: number) => void }).__c0903TriggerYtError?.(5));
    await expect.poll(retryStarts).toBe(retry);
  }
  await page.evaluate(() => (window as Window & { __c0903TriggerYtError?: (code: number) => void }).__c0903TriggerYtError?.(5));
  await expect.poll(() => errorReports.length).toBe(1);
  expect(errorReports[0]?.code).toBe(5);
  expect(errorReports[0]?.positionMs).toBeGreaterThan(0);
  await page.waitForTimeout(2_100);
  expect(await retryStarts()).toBe(3);
});

test('C-0903 YouTube code 150 fails immediately without retrying', async ({ page }) => {
  test.setTimeout(15_000);
  await openC0857RemotePlayer(page, 'YOUTUBE');
  const errorReports: Array<{ code?: number; positionMs?: number }> = [];
  await page.route('**/api/cinema/media/*/player-error', async (route) => {
    errorReports.push(route.request().postDataJSON() as { code?: number; positionMs?: number });
    await route.fulfill({ status: 200, json: { ok: true, code: 'CINEMA_REMOTE_PLAYER_FAILED' } });
  });
  await page.evaluate(() => (window as Window & { __c0903TriggerYtError?: (code: number) => void }).__c0903TriggerYtError?.(150));
  await expect.poll(() => errorReports.length).toBe(1);
  expect(errorReports[0]?.code).toBe(150);
  expect(errorReports[0]?.positionMs).toBeGreaterThan(0);
  const retryCount = await page.evaluate(() => (window as Window & { __c0857YtState?: { loadStarts: number[] } }).__c0857YtState?.loadStarts.length ?? 0);
  expect(retryCount).toBe(0);
});

test('C-0857 overlay state polling times out a hanging request and resumes within four seconds', async ({ page }) => {
  test.setTimeout(15_000);
  activeCinemaPoll = resultPollFixture(['Đỏ', 'Xanh'], [12, 8]);
  setCurrentMode('RESULT');
  let stateRequests = 0;
  let stateRequestStartedAt = 0;
  await intercept(page);
  await page.route('**/api/cinema/state*', async (route) => {
    stateRequests += 1;
    if (stateRequests === 1) {
      stateRequestStartedAt = Date.now();
      await new Promise((resolve) => setTimeout(resolve, 4_500));
      try { await route.fulfill({ json: stateFor('WAITING') }); }
      catch { /* AbortSignal.timeout cancels the first request after three seconds. */ }
      return;
    }
    await route.fulfill({ json: stateFor('RESULT') });
  });
  await page.goto('/?mock=lobby&cinema=1');
  await expect(page.getByTestId('cinema-screen-result')).toBeVisible({ timeout: 4_000 });
  expect(Date.now() - stateRequestStartedAt).toBeLessThanOrEqual(4_000);
  expect(stateRequests).toBeGreaterThanOrEqual(2);
});

test('C-0857 overlay question fits 20, 32, 45 and 80 Vietnamese characters', async ({ page }) => {
  test.setTimeout(45_000);
  await page.setViewportSize({ width: 1080, height: 1920 });
  const outputDirectory = process.env.C0857_OUTPUT_DIR?.trim() || 'E:/temp/c-0857';
  mkdirSync(outputDirectory, { recursive: true });
  await intercept(page);

  const title32 = 'Nhân vật Free Fire bạn thích gì?';
  expect(Array.from(title32)).toHaveLength(32);
  activeCinemaPoll = { ...openPollFixture('FULL'), title: title32 };
  setCurrentMode('WAITING');
  await page.goto('/?mock=lobby&cinema=1&phase=POLL');
  await expect(page.getByTestId('cinema-screen-poll')).toBeVisible();
  await page.addStyleTag({ content: '.cinema-poll-question { width: 521px !important; max-width: 521px !important; font-size: 46px !important; }' });
  await page.screenshot({ path: join(outputDirectory, 'poll-question-before-32.png'), animations: 'disabled' });
  await page.goto('/?mock=lobby&cinema=1&phase=POLL');
  const question = page.getByTestId('cinema-poll-question');
  await expect(question).toHaveText(title32);
  const card = page.getByTestId('cinema-poll-card');
  const thirtyTwo = await page.evaluate(() => {
    const text = document.querySelector<HTMLElement>('[data-testid="cinema-poll-question"]')!;
    const shell = document.querySelector<HTMLElement>('[data-testid="cinema-poll-card"]')!;
    const range = document.createRange();
    range.selectNodeContents(text);
    const textBox = text.getBoundingClientRect();
    const cardBox = shell.getBoundingClientRect();
    return { textWidth: text.clientWidth, textContentWidth: range.getBoundingClientRect().width,
      fontSize: Number.parseFloat(getComputedStyle(text).fontSize), textOverflow: getComputedStyle(text).textOverflow,
      leftGap: textBox.left - cardBox.left, rightGap: cardBox.right - textBox.right };
  });
  expect(thirtyTwo.textWidth).toBe(700);
  expect(thirtyTwo.fontSize < 46 || thirtyTwo.textContentWidth <= 700).toBe(true);
  expect(thirtyTwo.textOverflow).toBe('clip');
  expect(await question.textContent()).toBe(title32);
  expect(title32.endsWith('?')).toBe(true);
  expect(thirtyTwo.fontSize).toBeGreaterThanOrEqual(34);
  expect(thirtyTwo.fontSize).toBeLessThanOrEqual(46);
  expect(thirtyTwo.leftGap).toBeGreaterThanOrEqual(40);
  expect(thirtyTwo.rightGap).toBeGreaterThanOrEqual(40);
  await page.screenshot({ path: join(outputDirectory, 'poll-question-after-32.png'), animations: 'disabled' });
  await card.screenshot({ path: join(outputDirectory, 'poll-question-after-32-zoom.png'), animations: 'disabled' });

  for (const length of [20, 45, 80]) {
    const title = c0857VietnameseTitle(length);
    activeCinemaPoll = { ...openPollFixture('FULL'), title };
    await page.goto('/?mock=lobby&cinema=1&phase=POLL');
    await expect(question).toHaveText(title);
    const metrics = await question.evaluate((node) => {
      const cardElement = node.closest('[data-testid="cinema-poll-card"]')!;
      const range = document.createRange();
      range.selectNodeContents(node);
      const textBox = node.getBoundingClientRect();
      const cardBox = cardElement.getBoundingClientRect();
      return { width: node.clientWidth, textContentWidth: range.getBoundingClientRect().width,
        fontSize: Number.parseFloat(getComputedStyle(node).fontSize), textOverflow: getComputedStyle(node).textOverflow,
        left: textBox.left, right: textBox.right, cardLeft: cardBox.left, cardRight: cardBox.right };
    });
    expect(metrics.width).toBe(700);
    expect(metrics.fontSize).toBeGreaterThanOrEqual(34);
    expect(metrics.fontSize).toBeLessThanOrEqual(46);
    expect(metrics.left).toBeGreaterThanOrEqual(metrics.cardLeft + 40);
    expect(metrics.right).toBeLessThanOrEqual(metrics.cardRight - 40);
    if (metrics.textContentWidth > metrics.width) {
      expect(metrics.fontSize).toBe(34);
      expect(metrics.textOverflow).toBe('ellipsis');
    }
    if (length === 80) {
      expect(metrics.fontSize).toBe(34);
      expect(metrics.textOverflow).toBe('ellipsis');
    }
    await page.screenshot({ path: join(outputDirectory, `poll-question-after-${length}.png`), animations: 'disabled' });
  }

  activeCinemaPoll = { ...openPollFixture('COMPACT'), title: title32 };
  await page.goto('/?mock=lobby&cinema=1&phase=POLLC');
  // Thanh gọn mới đủ chỗ cho câu 32 ký tự; chỉ câu quá dài mới bị cắt và không lấn sang đồng hồ.
  await expect(question).toHaveText(title32);
  const compact = await question.evaluate((node) => ({ fits: node.scrollWidth <= node.clientWidth, fontSize: Number.parseFloat(getComputedStyle(node).fontSize) }));
  expect(compact).toEqual({ fits: true, fontSize: 26 });
  activeCinemaPoll = { ...openPollFixture('COMPACT'), title: c0857VietnameseTitle(80) };
  await page.goto('/?mock=lobby&cinema=1&phase=POLLC');
  await expect(question).toHaveText(/^Nhân.*…$|^.{20,}…$/u);
  const longQuestion = await question.boundingBox();
  const compactTimer = await page.getByTestId('cinema-poll-timer').boundingBox();
  expect(longQuestion!.x + longQuestion!.width).toBeLessThanOrEqual(compactTimer!.x);

  activeCinemaPoll = {
    ...resultPollFixture(['Đỏ', 'Xanh'], [12, 8]),
    title: c0857VietnameseTitle(80),
  };
  await page.goto('/?mock=lobby&cinema=1&phase=RESULT');
  const resultQuestion = page.getByTestId('cinema-result-question');
  await expect(resultQuestion).toHaveText(c0857VietnameseTitle(80));
  const resultMetrics = await resultQuestion.evaluate((node) => {
    const cardElement = node.closest('[data-testid="cinema-result-card-shell"]')!;
    const range = document.createRange();
    range.selectNodeContents(node);
    const box = node.getBoundingClientRect();
    const cardBox = cardElement.getBoundingClientRect();
    return { width: node.clientWidth, textContentWidth: range.getBoundingClientRect().width,
      textOverflow: getComputedStyle(node).textOverflow,
      centerDelta: Math.abs((box.left + box.right) / 2 - (cardBox.left + cardBox.right) / 2), right: box.right, cardRight: cardBox.right };
  });
  expect(resultMetrics.width).toBe(820);
  expect(resultMetrics.textContentWidth).toBeGreaterThan(820);
  expect(resultMetrics.textOverflow).toBe('ellipsis');
  expect(resultMetrics.centerDelta).toBeLessThanOrEqual(1);
  expect(resultMetrics.right).toBeLessThanOrEqual(resultMetrics.cardRight - 50);
});
