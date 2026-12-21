import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { expect, test, type Page, type Route } from '@playwright/test';
import { createServer, type ViteDevServer } from '../../apps/dashboard/node_modules/vite/dist/node/index.js';
import { getE2eTempDirectory } from './assets';
import { getE2eServerUrl } from './server-config';

type Rect = [number, number, number, number];
const fixture = JSON.parse(readFileSync(resolve(process.cwd(), 'tests/e2e/fixtures/cinema-dash-16x9-layout.json'), 'utf8').replace(/^\uFEFF/u, '')) as {
  viewport: [number, number]; tolerancePx: number; rects: Record<string, Rect>;
};
const previewVideoPath = join(getE2eTempDirectory(), 'c-0819-preview.mp4');
const screenshotDirectory = resolve(process.env.CINEMA_REMOTE_OUTPUT_DIR?.trim() || 'E:/temp/c-0688');
const e2eServerUrl = getE2eServerUrl();
const tabs = ['MC', 'Video', 'Không khí', 'Khán giả', 'Hệ thống'] as const;
const tabIds: Record<(typeof tabs)[number], string> = { MC: 'mc', Video: 'video', 'Không khí': 'atmosphere', 'Khán giả': 'audience', 'Hệ thống': 'system' };
let dashboardUrl = '';
let dashboardServer: ViteDevServer | undefined;
let previewVideo = Buffer.alloc(0);

test.beforeAll(async ({}, workerInfo) => {
  mkdirSync(getE2eTempDirectory(), { recursive: true });
  execFileSync('ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=size=320x180:rate=24:duration=5',
    '-an', '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', previewVideoPath,
  ], { stdio: 'pipe' });
  previewVideo = readFileSync(previewVideoPath);
  const dashboardRoot = resolve(process.cwd(), 'apps/dashboard');
  const dashboardPort = 30_000 + (process.pid % 10_000) + workerInfo.workerIndex;
  dashboardServer = await createServer({ root: dashboardRoot, configFile: resolve(dashboardRoot, 'vite.config.ts'), server: {
    host: '127.0.0.1', port: dashboardPort, strictPort: true,
    proxy: {
      '/api': {
        target: e2eServerUrl,
        configure: (proxy) => proxy.on('proxyReq', (request) => request.setHeader('origin', 'http://127.0.0.1:5173')),
      },
      '/ws': { target: e2eServerUrl.replace('http:', 'ws:'), ws: true },
    },
  } });
  await dashboardServer.listen();
  const address = dashboardServer.httpServer?.address();
  if (!address || typeof address === 'string') throw new Error('Không lấy được cổng dashboard Cinema E2E.');
  dashboardUrl = `http://127.0.0.1:${address.port}`;
  mkdirSync(screenshotDirectory, { recursive: true });
});

test.afterAll(async () => {
  await dashboardServer?.close();
  rmSync(previewVideoPath, { force: true });
});

async function openScene(page: Page, scene: number, viewport: [number, number] = fixture.viewport) {
  await page.setViewportSize({ width: viewport[0], height: viewport[1] });
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('p3CinemaTestSetup')) {
      localStorage.clear();
      sessionStorage.clear();
      localStorage.setItem('quiz.setupDone', '1');
      sessionStorage.setItem('p3CinemaTestSetup', '1');
    }
    sessionStorage.setItem('quiz.adminToken', 'e2e-token');
  });
  await page.goto(`${dashboardUrl}/?mock=1&cinema=1&p3=${scene}`);
  await expect(page.getByTestId('cinema-dashboard')).toBeVisible();
  await expect(page.getByTestId('load-board')).toBeVisible();
}

async function rect(page: Page, selector: string): Promise<Rect> {
  return page.locator(selector).evaluate((element) => {
    const box = element.getBoundingClientRect();
    return [box.left, box.top, box.width, box.height].map(Math.round) as Rect;
  });
}

async function expectRect(page: Page, selector: string, expected: Rect) {
  const actual = await rect(page, selector);
  expect(actual, `${selector}: actual ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`).toHaveLength(4);
  for (let i = 0; i < 4; i += 1) expect(Math.abs(actual[i]! - expected[i]!), `${selector} axis ${i}: ${actual} vs ${expected}`).toBeLessThanOrEqual(fixture.tolerancePx);
}

async function expectNoPageScroll(page: Page, [width, height]: [number, number]) {
  const size = await page.evaluate(() => ({ width: document.documentElement.scrollWidth, height: document.documentElement.scrollHeight }));
  expect(size.width, `scrollWidth ${size.width} at ${width}×${height}`).toBeLessThanOrEqual(width);
  expect(size.height, `scrollHeight ${size.height} at ${width}×${height}`).toBeLessThanOrEqual(height);
}

