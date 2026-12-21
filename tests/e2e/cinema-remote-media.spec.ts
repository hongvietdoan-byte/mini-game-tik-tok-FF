import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { DEFAULT_CINEMA_FX, THEME_DEFAULT_TEXTS } from '@quiz/contracts';
import { getE2eTempDirectory } from './assets';

const driveVideoPath = `${getE2eTempDirectory()}\\c-0804-drive.mp4`;
let driveVideo = Buffer.alloc(0);

function stateFor(kind: 'YOUTUBE' | 'DRIVE', mediaState: 'LOADING' | 'PLAYING' = 'PLAYING') {
  const now = Date.now();
  return {
    appMode: 'CINEMA', modeEpoch: 1, revision: 1, modeSwitchDisabledReason: null, serverTimeMs: now,
    cinema: {
      revision: 1,
      media: {
        state: mediaState, mediaId: `remote-${kind.toLowerCase()}`, kind,
        remoteId: kind === 'YOUTUBE' ? 'e2e-video-id' : 'e2e-drive-id',
        positionMs: 2_000, durationMs: mediaState === 'PLAYING' ? 10_000 : null,
        paused: mediaState !== 'PLAYING', startsAtServerMs: mediaState === 'PLAYING' ? now - 1_000 : null, error: null,
      },
      background: { mediaId: null }, poll: { state: 'IDLE' },
      audience: { variant: 'A', slots: [] }, likeRules: { audienceThreshold: 100 },
      mc: { visible: false, mode: 'AUTO', text: null, pose: 'IDLE', cueId: null, autoHideAfterMs: 4_000 },
      lighting: mediaState === 'PLAYING' ? 'PLAYING' : 'WAITING',
      fx: { ...DEFAULT_CINEMA_FX, lightsMode: 'MANUAL', manualLightsOn: false, videoSpillEnabled: true },
      audio: { seq: 0, command: null, playback: null },
    },
  };
}

async function installRoutes(page: Page, kind: 'YOUTUBE' | 'DRIVE', mediaState: 'LOADING' | 'PLAYING' = 'PLAYING', youtubeError = false, youtubeClockAdvances = false) {
  await page.route('https://**/*', async (route) => {
    if (route.request().url() === 'https://www.youtube.com/iframe_api') {
      return route.fulfill({ status: 200, contentType: 'text/javascript', body: `
        window.__cinemaYoutubeCalls = [];
        window.YT = { Player: function (mount, options) {
          mount.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;';
          const frame = document.createElement('iframe');
          frame.title = 'YOUTUBE · KHUNG PHÁT MOCK 1024 × 576';
          frame.srcdoc = '<!doctype html><style>html,body{margin:0;width:100%;height:100%;background:linear-gradient(135deg,#172a4a,#241d37 55%,#7b243a)}</style>';
          const label = document.createElement('div');
          label.style.cssText = 'position:absolute;inset:0;display:grid;place-items:center;box-sizing:border-box;color:#fff;font:700 28px system-ui;text-shadow:0 2px 8px #000;padding:32px;text-align:center;pointer-events:none;';
          label.textContent = 'YOUTUBE · KHUNG PHÁT MOCK 1024 × 576';
          mount.append(frame, label);
          const player = {
            current: ${youtubeClockAdvances ? 3 : 0},
            currentAt: Date.now(),
            getCurrentTime() { return this.current + ${youtubeClockAdvances ? '(Date.now() - this.currentAt) / 1000' : '0'}; }, getDuration() { return 12; },
            seekTo(seconds) { this.current = seconds; this.currentAt = Date.now(); window.__cinemaYoutubeCalls.push(['seek', seconds]); },
            playVideo() { window.__cinemaYoutubeCalls.push(['play']); },
            pauseVideo() { window.__cinemaYoutubeCalls.push(['pause']); }, destroy() {},
          };
          setTimeout(() => ${youtubeError ? 'options.events.onError()' : 'options.events.onReady({ target: player })'}, 0);
          return player;
        } };
        window.onYouTubeIframeAPIReady();
      ` });
    }
    return route.abort();
  });
  let startsAtServerMs: number | null = null;
  await page.route('**/api/cinema/state*', (route) => {
    const state = stateFor(kind, mediaState);
    if (mediaState === 'PLAYING') {
      startsAtServerMs ??= state.cinema.media.startsAtServerMs;
      state.cinema.media.startsAtServerMs = startsAtServerMs;
    }
    return route.fulfill({ json: state });
  });
  await page.route('**/api/theme*', (route) => route.fulfill({ json: {
    id: 'default', name: 'Giao diện mặc định', version: 1, tokens: {}, fonts: [], assets: {}, texts: THEME_DEFAULT_TEXTS,
    cinemaTokens: {}, cinemaAssets: {}, cinemaSprites: [],
  } }));
}

