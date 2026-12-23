import { resolve } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { createServer, type ViteDevServer } from '../../apps/dashboard/node_modules/vite/dist/node/index.js';
import { getE2eServerUrl } from './server-config';

let dashboardUrl = '';
let dashboardServer: ViteDevServer | undefined;
let originalCinemaTikTokFlag: string | undefined;
let dashboardPort = 0;
const e2eServerUrl = getE2eServerUrl();

test.beforeAll(async ({}, workerInfo) => {
  originalCinemaTikTokFlag = process.env.VITE_CINEMA_TIKTOK_SOURCE_CONTROL;
  dashboardPort = 40_000 + (process.pid % 10_000) + workerInfo.workerIndex;
});

test.afterAll(async () => {
  await dashboardServer?.close();
  if (originalCinemaTikTokFlag === undefined) delete process.env.VITE_CINEMA_TIKTOK_SOURCE_CONTROL;
  else process.env.VITE_CINEMA_TIKTOK_SOURCE_CONTROL = originalCinemaTikTokFlag;
});

async function openScene(page: Page, path: string, flag: 'false' | undefined) {
  await dashboardServer?.close();
  if (flag === undefined) delete process.env.VITE_CINEMA_TIKTOK_SOURCE_CONTROL;
  else process.env.VITE_CINEMA_TIKTOK_SOURCE_CONTROL = flag;
  const dashboardRoot = resolve(process.cwd(), 'apps/dashboard');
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
  await page.addInitScript(() => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem('quiz.setupDone', '1');
  });
  await page.goto(`${dashboardUrl}${path}`);
}

test('C-1057 keeps the Cinema TikTok card hidden only when its flag is explicitly false', async ({ page }) => {
  await openScene(page, '/?mock=1&cinema=1&p3=1', 'false');
  await expect(page.getByTestId('load-board')).toBeVisible();
  await expect(page.getByTestId('cinema-dashboard')).toBeVisible();
  await page.getByRole('tab', { name: 'Hệ thống' }).click();
  const systemPanel = page.getByTestId('cinema-system-panel');
  await expect(systemPanel).toBeVisible();
  await expect(systemPanel.getByTestId('cinema-tiktok-connection')).toHaveCount(0);
  await expect(systemPanel.getByTestId('cinema-system-ws')).toBeVisible();
  await expect(systemPanel.getByTestId('cinema-system-api')).toBeVisible();

  await page.goto(`${dashboardUrl}/?mock=1`);
  await expect(page.getByRole('heading', { name: 'Tạo phiên MOCK' })).toBeVisible();
  await page.getByRole('button', { name: 'TikTok LIVE', exact: true }).click();
  await expect(page.getByLabel('TikTok username')).toBeVisible();
});

test('C-1057 shows the Cinema TikTok card when its flag is unset', async ({ page }) => {
  await openScene(page, '/?mock=1&cinema=1&p3=1', undefined);
  await expect(page.getByTestId('load-board')).toBeVisible();
  await page.getByRole('tab', { name: 'Hệ thống' }).click();
  await expect(page.getByTestId('cinema-system-panel').getByTestId('cinema-tiktok-connection')).toBeVisible();
});