async function expectNoObscuredInteractiveCenters(page: Page) {
  const failures = await page.evaluate(() => {
    const viewport = { width: window.innerWidth, height: window.innerHeight };
    return Array.from(document.querySelectorAll<HTMLElement>('button, input, select, textarea, [role="button"]')).flatMap((element) => {
      if (element.closest('[hidden]') || element.getAttribute('aria-hidden') === 'true' || element.classList.contains('sr-only')) return [];
      const style = getComputedStyle(element);
      if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) return [];
      const box = element.getBoundingClientRect();
      const x = box.left + box.width / 2;
      const y = box.top + box.height / 2;
      if (x < 0 || y < 0 || x >= viewport.width || y >= viewport.height) return [];
      const hit = document.elementFromPoint(x, y);
      return hit === element || (hit !== null && element.contains(hit)) ? [] : [`${element.outerHTML.slice(0, 160)} at ${Math.round(x)},${Math.round(y)} covered by ${hit?.outerHTML.slice(0, 160) ?? 'nothing'}`];
    });
  });
  expect(failures, failures.join('\n')).toEqual([]);
}

async function fulfillPreviewVideo(route: Route) {
  const range = route.request().headers().range;
  if (!range) return route.fulfill({ status: 200, contentType: 'video/mp4', headers: { 'Accept-Ranges': 'bytes' }, body: previewVideo });
  const match = /^bytes=(\d+)-(\d*)$/u.exec(range);
  if (!match) return route.fulfill({ status: 416, headers: { 'Content-Range': `bytes */${previewVideo.length}` } });
  const start = Number(match[1]);
  const end = match[2] ? Math.min(previewVideo.length - 1, Number(match[2])) : previewVideo.length - 1;
  return route.fulfill({
    status: 206,
    contentType: 'video/mp4',
    headers: { 'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${start}-${end}/${previewVideo.length}` },
    body: previewVideo.subarray(start, end + 1),
  });
}

async function assertGoldenBoxes(page: Page) {
  for (const [name, selector] of Object.entries({
    topbar: '.topbar', colLive: '[data-testid="cinema-col-live"]', controlCard: '[data-testid="cinema-playback-card"]',
    preview: '[data-testid="cinema-preview"]', controls: '.cinema-controls', seek: '.cinema-seek-row', loadBoard: '[data-testid="load-board"]',
    pollCard: '[data-testid="cinema-poll-panel"]', colTabs: '[data-testid="cinema-tab-column"]', tabBar: '[data-testid="cinema-tablist"]',
    tabPanel: '.cinema-tab-panel-wrap',
  })) await expectRect(page, selector, fixture.rects[name]!);
}

test('kiểm trước READY phát và tua cục bộ, không đổi vị trí phát server', async ({ page }) => {
  await page.route('**/cinema/media/p3-file-awards', fulfillPreviewVideo);
  const commands: string[] = [];
  page.on('request', (request) => {
    if (/\/api\/cinema\/commands(?:\?|$)/u.test(request.url()) && request.method() === 'POST') commands.push(request.url());
  });
  await openScene(page, 5);
  await page.getByRole('tab', { name: 'Video' }).click();
  const preview = page.getByTestId('cinema-preview');
  const video = preview.locator('video');
  await expect(video).toBeVisible();
  await expect(video).toHaveAttribute('controls', '');
  await expect.poll(() => video.evaluate((element: HTMLVideoElement) => element.readyState)).toBeGreaterThanOrEqual(1);
  expect(await video.evaluate((element: HTMLVideoElement) => element.muted)).toBe(true);
  await expect(page.getByRole('slider', { name: 'Vị trí video' })).toHaveValue('0');
  await video.evaluate(async (element: HTMLVideoElement) => {
    await element.play();
    element.currentTime = 2.5;
  });
  await expect.poll(() => video.evaluate((element: HTMLVideoElement) => element.currentTime)).toBeGreaterThan(2);
  await video.evaluate((element: HTMLVideoElement) => element.pause());
  await page.waitForTimeout(1_250);
  await expect.poll(() => video.evaluate((element: HTMLVideoElement) => element.currentTime)).toBeGreaterThan(2);
  await expect(page.getByRole('slider', { name: 'Vị trí video' })).toHaveValue('0');
  expect(commands).toEqual([]);
  await page.screenshot({ path: join(screenshotDirectory, 'c-0819-ready-preview.png'), fullPage: true, animations: 'disabled' });
});

test('C-0873 clock server tiếp tục khi giữ draft tua, thả tự đồng bộ và sống lại sau reload/clip kế', async ({ page }) => {
  test.setTimeout(50_000);
  await openScene(page, 2, [1920, 1080]);
  const slider = page.getByTestId('cinema-seek-slider');
  const clock = page.getByTestId('cinema-playback-clock');
  const seekTime = page.getByTestId('cinema-seek-time');
  await expect(slider).toBeEnabled();
  await expect(clock).toHaveText('0:12 / 3:12');
  await expect(seekTime).toBeEmpty();
  const initial = Number(await slider.inputValue());
  await expect.poll(async () => Number(await slider.inputValue()), { timeout: 5_000 }).toBeGreaterThan(initial + 2_000);
  await expect(clock).toContainText('0:1');
  await page.screenshot({ path: join(screenshotDirectory, 'c-0902-clock-running-after-load.png'), fullPage: true, animations: 'disabled' });
  await expect(page.getByRole('button', { name: 'Video kế tiếp' })).toBeEnabled();

  await page.reload();
  await expect(page.getByTestId('cinema-dashboard')).toBeVisible();
  await expect(clock).toHaveText('0:12 / 3:12');
  await expect.poll(async () => Number(await slider.inputValue()), { timeout: 5_000 }).toBeGreaterThan(12_000);
  await page.getByRole('button', { name: 'Video kế tiếp' }).click();
  await expect(clock).toHaveText('0:00 / 3:12');
  await expect(slider).toHaveValue('0');
  await page.screenshot({ path: join(screenshotDirectory, 'c-0902-clock-reset-next-clip.png'), fullPage: true, animations: 'disabled' });
  await page.getByRole('button', { name: 'Phát ngay' }).click();
  await expect(page.getByRole('button', { name: 'Tạm dừng', exact: true })).toBeEnabled();

  await page.screenshot({ path: join(screenshotDirectory, 'c-0873-dashboard-playing-middle.png'), fullPage: true, animations: 'disabled' });

  const pause = page.getByRole('button', { name: 'Tạm dừng', exact: true });
  await pause.click();
  await expect(pause).toBeDisabled();
  const pausedValue = await slider.inputValue();
  const pausedLabel = await clock.textContent();
  await page.waitForTimeout(1_250);
  await expect(slider).toHaveValue(pausedValue);
  await expect(clock).toHaveText(pausedLabel ?? '');

  await page.getByRole('button', { name: 'Phát ngay' }).click();
  await expect(pause).toBeEnabled();
  const box = await slider.boundingBox();
  expect(box).not.toBeNull();
  await page.mouse.move(box!.x + 12, box!.y + box!.height / 2);
  await page.mouse.down();
  await page.mouse.move(box!.x + box!.width * 0.72, box!.y + box!.height / 2);
  const draggedValue = await slider.inputValue();
  expect(Number(draggedValue)).toBeGreaterThan(100_000);
  await expect(seekTime).toContainText(/^Tua tới /u);
  const clockBeforeDrag = await clock.textContent();
  await page.waitForTimeout(8_000);
  await expect(clock).not.toHaveText(clockBeforeDrag ?? '');
  await expect(slider).toHaveValue(draggedValue);
  await page.mouse.up();
  await page.waitForTimeout(1_500);
  await expect.poll(async () => Number(await slider.inputValue())).toBeLessThan(Number(draggedValue));
  await expect(seekTime).toBeEmpty();

  await openScene(page, 4, [1920, 1080]);
  const scheduledSlider = page.getByTestId('cinema-seek-slider');
  await expect(page.getByTestId('cinema-playback-clock')).toHaveText('0:00 / 3:12');
  await expect(page.getByTestId('cinema-seek-time')).toBeEmpty();
  await page.waitForTimeout(1_250);
  await expect(scheduledSlider).toHaveValue('0');
  await expect(page.getByTestId('cinema-playback-clock')).toHaveText('0:00 / 3:12');
  await expect(page.getByRole('button', { name: 'Huỷ lịch' })).toBeEnabled();
});

test('PLAYING và lịch phát không tạo video/iframe kiểm trước hoặc luồng Drive', async ({ page }) => {
  const driveRequests: string[] = [];
  await page.route('**/cinema/stream/**', async (route) => {
    driveRequests.push(route.request().url());
    await route.abort();
  });
  for (const scene of [2, 4]) {
    await openScene(page, scene);
    if (scene === 4) {
      const softBlock = page.getByRole('dialog', { name: 'Phòng đang đông' });
      if (await softBlock.count()) await softBlock.getByRole('button', { name: 'Để sau' }).click();
    }
    await page.getByRole('tab', { name: 'Video' }).click();
    const preview = page.getByTestId('cinema-preview');
    await expect(preview).toContainText('ĐANG CHIẾU TRÊN LIVE · xem trực tiếp trên live');
    await expect(preview.locator('video, iframe')).toHaveCount(0);
    expect(driveRequests).toEqual([]);
    if (scene === 4) {
      await expect(page.getByTestId('cinema-playback-card').getByRole('button', { name: 'Huỷ lịch' })).toBeVisible();
      await page.screenshot({ path: join(screenshotDirectory, 'c-0819-live-scheduled.png'), fullPage: true, animations: 'disabled' });
    }
  }
});

test('Drive chỉ mở tối đa hai luồng qua READY, PLAYING và PAUSED', async ({ page }) => {
  const driveRequests: string[] = [];
  await page.route('**/cinema/stream/**', async (route) => {
    driveRequests.push(route.request().url());
    await fulfillPreviewVideo(route);
  });
  await openScene(page, 5);
  await page.getByRole('tab', { name: 'Video' }).click();
  const driveRow = page.getByTestId('cinema-media-row').filter({ hasText: 'drive_file_012345' });
  await expect(driveRow).toBeVisible();
  await driveRow.getByRole('button', { name: 'Chọn' }).click();
  const preview = page.getByTestId('cinema-preview');
  const video = preview.locator('video');
  await expect(video).toBeVisible();
  await expect(video).toHaveAttribute('controls', '');
  await expect.poll(() => video.evaluate((element: HTMLVideoElement) => element.readyState)).toBeGreaterThanOrEqual(1);
  const streamsBeforePlaying = driveRequests.length;
  await page.getByRole('button', { name: 'Phát ngay' }).click();
  await expect(preview.locator('video, iframe')).toHaveCount(0);
  await expect(preview).toContainText('ĐANG CHIẾU TRÊN LIVE · xem trực tiếp trên live');
  await page.waitForTimeout(250);
  expect(driveRequests).toHaveLength(streamsBeforePlaying);
  await page.getByRole('button', { name: 'Tạm dừng', exact: true }).click();
  await expect(preview.locator('video')).toBeVisible();
  await expect.poll(() => video.evaluate((element: HTMLVideoElement) => element.readyState)).toBeGreaterThanOrEqual(1);
  await expect(preview.locator('.cinema-muted-badge')).toHaveText('KIỂM TRƯỚC · TẮT TIẾNG · không lên live');
  await page.locator('.cinema-toast').waitFor({ state: 'hidden' });
  await expect.poll(() => driveRequests.length).toBeLessThanOrEqual(2);
  await page.screenshot({ path: join(screenshotDirectory, 'c-0819-drive-paused-preview.png'), fullPage: true, animations: 'disabled' });
});

test('YouTube chỉ hiện khi live chưa phát, tắt tiếng và nhãn nằm gọn trong khung 16:9', async ({ page }) => {
  await page.route('https://www.youtube-nocookie.com/**', (route) => route.abort());
  await openScene(page, 5);
  await page.getByRole('tab', { name: 'Video' }).click();
  const preview = page.getByTestId('cinema-preview');
  const youtubeRow = page.getByTestId('cinema-media-row').filter({ hasText: 'abcdefghijk' });
  await youtubeRow.getByRole('button', { name: 'Chọn' }).click();
  const youtubePreview = preview.locator('iframe');
  await expect(youtubePreview).toBeVisible();
  await expect(youtubePreview).toHaveAttribute('src', /[?&]mute=1(?:&|$)/u);
  const badge = preview.locator('.cinema-muted-badge');
  await expect(badge).toHaveText('KIỂM TRƯỚC · TẮT TIẾNG · không lên live');
  const [previewBox, badgeBox] = await Promise.all([preview.boundingBox(), badge.boundingBox()]);
  expect(previewBox).not.toBeNull();
  expect(badgeBox).not.toBeNull();
  expect(badgeBox!.x).toBeGreaterThanOrEqual(previewBox!.x);
  expect(badgeBox!.y).toBeGreaterThanOrEqual(previewBox!.y);
  expect(badgeBox!.x + badgeBox!.width).toBeLessThanOrEqual(previewBox!.x + previewBox!.width);
  expect(badgeBox!.y + badgeBox!.height).toBeLessThanOrEqual(previewBox!.y + previewBox!.height);
  await page.locator('.cinema-toast').waitFor({ state: 'hidden' });
});

test('1920×1080: năm tab khớp bố cục vàng, không cuộn trang hoặc che tâm điều khiển', async ({ page }) => {
  test.setTimeout(120_000);
  await openScene(page, 2);
  const measurements: Record<string, Rect> = {};
  for (const label of tabs) {
    const tab = page.locator(`#cinema-tab-${tabIds[label]}`);
    await tab.click();
    await expect(tab).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('tabpanel', { name: label })).toBeVisible();
    await expectNoPageScroll(page, fixture.viewport);
    await assertGoldenBoxes(page);
    await expectNoObscuredInteractiveCenters(page);
    measurements[label] = await rect(page, '[data-testid="cinema-tab-column"]');
    await page.screenshot({ path: join(screenshotDirectory, `tab-${label.replaceAll(' ', '-')}-1920x1080.png`), fullPage: true, animations: 'disabled' });
    if (label === 'Hệ thống')
      await expect(page.getByTestId('cinema-system-ws')).toHaveText('Không dùng (cập nhật định kỳ)');
    if (label === 'Khán giả') {
      const noteGap = await page.locator('[data-testid="cinema-crowd-variant-control"] .cinema-crowd-seg + p').evaluate((note) => {
        const group = note.previousElementSibling!.getBoundingClientRect();
        return note.getBoundingClientRect().top - group.bottom;
      });
      expect(noteGap, 'ghi chú phương án khán giả phải cách hàng nút tối thiểu 8 px').toBeGreaterThanOrEqual(8);
    }
    if (label === 'MC') {
      await page.getByTestId('cinema-tablist').screenshot({ path: join(screenshotDirectory, 'crop-tabs-1920x1080.png'), animations: 'disabled' });
      await page.locator('.cinema-controls').screenshot({ path: join(screenshotDirectory, 'crop-play-controls-1920x1080.png'), animations: 'disabled' });
    }
  }
  console.log(`[C-0683 AFTER 1920x1080] tab-column boxes: ${JSON.stringify(measurements)}`);
});

