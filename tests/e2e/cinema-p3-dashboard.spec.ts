import { mkdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { createServer, type ViteDevServer } from '../../apps/dashboard/node_modules/vite/dist/node/index.js';

type Rect = [number, number, number, number];
type SceneLayout = Record<string, unknown>;
const fixtureText = readFileSync(resolve(process.cwd(), 'tests/e2e/fixtures/p3-ui-layout.json'), 'utf8').replace(/^\uFEFF/u, '');
const layouts = JSON.parse(fixtureText) as { viewport: [number, number]; scenes: Record<string, SceneLayout> };
const screenshotDirectory = 'E:/temp/c-0609';
let dashboardUrl = '';
let dashboardServer: ViteDevServer | undefined;
const layoutMismatches: string[] = [];
const maximumDeviationByScene: Record<string, number> = {};
let activeScene = '';

test.beforeAll(async ({}, workerInfo) => {
  const dashboardRoot = resolve(process.cwd(), 'apps/dashboard');
  const dashboardPort = 30_000 + (process.pid % 10_000) + workerInfo.workerIndex;
  dashboardServer = await createServer({
    root: dashboardRoot,
    configFile: resolve(dashboardRoot, 'vite.config.ts'),
    server: { host: '127.0.0.1', port: dashboardPort, strictPort: true },
  });
  await dashboardServer.listen();
  const address = dashboardServer.httpServer?.address();
  if (!address || typeof address === 'string') throw new Error('Không lấy được cổng dashboard P3 E2E.');
  dashboardUrl = `http://127.0.0.1:${address.port}`;
  mkdirSync(screenshotDirectory, { recursive: true });
});

test.afterAll(async () => { await dashboardServer?.close(); });

async function openScene(page: Page, scene: number) {
  await page.setViewportSize({ width: layouts.viewport[0], height: layouts.viewport[1] });
  await page.addInitScript(() => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem('quiz.setupDone', '1');
  });
  await page.goto(`${dashboardUrl}/?mock=1&cinema=1&p3=${scene}`);
  await expect(page.getByTestId('load-board')).toBeVisible();
  if (scene < 5) await expect(page.getByTestId('cinema-dashboard')).toBeVisible();
}

async function measure(locator: Locator) {
  return locator.evaluate((element) => {
    const rect = element.getBoundingClientRect();
    return [rect.left + window.scrollX, rect.top + window.scrollY, rect.width, rect.height].map(Math.round) as Rect;
  });
}

function asRect(value: unknown, label: string): Rect {
  if (!Array.isArray(value) || value.length !== 4 || value.some((part) => typeof part !== 'number'))
    throw new Error(`Thiếu bbox hợp lệ cho ${label}.`);
  return value as Rect;
}

async function assertRect(locator: Locator, expected: unknown, label: string) {
  await expect(locator, `Không tìm thấy phần tử ${label}.`).toBeVisible();
  const actual = await measure(locator);
  const target = asRect(expected, label);
  for (let index = 0; index < 4; index += 1) {
    const deviation = Math.abs(actual[index]! - target[index]!);
    maximumDeviationByScene[activeScene] = Math.max(maximumDeviationByScene[activeScene] ?? 0, deviation);
    if (deviation > 2)
      layoutMismatches.push(`${label} trục ${index}: actual=${actual.join(',')} expected=${target.join(',')}`);
  }
}

async function assertRows(locator: Locator, expected: unknown, label: string) {
  if (!Array.isArray(expected)) throw new Error(`Thiếu danh sách bbox cho ${label}.`);
  const rows = await locator.all();
  expect(rows, `Số phần tử ${label} không khớp.`).toHaveLength(expected.length);
  for (let index = 0; index < expected.length; index += 1) await assertRect(rows[index]!, expected[index], `${label}[${index}]`);
}

async function assertSection(page: Page, sectionName: string, section: Locator, layout: SceneLayout, fields: Record<string, Locator>) {
  const expected = layout[sectionName] as SceneLayout | undefined;
  if (!expected) return;
  await assertRect(section, expected.box, `${sectionName}.box`);
  for (const [name, locator] of Object.entries(fields)) {
    if (!(name in expected)) continue;
    const value = expected[name];
    if (Array.isArray(value) && value.length && Array.isArray(value[0])) await assertRows(locator, value, `${sectionName}.${name}`);
    else await assertRect(locator, value, `${sectionName}.${name}`);
  }
}

