import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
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
let originalCinemaTikTokFlag: string | undefined;
const e2eServerUrl = getE2eServerUrl();

test.beforeAll(async ({}, workerInfo) => {
  originalCinemaTikTokFlag = process.env.VITE_CINEMA_TIKTOK_SOURCE_CONTROL;
  process.env.VITE_CINEMA_TIKTOK_SOURCE_CONTROL = 'true';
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

test.afterAll(async () => {
  await dashboardServer?.close();
  if (originalCinemaTikTokFlag === undefined) delete process.env.VITE_CINEMA_TIKTOK_SOURCE_CONTROL;
  else process.env.VITE_CINEMA_TIKTOK_SOURCE_CONTROL = originalCinemaTikTokFlag;
});

test('upload nền đi vào đúng khối, không lẫn video phát; có thể bật làm nền và chữ không tràn', async ({ page }) => {
  const backgroundRecord = {
    id: 'e2e-background-waiting', label: 'Phong cho e2e', kind: 'LOCAL', usage: 'BACKGROUND', remoteId: null,
    fileName: 'phong-cho-e2e.mp4', mimeType: 'video/mp4', sizeBytes: 1_024, durationMs: 8_000,
    videoCodec: 'H.264', audioCodec: null, warning: null, source: 'FILE',
  };
  // Dashboard giải mã thử video trước khi đặt làm nền, nên file phải là video thật.
  const playableVideo = readFileSync(resolve(process.cwd(), 'tests/fixtures/cinema-probe.mp4'));
  await page.route('**/cinema/media/e2e-background-waiting', (route) => route.fulfill({ status: 200, contentType: 'video/mp4', body: playableVideo }));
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

async function openScene(page: Page, scene: number, viewport: [number, number] = fixture.viewport, extraQuery = '', adminToken?: string) {
  await page.setViewportSize({ width: viewport[0], height: viewport[1] });
  await page.addInitScript((nextAdminToken) => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem('quiz.setupDone', '1');
    if (nextAdminToken) sessionStorage.setItem('quiz.adminToken', nextAdminToken);
  }, adminToken);
  await page.goto(`${dashboardUrl}/?mock=1&cinema=1&p3=${scene}${extraQuery ? `&${extraQuery}` : ''}`);
  await expect(page.getByTestId('load-board')).toBeVisible();
  await expect(page.getByTestId('cinema-dashboard')).toBeVisible();
}

async function readP3CurrentSession(page: Page): Promise<string | null> {
  return page.evaluate(async () => {
    const moduleUrl = new URL('/src/api/mockClient.ts', window.location.origin).href;
    const loaded = await import(/* @vite-ignore */ moduleUrl) as { mockClient: { currentSession: () => Promise<string | null> } };
    return loaded.mockClient.currentSession();
  });
}

async function readP3MediaId(page: Page): Promise<string | null> {
  return page.evaluate(async () => {
    const moduleUrl = new URL('/src/cinemaApi.ts', window.location.origin).href;
    const loaded = await import(/* @vite-ignore */ moduleUrl) as { cinemaApi: { getState: () => Promise<{ cinema: { media: { mediaId: string | null } } }> } };
    return (await loaded.cinemaApi.getState()).cinema.media.mediaId;
  });
}

test('captures the whole MC tab while a Quiz session exists', async ({ page }) => {
  const output = 'E:/temp/c-0969';
  mkdirSync(output, { recursive: true });
  await openScene(page, 1, [1920, 1080]);
  expect(await readP3CurrentSession(page)).not.toBeNull();
  await page.getByRole('tab', { name: 'MC' }).click();
  await expect(page.getByTestId('cinema-mc-voice-status')).toHaveText('Chưa có giọng MC: chỉ hiện chữ. Mở lại game bằng CHAY_GAME.');
  await page.getByTestId('cinema-tabpanel').screenshot({
    path: join(output, 'mc-tab-with-quiz-session-1920x1080.png'),
    animations: 'disabled',
  });
});

test('loop switch and explicit status stay visible at 1920 and 1360 dashboard widths', async ({ page }) => {
  const output = 'E:/temp/c-0902-loop-switch';
  mkdirSync(output, { recursive: true });
  for (const [width, height] of [[1920, 1080], [1360, 900]] as const) {
    await openScene(page, 1, [width, height]);
    await page.getByRole('tab', { name: 'Video' }).click();
    const loop = page.getByRole('switch', { name: 'Lặp video' });
    await expect(loop).toBeVisible();
    await expect(loop).not.toBeChecked();
    const status = loop.locator('xpath=..').locator('strong');
    await expect(status).toHaveText('TẮT');
    const box = await loop.boundingBox();
    const statusBox = await status.boundingBox();
    expect(box).not.toBeNull();
    expect(statusBox).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(width);
    expect(statusBox!.width).toBeGreaterThan(0);
    await page.screenshot({ path: join(output, `loop-off-${width}x${height}.png`), fullPage: true, animations: 'disabled' });

    await loop.check();
    await expect(loop).toBeChecked();
    await expect(status).toHaveText('BẬT');
    await page.screenshot({ path: join(output, `loop-on-${width}x${height}.png`), fullPage: true, animations: 'disabled' });
  }
});

test('C-0918 kéo âm lượng không khoá điều khiển và gửi tối đa mỗi 200 ms', async ({ page }) => {
  test.setTimeout(30_000);
  const fxRequests: Array<{ at: number; volume: number | null }> = [];
  await page.route('**/api/cinema/fx', async (route) => {
    if (route.request().method() !== 'PATCH') return route.continue();
    const body = route.request().postDataJSON() as { commandId?: string; mainVideoVolumePercent?: number };
    fxRequests.push({ at: Date.now(), volume: body.mainVideoVolumePercent ?? null });
    await new Promise<void>((resolveDelay) => setTimeout(resolveDelay, 400));
    await route.fulfill({ status: 200, json: {
      ok: true, commandId: body.commandId ?? 'c-0918-volume', duplicate: false,
      appMode: 'CINEMA', modeEpoch: 1, revision: fxRequests.length + 1,
    } });
  });
  await openScene(page, 2, [1920, 1080], 'p3FxNetwork=1', 'e2e-token');
  await page.getByRole('tab', { name: 'Video' }).click();
  const slider = page.getByTestId('cinema-main-video-volume-slider');
  const value = page.getByTestId('cinema-main-video-volume-value');
  const pause = page.getByRole('button', { name: 'Tạm dừng', exact: true });
  await expect(slider).toHaveValue('100');
  await expect(slider).toBeEnabled();
  await expect(pause).toBeEnabled();
  await page.evaluate(() => {
    const observed: string[] = [];
    (window as Window & { __c0918DisabledChanges?: string[] }).__c0918DisabledChanges = observed;
    const targets: Array<[string, HTMLInputElement | HTMLButtonElement | undefined]> = [
      ['volume', document.querySelector<HTMLInputElement>('[data-testid="cinema-main-video-volume-slider"]') ?? undefined],
      ['pause', [...document.querySelectorAll<HTMLButtonElement>('button')].find((button) => button.textContent?.trim() === 'Tạm dừng')],
    ];
    for (const [name, element] of targets) {
      if (!element) throw new Error(`Thiếu điều khiển ${name}.`);
      new MutationObserver(() => { if (element.disabled) observed.push(name); })
        .observe(element, { attributes: true, attributeFilter: ['disabled'] });
    }
  });

  await slider.scrollIntoViewIfNeeded();
  const box = await slider.boundingBox();
  expect(box).not.toBeNull();
  const y = box!.y + box!.height / 2;
  const startX = box!.x + box!.width - 5;
  const endX = box!.x + box!.width * 0.2;
  const dragValues: number[] = [];
  await page.mouse.move(startX, y);
  await page.mouse.down();
  for (let step = 1; step <= 6; step += 1) {
    await page.mouse.move(startX + (endX - startX) * step / 6, y);
    await page.waitForTimeout(250);
    dragValues.push(Number(await slider.inputValue()));
    await expect(slider).toBeEnabled();
    await expect(pause).toBeEnabled();
  }
  await page.mouse.up();
  expect(dragValues, JSON.stringify({ box, dragValues })).toHaveLength(6);
  expect(dragValues.at(-1), JSON.stringify({ box, dragValues })).toBeLessThan(40);
  await expect.poll(() => fxRequests.at(-1)?.volume ?? -1, { timeout: 5_000 }).toBe(Number(await slider.inputValue()));
  const finalVolume = Number(await slider.inputValue());
  await expect(value).toHaveText(`${finalVolume}%`);
  expect(fxRequests.length).toBeGreaterThan(0);
  expect(fxRequests.at(-1)?.volume).toBe(finalVolume);
  expect(fxRequests.slice(1).every((request, index) => request.at - fxRequests[index]!.at >= 200)).toBe(true);
  expect(await page.evaluate(() => (window as Window & { __c0918DisabledChanges?: string[] }).__c0918DisabledChanges ?? [])).toEqual([]);
  await expect(page.getByText('Đã cập nhật cài đặt Cinema.', { exact: true })).toHaveCount(0);
});

test('hàng tua và âm lượng không cắt chữ, giữ đủ bề rộng slider ở video dài tại mọi viewport', async ({ browser }) => {
  const output = 'E:/temp/c-0934';
  mkdirSync(output, { recursive: true });
  const context = await browser.newContext({ deviceScaleFactor: 2 });
  const page = await context.newPage();
  try {
    for (const [width, height] of [[1920, 1080], [1600, 900], [1440, 900], [1360, 900]] as const) {
      await openScene(page, 2, [width, height], 'p3DurationMs=7200000');
      await page.getByRole('tab', { name: 'Video' }).click();
      const row = page.locator('.cinema-seek-row');
      const seek = page.getByTestId('cinema-seek-slider');
      const volume = page.getByTestId('cinema-main-video-volume-slider');
      const preview = page.getByTestId('cinema-seek-time');
      await expect(page.getByTestId('cinema-playback-clock')).toContainText('/ 120:00');
      await expect(seek).toBeEnabled();
      await expect(volume).toBeEnabled();

      await seek.focus();
      await page.keyboard.down('ArrowRight');
      await expect(preview).toContainText('Tua tới');

      const layout = await row.evaluate((element) => {
        const measure = (target: Element | null) => {
          if (!(target instanceof HTMLElement)) return null;
          const rect = target.getBoundingClientRect();
          return { width: rect.width, clientWidth: target.clientWidth, scrollWidth: target.scrollWidth };
        };
        const visibleText = Array.from(element.querySelectorAll<HTMLElement>('span, label, output, button'))
          .filter((target) => target.getBoundingClientRect().width > 0 && target.textContent?.trim())
          .map((target) => {
            const rect = target.getBoundingClientRect();
            return { text: target.textContent?.trim(), width: rect.width, clientWidth: target.clientWidth, scrollWidth: target.scrollWidth };
          });
        return {
          row: measure(element),
          seek: measure(element.querySelector('[data-testid="cinema-seek-slider"]')),
          volume: measure(element.querySelector('[data-testid="cinema-main-video-volume-slider"]')),
          visibleText,
          outputOcclusion: (() => {
            const target = element.querySelector<HTMLElement>('[data-testid="cinema-main-video-volume-value"]');
            if (!target) return null;
            const rect = target.getBoundingClientRect();
            const points: Array<[number, number]> = [
              [rect.left + rect.width / 2, rect.top + rect.height / 2],
              [rect.left + rect.width * 0.8, rect.top + rect.height / 2],
              [rect.left + rect.width / 2, rect.top + rect.height * 0.8],
            ];
            const box = (selector: string) => {
              const boxElement = document.querySelector<HTMLElement>(selector);
              if (!boxElement) return null;
              const bounds = boxElement.getBoundingClientRect();
              return { left: bounds.left, right: bounds.right, top: bounds.top, bottom: bounds.bottom };
            };
            return {
              output: { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom },
              row: box('.cinema-seek-row'),
              card: box('[data-testid="cinema-playback-card"]'),
              poll: box('[data-testid="cinema-poll-panel"]'),
              hits: points.map(([x, y]) => {
                const top = document.elementFromPoint(x, y);
                return top instanceof HTMLElement
                  ? { tag: top.tagName, className: top.className, testId: top.dataset.testid }
                  : null;
              }),
            };
          })(),
        };
      });
      expect(layout.seek?.width, `${width}px seek range width: ${JSON.stringify(layout)}`).toBeGreaterThanOrEqual(80);
      expect(layout.volume?.width, `${width}px volume range width: ${JSON.stringify(layout)}`).toBeGreaterThanOrEqual(80);
      expect(layout.row!.scrollWidth, `${width}px row overflow: ${JSON.stringify(layout)}`).toBeLessThanOrEqual(layout.row!.clientWidth + 1);
      expect(layout.visibleText.filter((item) => (item.scrollWidth ?? 0) > (item.clientWidth ?? 0) + 1), `${width}px clipped text: ${JSON.stringify(layout.visibleText)}`).toEqual([]);
      expect(layout.outputOcclusion, `${width}px volume output hit test`).not.toBeNull();
      expect(layout.outputOcclusion!.hits.every((hit) => hit?.testId === 'cinema-main-video-volume-value'), `${width}px volume output is covered: ${JSON.stringify(layout.outputOcclusion)}`).toBe(true);
      if (width === 1920 || width === 1360) {
        const card = page.getByTestId('cinema-playback-card');
        const volumeOutput = page.getByTestId('cinema-main-video-volume-value');
        const cardBox = await card.boundingBox();
        const outputBox = await volumeOutput.boundingBox();
        expect(cardBox, `${width}px playback card`).not.toBeNull();
        expect(outputBox, `${width}px volume output`).not.toBeNull();
        expect(outputBox!.x, `${width}px volume output left edge`).toBeGreaterThanOrEqual(cardBox!.x + 8);
        expect(outputBox!.x + outputBox!.width, `${width}px volume output right edge`).toBeLessThanOrEqual(cardBox!.x + cardBox!.width - 8);
        await page.screenshot({ path: join(output, `playback-card-${width}x${height}-2x.png`), clip: cardBox!, animations: 'disabled' });
        const rowBox = await row.boundingBox();
        expect(rowBox).not.toBeNull();
        await page.screenshot({ path: join(output, `seek-volume-row-${width}x${height}-2x.png`), clip: rowBox!, animations: 'disabled' });
      }
      await page.keyboard.up('ArrowRight');
    }
  } finally {
    await context.close();
  }
});

test('C-1057 fits the 900–1100 px Cinema dashboard and preserves layout above 1100 px', async ({ page }) => {
  const output = 'E:/temp/c-1057';
  mkdirSync(output, { recursive: true });
  const measurements: Array<Record<string, unknown>> = [];
  for (const width of [899, 900, 1000, 1100, 1101, 1366]) {
    await openScene(page, 2, [width, 900]);
    const layout = await page.evaluate(() => {
      const grid = document.querySelector<HTMLElement>('.cinema-dashboard-grid')!;
      const controlCard = document.querySelector<HTMLElement>('.cinema-control-card')!;
      const hype = document.querySelector<HTMLElement>('.cinema-hype-control')!;
      const hypeActions = document.querySelector<HTMLElement>('.cinema-hype-actions')!;
      const hypeEnergy = document.querySelector<HTMLElement>('.cinema-hype-energy')!;
      const preview = document.querySelector<HTMLElement>('.cinema-preview')!;
      const tabs = document.querySelector<HTMLElement>('.cinema-tab-list')!;
      const mcVoiceStatus = document.querySelector<HTMLElement>('.cinema-mc-voice-status')!;
      const box = (element: Element) => {
        const rect = element.getBoundingClientRect();
        return { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom, width: rect.width, height: rect.height };
      };
      const hypeActionsBox = box(hypeActions);
      const hypeEnergyBox = box(hypeEnergy);
      const children = Array.from(grid.children).filter((element) => (element as HTMLElement).getBoundingClientRect().width > 0).map(box);
      const overlaps: Array<[number, number]> = [];
      for (let left = 0; left < children.length; left += 1) for (let right = left + 1; right < children.length; right += 1) {
        const a = children[left]!;
        const b = children[right]!;
        if (a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top) overlaps.push([left, right]);
      }
      const clippedText = Array.from(grid.querySelectorAll<HTMLElement>('h1,h2,h3,p,span,b,strong,label,small,dt,dd,button'))
        .filter((element) => element.getBoundingClientRect().width > 0 && element.getBoundingClientRect().height > 0
          && element.textContent?.trim() && element.scrollWidth > element.clientWidth + 1)
        .map((element) => element.textContent?.trim().slice(0, 80));
      return {
        pageWidth: document.documentElement.scrollWidth,
        gridWidth: grid.clientWidth,
        gridColumns: getComputedStyle(grid).gridTemplateColumns,
        controlCardWidth: controlCard.clientWidth,
        hypeWidth: box(hype).width,
        hypeToPreviewGap: box(preview).top - box(hype).bottom,
        tabsToMcVoiceGap: box(mcVoiceStatus).top - box(tabs).bottom,
        hypeActionsEnergyCenterDelta: Math.abs(
          (hypeActionsBox.top + hypeActionsBox.bottom) / 2 - (hypeEnergyBox.top + hypeEnergyBox.bottom) / 2,
        ),
        children,
        overlaps,
        clippedText,
      };
    });
    measurements.push({ width, ...layout });
    expect(layout.pageWidth, `${width}px horizontal page scroll`).toBeLessThanOrEqual(width);
    expect(layout.overlaps, `${width}px overlapping dashboard columns`).toEqual([]);
    expect(layout.clippedText, `${width}px clipped dashboard text`).toEqual([]);
    if (width >= 900 && width <= 1100) expect(layout.gridColumns.trim().split(/\s+/u), `${width}px one-column layout`).toHaveLength(1);
    if (width <= 1100) {
      expect(layout.hypeToPreviewGap, `${width}px Quẩy-to-preview gap`).toBeGreaterThanOrEqual(10);
      expect(layout.tabsToMcVoiceGap, `${width}px tabs-to-MC status gap`).toBeGreaterThanOrEqual(10);
    }
    if (width >= 900 && width <= 1100) {
      expect(layout.hypeWidth, `${width}px Quẩy control should span the playback card`).toBeGreaterThanOrEqual(layout.controlCardWidth - 50);
      expect(layout.hypeActionsEnergyCenterDelta, `${width}px energy should stay aligned with buttons`).toBeLessThanOrEqual(10);
    }
    if (width === 900 || width === 1000 || width === 1100)
      await page.screenshot({ path: join(output, `cinema-${width}px.png`), fullPage: true, animations: 'disabled' });
  }
  writeFileSync(join(output, 'responsive-measurements.json'), `${JSON.stringify(measurements, null, 2)}\n`);
});

test('C-1058 stacks Cinema notices with a 12 px gap and no overlap', async ({ page }) => {
  await openScene(page, 1, [1366, 900]);
  await expect(page.getByTestId('cinema-notice-stack')).toBeAttached();
  const layout = await page.evaluate(() => {
    const stack = document.createElement('div');
    stack.className = 'cinema-notice-stack';
    for (const text of [
      'Kết nối TikTok đang được cập nhật.',
      'Máy chủ chưa phản hồi, đang thử lại.',
      'Đổi sang Cinema bằng nút trên cùng để phát và điều khiển video.',
    ]) {
      const notice = document.createElement('div');
      notice.className = 'cinema-toast cinema-toast-info';
      notice.textContent = text;
      stack.append(notice);
    }
    document.body.append(stack);
    const boxes = Array.from(stack.children).map((notice) => {
      const rect = notice.getBoundingClientRect();
      return { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right, width: rect.width };
    });
    const gaps = boxes.slice(1).map((box, index) => box.top - boxes[index]!.bottom);
    const result = { boxes, gaps, viewportWidth: window.innerWidth, pageWidth: document.documentElement.scrollWidth };
    stack.remove();
    return result;
  });

  expect(layout.boxes).toHaveLength(3);
  expect(layout.pageWidth).toBeLessThanOrEqual(layout.viewportWidth);
  for (const box of layout.boxes) {
    expect(box.left).toBeGreaterThanOrEqual(0);
    expect(box.right).toBeLessThanOrEqual(layout.viewportWidth);
    expect(box.width).toBeGreaterThan(0);
  }
  for (const gap of layout.gaps) expect(gap).toBeGreaterThanOrEqual(12);
});

test('đổi nguồn TikTok ngay ở Cinema sau khi xác nhận dừng phiên, giữ video đang chọn', async ({ page }) => {
  await openScene(page, 1, [1920, 1080], 'p3LiveSource=former_account');
  const sessionBefore = await readP3CurrentSession(page);
  expect(sessionBefore).not.toBeNull();
  await page.getByRole('tab', { name: 'Hệ thống' }).click();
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
  await expect.poll(() => readP3CurrentSession(page)).toBeNull();
  await expect(page.getByRole('switch', { name: 'Đổi giữa Quiz và Cinema' })).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator('[data-testid="cinema-playback-card"] h2')).toHaveText(selectedVideo ?? '');
  await page.screenshot({ path: join(backgroundUiScreenshotDirectory, 'cinema-tiktok-source-connected.png'), fullPage: true, animations: 'disabled' });

  await connection.getByRole('button', { name: 'Ngắt' }).click();
  const disconnectConfirmation = page.getByRole('dialog');
  await expect(disconnectConfirmation).toContainText('Ngắt nguồn TikTok @next_account');
  await disconnectConfirmation.getByRole('button', { name: 'Tiếp tục' }).click();
  await expect(connection).toContainText('Chưa kết nối');
  await expect(page.locator('[data-testid="cinema-playback-card"] h2')).toHaveText(selectedVideo ?? '');

  for (const [width, height] of [[1920, 1080], [1600, 900], [1360, 768]] as const) {
    await page.setViewportSize({ width, height });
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
    expect(layout.pageWidth, `${width}×${height} page overflow`).toBeLessThanOrEqual(width);
    expect(layout.cardScrollWidth, `${width}×${height} card overflow`).toBeLessThanOrEqual(layout.cardClientWidth + 1);
    expect(layout.formStatusOverlap, `${width}×${height} form/status overlap`).toBe(false);
    expect(layout.clippedText, `${width}×${height} clipped text`).toEqual([]);
  }
});

test('C-1057 connect/disconnect keeps the playing video, open poll and audience seating intact', async ({ page }) => {
  await openScene(page, 2, [1920, 1080]);
  const playbackCard = page.getByTestId('cinema-playback-card');
  const selectedVideo = await playbackCard.locator('h2').textContent();
  const poll = page.getByTestId('cinema-poll-panel');
  const pollRows = poll.getByTestId('cinema-poll-bar-row');
  await expect(page.getByRole('button', { name: 'Tạm dừng' })).toBeEnabled();
  await expect(poll).toContainText('Bạn là fan của KOL nào?');
  await expect(pollRows).not.toHaveCount(0);
  const initialPollRows = await pollRows.allTextContents();

  await page.getByRole('tab', { name: 'Khán giả' }).click();
  const variantA = page.getByRole('group', { name: 'Phương án khán giả' }).getByRole('button', { name: 'A' });
  await expect(variantA).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('tab', { name: 'Hệ thống' }).click();
  const connection = page.getByTestId('cinema-tiktok-connection');
  await page.getByTestId('cinema-tiktok-username').fill('@source_default');
  await connection.getByRole('button', { name: 'Kết nối', exact: true }).click();
  await expect(connection).toContainText('Đang kết nối');
  await expect(connection.getByRole('button', { name: 'Kết nối', exact: true })).toBeEnabled();

  const assertCinemaState = async () => {
    await expect(page.getByRole('button', { name: 'Tạm dừng' })).toBeEnabled();
    await expect(playbackCard.locator('h2')).toHaveText(selectedVideo ?? '');
    await expect(poll).toContainText('Bạn là fan của KOL nào?');
    await expect(pollRows).toHaveText(initialPollRows);
    await page.getByRole('tab', { name: 'Khán giả' }).click();
    await expect(page.getByRole('group', { name: 'Phương án khán giả' }).getByRole('button', { name: 'A' })).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('tab', { name: 'Hệ thống' }).click();
  };
  await assertCinemaState();
  await connection.getByRole('button', { name: 'Ngắt', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Tiếp tục' }).click();
  await expect(connection).toContainText('Chưa kết nối');
  await expect(connection.getByRole('button', { name: 'Kết nối' })).toBeEnabled();
  await assertCinemaState();
});

test('C-1057 reports TikTok connection failures and releases the busy buttons', async ({ page }) => {
  await openScene(page, 1, [1920, 1080]);
  await page.getByRole('tab', { name: 'Hệ thống' }).click();
  const connection = page.getByTestId('cinema-tiktok-connection');
  const setMockConnect = (result: 'reject' | 'success') => page.evaluate(async (nextResult) => {
    const moduleUrl = new URL('/src/cinemaApi.ts', window.location.origin).href;
    const loaded = await import(/* @vite-ignore */ moduleUrl) as { cinemaApi: { connectLive: (token: string, username: string) => Promise<unknown> } };
    loaded.cinemaApi.connectLive = nextResult === 'reject'
      ? async () => { throw new TypeError('Failed to fetch'); }
      : async () => ({ ok: true, source: 'TIKTOK', status: 'CONNECTED' });
  }, result);
  await setMockConnect('reject');
  await page.getByTestId('cinema-tiktok-username').fill('@first_account');
  await connection.getByRole('button', { name: 'Kết nối' }).click();
  await expect(page.locator('.cinema-toast[role="alert"]')).toContainText('Bước kết nối TikTok @first_account thất bại: Mất kết nối mạng hoặc máy chủ chưa phản hồi.');
  await expect(connection.getByRole('button', { name: 'Kết nối' })).toBeEnabled();

  await setMockConnect('success');
  await connection.getByRole('button', { name: 'Kết nối' }).click();
  await expect(connection).toContainText('Đang kết nối');
  await page.evaluate(async () => {
    const moduleUrl = new URL('/src/cinemaApi.ts', window.location.origin).href;
    const loaded = await import(/* @vite-ignore */ moduleUrl) as { cinemaApi: { disconnectLive: (token: string) => Promise<unknown> } };
    loaded.cinemaApi.disconnectLive = async () => { throw new TypeError('Failed to fetch'); };
  });
  await connection.getByRole('button', { name: 'Ngắt' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Tiếp tục' }).click();
  await expect(page.locator('.cinema-toast[role="alert"]')).toContainText('Bước ngắt TikTok thất bại: Mất kết nối mạng hoặc máy chủ chưa phản hồi.');
  await expect(connection.getByRole('button', { name: 'Ngắt' })).toBeEnabled();
});

test('huỷ xác nhận nguồn LIVE đang dùng giữ nguyên phiên Quiz và nguồn TikTok', async ({ page }) => {
  await openScene(page, 1, [1920, 1080], 'p3LiveSource=former_account');
  const sessionBefore = await readP3CurrentSession(page);
  expect(sessionBefore).not.toBeNull();
  await page.getByRole('tab', { name: 'Hệ thống' }).click();
  const connection = page.getByTestId('cinema-tiktok-connection');
  await page.getByTestId('cinema-tiktok-username').fill('@next_account');
  await connection.getByRole('button', { name: 'Kết nối' }).click();

  const confirmation = page.getByRole('dialog', { name: 'Xác nhận thao tác' });
  await expect(confirmation).toContainText('dừng phiên Quiz đang chạy');
  await confirmation.getByRole('button', { name: 'Huỷ', exact: true }).click();

  await expect(confirmation).toHaveCount(0);
  await expect.poll(() => readP3CurrentSession(page)).toBe(sessionBefore);
  await expect(connection).toContainText('Đang được phiên khác sử dụng');
  await expect(connection).toContainText('@former_account');
});

test('giữ nguyên mediaId khác null sau khi xác nhận đổi nguồn LIVE', async ({ page }) => {
  await openScene(page, 2, [1920, 1080], 'p3LiveSource=former_account');
  const mediaIdBefore = await readP3MediaId(page);
  expect(mediaIdBefore).toBe('p3-file-awards');
  await page.getByRole('tab', { name: 'Hệ thống' }).click();
  const connection = page.getByTestId('cinema-tiktok-connection');
  await page.getByTestId('cinema-tiktok-username').fill('@next_account');
  await connection.getByRole('button', { name: 'Kết nối' }).click();

  const confirmation = page.getByRole('dialog', { name: 'Xác nhận thao tác' });
  await expect(confirmation).toContainText('dừng phiên Quiz đang chạy');
  await confirmation.getByRole('button', { name: 'Tiếp tục', exact: true }).click();
  await expect(connection).toContainText('@next_account');
  await expect.poll(() => readP3MediaId(page)).toBe(mediaIdBefore);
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