test('1600×900: giữ ba cột, preview nằm trong cột live, không cuộn hoặc che tâm điều khiển', async ({ page }) => {
  test.setTimeout(60_000);
  await openScene(page, 2, [1600, 900]);
  await expectNoPageScroll(page, [1600, 900]);
  await expectNoObscuredInteractiveCenters(page);
  const [live, poll, tabsColumn, preview, loadBoard] = await Promise.all([
    rect(page, '[data-testid="cinema-col-live"]'), rect(page, '[data-testid="cinema-poll-panel"]'),
    rect(page, '[data-testid="cinema-tab-column"]'), rect(page, '[data-testid="cinema-preview"]'), rect(page, '[data-testid="load-board"]'),
  ]);
  const metricBoxes = await page.getByTestId(/^load-metric-/u).evaluateAll((elements) => elements.map((element) => {
    const box = element.getBoundingClientRect();
    return [Math.round(box.left), Math.round(box.top), Math.round(box.width), Math.round(box.height)];
  }));
  const adviceBox = await rect(page, '[data-testid="load-board-advice"]');
  expect(live[0]).toBeGreaterThanOrEqual(0);
  expect(live[0] + live[2]).toBeLessThanOrEqual(poll[0]);
  expect(poll[0] + poll[2]).toBeLessThanOrEqual(tabsColumn[0]);
  expect(tabsColumn[0] + tabsColumn[2]).toBeLessThanOrEqual(1600);
  expect(preview[0]).toBeGreaterThanOrEqual(live[0]);
  expect(preview[1]).toBeGreaterThanOrEqual(live[1]);
  expect(preview[0] + preview[2]).toBeLessThanOrEqual(live[0] + live[2]);
  expect(preview[1] + preview[3]).toBeLessThanOrEqual(live[1] + live[3]);
  expect(Math.abs(preview[2] / preview[3] - 16 / 9)).toBeLessThan(0.02);
  expect(metricBoxes).toHaveLength(6);
  expect(Math.max(...metricBoxes.map((box) => box[1]! + box[3]!))).toBeLessThanOrEqual(loadBoard[1] + loadBoard[3]);
  expect(adviceBox[1] + adviceBox[3]).toBeLessThanOrEqual(loadBoard[1] + loadBoard[3]);
  await page.screenshot({ path: join(screenshotDirectory, 'tab-MC-1600x900.png'), fullPage: true, animations: 'disabled' });
  await page.getByRole('tab', { name: 'Video' }).click();
  await expect(page.getByTestId('cinema-schedule-card')).toBeVisible();
  await expectNoPageScroll(page, [1600, 900]);
  const videoPanel = page.getByTestId('cinema-video-panel');
  const videoPanelMetrics = await videoPanel.evaluate((element) => ({
    clientHeight: element.clientHeight,
    scrollHeight: element.scrollHeight,
    overflowY: getComputedStyle(element).overflowY,
  }));
  expect(videoPanelMetrics.overflowY).toBe('auto');
  expect(videoPanelMetrics.scrollHeight).toBeGreaterThan(videoPanelMetrics.clientHeight);
  const addBackgroundButton = videoPanel.getByRole('button', { name: 'Thêm video nền từ máy…' });
  await addBackgroundButton.scrollIntoViewIfNeeded();
  await expect(addBackgroundButton).toBeInViewport();
  await expectNoPageScroll(page, [1600, 900]);
  await page.screenshot({ path: join(screenshotDirectory, 'tab-Video-1600x900.png'), fullPage: true, animations: 'disabled' });
  console.log(`[C-0683 AFTER 1600x900] ${JSON.stringify({ live, poll, tabsColumn, preview, loadBoard, metricBoxes, adviceBox })}`);
});

