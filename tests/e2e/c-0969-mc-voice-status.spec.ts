import { mkdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createServer, type ViteDevServer } from '../../apps/dashboard/node_modules/vite/dist/node/index.js';
import { expect, test, type Page } from '@playwright/test';
import { getE2eTempDirectory } from './assets';
import { getE2eServerPort, getE2eServerUrl } from './server-config';

const runId = process.env.QUIZ_E2E_RUN_ID ?? String(process.pid);
const serverUrl = getE2eServerUrl();
const dataDirectory = resolve(getE2eTempDirectory(), `server-data-${runId}`);
const adminToken = readFileSync(join(dataDirectory, 'admin-token.txt'), 'utf8').trim();
const screenshotDirectory = 'E:/temp/c-0969';
let dashboardServer: ViteDevServer | undefined;
let dashboardUrl = '';

test.beforeAll(async () => {
  mkdirSync(screenshotDirectory, { recursive: true });
  const dashboardRoot = resolve(process.cwd(), 'apps/dashboard');
  dashboardServer = await createServer({
    root: dashboardRoot,
    configFile: resolve(dashboardRoot, 'vite.config.ts'),
    server: {
      host: '127.0.0.1',
      port: 0,
      strictPort: false,
      proxy: {
        '/api': {
          target: serverUrl,
          changeOrigin: true,
          configure: (proxy) => proxy.on('proxyReq', (request) => request.setHeader('origin', 'http://127.0.0.1:5173')),
        },
        '/ws': { target: serverUrl.replace('http:', 'ws:'), ws: true },
      },
    },
  });
  await dashboardServer.listen();
  const address = dashboardServer.httpServer?.address();
  if (!address || typeof address === 'string') throw new Error('Không lấy được cổng dashboard cho C-0969.');
  dashboardUrl = `http://127.0.0.1:${address.port}`;
});

test.afterAll(async () => { await dashboardServer?.close(); });

async function prepareCinemaMode(page: Page, request: import('@playwright/test').APIRequestContext) {
  const stateResponse = await request.get(`${serverUrl}/api/cinema/state`);
  expect(stateResponse.ok(), await stateResponse.text()).toBe(true);
  const state = await stateResponse.json() as { appMode: 'QUIZ' | 'CINEMA'; modeEpoch: number };
  if (state.appMode !== 'CINEMA') {
    const switched = await request.patch(`${serverUrl}/api/cinema/mode`, {
      headers: { authorization: `Bearer ${adminToken}` },
      data: { commandId: `c0969-mode-${Date.now()}`, expectedRevision: state.modeEpoch, appMode: 'CINEMA' },
    });
    expect(switched.status(), await switched.text()).toBe(200);
  }
  await page.addInitScript((token) => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem('quiz.setupDone', '1');
    sessionStorage.setItem('quiz.adminToken', token);
  }, adminToken);
}

test('shows safe ready and missing voice states in Cinema without an open Quiz session', async ({ page, request }) => {
  test.skip(process.env.QUIZ_CINEMA_ENABLED !== '1', 'C-0969 E2E cần QUIZ_CINEMA_ENABLED=1.');
  await prepareCinemaMode(page, request);
  await page.setViewportSize({ width: 1920, height: 1080 });
  let statusRequests = 0;
  let responseStatus: 'READY' | 'MISSING_CONFIG' = 'READY';
  await page.route('**/api/preflight*', async (route) => {
    if (new URL(route.request().url()).searchParams.get('includeMcVoiceStatus') !== '1') return route.fallback();
    statusRequests += 1;
    await route.fulfill({ json: { checks: [], mcVoiceStatus: responseStatus } });
  });

  await page.goto(dashboardUrl);
  await expect(page.getByTestId('cinema-dashboard')).toBeVisible();
  const status = page.getByTestId('cinema-mc-voice-status');
  await expect(status).toHaveText('Giọng MC sẵn sàng');
  await expect(status).toHaveAttribute('role', 'status');
  await expect(status).toHaveAttribute('aria-live', 'polite');
  await expect(page.getByText('Tạo phiên Quiz để dùng điều khiển MC.')).toBeVisible();
  await page.getByTestId('cinema-tabpanel').screenshot({
    path: join(screenshotDirectory, 'mc-voice-status-ready-1920x1080.png'),
    animations: 'disabled',
  });
  await expect.poll(async () => (await (await request.get(`${serverUrl}/api/sessions/current`)).json() as { sessionId: string | null }).sessionId).toBeNull();
  expect(statusRequests).toBeGreaterThan(0);
  const requestsBeforeLeavingMc = statusRequests;
  await page.getByRole('tab', { name: 'Video' }).click();
  await expect(page.getByRole('tab', { name: 'Video' })).toHaveAttribute('aria-selected', 'true');
  await page.waitForTimeout(150);
  expect(statusRequests, 'Không được hỏi trạng thái khi tab MC không hoạt động.').toBe(requestsBeforeLeavingMc);
  responseStatus = 'MISSING_CONFIG';
  await page.getByRole('tab', { name: 'MC' }).click();
  await expect(status).toHaveText('Chưa có giọng MC: chỉ hiện chữ. Mở lại game bằng CHAY_GAME.');
  expect(statusRequests).toBeGreaterThan(requestsBeforeLeavingMc);

  for (const [width, height] of [[1920, 1080], [1360, 768]] as const) {
    await page.setViewportSize({ width, height });
    const layout = await status.evaluate((element) => {
      const box = element.getBoundingClientRect();
      return {
        left: box.left,
        right: box.right,
        scrollWidth: element.scrollWidth,
        clientWidth: element.clientWidth,
        scrollHeight: element.scrollHeight,
        clientHeight: element.clientHeight,
      };
    });
    expect(layout.left, `${width}px status left edge`).toBeGreaterThanOrEqual(0);
    expect(layout.right, `${width}px status right edge`).toBeLessThanOrEqual(width);
    expect(layout.scrollWidth, `${width}px status horizontal clipping`).toBeLessThanOrEqual(layout.clientWidth + 1);
    expect(layout.scrollHeight, `${width}px status vertical clipping`).toBeLessThanOrEqual(layout.clientHeight + 1);
    await page.getByTestId('cinema-tabpanel').screenshot({
      path: join(screenshotDirectory, `mc-voice-status-${width}x${height}.png`),
      animations: 'disabled',
    });
  }
});

test('rechecks CHECKING and shows READY within four seconds', async ({ page, request }) => {
  test.skip(process.env.QUIZ_CINEMA_ENABLED !== '1', 'C-0971 E2E cần QUIZ_CINEMA_ENABLED=1.');
  await prepareCinemaMode(page, request);
  let statusRequests = 0;
  await page.route('**/api/preflight*', async (route) => {
    if (new URL(route.request().url()).searchParams.get('includeMcVoiceStatus') !== '1') return route.fallback();
    statusRequests += 1;
    await route.fulfill({ json: { checks: [], mcVoiceStatus: statusRequests <= 2 ? 'CHECKING' : 'READY' } });
  });

  await page.goto(dashboardUrl);
  await expect(page.getByTestId('cinema-dashboard')).toBeVisible();
  await expect(page.getByTestId('cinema-mc-voice-status')).toHaveText('Giọng MC sẵn sàng', { timeout: 4_000 });
  expect(statusRequests).toBeGreaterThanOrEqual(3);
});
