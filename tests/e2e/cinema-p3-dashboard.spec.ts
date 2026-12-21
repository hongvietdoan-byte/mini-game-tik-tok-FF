import { mkdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { createServer, type ViteDevServer } from '../../apps/dashboard/node_modules/vite/dist/node/index.js';
import { getE2eServerUrl } from './server-config';

const fixture = JSON.parse(readFileSync(resolve(process.cwd(), 'tests/e2e/fixtures/p3-ui-layout.json'), 'utf8').replace(/^\uFEFF/u, '')) as {
  viewport: [number, number]; responsive: string;
};
const screenshotDirectory = 'E:/temp/c-0688/p3-responsive';
const backgroundUiScreenshotDirectory = resolve(process.env.CINEMA_BACKGROUND_UI_OUTPUT_DIR?.trim() || 'E:/temp/c-0826-ui');
let dashboardUrl = '';
let dashboardServer: ViteDevServer | undefined;
const e2eServerUrl = getE2eServerUrl();

test.beforeAll(async ({}, workerInfo) => {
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
  if (!address || typeof address === 'string') throw new Error('Không lấy được cổng dashboard P3 E2E.');
  dashboardUrl = `http://127.0.0.1:${address.port}`;
  mkdirSync(screenshotDirectory, { recursive: true });
  mkdirSync(backgroundUiScreenshotDirectory, { recursive: true });
});

test.afterAll(async () => { await dashboardServer?.close(); });

test('upload nền đi vào đúng khối, không lẫn video phát; có thể bật làm nền và chữ không tràn', async ({ page }) => {
  const backgroundRecord = {
    id: 'e2e-background-waiting', label: 'Phong cho e2e', kind: 'LOCAL', usage: 'BACKGROUND', remoteId: null,
    fileName: 'phong-cho-e2e.mp4', mimeType: 'video/mp4', sizeBytes: 1_024, durationMs: 8_000,
    videoCodec: 'H.264', audioCodec: null, warning: null, source: 'FILE',
  };
  let uploadUsage = '';
  await page.route('**/api/cinema/media/import', async (route) => {
    uploadUsage = route.request().headers()['x-media-usage'] ?? '';
    await route.fulfill({ status: 201, json: { ok: true, media: backgroundRecord } });
  });
  await openScene(page, 1);
  await page.getByRole('tab', { name: 'Video' }).click();
  const library = page.getByTestId('cinema-library');
  const playback = page.getByTestId('cinema-playback-library');
  const background = page.getByTestId('cinema-background-library');
  await expect(background.getByTestId('cinema-background-empty')).toBeVisible();
  await expect(page.getByText('MP4 / WebM · tối đa theo dung lượng ổ trống.', { exact: false })).toHaveCount(2);
  await page.screenshot({ path: join(backgroundUiScreenshotDirectory, 'video-tab-no-background.png'), fullPage: true, animations: 'disabled' });

  await background.locator('#cinema-background-file-input').setInputFiles({ name: 'phong-cho-e2e.mp4', mimeType: 'video/mp4', buffer: Buffer.alloc(1_024) });
  const row = background.getByTestId('cinema-background-row');
  await expect(row).toContainText('Phong cho e2e');
  expect(uploadUsage).toBe('BACKGROUND');
  await expect(playback.getByTestId('cinema-media-row').filter({ hasText: 'phong-cho-e2e.mp4' })).toHaveCount(0);
  await expect(library.getByText('3 VIDEO')).toBeVisible();
  await row.getByRole('button', { name: 'Dùng Phong cho e2e làm video nền' }).click();
  await expect(row).toContainText('ĐANG DÙNG');

  const overflow = await background.evaluate((element) => Array.from(element.querySelectorAll<HTMLElement>('.cinema-p3-mrow, button, b, small, h3, p')).flatMap((item) => {
    const rect = item.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return [];
    return item.scrollWidth > item.clientWidth + 1 || item.scrollHeight > item.clientHeight + 1
      ? [`${item.tagName}.${item.className}: ${item.scrollWidth}x${item.scrollHeight} > ${item.clientWidth}x${item.clientHeight}`]
      : [];
  }));
  expect(overflow, overflow.join('\n')).toEqual([]);
  await page.screenshot({ path: join(backgroundUiScreenshotDirectory, 'video-tab-with-background.png'), fullPage: true, animations: 'disabled' });
});

async function openScene(page: Page, scene: number, viewport: [number, number] = fixture.viewport, extraQuery = '') {
  await page.setViewportSize({ width: viewport[0], height: viewport[1] });
  await page.addInitScript(() => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem('quiz.setupDone', '1');
  });
  await page.goto(`${dashboardUrl}/?mock=1&cinema=1&p3=${scene}${extraQuery ? `&${extraQuery}` : ''}`);
  await expect(page.getByTestId('load-board')).toBeVisible();
  await expect(page.getByTestId('cinema-dashboard')).toBeVisible();
}