test('C-0857 dashboard Cinema reflows without overlap at 1920, 1280 and 988px', async ({ page }) => {
  test.setTimeout(90_000);
  const outputDirectory = process.env.C0857_OUTPUT_DIR?.trim() || 'E:/temp/c-0857';
  mkdirSync(outputDirectory, { recursive: true });
  for (const [width, height] of [[1920, 1080], [1280, 800], [988, 1112]] as const) {
    await openScene(page, 2, [width, height]);
    const metrics = await page.evaluate(() => {
      const control = document.querySelector<HTMLElement>('[data-testid="cinema-playback-card"]')!.getBoundingClientRect();
      const poll = document.querySelector<HTMLElement>('[data-testid="cinema-poll-panel"]')!.getBoundingClientRect();
      const horizontalGap = poll.left >= control.right ? poll.left - control.right
        : control.left >= poll.right ? control.left - poll.right : Number.NEGATIVE_INFINITY;
      const verticalGap = poll.top >= control.bottom ? poll.top - control.bottom
        : control.top >= poll.bottom ? control.top - poll.bottom : Number.NEGATIVE_INFINITY;
      const gap = Math.max(horizontalGap, verticalGap);
      const seek = document.querySelector<HTMLElement>('.cinema-seek-row button')!;
      const seekBox = seek.getBoundingClientRect();
      return {
        control: [control.x, control.y, control.width, control.height],
        poll: [poll.x, poll.y, poll.width, poll.height],
        gap,
        seekVisible: getComputedStyle(seek).visibility !== 'hidden' && seekBox.width > 0 && seekBox.height > 0,
        seekEnabled: !(seek as HTMLButtonElement).disabled,
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      };
    });
    expect(metrics.gap, `${width}×${height} panel boxes overlap or gap is under 12px: ${JSON.stringify(metrics)}`).toBeGreaterThanOrEqual(12);
    expect(metrics.seekVisible, `${width}×${height} seek button hidden: ${JSON.stringify(metrics)}`).toBe(true);
    expect(metrics.seekEnabled, `${width}×${height} seek button disabled: ${JSON.stringify(metrics)}`).toBe(true);
    expect(metrics.scrollWidth, `${width}×${height} has horizontal page overflow`).toBeLessThanOrEqual(metrics.clientWidth);
    const seek = page.getByRole('button', { name: 'Tua', exact: true });
    await seek.click();
    await expect(page.locator('.cinema-toast')).toContainText('Đã nhận lệnh video.');
    await page.screenshot({ path: join(outputDirectory, `dashboard-${width}x${height}.png`), fullPage: true, animations: 'disabled' });
  }
});

