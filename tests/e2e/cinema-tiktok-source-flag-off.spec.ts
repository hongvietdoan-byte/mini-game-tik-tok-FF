import { resolve } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { createServer, type ViteDevServer } from '../../apps/dashboard/node_modules/vite/dist/node/index.js';
import { getE2eServerUrl } from './server-config';

let dashboardUrl = '';
let dashboardServer: ViteDevServer | undefined;
let originalCinemaTikTokFlag: string | undefined;
const e2eServerUrl = getE2eServerUrl();

test.beforeAll(async ({}, workerInfo) => {
  originalCinemaTikTokFlag = process.env.VITE_CINEMA_TIKTOK_SOURCE_CONTROL;
  delete process.env.VITE_CINEMA_TIKTOK_SOURCE_CONTROL;
  const dashboardRoot = resolve(process.cwd(), 'apps/dashboard');
  const dashboardPort = 40_000 + (process.pid % 10_000) + workerInfo.workerIndex;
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
  if (!address || typeof address === 'string') throw new Error('Không lấy được cổng dashboard cờ TikTok Cinema.');
  dashboardUrl = `http://127.0.0.1:${address.port}`;
});

test.afterAll(async () => {
  await dashboardServer?.close();
  if (originalCinemaTikTokFlag === undefined) delete process.env.VITE_CINEMA_TIKTOK_SOURCE_CONTROL;
  else process.env.VITE_CINEMA_TIKTOK_SOURCE_CONTROL = originalCinemaTikTokFlag;
});

async function openScene(page: Page, path: string) {
  await page.addInitScript(() => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem('quiz.setupDone', '1');
  });
  await page.goto(`${dashboardUrl}${path}`);
}

test('C-0956 hides only the Cinema TikTok card by default and keeps the original Quiz TikTok entry', async ({ page }) => {
  await openScene(page, '/?mock=1&cinema=1&p3=1');
  await expect(page.getByTestId('load-board')).toBeVisible();
  await expect(page.getByTestId('cinema-dashboard')).toBeVisible();
  await page.getByRole('tab', { name: 'Hệ thống' }).click();
  const systemPanel = page.getByTestId('cinema-system-panel');
  await expect(systemPanel).toBeVisible();
  await expect(systemPanel.getByTestId('cinema-tiktok-connection')).toHaveCount(0);
  await expect(systemPanel.getByTestId('cinema-system-ws')).toBeVisible();
  await expect(systemPanel.getByTestId('cinema-system-api')).toBeVisible();

  await openScene(page, '/?mock=1');
  await expect(page.getByRole('heading', { name: 'Tạo phiên MOCK' })).toBeVisible();
  await page.getByRole('button', { name: 'TikTok LIVE', exact: true }).click();
  await expect(page.getByLabel('TikTok username')).toBeVisible();
});
