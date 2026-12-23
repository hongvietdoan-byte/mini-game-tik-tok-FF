import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { createServer, type ViteDevServer } from '../../apps/dashboard/node_modules/vite/dist/node/index.js';
import { getE2eServerUrl } from './server-config';

let dashboardUrl = '';
let dashboardServer: ViteDevServer | undefined;
const e2eServerUrl = getE2eServerUrl();
const outputDirectory = process.env.C0986_OUTPUT_DIR?.trim() || 'E:\\temp\\c-0986';
const musicStatusScreenshotDirectory = 'E:\\temp\\c-0992';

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
  if (!address || typeof address === 'string') throw new Error('Không lấy được cổng dashboard C-0907 E2E.');
  dashboardUrl = `http://127.0.0.1:${address.port}`;
  mkdirSync(outputDirectory, { recursive: true });
});

test.afterAll(async () => { await dashboardServer?.close(); });

async function openVideoControls(page: Page, viewport: [number, number], energy = 45) {
  await page.setViewportSize({ width: viewport[0], height: viewport[1] });
  await page.addInitScript(() => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem('quiz.setupDone', '1');
  });
  await page.goto(`${dashboardUrl}/?mock=1&cinema=1&p3=1&p3HypeEnergy=${energy}`);
  await expect(page.getByTestId('cinema-dashboard')).toBeVisible();
  await page.getByRole('tab', { name: 'Video' }).click();
  await expect(page.getByTestId('cinema-playback-card')).toBeVisible();
}

test('C-0986 exposes the Quẩy switch and one fixed-width party button at four operator widths', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-22T13:00:00.000Z') });
  for (const viewport of [[900, 900], [1_100, 900], [1_360, 900], [1_920, 1_080]] as const) {
    await openVideoControls(page, [viewport[0], viewport[1]]);
    const toggle = page.getByTestId('cinema-hype-toggle');
    const control = page.getByTestId('cinema-hype-control');
    const energy = page.getByTestId('cinema-hype-energy');
    const help = page.getByTestId('cinema-hype-help');
    await expect(toggle).toHaveAttribute('aria-checked', 'false');
    await expect(toggle).toHaveText('ĐANG TẮT');
    expect(await toggle.evaluate((node) => Number.parseFloat(getComputedStyle(node).fontSize))).toBeGreaterThanOrEqual(13);
    await expect(help).toHaveText('Người xem gõ "quẩy" để nhún và giơ đèn · bật tới khi bạn tắt');
    const party = page.getByTestId('cinema-hype-party');
    await expect(party).toBeDisabled();
    await expect(party).toHaveAttribute('title', 'Bật Quẩy trước');
    const helpMetrics = await help.evaluate((node) => ({
      fontSize: Number.parseFloat(getComputedStyle(node).fontSize),
      lineHeight: Number.parseFloat(getComputedStyle(node).lineHeight),
      height: node.getBoundingClientRect().height,
    }));
    expect(helpMetrics.fontSize).toBeGreaterThanOrEqual(13);
    if (viewport[0] <= 1_360) expect(Math.ceil(helpMetrics.height / helpMetrics.lineHeight)).toBeLessThanOrEqual(3);
    await expect(energy).toContainText('45 %');
    await control.scrollIntoViewIfNeeded();

    const bounds = await page.evaluate(() => ({
      viewportWidth: window.innerWidth,
      documentWidth: document.documentElement.scrollWidth,
      control: (() => {
        const { x, right, y, bottom } = document.querySelector<HTMLElement>('[data-testid="cinema-hype-control"]')!.getBoundingClientRect();
        return { x, right, y, bottom };
      })(),
    }));
    expect(bounds.documentWidth).toBeLessThanOrEqual(bounds.viewportWidth);
    expect(bounds.control.x).toBeGreaterThanOrEqual(0);
    expect(bounds.control.right).toBeLessThanOrEqual(bounds.viewportWidth);
    expect(bounds.control.y).toBeGreaterThanOrEqual(-1);
    expect(bounds.control.bottom).toBeLessThanOrEqual(viewport[1] + 1);

    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-checked', 'true');
    await expect(toggle).toHaveText('ĐANG BẬT');
    const activeColor = await toggle.evaluate((node) => getComputedStyle(node).backgroundColor);
    expect(activeColor).toBe('rgb(255, 227, 125)');
    await expect(energy).toContainText('45 %');
    await expect(party).toBeEnabled();
    await expect(party).toHaveAttribute('title', 'Bật cả rạp quẩy trong 10 giây');
    const partyDimensions = await party.evaluate((node) => ({
      width: node.getBoundingClientRect().width,
      height: node.getBoundingClientRect().height,
      title: node.getAttribute('title'),
      switchGap: node.getBoundingClientRect().left - document.querySelector<HTMLElement>('[data-testid="cinema-hype-toggle"]')!.getBoundingClientRect().right,
      sameRowAsSwitch: node.getBoundingClientRect().top === document.querySelector<HTMLElement>('[data-testid="cinema-hype-toggle"]')!.getBoundingClientRect().top,
      withinControl: node.getBoundingClientRect().right <= document.querySelector<HTMLElement>('[data-testid="cinema-hype-control"]')!.getBoundingClientRect().right,
    }));
    expect(partyDimensions.width).toBe(126);
    expect(partyDimensions.height).toBe(34);
    expect(partyDimensions.switchGap).toBe(12);
    expect(partyDimensions.sameRowAsSwitch).toBe(true);
    expect(partyDimensions.withinControl).toBe(true);
    await party.click();
    await expect(party).toBeDisabled();
    await expect(party).toHaveAttribute('title', /Đang quẩy · (?:10|[1-9])s/u);
    await expect(party).toHaveText(/Đang quẩy · (?:10|[1-9])s/u);
    expect(await party.evaluate((node) => node.scrollWidth)).toBeLessThanOrEqual(126);
    await page.clock.runFor(10_100);
    await expect(party).toBeEnabled();
    await expect(party).toHaveText('Cả rạp quẩy');
    await page.screenshot({
      path: join(outputDirectory, `dashboard-hype-${viewport[0]}x${viewport[1]}.png`),
      fullPage: true,
      animations: 'disabled',
    });
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-checked', 'false');
    await expect(toggle).toHaveText('ĐANG TẮT');
    await expect(party).toBeDisabled();
    await expect(party).toHaveAttribute('title', 'Bật Quẩy trước');
    await page.screenshot({
      path: join(outputDirectory, `dashboard-hype-off-${viewport[0]}x${viewport[1]}.png`),
      fullPage: true,
      animations: 'disabled',
    });
  }
});