test('chuyển tab và tải lại vẫn giữ nháp MC, link; phím mũi tên và localStorage hoạt động', async ({ page }) => {
  await openScene(page, 1);
  const mcDraft = 'Nháp MC vẫn còn sau khi đổi tab';
  await page.getByTestId('cinema-mc-input').fill(mcDraft);
  await page.getByRole('tab', { name: 'Video' }).click();
  const linkDraft = 'https://media.example/draft.mp4';
  await page.locator('#cinema-video-url').fill(linkDraft);
  await page.getByRole('tab', { name: 'Không khí' }).click();
  await page.getByRole('tab', { name: 'MC', exact: true }).click();
  await expect(page.getByTestId('cinema-mc-input')).toHaveValue(mcDraft);
  await page.getByRole('tab', { name: 'Video' }).click();
  await expect(page.locator('#cinema-video-url')).toHaveValue(linkDraft);
  await page.getByRole('tab', { name: 'MC', exact: true }).focus();
  await page.keyboard.press('ArrowRight');
  const videoTab = page.getByRole('tab', { name: 'Video' });
  await expect(videoTab).toBeFocused();
  await expect(videoTab).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByRole('tab', { name: 'MC', exact: true })).toBeFocused();
  await page.getByRole('tab', { name: 'Hệ thống' }).click();
  await expect.poll(() => page.evaluate(() => localStorage.getItem('quiz.cinemaTab'))).toBe('system');
  await page.reload();
  await expect(page.getByRole('tab', { name: 'Hệ thống' })).toHaveAttribute('aria-selected', 'true');
});