test('đổi nguồn TikTok ngay ở Cinema sau khi xác nhận dừng phiên, giữ video đang chọn', async ({ page }) => {
  await openScene(page, 1, [1920, 1080], 'p3LiveSource=former_account');
  const connection = page.getByTestId('cinema-tiktok-connection');
  await expect(connection).toContainText('@former_account');
  const selectedVideo = await page.locator('[data-testid="cinema-playback-card"] h2').textContent();

  await page.getByTestId('cinema-tiktok-username').fill('@next_account');
  await connection.getByRole('button', { name: 'Kết nối' }).click();
  const confirmation = page.getByRole('dialog');
  await expect(confirmation).toContainText('dừng phiên Quiz đang chạy');
  await expect(connection).toContainText('Đang được phiên khác sử dụng');
  await expect(connection).toContainText('@former_account');
  await confirmation.getByRole('button', { name: 'Tiếp tục' }).click();

  await expect(connection).toContainText('@next_account');
  await expect(connection).toContainText('Đang kết nối');
  await expect(page.getByRole('switch', { name: 'Đổi giữa Quiz và Cinema' })).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator('[data-testid="cinema-playback-card"] h2')).toHaveText(selectedVideo ?? '');
  await page.screenshot({ path: join(backgroundUiScreenshotDirectory, 'cinema-tiktok-source-connected.png'), fullPage: true, animations: 'disabled' });

  await connection.getByRole('button', { name: 'Ngắt' }).click();
  await expect(connection).toContainText('Chưa kết nối');
  await expect(page.locator('[data-testid="cinema-playback-card"] h2')).toHaveText(selectedVideo ?? '');

  await page.setViewportSize({ width: 1360, height: 768 });
  const layout = await connection.evaluate((card) => {
    const form = card.querySelector<HTMLElement>('.cinema-tiktok-form')!;
    const status = card.querySelector<HTMLElement>('.cinema-tiktok-status')!;
    const formBox = form.getBoundingClientRect();
    const statusBox = status.getBoundingClientRect();
    return {
      pageWidth: document.documentElement.scrollWidth,
      cardClientWidth: card.clientWidth,
      cardScrollWidth: card.scrollWidth,
      formStatusOverlap: formBox.left < statusBox.right && formBox.right > statusBox.left && formBox.top < statusBox.bottom && formBox.bottom > statusBox.top,
      clippedText: Array.from(card.querySelectorAll<HTMLElement>('h2,p,label,input,button,b')).filter((element) => element.scrollWidth > element.clientWidth + 1).map((element) => element.textContent?.trim() || element.getAttribute('aria-label') || element.tagName),
    };
  });
  expect(layout.pageWidth).toBeLessThanOrEqual(1360);
  expect(layout.cardScrollWidth).toBeLessThanOrEqual(layout.cardClientWidth + 1);
  expect(layout.formStatusOverlap).toBe(false);
  expect(layout.clippedText).toEqual([]);
});

