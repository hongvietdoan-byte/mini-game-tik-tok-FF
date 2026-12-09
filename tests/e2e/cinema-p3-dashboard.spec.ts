import { mkdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { createServer, type ViteDevServer } from '../../apps/dashboard/node_modules/vite/dist/node/index.js';

const fixture = JSON.parse(readFileSync(resolve(process.cwd(), 'tests/e2e/fixtures/p3-ui-layout.json'), 'utf8').replace(/^\uFEFF/u, '')) as {
  viewport: [number, number]; responsive: string;
};
const screenshotDirectory = 'E:/temp/c-0683/p3-responsive';
let dashboardUrl = '';
let dashboardServer: ViteDevServer | undefined;

test.beforeAll(async ({}, workerInfo) => {
  const dashboardRoot = resolve(process.cwd(), 'apps/dashboard');
  const dashboardPort = 30_000 + (process.pid % 10_000) + workerInfo.workerIndex;
  dashboardServer = await createServer({ root: dashboardRoot, configFile: resolve(dashboardRoot, 'vite.config.ts'), server: { host: '127.0.0.1', port: dashboardPort, strictPort: true } });
  await dashboardServer.listen();
  const address = dashboardServer.httpServer?.address();
  if (!address || typeof address === 'string') throw new Error('Không lấy được cổng dashboard P3 E2E.');
  dashboardUrl = `http://127.0.0.1:${address.port}`;
  mkdirSync(screenshotDirectory, { recursive: true });
});

test.afterAll(async () => { await dashboardServer?.close(); });

async function openScene(page: Page, scene: number) {
  await page.setViewportSize({ width: fixture.viewport[0], height: fixture.viewport[1] });
  await page.addInitScript(() => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem('quiz.setupDone', '1');
  });
  await page.goto(`${dashboardUrl}/?mock=1&cinema=1&p3=${scene}`);
  await expect(page.getByTestId('load-board')).toBeVisible();
  await expect(page.getByTestId('cinema-dashboard')).toBeVisible();
}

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
  await library.locator('input[type="file"]').setInputFiles({ name: 'upload.mp4', mimeType: 'video/mp4', buffer: Buffer.alloc(1024) });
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

test('YouTube page bị từ chối trước API; chặn mềm đóng bằng Escape và giữ allowChange', async ({ page }) => {
  const linkRequests: string[] = [];
  page.on('request', (request) => { if (request.url().includes('/api/cinema/media/link')) linkRequests.push(request.url()); });
  await openScene(page, 1);
  await page.getByRole('tab', { name: 'Video' }).click();
  const library = page.getByTestId('cinema-library');
  await library.locator('#cinema-video-url').fill('https://youtu.be/unsupported');
  await library.getByRole('button', { name: 'Thêm link' }).click();
  await expect(library.getByRole('alert')).toContainText('chưa hỗ trợ');
  expect(linkRequests).toEqual([]);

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