test('tải link khi live và các xác nhận huỷ không gửi thao tác', async ({ page }) => {
  const actionRequests: string[] = [];
  page.on('request', (request) => {
    if (/\/api\/cinema\/(commands|poll\/clear|likes\/reset|mode|media\/link)/u.test(request.url())) actionRequests.push(`${request.method()} ${request.url()}`);
  });
  await openScene(page, 2);
  await page.getByRole('tab', { name: 'Video' }).click();
  const library = page.getByTestId('cinema-library');
  await library.locator('#cinema-video-url').fill('https://media.example/new-large-file.mp4');
  await library.getByRole('button', { name: 'Thêm link' }).click();
  const dialog = page.getByRole('dialog', { name: 'Xác nhận thao tác' });
  await expect(dialog).toContainText('Đang live — tải file lớn có thể làm giật stream. Vẫn tải?');
  await expect(dialog.getByRole('button', { name: 'Huỷ' })).toBeFocused();
  await dialog.getByRole('button', { name: 'Huỷ' }).click();
  await expect(library.getByTestId('cinema-media-job')).toHaveCount(2);
  await page.getByRole('tab', { name: 'Hệ thống' }).click();
  await expect(page.getByTestId('cinema-system-downloads')).toContainText('Đang live trong khi tải link');
  expect(actionRequests).toEqual([]);

  await openScene(page, 4);
  if (await page.getByRole('dialog', { name: 'Phòng đang đông' }).count()) await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Phát ngay' }).click();
  const scheduled = page.getByRole('dialog', { name: 'Xác nhận thao tác' });
  await expect(scheduled).toContainText(/^Xác nhận thao tácBỏ lịch \d{2}:\d{2} và phát ngay\?HuỷTiếp tục$/u);
  await page.keyboard.press('Escape');
  await expect(scheduled).toHaveCount(0);
  await page.getByRole('button', { name: 'Tua' }).click();
  const seek = page.getByRole('dialog', { name: 'Xác nhận thao tác' });
  await expect(seek.locator('p')).toHaveText(/^Thao tác này sẽ huỷ lịch phát \d{2}:\d{2}\. Tiếp tục\?$/u);
  await seek.getByRole('button', { name: 'Huỷ' }).click();
  expect(actionRequests).toEqual([]);

  await openScene(page, 3);
  await page.getByRole('button', { name: 'Xoá bình chọn' }).click();
  const clearPoll = page.getByRole('dialog', { name: 'Xác nhận thao tác' });
  await expect(clearPoll).toContainText('Xoá bình chọn hiện tại?');
  await clearPoll.getByRole('button', { name: 'Huỷ' }).click();
  await expect(page.getByTestId('cinema-poll-panel')).toContainText('ĐÃ ĐÓNG');
  await page.getByRole('tab', { name: 'Khán giả' }).click();
  await page.getByRole('button', { name: 'Đặt lại buổi xem' }).click();
  const reset = page.getByRole('dialog', { name: 'Xác nhận thao tác' });
  await expect(reset).toContainText('xoá tim và ghế, giữ nguyên nhịp đổi ghế');
  await reset.getByRole('button', { name: 'Huỷ' }).click();
  expect(actionRequests).toEqual([]);

  await openScene(page, 2);
  await page.getByRole('switch', { name: 'Đổi giữa Quiz và Cinema' }).click();
  const mode = page.getByRole('dialog', { name: 'Xác nhận thao tác' });
  await expect(mode).toContainText('Đổi chế độ sẽ đóng bình chọn và tạm dừng video.');
  await mode.getByRole('button', { name: 'Huỷ' }).click();
  expect(actionRequests).toEqual([]);
});

