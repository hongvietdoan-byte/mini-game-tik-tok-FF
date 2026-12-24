import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { DEFAULT_CINEMA_FX, THEME_DEFAULT_TEXTS } from '@quiz/contracts';
import { getE2eTempDirectory } from './assets';

const driveVideoPath = `${getE2eTempDirectory()}\\c-0804-drive.mp4`;
let driveVideo = Buffer.alloc(0);

function stateFor(
  kind: 'LOCAL' | 'YOUTUBE' | 'DRIVE',
  mediaState: 'LOADING' | 'PLAYING' | 'ENDED' = 'PLAYING',
  poll?: { state: 'IDLE' | 'OPEN'; display: 'FULL' | 'COMPACT'; closesAtMs: number },
) {
  const now = Date.now();
  return {
    appMode: 'CINEMA', modeEpoch: 1, revision: 1, modeSwitchDisabledReason: null, serverTimeMs: now,
    cinema: {
      revision: 1,
      media: {
        state: mediaState, mediaId: `remote-${kind.toLowerCase()}`, kind,
        remoteId: kind === 'YOUTUBE' ? 'e2e-video-id' : kind === 'DRIVE' ? 'e2e-drive-id' : null,
        positionMs: 2_000, durationMs: mediaState === 'LOADING' ? null : 10_000,
        paused: mediaState !== 'PLAYING', startsAtServerMs: mediaState === 'PLAYING' ? now - 1_000 : null, error: null,
      },
      loop: false,
      background: { mediaId: null }, poll: poll?.state === 'OPEN' ? {
        state: 'OPEN', questionId: 'c1072-hidden-video-poll', title: 'Bình chọn đang mở', subtitle: null,
        options: [{ index: 0, label: 'A' }, { index: 1, label: 'B' }],
        openedAtMs: now - 1_000, closesAtMs: poll.closesAtMs, display: poll.display,
        tally: { options: [{ index: 0, votes: 0, percent: 0 }, { index: 1, votes: 0, percent: 0 }], validVotes: 0, otherCount: 0, otherPercent: 0 },
      } : { state: 'IDLE' },
      audience: { variant: 'A', slots: [] }, likeRules: { audienceThreshold: 100 },
      mc: { visible: false, mode: 'AUTO', text: null, pose: 'IDLE', cueId: null, autoHideAfterMs: 4_000 },
      lighting: mediaState === 'PLAYING' ? 'PLAYING' : 'WAITING',
      fx: { ...DEFAULT_CINEMA_FX, lightsMode: 'MANUAL', manualLightsOn: false, videoSpillEnabled: true },
      audio: { seq: 0, command: null, playback: null },
    },
  };
}

