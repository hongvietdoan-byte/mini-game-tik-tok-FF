import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { createServer, type ViteDevServer } from '../../apps/dashboard/node_modules/vite/dist/node/index.js';
import { getE2eServerUrl } from './server-config';

let dashboardUrl = '';
let dashboardServer: ViteDevServer | undefined;
const e2eServerUrl = getE2eServerUrl();
const outputDirectory = process.env.C0916_HYPE_OUTPUT_DIR?.trim() || 'E:\\temp\\c-0916-hype';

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

async function openVideoControls(page: Page, viewport: [number, number]) {
  await page.setViewportSize({ width: viewport[0], height: viewport[1] });
  await page.addInitScript(() => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem('quiz.setupDone', '1');
  });
  await page.goto(`${dashboardUrl}/?mock=1&cinema=1&p3=1`);
  await expect(page.getByTestId('cinema-dashboard')).toBeVisible();
  await page.getByRole('tab', { name: 'Video' }).click();
  await expect(page.getByTestId('cinema-playback-card')).toBeVisible();
}

test('C-0907 exposes the Quẩy cùng MV switch and energy on the Video tab at both operator widths', async ({ page }) => {
  for (const viewport of [[1_920, 1_080], [1_360, 900]] as const) {
    await openVideoControls(page, [viewport[0], viewport[1]]);
    const toggle = page.getByTestId('cinema-hype-toggle');
    const control = page.getByTestId('cinema-hype-control');
    const energy = page.getByTestId('cinema-hype-energy');
    const help = page.getByTestId('cinema-hype-help');
    await expect(toggle).toHaveAttribute('aria-checked', 'false');
    await expect(toggle).toHaveText('ĐANG TẮT');
    expect(await toggle.evaluate((node) => Number.parseFloat(getComputedStyle(node).fontSize))).toBeGreaterThanOrEqual(13);
    await expect(help).toHaveText('Người xem gõ đúng "quẩy" hoặc "đèn" · tự tắt khi hết video');
    const helpMetrics = await help.evaluate((node) => ({
      fontSize: Number.parseFloat(getComputedStyle(node).fontSize),
      lineHeight: Number.parseFloat(getComputedStyle(node).lineHeight),
      height: node.getBoundingClientRect().height,
    }));
    expect(helpMetrics.fontSize).toBeGreaterThanOrEqual(13);
    if (viewport[0] === 1_360) expect(Math.ceil(helpMetrics.height / helpMetrics.lineHeight)).toBeLessThanOrEqual(2);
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
    await page.screenshot({
      path: join(outputDirectory, `dashboard-hype-${viewport[0]}x${viewport[1]}.png`),
      fullPage: true,
      animations: 'disabled',
    });
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-checked', 'false');
    await expect(toggle).toHaveText('ĐANG TẮT');
    await page.screenshot({
      path: join(outputDirectory, `dashboard-hype-off-${viewport[0]}x${viewport[1]}.png`),
      fullPage: true,
      animations: 'disabled',
    });
  }
});