test('C-1024 keeps energy 0, 45, and 100 percent inside Quẩy cùng MV at operator zoom widths', async ({ browser, page }) => {
  test.setTimeout(60_000);
  const zoomContext = await browser.newContext({ viewport: { width: 1_536, height: 864 }, deviceScaleFactor: 1.25 });
  const zoomPage = await zoomContext.newPage();
  try {
    const layouts = [
      { label: '1920x1080', viewport: [1_920, 1_080] as [number, number], target: page },
      { label: '1920-zoom-125', viewport: [1_536, 864] as [number, number], target: zoomPage },
      { label: '1360x1000', viewport: [1_360, 1_000] as [number, number], target: page },
    ];
    for (const layout of layouts) for (const energyValue of [0, 45, 100]) {
      await openVideoControls(layout.target, layout.viewport, energyValue);
      const control = layout.target.getByTestId('cinema-hype-control');
      const energy = layout.target.getByTestId('cinema-hype-energy');
      await expect(energy).toHaveText(`Độ cháy ${energyValue} %`);
      const bounds = await layout.target.evaluate(() => {
        const controlNode = document.querySelector<HTMLElement>('[data-testid="cinema-hype-control"]');
        const energyNode = document.querySelector<HTMLElement>('[data-testid="cinema-hype-energy"]');
        const card = document.querySelector<HTMLElement>('[data-testid="cinema-playback-card"]');
        if (!controlNode || !energyNode || !card) throw new Error('Thiếu khung điều khiển MV để đo bbox.');
        const controlRect = controlNode.getBoundingClientRect();
        const energyRect = energyNode.getBoundingClientRect();
        const cardRect = card.getBoundingClientRect();
        const style = getComputedStyle(controlNode);
        const leftInset = Number.parseFloat(style.borderLeftWidth) + Number.parseFloat(style.paddingLeft);
        const rightInset = Number.parseFloat(style.borderRightWidth) + Number.parseFloat(style.paddingRight);
        return {
          control: { left: controlRect.left, right: controlRect.right },
          energy: { left: energyRect.left, right: energyRect.right, scrollWidth: energyNode.scrollWidth, clientWidth: energyNode.clientWidth },
          card: { left: cardRect.left, right: cardRect.right },
          leftInset, rightInset, viewportWidth: document.documentElement.clientWidth,
          documentWidth: document.documentElement.scrollWidth,
        };
      });
      expect(bounds.documentWidth, `${layout.label} energy=${energyValue}: page width`).toBeLessThanOrEqual(bounds.viewportWidth);
      expect(bounds.control.left, `${layout.label} energy=${energyValue}: control left`).toBeGreaterThanOrEqual(bounds.card.left - 1);
      expect(bounds.control.right, `${layout.label} energy=${energyValue}: control right`).toBeLessThanOrEqual(bounds.card.right + 1);
      expect(bounds.energy.left, `${layout.label} energy=${energyValue}: energy left`).toBeGreaterThanOrEqual(bounds.control.left + bounds.leftInset - 1);
      expect(bounds.energy.right, `${layout.label} energy=${energyValue}: energy right`).toBeLessThanOrEqual(bounds.control.right - bounds.rightInset + 1);
      expect(bounds.energy.scrollWidth).toBeLessThanOrEqual(bounds.energy.clientWidth + 1);
      if (layout.label === '1920x1080' && energyValue === 100) {
        const cropPath = 'E:\\temp\\c-1024\\cinema-hype-energy-100-1920.png';
        mkdirSync('E:\\temp\\c-1024', { recursive: true });
        await control.locator('xpath=..').screenshot({ path: cropPath, animations: 'disabled' });
        console.info(`C-1024 100% energy crop: ${cropPath}`);
      }
    }
  } finally {
    await zoomContext.close();
  }
});