async function installRoutes(
  page: Page,
  kind: 'LOCAL' | 'YOUTUBE' | 'DRIVE',
  mediaState: 'LOADING' | 'PLAYING' = 'PLAYING',
  youtubeError = false,
  youtubeClockAdvances = false,
  loopStartsAt?: { current: number },
  mediaStateOverride?: { current: 'PLAYING' | 'ENDED' },
  hiddenPoll?: { current: 'IDLE' | 'OPEN'; display: 'FULL' | 'COMPACT'; closesAtMs: number; startsAtServerMs: number },
) {
  await page.route('https://**/*', async (route) => {
    if (route.request().url().startsWith('https://www.youtube.com/iframe_api')) {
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
            current: ${youtubeClockAdvances ? 3 : 0}, playing: false,
            currentAt: Date.now(),
            getCurrentTime() { return this.current + (this.playing ? ${youtubeClockAdvances ? '(Date.now() - this.currentAt) / 1000' : '0'} : 0); }, getDuration() { return 12; },
            seekTo(seconds) { this.current = seconds; this.currentAt = Date.now(); window.__cinemaYoutubeCalls.push(['seek', seconds]); },
            loadVideoById(videoId, seconds) { this.current = seconds; this.currentAt = Date.now(); this.playing = true; window.__cinemaYoutubeCalls.push(['load', videoId, seconds]); },
            playVideo() { this.current = this.getCurrentTime(); this.currentAt = Date.now(); this.playing = true; window.__cinemaYoutubeCalls.push(['play']); },
            pauseVideo() { this.current = this.getCurrentTime(); this.currentAt = Date.now(); this.playing = false; window.__cinemaYoutubeCalls.push(['pause']); ${hiddenPoll ? 'options.events.onError({ target: player, data: 5 });' : ''} }, destroy() {},
          };
          window.__cinemaYoutubePlayer = player;
          window.__cinemaYoutubeEmitError = code => options.events.onError({ target: player, data: code });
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
  await page.route('**/api/cinema/state*', (route) => {
    statePolls.count += 1;
    const currentMediaState = mediaStateOverride?.current ?? mediaState;
    const state = stateFor(kind, currentMediaState, hiddenPoll ? {
      state: hiddenPoll.current, display: hiddenPoll.display, closesAtMs: hiddenPoll.closesAtMs,
    } : undefined);
    if (loopStartsAt) {
      state.cinema.loop = true;
      state.cinema.media.positionMs = 0;
      state.cinema.media.startsAtServerMs = loopStartsAt.current;
    }
    if (currentMediaState === 'PLAYING') {
      startsAtServerMs ??= hiddenPoll?.startsAtServerMs ?? state.cinema.media.startsAtServerMs;
      if (!loopStartsAt) state.cinema.media.startsAtServerMs = startsAtServerMs;
    }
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

test.beforeAll(() => {
  mkdirSync(getE2eTempDirectory(), { recursive: true });
  execFileSync('ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=size=320x180:rate=24:duration=20',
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

test('C-1072 pauses hidden LOCAL, fake YouTube, and Drive during a FULL poll, then reveals at server time', async ({ page }) => {
  test.setTimeout(60_000);
  for (const kind of ['LOCAL', 'YOUTUBE', 'DRIVE'] as const) {
    await page.unrouteAll();
    const reports = await capturePlayerReports(page);
    const poll: { current: 'IDLE' | 'OPEN'; display: 'FULL' | 'COMPACT'; closesAtMs: number; startsAtServerMs: number } = {
      current: 'OPEN', display: 'FULL', closesAtMs: Date.now() + 60_000, startsAtServerMs: Date.now() - 1_000,
    };
    const mediaState: { current: 'PLAYING' | 'ENDED' } = { current: 'PLAYING' };
    const statePolls = await installRoutes(page, kind, 'PLAYING', false, kind === 'YOUTUBE', undefined, mediaState, poll);
    if (kind !== 'YOUTUBE') {
      const path = kind === 'LOCAL' ? '**/cinema/media/remote-local' : '**/cinema/stream/remote-drive';
      await page.route(path, (route) => route.fulfill({
        status: 200, contentType: 'video/mp4', headers: { 'Accept-Ranges': 'bytes' }, body: driveVideo,
      }));
    }
    await page.goto('/?mock=lobby&cinema=1');
    const stage = page.getByTestId('cinema-stage');
    await expect(stage).toHaveAttribute('data-media-state', 'PLAYING');
    await expect(page.getByTestId('cinema-poll-card')).toBeVisible();
    const player = kind === 'YOUTUBE' ? page.getByTestId('cinema-youtube-player')
      : page.getByTestId(kind === 'DRIVE' ? 'cinema-drive-video' : 'cinema-screen-video');
    await expect(player).toHaveCount(1);
    let hiddenFrameCount = 0;
    let hiddenFrameCountAfterWait: number | null = null;
    let hiddenPositionDeltaMs: number | null = null;
    let revealedFrameCount: number | null = null;
    let revealedPositionMs = 0;

    if (kind === 'YOUTUBE') {
      await expect.poll(() => page.evaluate(() => (window as unknown as { __cinemaYoutubeCalls: unknown[][] }).__cinemaYoutubeCalls.some((call) => call[0] === 'pause'))).toBe(true);
      const currentWhileHidden = await page.evaluate(() => (window as unknown as { __cinemaYoutubePlayer: { getCurrentTime: () => number } }).__cinemaYoutubePlayer.getCurrentTime());
      await page.waitForTimeout(3_000);
      const hiddenState = await page.evaluate(() => {
        const youtube = window as unknown as { __cinemaYoutubeCalls: unknown[][]; __cinemaYoutubePlayer: { getCurrentTime: () => number } };
        return { current: youtube.__cinemaYoutubePlayer.getCurrentTime(), plays: youtube.__cinemaYoutubeCalls.filter((call) => call[0] === 'play').length };
      });
      expect(hiddenState.current).toBeCloseTo(currentWhileHidden, 2);
      hiddenPositionDeltaMs = (hiddenState.current - currentWhileHidden) * 1_000;
      expect(hiddenState.plays).toBe(0);
      expect(reports.some((item) => item.url.endsWith('/player-error'))).toBe(false);
      expect(await page.evaluate(() => (window as unknown as { __cinemaYoutubeCalls: unknown[][] }).__cinemaYoutubeCalls.some((call) => call[0] === 'load'))).toBe(false);
    } else {
      await expect.poll(() => player.evaluate((node: HTMLVideoElement) => node.paused)).toBe(true);
      await page.waitForTimeout(250);
      hiddenFrameCount = await player.evaluate((node: HTMLVideoElement) => node.getVideoPlaybackQuality().totalVideoFrames);
      await page.waitForTimeout(3_000);
      hiddenFrameCountAfterWait = await player.evaluate((node: HTMLVideoElement) => node.getVideoPlaybackQuality().totalVideoFrames);
      expect(hiddenFrameCountAfterWait).toBe(hiddenFrameCount);
    }

    const pollsBeforeCompact = statePolls.count;
    const firstRevealedFrame = kind === 'YOUTUBE' ? null : player.evaluate((node) => new Promise<number>((resolve) => {
      const video = node as HTMLVideoElement;
      let visibleAt: number | null = null;
      const watch = () => {
        if (visibleAt === null && getComputedStyle(video).visibility === 'visible') {
          visibleAt = performance.now();
          video.requestVideoFrameCallback(() => resolve(performance.now() - visibleAt!));
          return;
        }
        requestAnimationFrame(watch);
      };
      watch();
    }));
    poll.display = 'COMPACT';
    await expect.poll(() => statePolls.count).toBeGreaterThan(pollsBeforeCompact);
    await expect(player).toBeVisible();
    if (firstRevealedFrame) expect(await firstRevealedFrame).toBeLessThanOrEqual(300);
    const expectedPositionMs = () => Math.min(10_000, 2_000 + Date.now() - poll.startsAtServerMs);
    if (kind === 'YOUTUBE') {
      await expect.poll(() => page.evaluate(() => {
        const calls = (window as unknown as { __cinemaYoutubeCalls: unknown[][] }).__cinemaYoutubeCalls;
        return calls.filter((call) => call[0] === 'seek').length === 1 && calls.filter((call) => call[0] === 'play').length === 1;
      })).toBe(true);
      await expect.poll(() => page.evaluate(() => (window as unknown as { __cinemaYoutubePlayer: { getCurrentTime: () => number } }).__cinemaYoutubePlayer.getCurrentTime() * 1_000)
        .then((currentMs) => Math.abs(currentMs - expectedPositionMs()) <= 1_000)).toBe(true);
      revealedPositionMs = await page.evaluate(() => (window as unknown as { __cinemaYoutubePlayer: { getCurrentTime: () => number } }).__cinemaYoutubePlayer.getCurrentTime() * 1_000);
    } else {
      await expect.poll(() => player.evaluate((node: HTMLVideoElement) => !node.paused && node.currentTime > 0)).toBe(true);
      await expect.poll(() => player.evaluate((node: HTMLVideoElement) => node.getVideoPlaybackQuality().totalVideoFrames)).toBeGreaterThan(hiddenFrameCount);
      await expect.poll(() => player.evaluate((node: HTMLVideoElement) => node.currentTime * 1_000)
        .then((currentMs) => Math.abs(currentMs - expectedPositionMs()) <= 1_000)).toBe(true);
      revealedPositionMs = await player.evaluate((node: HTMLVideoElement) => node.currentTime * 1_000);
      revealedFrameCount = await player.evaluate((node: HTMLVideoElement) => node.getVideoPlaybackQuality().totalVideoFrames);
    }
    const expectedRevealPositionMs = expectedPositionMs();
    const revealDriftMs = revealedPositionMs - expectedRevealPositionMs;
    expect(Math.abs(revealDriftMs)).toBeLessThanOrEqual(1_000);
    console.info(`[C-1072] ${JSON.stringify({
      kind,
      hiddenDecodedFramesStart: kind === 'YOUTUBE' ? null : hiddenFrameCount,
      hiddenDecodedFramesAfter3s: hiddenFrameCountAfterWait,
      hiddenDecodedFramesDelta: hiddenFrameCountAfterWait === null ? null : hiddenFrameCountAfterWait - hiddenFrameCount,
      hiddenPositionDeltaMs,
      revealedDecodedFrames: revealedFrameCount,
      revealDriftMs: Math.round(revealDriftMs),
    })}`);

    const pollsBeforeFull = statePolls.count;
    poll.display = 'FULL';
    await expect.poll(() => statePolls.count).toBeGreaterThan(pollsBeforeFull);
    if (kind === 'YOUTUBE') {
      await expect.poll(() => page.evaluate(() => (window as unknown as { __cinemaYoutubeCalls: unknown[][] }).__cinemaYoutubeCalls.filter((call) => call[0] === 'pause').length)).toBeGreaterThan(1);
    } else {
      await expect.poll(() => player.evaluate((node: HTMLVideoElement) => node.paused)).toBe(true);
    }
    const pollsBeforeEnd = statePolls.count;
    mediaState.current = 'ENDED';
    await expect.poll(() => statePolls.count).toBeGreaterThan(pollsBeforeEnd);
    await expect(stage).toHaveAttribute('data-media-state', 'ENDED');
    await expect(page.getByTestId('cinema-poll-card')).toBeVisible();
  }
});

test('C-1077 defers a hidden Drive error until reveal and consumes exactly one retry', async ({ page }) => {
  const reports = await capturePlayerReports(page);
  const poll = { current: 'OPEN' as const, display: 'FULL' as 'FULL' | 'COMPACT', closesAtMs: Date.now() + 60_000, startsAtServerMs: Date.now() - 1_000 };
  const statePolls = await installRoutes(page, 'DRIVE', 'PLAYING', false, false, undefined, undefined, poll);
  let attempts = 0;
  await page.route('**/cinema/stream/*', (route) => {
    attempts += 1;
    return route.fulfill({ status: 200, contentType: 'video/mp4', headers: { 'Accept-Ranges': 'bytes' }, body: driveVideo });
  });
  await page.goto('/?mock=lobby&cinema=1');
  const video = page.getByTestId('cinema-drive-video');
  await expect(video).toHaveCount(1);
  await expect.poll(() => attempts).toBe(1);
  await expect.poll(() => video.evaluate((element: HTMLVideoElement) => element.paused)).toBe(true);
  await video.evaluate((element: HTMLVideoElement) => element.dispatchEvent(new Event('error')));
  await page.waitForTimeout(1_200);
  expect(attempts, 'hidden failure must not spend a retry before reveal').toBe(1);
  expect(reports.some((item) => item.url.endsWith('/player-error'))).toBe(false);

  const beforeReveal = statePolls.count;
  poll.display = 'COMPACT';
  await expect.poll(() => statePolls.count).toBeGreaterThan(beforeReveal);
  await expect.poll(() => attempts).toBe(2);
  await expect.poll(() => video.evaluate((element: HTMLVideoElement) => !element.paused && element.getVideoPlaybackQuality().totalVideoFrames > 0)).toBe(true);
  expect(attempts, 'reveal consumes one retry only').toBe(2);
  expect(reports.some((item) => item.url.endsWith('/player-error'))).toBe(false);
});

test('C-1077 retries hidden YouTube code 5 at the server position after reveal', async ({ page }) => {
  const reports = await capturePlayerReports(page);
  const poll = { current: 'OPEN' as const, display: 'FULL' as 'FULL' | 'COMPACT', closesAtMs: Date.now() + 60_000, startsAtServerMs: Date.now() - 1_000 };
  const statePolls = await installRoutes(page, 'YOUTUBE', 'PLAYING', false, false, undefined, undefined, poll);
  await page.goto('/?mock=lobby&cinema=1');
  await expect.poll(() => page.evaluate(() => (window as unknown as { __cinemaYoutubeCalls?: unknown[][] }).__cinemaYoutubeCalls?.some((call) => call[0] === 'pause') ?? false)).toBe(true);
  await page.evaluate(() => (window as unknown as { __cinemaYoutubeEmitError: (code: number) => void }).__cinemaYoutubeEmitError(5));
  await page.waitForTimeout(1_200);
  expect(await page.evaluate(() => (window as unknown as { __cinemaYoutubeCalls: unknown[][] }).__cinemaYoutubeCalls.filter((call) => call[0] === 'load').length)).toBe(0);
  expect(reports.some((item) => item.url.endsWith('/player-error'))).toBe(false);

  const beforeReveal = statePolls.count;
  poll.display = 'COMPACT';
  await expect.poll(() => statePolls.count).toBeGreaterThan(beforeReveal);
  await expect.poll(() => page.evaluate(() => (window as unknown as { __cinemaYoutubeCalls: unknown[][] }).__cinemaYoutubeCalls.filter((call) => call[0] === 'load').length)).toBe(1);
  const load = await page.evaluate(() => (window as unknown as { __cinemaYoutubeCalls: unknown[][] }).__cinemaYoutubeCalls.find((call) => call[0] === 'load'));
  expect(load).toBeDefined();
  const expectedPositionMs = Math.min(10_000, 2_000 + Date.now() - poll.startsAtServerMs);
  expect(Math.abs(Number(load?.[2]) * 1_000 - expectedPositionMs)).toBeLessThanOrEqual(1_000);
  expect(reports.some((item) => item.url.endsWith('/player-error'))).toBe(false);
});

test('C-1077 reports a hidden YouTube code 150 only after reveal without retrying', async ({ page }) => {
  const reports = await capturePlayerReports(page);
  const poll = { current: 'OPEN' as const, display: 'FULL' as 'FULL' | 'COMPACT', closesAtMs: Date.now() + 60_000, startsAtServerMs: Date.now() - 1_000 };
  const statePolls = await installRoutes(page, 'YOUTUBE', 'PLAYING', false, false, undefined, undefined, poll);
  await page.goto('/?mock=lobby&cinema=1');
  await expect.poll(() => page.evaluate(() => (window as unknown as { __cinemaYoutubeCalls?: unknown[][] }).__cinemaYoutubeCalls?.some((call) => call[0] === 'pause') ?? false)).toBe(true);
  await page.evaluate(() => (window as unknown as { __cinemaYoutubeEmitError: (code: number) => void }).__cinemaYoutubeEmitError(150));
  await page.waitForTimeout(1_200);
  expect(reports.some((item) => item.url.endsWith('/player-error'))).toBe(false);

  const beforeReveal = statePolls.count;
  poll.display = 'COMPACT';
  await expect.poll(() => statePolls.count).toBeGreaterThan(beforeReveal);
  await expect.poll(() => reports.some((item) => item.url.endsWith('/player-error'))).toBe(true);
  expect(reports.find((item) => item.url.endsWith('/player-error'))?.body).toContain('"code":150');
  expect(await page.evaluate(() => (window as unknown as { __cinemaYoutubeCalls: unknown[][] }).__cinemaYoutubeCalls.some((call) => call[0] === 'load'))).toBe(false);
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
  test.setTimeout(30_000);
  const reports = await capturePlayerReports(page);
  await installRoutes(page, 'DRIVE', 'LOADING');
  let attempts = 0;
  await page.route('**/cinema/stream/*', (route) => {
    attempts += 1;
    return route.fulfill({ status: 404, body: 'not available' });
  });
  await page.goto('/?mock=lobby&cinema=1&phase=PLAYING');

  await expect.poll(() => attempts, { timeout: 20_000 }).toBe(4);
  await expect.poll(() => reports.some((item) => item.url.endsWith('/player-error')), { timeout: 5_000 }).toBe(true);
  expect(reports.find((item) => item.url.endsWith('/player-error'))).toMatchObject({
    url: '/api/cinema/media/remote-drive/player-error', method: 'POST', body: '{}',
  });
  expect(attempts, 'stream lỗi được tải ban đầu và retry đúng ba lần').toBe(4);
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
        loopStartsAt.current = Date.now() + 2_000;
        await expect.poll(() => statePolls.count, { timeout: 5_000 }).toBeGreaterThan(previousPolls);
        await expect.poll(() => video.evaluate((element: HTMLVideoElement) => element.currentTime), { timeout: 5_000 })
          .toBeLessThan(0.5);
        await expect.poll(() => video.evaluate((element: HTMLVideoElement) => !element.paused && element.currentTime > 0.1), { timeout: 5_000 })
          .toBe(true);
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