async function capturePlayerReports(page: Page) {
  const reports: Array<{ url: string; method: string; body: string }> = [];
  await page.route('**/api/cinema/media/**', async (route) => {
    reports.push({ url: new URL(route.request().url()).pathname, method: route.request().method(), body: route.request().postData() ?? '' });
    await route.fulfill({ json: { ok: true } });
  });
  return reports;
}

test.beforeAll(() => {
  mkdirSync(getE2eTempDirectory(), { recursive: true });
  execFileSync('ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=size=320x180:rate=24:duration=5',
    '-an', '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', driveVideoPath,
  ], { stdio: 'pipe' });
  driveVideo = readFileSync(driveVideoPath);
});

test.afterAll(() => rmSync(driveVideoPath, { force: true }));

test('YouTube uses the fake IFrame API, synchronizes playback, and reports ready without Internet', async ({ page }) => {
  const reports = await capturePlayerReports(page);
  await installRoutes(page, 'YOUTUBE');
  await page.goto('/?mock=lobby&cinema=1&phase=PLAYING');

  const playerFrame = page.getByTestId('cinema-youtube-player');
  await expect(playerFrame).toBeVisible();
  const playerBox = await playerFrame.boundingBox();
  expect(playerBox).not.toBeNull();
  expect(Math.abs(playerBox!.x - 23)).toBeLessThanOrEqual(1);
  expect(Math.abs(playerBox!.y - 338)).toBeLessThanOrEqual(1);
  expect(Math.abs(playerBox!.width - 1032)).toBeLessThanOrEqual(1);
  expect(Math.abs(playerBox!.height - 605)).toBeLessThanOrEqual(1);
  const iframeBox = await playerFrame.locator('iframe').boundingBox();
  expect(iframeBox).not.toBeNull();
  expect(Math.abs(iframeBox!.x - 1)).toBeLessThanOrEqual(1);
  expect(Math.abs(iframeBox!.y - 338)).toBeLessThanOrEqual(1);
  expect(Math.abs(iframeBox!.width - 1076)).toBeLessThanOrEqual(1);
  expect(Math.abs(iframeBox!.height - 605)).toBeLessThanOrEqual(1);
  await expect(playerFrame).toContainText('YOUTUBE · KHUNG PHÁT MOCK 1024 × 576');
  const screenshotDirectory = resolve(process.env.CINEMA_REMOTE_OUTPUT_DIR?.trim() || getE2eTempDirectory());
  mkdirSync(screenshotDirectory, { recursive: true });
  await page.screenshot({ path: resolve(screenshotDirectory, '05-program-youtube-v2.png'), fullPage: true, animations: 'disabled' });
  await expect.poll(() => reports.some((item) => item.url.endsWith('/ready'))).toBe(true);
  expect(reports.find((item) => item.url.endsWith('/ready'))).toMatchObject({
    url: '/api/cinema/media/remote-youtube/ready', method: 'POST', body: JSON.stringify({ durationMs: 12_000 }),
  });
  const calls = await page.evaluate(() => (window as unknown as { __cinemaYoutubeCalls: unknown[][] }).__cinemaYoutubeCalls);
  expect(calls).toContainEqual(['play']);
  expect(calls.some((call) => call[0] === 'seek' && Number(call[1]) >= 2)).toBe(true);
  expect(await page.getByTestId('cinema-background-video').count()).toBe(0);
  expect(await page.getByTestId('cinema-stage').getAttribute('data-spill')).toBe('off');
});