test('1440×900 dùng bố cục linh hoạt dưới breakpoint Cinema 16:9', async ({ page }) => {
  for (const scene of [1, 2, 3, 4, 5, 6, 7]) {
    await openScene(page, scene);
    const boxes = await page.evaluate(() => {
      const get = (selector: string) => {
        const box = document.querySelector(selector)!.getBoundingClientRect();
        return { x: box.x, y: box.y, right: box.right, bottom: box.bottom, width: box.width, height: box.height };
      };
      return { page: { width: document.documentElement.scrollWidth, height: document.documentElement.scrollHeight }, live: get('[data-testid="cinema-col-live"]'), poll: get('[data-testid="cinema-poll-panel"]'), tabs: get('[data-testid="cinema-tab-column"]'), preview: get('[data-testid="cinema-preview"]') };
    });
    expect(boxes.page.width, `P3 ${scene}: không được tràn ngang`).toBeLessThanOrEqual(fixture.viewport[0]);
    expect(boxes.live.x).toBeLessThan(boxes.poll.x);
    expect(boxes.live.bottom).toBeLessThanOrEqual(boxes.tabs.y);
    expect(boxes.preview.x).toBeGreaterThanOrEqual(boxes.live.x);
    expect(boxes.preview.right).toBeLessThanOrEqual(boxes.live.right);
    expect(boxes.tabs.width).toBeGreaterThan(0);
    if (scene === 4) await page.keyboard.press('Escape');
    await page.getByRole('tab', { name: 'Video' }).click();
    await expect(page.getByTestId('cinema-schedule-card')).toBeVisible();
    await page.screenshot({ path: join(screenshotDirectory, `scene-${scene}-video-1440x900.png`), fullPage: true, animations: 'disabled' });
  }
});

test('bình chọn tô đúng phương án dẫn đầu; chữ tối luôn nằm trong vùng tô', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 2 });
  const page = await context.newPage();
  try {
    await openScene(page, 3, [1920, 1080]);
    const rows = page.getByTestId('cinema-poll-bar-row');
    await expect(rows.filter({ hasText: 'AS Mobile' }).first()).toHaveClass(/lead/u);
    const leadLabels = await rows.evaluateAll((items) => items.filter((row) => row.classList.contains('lead')).map((row) => row.querySelector('.cinema-p3-track b')?.textContent?.trim()));
    expect(leadLabels).toEqual(['AS Mobile']);
    const darkTextBoxes = await rows.evaluateAll((items) => items.flatMap((row) => {
      const label = row.querySelector<HTMLElement>('.cinema-p3-track b')!;
      if (getComputedStyle(label).color !== 'rgb(27, 22, 11)') return [];
      const range = document.createRange();
      range.selectNodeContents(label);
      const text = range.getBoundingClientRect();
      const fill = row.querySelector('.cinema-p3-fill')!.getBoundingClientRect();
      return [{ label: label.textContent?.trim(), text: { left: text.left, right: text.right, top: text.top, bottom: text.bottom }, fill: { left: fill.left, right: fill.right, top: fill.top, bottom: fill.bottom } }];
    }));
    expect(darkTextBoxes.length).toBeGreaterThan(0);
    for (const item of darkTextBoxes) {
      expect(item.text.left, `${item.label}: chữ tối phải bắt đầu trong vùng fill`).toBeGreaterThanOrEqual(item.fill.left);
      expect(item.text.right, `${item.label}: chữ tối phải kết thúc trong vùng fill`).toBeLessThanOrEqual(item.fill.right + 1);
      expect(item.text.top, `${item.label}: chữ tối phải nằm dọc trong vùng fill`).toBeGreaterThanOrEqual(item.fill.top);
      expect(item.text.bottom, `${item.label}: chữ tối phải nằm dọc trong vùng fill`).toBeLessThanOrEqual(item.fill.bottom);
    }
    await page.locator('[data-testid="cinema-poll-panel"]').screenshot({ path: join(screenshotDirectory, 'crop-poll-results-2x.png'), animations: 'disabled', scale: 'device' });
  } finally {
    await context.close();
  }
});