test('C-1020 captures the MUSIC button and longest beat status at five operator sizes', async ({ browser, page }) => {
  test.setTimeout(60_000);
  mkdirSync(musicStatusScreenshotDirectory, { recursive: true });
  async function prepareMusicStatusPage(target: Page, viewport: [number, number]) {
    await target.setViewportSize({ width: viewport[0], height: viewport[1] });
    await target.addInitScript(() => {
      localStorage.clear();
      sessionStorage.clear();
      localStorage.setItem('quiz.setupDone', '1');
    });
    await target.goto(`${dashboardUrl}/?mock=1&cinema=1&p3=2`);
    await expect(target.getByTestId('cinema-dashboard')).toBeVisible();
    await target.getByRole('tab', { name: 'Video' }).click();
    await target.evaluate(async () => {
      const moduleUrl = new URL('/src/cinemaApi.ts', window.location.origin).href;
      const loaded = await import(/* @vite-ignore */ moduleUrl) as {
        cinemaApi: { listMedia: (token: string) => Promise<{ media: Array<{ id: string; beatStatus?: string }> }> };
      };
      const media = await loaded.cinemaApi.listMedia('');
      const selected = media.media.find((item) => item.id === 'p3-file-awards');
      if (!selected) throw new Error('Thiếu video P3 đang phát cho ảnh C-1020.');
      selected.beatStatus = 'LOW_CONFIDENCE';
    });
    await target.getByTestId('cinema-hype-led-toggle').click();
    const musicButton = target.getByTestId('cinema-hype-led-music');
    await expect(musicButton).toBeEnabled();
    await musicButton.click();
    await expect(musicButton).toHaveAttribute('aria-pressed', 'true');
    await expect(target.getByTestId('cinema-hype-led-beat-status')).toHaveText('MV này khó bắt nhịp, đèn chạy tốc độ Vừa');
  }

  async function captureMusicStatus(target: Page, filename: string) {
    const panel = target.getByTestId('cinema-hype-led-panel');
    await target.getByTestId('cinema-hype-led-music').scrollIntoViewIfNeeded();
    const metrics = await panel.evaluate((element) => {
      const speedButtons = Array.from(element.querySelectorAll<HTMLElement>('.cinema-hype-led-speeds button'));
      const status = element.querySelector<HTMLElement>('[data-testid="cinema-hype-led-beat-status"]');
      if (!status) throw new Error('Thiếu trạng thái beatStatus để chụp C-1020.');
      const statusBounds = status.getBoundingClientRect();
      return {
        panelWidth: element.clientWidth,
        panelScrollWidth: element.scrollWidth,
        statusText: status.textContent?.trim(),
        statusInsidePanel: statusBounds.left >= element.getBoundingClientRect().left - 1 && statusBounds.right <= element.getBoundingClientRect().right + 1,
        statusOverlapsButton: speedButtons.some((button) => {
          const bounds = button.getBoundingClientRect();
          return statusBounds.left < bounds.right && statusBounds.right > bounds.left
            && statusBounds.top < bounds.bottom && statusBounds.bottom > bounds.top;
        }),
      };
    });
    expect(metrics.statusText).toBe('MV này khó bắt nhịp, đèn chạy tốc độ Vừa');
    expect(metrics.panelScrollWidth).toBeLessThanOrEqual(metrics.panelWidth + 1);
    expect(metrics.statusInsidePanel).toBe(true);
    expect(metrics.statusOverlapsButton).toBe(false);
    await target.screenshot({ path: join(musicStatusScreenshotDirectory, filename), fullPage: true, animations: 'disabled' });
  }

  await prepareMusicStatusPage(page, [1_920, 1_000]);
  await captureMusicStatus(page, 'music-status-1920x1000.png');
  await page.setViewportSize({ width: 1_360, height: 1_000 });
  await captureMusicStatus(page, 'music-status-1360x1000.png');
  await page.setViewportSize({ width: 1_100, height: 1_000 });
  await captureMusicStatus(page, 'music-status-1100x1000.png');
  await page.setViewportSize({ width: 900, height: 1_000 });
  await captureMusicStatus(page, 'music-status-900x1000.png');

  const zoomContext = await browser.newContext({ viewport: { width: 1_536, height: 800 }, deviceScaleFactor: 1.25 });
  try {
    const zoomPage = await zoomContext.newPage();
    await prepareMusicStatusPage(zoomPage, [1_536, 800]);
    await captureMusicStatus(zoomPage, 'music-status-1920-zoom-125.png');
  } finally {
    await zoomContext.close();
  }
});