test('YouTube player failures are reported to the media route without loading remote scripts from the network', async ({ page }) => {
  const reports = await capturePlayerReports(page);
  await installRoutes(page, 'YOUTUBE', 'PLAYING', true);
  await page.goto('/?mock=lobby&cinema=1&phase=PLAYING');

  await expect.poll(() => reports.some((item) => item.url.endsWith('/player-error'))).toBe(true);
  expect(reports.find((item) => item.url.endsWith('/player-error'))).toMatchObject({
    url: '/api/cinema/media/remote-youtube/player-error', method: 'POST', body: '{}',
  });
});

test('YouTube stays in sync when no WebSocket pushes arrive for five seconds', async ({ page }) => {
  await installRoutes(page, 'YOUTUBE', 'PLAYING', false, true);
  await page.goto('/?mock=lobby&cinema=1&phase=PLAYING');

  const playerFrame = page.getByTestId('cinema-youtube-player');
  await expect(playerFrame).toBeVisible();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __cinemaYoutubeCalls?: unknown[][] }).__cinemaYoutubeCalls?.some((call) => call[0] === 'play') ?? false)).toBe(true);
  await page.waitForTimeout(5_000);
  const seekCalls = await page.evaluate(() => (window as unknown as { __cinemaYoutubeCalls: unknown[][] }).__cinemaYoutubeCalls.filter((call) => call[0] === 'seek'));
  expect(seekCalls, 'video chạy cùng đồng hồ server, không cần tua lại khi không có push').toEqual([]);
});

test('Drive streams through the proxy and reports loaded duration', async ({ page }) => {
  const reports = await capturePlayerReports(page);
  await installRoutes(page, 'DRIVE', 'LOADING');
  const streams: string[] = [];
  await page.route('**/cinema/stream/*', async (route) => {
    streams.push(new URL(route.request().url()).pathname);
    await route.fulfill({ status: 200, contentType: 'video/mp4', headers: { 'Accept-Ranges': 'bytes' }, body: driveVideo });
  });
  await page.goto('/?mock=lobby&cinema=1&phase=PLAYING');

  await expect(page.getByTestId('cinema-drive-video')).toBeVisible();
  await expect.poll(() => reports.some((item) => item.url.endsWith('/ready'))).toBe(true);
  expect(streams).toContain('/cinema/stream/remote-drive');
  expect(reports.find((item) => item.url.endsWith('/ready'))?.body).toMatch(/"durationMs":\d+/u);
  expect(await page.getByTestId('cinema-stage').getAttribute('data-spill')).toBe('off');
});

test('Drive stream retries once after a transient 429 without reporting a player error', async ({ page }) => {
  const reports = await capturePlayerReports(page);
  await installRoutes(page, 'DRIVE', 'LOADING');
  let attempts = 0;
  await page.route('**/cinema/stream/*', async (route) => {
    attempts += 1;
    if (attempts === 1) return route.fulfill({ status: 429, body: 'temporarily limited' });
    return route.fulfill({ status: 200, contentType: 'video/mp4', headers: { 'Accept-Ranges': 'bytes' }, body: driveVideo });
  });
  await page.goto('/?mock=lobby&cinema=1&phase=PLAYING');

  const driveVideoElement = page.getByTestId('cinema-drive-video');
  await expect(driveVideoElement).toBeVisible();
  await expect.poll(() => attempts).toBeGreaterThanOrEqual(2);
  await expect.poll(() => reports.some((item) => item.url.endsWith('/ready'))).toBe(true);
  await page.waitForTimeout(1_200);
  await expect(driveVideoElement).toBeVisible();
  expect(reports.some((item) => item.url.endsWith('/player-error'))).toBe(false);
});

test('Drive stream failures notify the selected remote media', async ({ page }) => {
  const reports = await capturePlayerReports(page);
  await installRoutes(page, 'DRIVE', 'LOADING');
  let attempts = 0;
  await page.route('**/cinema/stream/*', (route) => {
    attempts += 1;
    return route.fulfill({ status: 404, body: 'not available' });
  });
  await page.goto('/?mock=lobby&cinema=1&phase=PLAYING');

  await expect.poll(() => reports.some((item) => item.url.endsWith('/player-error'))).toBe(true);
  expect(reports.find((item) => item.url.endsWith('/player-error'))).toMatchObject({
    url: '/api/cinema/media/remote-drive/player-error', method: 'POST', body: '{}',
  });
  expect(attempts, 'stream lỗi được tải ban đầu và retry đúng một lần').toBe(2);
});
