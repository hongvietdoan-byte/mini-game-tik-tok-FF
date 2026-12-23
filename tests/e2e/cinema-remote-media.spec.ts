import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { DEFAULT_CINEMA_FX, THEME_DEFAULT_TEXTS } from '@quiz/contracts';
import { getE2eTempDirectory } from './assets';

const driveVideoPath = `${getE2eTempDirectory()}\\c-0804-drive.mp4`;
let driveVideo = Buffer.alloc(0);

function stateFor(kind: 'LOCAL' | 'YOUTUBE' | 'DRIVE', mediaState: 'LOADING' | 'PLAYING' | 'PAUSED' | 'ENDED' = 'PLAYING', isLive = false) {
  const now = Date.now();
  return {
    appMode: 'CINEMA', modeEpoch: 1, revision: 1, modeSwitchDisabledReason: null, serverTimeMs: now,
    cinema: {
      revision: 1,
      media: {
        state: mediaState, mediaId: `remote-${kind.toLowerCase()}`, kind,
        remoteId: kind === 'YOUTUBE' ? 'e2e-video-id' : kind === 'DRIVE' ? 'e2e-drive-id' : null,
        isLive: kind === 'YOUTUBE' && isLive,
        positionMs: 2_000, durationMs: isLive || mediaState === 'LOADING' ? null : 10_000,
        paused: mediaState !== 'PLAYING', startsAtServerMs: mediaState === 'PLAYING' ? now - 1_000 : null, error: null,
      },
      loop: false,
      background: { mediaId: null }, poll: { state: 'IDLE' },
      audience: { variant: 'A', slots: [] }, likeRules: { audienceThreshold: 100 },
      mc: { visible: false, mode: 'AUTO', text: null, pose: 'IDLE', cueId: null, autoHideAfterMs: 4_000 },
      lighting: mediaState === 'PLAYING' ? 'PLAYING' : 'WAITING',
      fx: { ...DEFAULT_CINEMA_FX, lightsMode: 'MANUAL', manualLightsOn: false, videoSpillEnabled: true },
      audio: { seq: 0, command: null, playback: null },
    },
  };
}