test('link không chặn upload, chọn video và chat; huỷ upload gọi XMLHttpRequest.abort', async ({ page }) => {
  let releaseUpload: (() => void) | undefined;
  let uploadStarted: (() => void) | undefined;
  const started = new Promise<void>((resolveStarted) => { uploadStarted = resolveStarted; });
  await page.route('**/api/cinema/media/import', async (route) => {
    uploadStarted?.();
    await new Promise<void>((resolveUpload) => { releaseUpload = resolveUpload; });
    try { await route.fulfill({ status: 201, json: { id: 'e2e-upload', label: 'upload.mp4', fileName: 'upload.mp4', mimeType: 'video/mp4', sizeBytes: 1_024, durationMs: 10_000, videoCodec: 'H.264', audioCodec: 'AAC', warning: null } }); }
    catch { /* The browser has already aborted this request. */ }
  });
  await page.addInitScript(() => {
    const target = window as Window & { p3UploadAbortCount?: number };
    target.p3UploadAbortCount = 0;
    const originalAbort = XMLHttpRequest.prototype.abort;
    XMLHttpRequest.prototype.abort = function () {
      target.p3UploadAbortCount = (target.p3UploadAbortCount ?? 0) + 1;
      return originalAbort.call(this);
    };
  });
  await openScene(page, 1);
  await page.getByRole('tab', { name: 'Video' }).click();
  const library = page.getByTestId('cinema-library');
  await library.locator('#cinema-video-url').fill('https://media.example/trailer.mp4');
  await library.getByRole('button', { name: 'Thêm link' }).click();
  await expect(library.locator('[data-source="LINK"]')).toBeVisible();
  await library.locator('#cinema-playback-file-input').setInputFiles({ name: 'upload.mp4', mimeType: 'video/mp4', buffer: Buffer.alloc(1024) });
  await started;
  const fileJob = library.locator('[data-source="FILE"]');
  await expect(fileJob).toBeVisible();
  await expect(library.getByRole('button', { name: 'Chọn', exact: true }).first()).toBeEnabled();
  await library.getByRole('button', { name: 'Chọn', exact: true }).first().click();
  await page.getByRole('tab', { name: 'MC', exact: true }).click();
  const chat = page.getByTestId('cinema-mc-panel');
  await chat.getByTestId('cinema-mc-input').fill('Chào cả nhà!');
  const sendButton = chat.getByRole('button', { name: 'Gửi', exact: true });
  await expect(sendButton).toBeEnabled();
  await sendButton.click();
  await expect(chat.getByTestId('cinema-mc-queue-item')).toHaveCount(1);
  await page.getByRole('tab', { name: 'Video' }).click();
  await fileJob.getByRole('button', { name: 'Huỷ' }).click();
  await expect.poll(() => page.evaluate(() => (window as Window & { p3UploadAbortCount?: number }).p3UploadAbortCount)).toBe(1);
  releaseUpload?.();
});

test('YouTube được nhận dạng là nguồn mạng, không gửi vào hàng tải file; chặn mềm đóng bằng Escape', async ({ page }) => {
  const downloadRequests: string[] = [];
  page.on('request', (request) => { if (request.url().includes('/api/cinema/media/link')) downloadRequests.push(request.url()); });
  await openScene(page, 1);
  await page.getByRole('tab', { name: 'Video' }).click();
  const library = page.getByTestId('cinema-library');
  await library.locator('#cinema-video-url').fill('https://youtu.be/e2e-video-id');
  await library.getByRole('button', { name: 'Thêm link' }).click();
  await expect(library.getByTestId('cinema-media-row').filter({ hasText: 'YouTube' })).toContainText('e2e-video-id');
  expect(downloadRequests).toEqual([]);

  await openScene(page, 4);
  const dialog = page.getByRole('dialog', { name: 'Phòng đang đông' });
  const cancel = dialog.getByRole('button', { name: 'Để sau' });
  await expect(cancel).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Mở bình chọn' })).toBeFocused();
});

test('ô MC vẫn rỗng khi mở mock Cinema không có P3 fixture', async ({ page }) => {
  await page.setViewportSize({ width: fixture.viewport[0], height: fixture.viewport[1] });
  await page.addInitScript(() => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem('quiz.setupDone', '1');
  });
  await page.goto(`${dashboardUrl}/?mock=1&cinema=1`);
  await page.getByRole('button', { name: 'Tạo phiên và mở Live Control' }).click();
  const cinemaNavigation = page.getByRole('button', { name: 'Cinema', exact: true });
  await expect(cinemaNavigation).toBeVisible();
  await cinemaNavigation.click();
  await page.getByRole('tab', { name: 'MC', exact: true }).click();
  await expect(page.getByTestId('cinema-mc-panel')).toBeVisible();
  await expect(page.getByTestId('cinema-mc-input')).toHaveValue('');
  await expect(page.getByTestId('cinema-mc-character-count')).toHaveText('0/120');
  await expect(page.getByTestId('cinema-mc-panel').getByRole('button', { name: 'Gửi', exact: true })).toBeDisabled();
});