test('đo bbox 5 cảnh P3 trong ±2 px và lưu ảnh bản dựng ngoài repo', async ({ page }) => {
  test.setTimeout(120_000);
  layoutMismatches.length = 0;
  for (const scene of [1, 2, 3, 4, 5]) {
    activeScene = String(scene);
    await openScene(page, scene);
    const layout = layouts.scenes[String(scene)]!;
    if (scene < 5) {
      const library = page.getByTestId('cinema-library');
      const mc = page.getByTestId('cinema-mc-panel');
      const poll = page.getByTestId('cinema-poll-panel');
      await assertSection(page, 'load', page.locator('[data-p3="load"]'), layout, {
        statusPill: page.getByTestId('load-board-status'), segmented: page.locator('.load-board-seg'),
        metrics: page.locator('.load-board > .load-board-metrics > .load-board-metric'), advice: page.getByTestId('load-board-advice'),
      });
      await assertSection(page, 'library', library, layout, {
        statusPill: library.locator('.cinema-p3-pill'), primaryButton: library.locator('button[type="submit"]'), urlInput: library.locator('#cinema-video-url'),
        fileButton: library.getByRole('button', { name: 'Mở từ máy…' }), jobRows: library.getByTestId('cinema-media-job'), mediaRows: library.getByTestId('cinema-media-row'),
        inlineError: library.getByRole('alert'),
      });
      await assertSection(page, 'mc', mc, layout, {
        statusPill: mc.locator('.cinema-p3-pill'), segmented: mc.getByRole('group', { name: 'Hiển thị MC' }), textarea: page.getByTestId('cinema-mc-input'),
        primaryButton: mc.getByRole('button', { name: 'Gửi', exact: true }), chips: mc.locator('.cinema-p3-chip'), queueItems: mc.getByTestId('cinema-mc-queue-item'),
      });
      if (scene === 1) {
        await expect(mc.getByTestId('cinema-mc-input')).toHaveValue('Cả nhà thả tim để có ghế VIP nhé!');
        await expect(mc.getByTestId('cinema-mc-character-count')).toHaveText('33/120');
        await expect(mc.getByRole('button', { name: 'Gửi', exact: true })).toBeEnabled();
        await expect(mc.getByRole('button', { name: 'Luôn ẩn' })).toHaveAttribute('title', 'Luôn ẩn: ẩn hình MC, vẫn đọc giọng');
      }
      await assertSection(page, 'poll', poll, layout, {
        statusPill: poll.locator('.cinema-p3-pill'), segmented: poll.getByRole('group', { name: 'Kiểu hiển thị bình chọn' }),
        primaryButton: poll.locator('.cinema-p3-btn.primary'), optionRows: poll.locator('.cinema-p3-option'), addOption: poll.locator('.cinema-p3-add'),
        barRows: poll.locator('.cinema-p3-bar'), totalLine: page.getByTestId('cinema-poll-total'),
      });
      if (scene === 2 || scene === 3) {
        const barWidths = await poll.locator('.cinema-p3-fill').evaluateAll((fills) => fills.map((fill) => (fill as HTMLElement).style.width));
        expect(barWidths).toEqual(['100%', '62.5%', '37.5%', '25%', '25%']);
      }
      const modal = page.locator('[data-p3="modal"]');
      if (layout.modal) {
        await assertSection(page, 'modal', modal, layout, {
          metrics: modal.locator('.load-board-metrics > .load-board-metric'), dialog: modal.getByRole('dialog'),
        });
      }
      await assertRect(page.getByTestId('cinema-playback-card'), (layout.playbackCard as SceneLayout).box, 'playbackCard.box');
    } else {
      await expect(page.getByTestId('load-board')).toHaveAttribute('data-source', 'mock');
      await expect(page.locator('[data-p3]:not([data-p3="load"])')).toHaveCount(0);
      const automatic = page.getByRole('group', { name: 'Bậc giảm tải' }).getByRole('button', { name: 'Tự động' });
      await expect(automatic).toHaveAttribute('aria-pressed', 'true');
      await expect(page.getByTestId('load-board-status')).toHaveText('L1 · TẢI CAO');
      const automaticStyle = await automatic.evaluate((button) => {
        const style = getComputedStyle(button);
        return { background: style.backgroundColor, color: style.color, opacity: style.opacity };
      });
      expect(automaticStyle).toEqual({ background: 'rgb(140, 200, 251)', color: 'rgb(21, 25, 52)', opacity: '1' });
      await assertSection(page, 'load', page.getByTestId('load-board'), layout, {
        statusPill: page.getByTestId('load-board-status'), segmented: page.getByRole('group', { name: 'Bậc giảm tải' }),
        metrics: page.locator('.quiz-load .load-board-metric'), advice: page.getByTestId('load-board-advice'),
      });
      const nextPanel = page.locator('.side-column > .leaderboard-panel');
      const quizLoadStyle = await page.locator('.side-column > [data-p3="load"]').evaluate((element) => {
        const style = getComputedStyle(element);
        return { backgroundImage: style.backgroundImage, borderColor: style.borderTopColor };
      });
      const nextPanelBackground = await nextPanel.evaluate((element) => getComputedStyle(element).backgroundImage);
      expect(quizLoadStyle.backgroundImage).toBe(nextPanelBackground);
      expect(quizLoadStyle.borderColor).toBe('rgb(125, 59, 46)');
      await assertRect(nextPanel, (layout.nextPanel as SceneLayout).box, 'nextPanel.box');
    }
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: join(screenshotDirectory, `scene-${scene}.png`), fullPage: true, animations: 'disabled' });
  }
  console.log(`[P3 bbox] maximum absolute deviation by scene: ${JSON.stringify(maximumDeviationByScene)}`);
  expect(layoutMismatches, layoutMismatches.join('\n')).toEqual([]);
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
  const library = page.getByTestId('cinema-library');
  await library.locator('#cinema-video-url').fill('https://media.example/trailer.mp4');
  await library.getByRole('button', { name: 'Thêm link' }).click();
  await expect(library.locator('[data-source="LINK"]')).toBeVisible();
  await library.locator('input[type="file"]').setInputFiles({ name: 'upload.mp4', mimeType: 'video/mp4', buffer: Buffer.alloc(1024) });
  await started;
  const fileJob = library.locator('[data-source="FILE"]');
  await expect(fileJob).toBeVisible();
  const selectButton = library.getByRole('button', { name: 'Chọn', exact: true }).first();
  await expect(selectButton).toBeEnabled();
  await selectButton.click();
  const chat = page.getByTestId('cinema-mc-panel');
  await chat.getByTestId('cinema-mc-input').fill('Chào cả nhà!');
  const sendButton = chat.getByRole('button', { name: 'Gửi', exact: true });
  await expect(sendButton).toBeEnabled();
  await sendButton.click();
  await expect(chat.getByTestId('cinema-mc-queue-item')).toHaveCount(1);
  await fileJob.getByRole('button', { name: 'Huỷ' }).click();
  await expect.poll(() => page.evaluate(() => (window as Window & { p3UploadAbortCount?: number }).p3UploadAbortCount)).toBe(1);
  releaseUpload?.();
});

test('YouTube page bị từ chối trước API; chặn mềm đóng bằng Escape và giữ allowChange', async ({ page }) => {
  const linkRequests: string[] = [];
  page.on('request', (request) => { if (request.url().includes('/api/cinema/media/link')) linkRequests.push(request.url()); });
  await openScene(page, 1);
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
  await page.setViewportSize({ width: layouts.viewport[0], height: layouts.viewport[1] });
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
  await expect(page.getByTestId('cinema-mc-panel')).toBeVisible();
  await expect(page.getByTestId('cinema-mc-input')).toHaveValue('');
  await expect(page.getByTestId('cinema-mc-character-count')).toHaveText('0/120');
  await expect(page.getByTestId('cinema-mc-panel').getByRole('button', { name: 'Gửi', exact: true })).toBeDisabled();
});