test('nhãn nguồn Từ máy, YouTube và Drive nằm gọn, cách cột tên video tối thiểu 8 px', async ({ page }) => {
  await openScene(page, 5);
  await page.getByRole('tab', { name: 'Video' }).click();
  const rows = page.getByTestId('cinema-media-row');
  await expect(rows).toHaveCount(3);
  const measured = await rows.evaluateAll((elements) => elements.map((row) => {
    const source = row.querySelector<HTMLElement>('.cinema-p3-source')!;
    const nameColumn = row.querySelector<HTMLElement>(':scope > div')!;
    const sourceBox = source.getBoundingClientRect();
    return {
      label: source.textContent?.trim() ?? '',
      scrollWidth: source.scrollWidth,
      clientWidth: source.clientWidth,
      gapToName: nameColumn.getBoundingClientRect().left - sourceBox.right,
    };
  }));
  expect(measured.map(({ label }) => label)).toEqual(['Từ máy', 'YouTube', 'Drive']);
  for (const source of measured) {
    expect(source.scrollWidth, `${source.label} tràn ô nhãn`).toBeLessThanOrEqual(source.clientWidth);
    expect(source.gapToName, `${source.label} sát cột tên`).toBeGreaterThanOrEqual(8);
  }
  mkdirSync(screenshotDirectory, { recursive: true });
  await page.locator('.cinema-p3-media').screenshot({ path: join(screenshotDirectory, '02-crop-library-v2.png'), animations: 'disabled' });
});