async function installRoutes(page: Page, kind: 'LOCAL' | 'YOUTUBE' | 'DRIVE', mediaState: 'LOADING' | 'PLAYING' = 'PLAYING', youtubeError = false, youtubeClockAdvances = false, loopStartsAt?: { current: number }, mediaStateOverride?: { current: 'PLAYING' | 'PAUSED' | 'ENDED' }, isLive = false) {
  await page.route('https://**/*', async (route) => {
    if (route.request().url().startsWith('https://www.youtube.com/iframe_api')) {
      return route.fulfill({ status: 200, contentType: 'text/javascript', body: `
        window.__cinemaYoutubeCalls = [];
        window.__cinemaYoutubeSpeed = 1;
        window.__cinemaYoutubeFreeze = false;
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
            current: ${isLive ? 295 : youtubeClockAdvances ? 3 : 0},
            currentAt: Date.now(),
            duration: ${isLive ? '300' : '12'},
            getCurrentTime() { return this.current + ${youtubeClockAdvances || isLive ? '(window.__cinemaYoutubeFreeze ? 0 : (Date.now() - this.currentAt) / 1000 * window.__cinemaYoutubeSpeed)' : '0'}; },
            getDuration() { window.__cinemaYoutubeCalls.push(['duration']); return this.duration; },
            seekTo(seconds, allowSeekAhead) { this.current = seconds; this.currentAt = Date.now(); window.__cinemaYoutubeCalls.push(['seek', seconds, allowSeekAhead]); },
            loadVideoById(_id, seconds) {
              if (typeof seconds === 'number') this.current = seconds;
              this.currentAt = Date.now();
              this.duration = this.current + 3600;
              window.__cinemaYoutubeCalls.push(['load', _id, seconds]);
              setTimeout(() => options.events.onStateChange({ data: 1, target: player }), 0);
            },
            playVideo() { window.__cinemaYoutubeCalls.push(['play']); setTimeout(() => options.events.onStateChange({ data: 1, target: player }), 0); },
            unloadModule(moduleName) { window.__cinemaYoutubeCalls.push(['unloadModule', moduleName]); },
            pauseVideo() { window.__cinemaYoutubeCalls.push(['pause']); }, destroy() {},
          };
          window.__cinemaYoutubePlayer = player;
          window.__cinemaYoutubeEvents = options.events;
          window.__cinemaYoutubeEmitError = (code) => options.events.onError({ data: code, target: player });
          window.__cinemaYoutubeEmitState = (code) => options.events.onStateChange({ data: code, target: player });
          window.__cinemaYoutubeSetClock = (speed, freeze) => {
            const current = player.getCurrentTime();
            player.current = current;
            player.currentAt = Date.now();
            window.__cinemaYoutubeSpeed = speed;
            window.__cinemaYoutubeFreeze = freeze;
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
  const statePolls = { count: 0 };
  let previousMediaState: string | null = null;
  await page.route('**/api/cinema/state*', (route) => {
    statePolls.count += 1;
    const currentMediaState = mediaStateOverride?.current ?? mediaState;
    const state = stateFor(kind, currentMediaState, isLive);
    if (loopStartsAt) {
      state.cinema.loop = true;
      state.cinema.media.positionMs = 0;
      state.cinema.media.startsAtServerMs = loopStartsAt.current;
    }
    if (currentMediaState === 'PLAYING') {
      if (previousMediaState === 'PAUSED') startsAtServerMs = Date.now();
      startsAtServerMs ??= state.cinema.media.startsAtServerMs;
      if (!loopStartsAt) state.cinema.media.startsAtServerMs = startsAtServerMs;
    }
    previousMediaState = currentMediaState;
    return route.fulfill({ json: state });
  });
  await page.route('**/api/theme*', (route) => route.fulfill({ json: {
    id: 'default', name: 'Giao diện mặc định', version: 1, tokens: {}, fonts: [], assets: {}, texts: THEME_DEFAULT_TEXTS,
    cinemaTokens: {}, cinemaAssets: {}, cinemaSprites: [],
  } }));
  return statePolls;
}

async function capturePlayerReports(page: Page) {
  const reports: Array<{ url: string; method: string; body: string }> = [];
  await page.route('**/api/cinema/media/**', async (route) => {
    reports.push({ url: new URL(route.request().url()).pathname, method: route.request().method(), body: route.request().postData() ?? '' });
    await route.fulfill({ json: { ok: true } });
  });
  return reports;
}

async function waitForYoutubeMock(page: Page) {
  await expect.poll(() => page.evaluate(() => typeof (window as unknown as { __cinemaYoutubeCalls?: unknown[] }).__cinemaYoutubeCalls !== 'undefined')).toBe(true);
  await page.clock.runFor(0);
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

test('YouTube suppresses captions when PLAYING', async ({ page }) => {
  await installRoutes(page, 'YOUTUBE');
  await page.goto('/?mock=lobby&cinema=1&phase=PLAYING');
  await waitForYoutubeMock(page);

  const unloadCalls = () => page.evaluate(() => (window as unknown as { __cinemaYoutubeCalls: unknown[][] })
    .__cinemaYoutubeCalls.filter((call) => call[0] === 'unloadModule'));
  const beforePlaying = (await unloadCalls()).length;
  await page.evaluate(() => (window as unknown as { __cinemaYoutubeEmitState: (code: number) => void }).__cinemaYoutubeEmitState(1));
  const immediateCount = (await unloadCalls()).length;
  expect(immediateCount).toBeGreaterThan(beforePlaying);
  expect(await unloadCalls()).toContainEqual(['unloadModule', 'captions']);
});

test('YouTube player failures are reported to the media route without loading remote scripts from the network', async ({ page }) => {
  const reports = await capturePlayerReports(page);
  await installRoutes(page, 'YOUTUBE', 'PLAYING', true);
  await page.goto('/?mock=lobby&cinema=1&phase=PLAYING');

  await expect.poll(() => reports.some((item) => item.url.endsWith('/player-error'))).toBe(true);
  expect(reports.find((item) => item.url.endsWith('/player-error'))).toMatchObject({
    url: '/api/cinema/media/remote-youtube/player-error', method: 'POST', body: JSON.stringify({ attemptCount: 1 }),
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

test('live YouTube reports ready without duration and runs for five virtual minutes without sync seeks', async ({ page }) => {
  const reports = await capturePlayerReports(page);
  await page.clock.install({ time: new Date('2026-12-23T00:00:00Z') });
  await installRoutes(page, 'YOUTUBE', 'PLAYING', false, false, undefined, undefined, true);
  await page.goto('/?mock=lobby&cinema=1&phase=PLAYING');
  await waitForYoutubeMock(page);
  await expect.poll(() => reports.some((item) => item.url.endsWith('/ready'))).toBe(true);
  await page.clock.runFor(300_000);

  expect(reports.find((item) => item.url.endsWith('/ready'))).toMatchObject({
    url: '/api/cinema/media/remote-youtube/ready', method: 'POST', body: JSON.stringify({ durationMs: null }),
  });
  const calls = await page.evaluate(() => (window as unknown as { __cinemaYoutubeCalls: unknown[][] }).__cinemaYoutubeCalls);
  expect(calls).toContainEqual(['play']);
  expect(calls.filter((call) => call[0] === 'seek')).toEqual([]);
  expect(calls.filter((call) => call[0] === 'duration')).toEqual([]);
});

test('live YouTube catches up after 25 seconds of drift using elapsed player time, not getDuration', async ({ page }) => {
  const reports = await capturePlayerReports(page);
  await page.clock.install({ time: new Date('2026-12-23T00:00:00Z') });
  await installRoutes(page, 'YOUTUBE', 'PLAYING', false, false, undefined, undefined, true);
  await page.goto('/?mock=lobby&cinema=1&phase=PLAYING');
  await waitForYoutubeMock(page);
  await page.clock.runFor(16_000);
  await page.evaluate(() => (window as unknown as { __cinemaYoutubeSetClock: (speed: number, freeze: boolean) => void }).__cinemaYoutubeSetClock(0.5, false));
  await page.clock.runFor(50_000);

  const calls = await page.evaluate(() => (window as unknown as { __cinemaYoutubeCalls: unknown[][] }).__cinemaYoutubeCalls);
  expect(calls.filter((call) => call[0] === 'seek')).toEqual([['seek', 1e9, true]]);
  expect(calls.filter((call) => call[0] === 'duration')).toEqual([]);
  expect(reports.some((item) => item.url.endsWith('/player-retry'))).toBe(false);
});

test('live YouTube retries errors after 2, 5, and 10 seconds, then resumes without a fatal report', async ({ page }) => {
  const reports = await capturePlayerReports(page);
  await page.clock.install({ time: new Date('2026-12-23T00:00:00Z') });
  await installRoutes(page, 'YOUTUBE', 'PLAYING', false, false, undefined, undefined, true);
  await page.goto('/?mock=lobby&cinema=1&phase=PLAYING');
  await waitForYoutubeMock(page);
  await page.clock.runFor(1_000);
  const emitError = () => page.evaluate(() => (window as unknown as { __cinemaYoutubeEmitError: (code: number) => void }).__cinemaYoutubeEmitError(5));

  await emitError();
  await page.clock.runFor(2_000);
  await emitError();
  await page.clock.runFor(5_000);
  await emitError();
  await page.clock.runFor(10_000);
  await page.clock.runFor(1);
  await expect.poll(() => reports.filter((item) => item.url.endsWith('/player-retry')).length).toBe(6);

  const calls = await page.evaluate(() => (window as unknown as { __cinemaYoutubeCalls: unknown[][] }).__cinemaYoutubeCalls);
  expect(calls.filter((call) => call[0] === 'load')).toEqual([
    ['load', 'e2e-video-id', undefined],
    ['load', 'e2e-video-id', undefined],
    ['load', 'e2e-video-id', undefined],
  ]);
  expect(calls.filter((call) => call[0] === 'seek')).toEqual([
    ['seek', 1e9, true], ['seek', 1e9, true], ['seek', 1e9, true],
  ]);
  expect(calls.filter((call) => call[0] === 'duration')).toEqual([]);
  expect(reports.filter((item) => item.url.endsWith('/player-retry'))).toHaveLength(6);
  expect(reports.some((item) => item.url.endsWith('/player-error'))).toBe(false);
  await expect(page.getByTestId('cinema-screen-waiting')).toBeVisible();
});

test('live YouTube freeze reconnects without an offset and pause/resume jumps to the edge', async ({ page }) => {
  const reports = await capturePlayerReports(page);
  const mediaState = { current: 'PLAYING' as 'PLAYING' | 'PAUSED' | 'ENDED' };
  await page.clock.install({ time: new Date('2026-12-23T00:00:00Z') });
  const statePolls = await installRoutes(page, 'YOUTUBE', 'PLAYING', false, false, undefined, mediaState, true);
  await page.goto('/?mock=lobby&cinema=1&phase=PLAYING');
  await waitForYoutubeMock(page);
  await page.clock.runFor(1_000);
  await page.evaluate(() => (window as unknown as { __cinemaYoutubeSetClock: (speed: number, freeze: boolean) => void }).__cinemaYoutubeSetClock(0, true));
  await page.clock.runFor(8_500);
  await expect(page.getByTestId('cinema-screen-waiting')).toBeVisible();
  await page.clock.runFor(2_000);
  const callsAfterFreeze = await page.evaluate(() => (window as unknown as { __cinemaYoutubeCalls: unknown[][] }).__cinemaYoutubeCalls);
  expect(callsAfterFreeze.filter((call) => call[0] === 'load')).toEqual([['load', 'e2e-video-id', undefined]]);
  expect(callsAfterFreeze.filter((call) => call[0] === 'seek')).toEqual([['seek', 1e9, true]]);

  const beforePausePoll = statePolls.count;
  mediaState.current = 'PAUSED';
  await page.clock.runFor(1_200);
  await expect.poll(() => statePolls.count).toBeGreaterThan(beforePausePoll);
  await expect(page.getByTestId('cinema-stage')).toHaveAttribute('data-media-state', 'PAUSED');
  const beforeResumePoll = statePolls.count;
  mediaState.current = 'PLAYING';
  await page.clock.runFor(2_200);
  await expect.poll(() => statePolls.count).toBeGreaterThan(beforeResumePoll);
  await expect(page.getByTestId('cinema-stage')).toHaveAttribute('data-media-state', 'PLAYING');
  await page.clock.runFor(500);
  const callsAfterResume = await page.evaluate(() => (window as unknown as { __cinemaYoutubeCalls: unknown[][] }).__cinemaYoutubeCalls);
  const seekCallsAfterResume = callsAfterResume.filter((call) => call[0] === 'seek');
  expect(seekCallsAfterResume).toHaveLength(2);
  expect(seekCallsAfterResume[seekCallsAfterResume.length - 1]).toEqual(['seek', 1e9, true]);
  expect(callsAfterResume.filter((call) => call[0] === 'duration')).toEqual([]);

});

test('live YouTube reconnects on the first ENDED and reports only a second ENDED within 30 seconds', async ({ page }) => {
  const reports = await capturePlayerReports(page);
  await page.clock.install({ time: new Date('2026-12-23T00:00:00Z') });
  await installRoutes(page, 'YOUTUBE', 'PLAYING', false, false, undefined, undefined, true);
  await page.goto('/?mock=lobby&cinema=1&phase=PLAYING');
  await waitForYoutubeMock(page);
  await page.clock.runFor(1_000);

  const emitEnded = () => page.evaluate(() => (window as unknown as { __cinemaYoutubeEmitState: (code: number) => void }).__cinemaYoutubeEmitState(0));
  await emitEnded();
  await page.clock.runFor(1);
  await expect.poll(() => reports.filter((item) => item.url.endsWith('/player-retry')).length).toBe(1);
  let calls = await page.evaluate(() => (window as unknown as { __cinemaYoutubeCalls: unknown[][] }).__cinemaYoutubeCalls);
  expect(calls.filter((call) => call[0] === 'load')).toEqual([['load', 'e2e-video-id', undefined]]);
  expect(calls.filter((call) => call[0] === 'seek')).toEqual([['seek', 1e9, true]]);
  expect(reports.some((item) => item.url.endsWith('/ended'))).toBe(false);

  await emitEnded();
  await expect.poll(() => reports.some((item) => item.url.endsWith('/ended'))).toBe(true);
  calls = await page.evaluate(() => (window as unknown as { __cinemaYoutubeCalls: unknown[][] }).__cinemaYoutubeCalls);
  expect(calls.filter((call) => call[0] === 'load')).toHaveLength(1);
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

test('loop overlay resets LOCAL three times and fake YouTube/Drive twice without showing the waiting screen', async ({ page }) => {
  for (const { kind, restarts } of [
    { kind: 'LOCAL' as const, restarts: 3 },
    { kind: 'YOUTUBE' as const, restarts: 2 },
    { kind: 'DRIVE' as const, restarts: 2 },
  ]) {
    await page.unrouteAll();
    const loopStartsAt = { current: Date.now() - 2_000 };
    const statePolls = await installRoutes(page, kind, 'PLAYING', false, kind === 'YOUTUBE', loopStartsAt);
    if (kind !== 'YOUTUBE') {
      const url = kind === 'LOCAL' ? '**/cinema/media/remote-local' : '**/cinema/stream/remote-drive';
      await page.route(url, async (route) => route.fulfill({
        status: 200, contentType: 'video/mp4', headers: { 'Accept-Ranges': 'bytes' }, body: driveVideo,
      }));
    }
    await page.goto('/?mock=lobby&cinema=1&phase=PLAYING');

    const stage = page.getByTestId('cinema-stage');
    await expect(stage).toHaveAttribute('data-media-state', 'PLAYING');
    await expect(page.getByTestId('cinema-screen-waiting').locator('img')).toHaveCount(0);
    const player = kind === 'YOUTUBE' ? page.getByTestId('cinema-youtube-player')
      : page.getByTestId(kind === 'DRIVE' ? 'cinema-drive-video' : 'cinema-screen-video');
    await expect(player).toBeVisible();
    if (kind === 'YOUTUBE') {
      await expect.poll(() => page.evaluate(() => {
        const youtube = window as unknown as {
          __cinemaYoutubeCalls?: unknown[][];
          __cinemaYoutubePlayer?: unknown;
        };
        return Array.isArray(youtube.__cinemaYoutubeCalls) && youtube.__cinemaYoutubePlayer !== undefined;
      })).toBe(true);
    }

    for (let cycle = 0; cycle < restarts; cycle += 1) {
      if (kind === 'YOUTUBE') {
        const previousZeroSeeks = await page.evaluate(() => {
          const calls = (window as unknown as { __cinemaYoutubeCalls: unknown[][] }).__cinemaYoutubeCalls;
          return calls.filter((call) => call[0] === 'seek' && Number(call[1]) < 0.5).length;
        });
        const previousPlays = await page.evaluate(() => {
          const calls = (window as unknown as { __cinemaYoutubeCalls: unknown[][] }).__cinemaYoutubeCalls;
          return calls.filter((call) => call[0] === 'play').length;
        });
        await page.evaluate(() => {
          const player = (window as unknown as { __cinemaYoutubePlayer: { current: number; currentAt: number } }).__cinemaYoutubePlayer;
          player.current = 9;
          player.currentAt = Date.now();
        });
        const previousPolls = statePolls.count;
        loopStartsAt.current = Date.now() + 1_000;
        await expect.poll(() => statePolls.count, { timeout: 5_000 }).toBeGreaterThan(previousPolls);
        await expect.poll(() => page.evaluate(() => {
          const calls = (window as unknown as { __cinemaYoutubeCalls: unknown[][] }).__cinemaYoutubeCalls;
          return calls.filter((call) => call[0] === 'seek' && Number(call[1]) < 0.5).length;
        }), { timeout: 5_000 }).toBeGreaterThan(previousZeroSeeks);
        await expect.poll(() => page.evaluate(() => {
          const calls = (window as unknown as { __cinemaYoutubeCalls: unknown[][] }).__cinemaYoutubeCalls;
          return calls.filter((call) => call[0] === 'play').length;
        }), { timeout: 5_000 }).toBeGreaterThan(previousPlays);
      } else {
        const video = player;
        await expect.poll(() => video.evaluate((element: HTMLVideoElement) => element.currentTime)).toBeGreaterThan(0.75);
        const previousPolls = statePolls.count;
        loopStartsAt.current = Date.now() + 1_000;
        await expect.poll(() => statePolls.count, { timeout: 5_000 }).toBeGreaterThan(previousPolls);
        await expect.poll(() => video.evaluate((element: HTMLVideoElement) => element.currentTime), { timeout: 5_000 }).toBeLessThan(0.5);
      }
      await expect(stage).toHaveAttribute('data-media-state', 'PLAYING');
      await expect(page.getByTestId('cinema-screen-waiting').locator('img')).toHaveCount(0);
    }
  }
});

test('loop disabled keeps the ended state after a local clip finishes', async ({ page }) => {
  const mediaState = { current: 'PLAYING' as 'PLAYING' | 'ENDED' };
  await installRoutes(page, 'LOCAL', 'PLAYING', false, false, undefined, mediaState);
  await page.route('**/cinema/media/remote-local', (route) => route.fulfill({
    status: 200, contentType: 'video/mp4', headers: { 'Accept-Ranges': 'bytes' }, body: driveVideo,
  }));
  await page.goto('/?mock=lobby&cinema=1&phase=PLAYING');

  const stage = page.getByTestId('cinema-stage');
  const video = page.getByTestId('cinema-screen-video');
  await expect(stage).toHaveAttribute('data-media-state', 'PLAYING');
  await expect(video).toBeVisible();
  await expect(page.getByTestId('cinema-screen-waiting').locator('img')).toHaveCount(0);
  mediaState.current = 'ENDED';
  await expect(stage).toHaveAttribute('data-media-state', 'ENDED');
  await expect(page.getByTestId('cinema-screen-ended')).toBeVisible();
});