test('mock hiển thị lỗi cụ thể khi người vận hành dán link thư mục Drive', async ({ page }) => {
  await openScene(page, 5);
  await page.getByRole('tab', { name: 'Video' }).click();
  const library = page.getByTestId('cinema-library');
  await library.locator('#cinema-video-url').fill('https://drive.google.com/drive/folders/folder_id-012345');
  await library.getByRole('button', { name: 'Thêm link' }).click();
  await expect(page.locator('#cinema-link-error')).toHaveText('Chỉ hỗ trợ liên kết tệp Google Drive; thư mục không được hỗ trợ.');
});

test('server thật trả lỗi thư mục Drive chính xác trên dashboard', async ({ page }) => {
  test.skip(process.env.QUIZ_CINEMA_ENABLED !== '1', 'Cần bật Cinema cho server E2E thật.');
  const runId = process.env.QUIZ_E2E_RUN_ID;
  if (!runId) throw new Error('Thiếu QUIZ_E2E_RUN_ID do Playwright config cấp.');
  const adminToken = readFileSync(resolve(getE2eTempDirectory(), `server-data-${runId}`, 'admin-token.txt'), 'utf8').trim();
  await page.addInitScript((token) => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem('quiz.setupDone', '1');
    sessionStorage.setItem('quiz.adminToken', token);
  }, adminToken);
  await page.goto(`${dashboardUrl}/?mock=1&cinema=1`);
  expect(new URL(page.url()).searchParams.has('p3')).toBe(false);
  await expect(page.getByRole('heading', { name: 'Tạo phiên MOCK' })).toBeVisible();
  await page.getByRole('button', { name: 'Tạo phiên và mở Live Control' }).click();
  await expect(page.getByRole('heading', { name: 'Phiên MOCK' })).toBeVisible();
  const cinemaTab = page.getByRole('button', { name: 'Cinema', exact: true });
  await expect(cinemaTab).toBeVisible();
  await cinemaTab.click();
  await expect(page.getByTestId('cinema-dashboard')).toBeVisible();
  await page.getByRole('tab', { name: 'Video' }).click();
  const library = page.getByTestId('cinema-library');
  await library.locator('#cinema-video-url').fill('https://drive.google.com/drive/folders/folder_id-012345');
  const folderResponse = page.waitForResponse((response) =>
    response.request().method() === 'POST' && new URL(response.url()).pathname === '/api/cinema/media/remote');
  await library.getByRole('button', { name: 'Thêm link' }).click();
  const response = await folderResponse;
  expect(response.status()).toBe(422);
  expect(await response.json()).toMatchObject({ message: 'Chỉ hỗ trợ liên kết tệp Google Drive; thư mục không được hỗ trợ.' });
  const error = page.locator('#cinema-link-error');
  await expect(error).toHaveText('Chỉ hỗ trợ liên kết tệp Google Drive; thư mục không được hỗ trợ.');
  mkdirSync(screenshotDirectory, { recursive: true });
  await library.screenshot({ path: join(screenshotDirectory, '04-drive-folder-error-v2.png'), animations: 'disabled' });
});

test('lưu ảnh ca biên: poll mở, lịch hẹn giờ, tải L2 và queue MC đầy', async ({ page }) => {
  test.setTimeout(60_000);
  page.on('pageerror', (error) => console.log(`[C-0683 pageerror] ${error.message}`));
  for (const scene of [2, 4, 6, 7]) {
    console.log(`[C-0683 screenshot] scene ${scene}`);
    await openScene(page, scene);
    if (scene === 4) {
      const softBlock = page.getByRole('dialog', { name: 'Phòng đang đông' });
      if (await softBlock.count()) await softBlock.getByRole('button', { name: 'Để sau' }).click();
    }
    const suffix = scene === 2 ? 'b-playing-poll-open' : scene === 4 ? 'd-scheduled' : scene === 6 ? 'f-load-L2' : 'g-mc-queue-full';
    await page.screenshot({ path: join(screenshotDirectory, `case-${suffix}-1920x1080.png`), fullPage: true, animations: 'disabled' });
  }
});
