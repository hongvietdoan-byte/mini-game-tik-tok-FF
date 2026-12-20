import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createServer as createViteServer, type ViteDevServer } from '../../apps/dashboard/node_modules/vite/dist/node/index.js';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { getE2eTempDirectory } from './assets';
import { getE2eDashboardPort, getE2eServerPort, getE2eServerUrl } from './server-config';

const serverUrl = getE2eServerUrl();
const runId = process.env.QUIZ_E2E_RUN_ID ?? String(process.pid);
const dataDirectory = resolve(getE2eTempDirectory(), `server-data-${runId}`);
const adminToken = readFileSync(join(dataDirectory, 'admin-token.txt'), 'utf8').trim();
const auth = { authorization: `Bearer ${adminToken}` };
const tempVideo = join(getE2eTempDirectory(), 'p6-mode-switch.mp4');
let dashboardServer: ViteDevServer | undefined;
let dashboardUrl = '';

type CinemaState = {
  appMode: 'QUIZ' | 'CINEMA'; modeEpoch: number; revision: number; modeSwitchDisabledReason: string | null;
  cinema: { media: { state: string }; poll: { state: string }; mc: { visible: boolean } };
};

async function readCinemaState(request: APIRequestContext) {
  const response = await request.get(`${serverUrl}/api/cinema/state`);
  expect(response.ok(), await response.text()).toBe(true);
  return await response.json() as CinemaState;
}

async function createMockSession(request: APIRequestContext) {
  const config = { mode: 'MOCK' as const, packId: 'demo', questionsPerRound: 10, allowDemoQuestions: true, seed: 621 };
  const response = await request.post(`${serverUrl}/api/sessions`, { headers: auth, data: {
    name: 'C-0620 P6 mode switch E2E',
    config,
  } });
  expect(response.status(), await response.text()).toBe(201);
  const { sessionId } = await response.json() as { sessionId: string };
  const connect = await request.post(`${serverUrl}/api/live/connect`, { headers: auth, data: { config } });
  expect(connect.status(), await connect.text()).toBe(200);
  await expect.poll(async () => {
    const state = await request.get(`${serverUrl}/api/sessions/${sessionId}/state`, { headers: auth });
    if (!state.ok()) return 'MISSING';
    return (await state.json() as { live: { status: string } }).live.status;
  }, { timeout: 10_000 }).toBe('CONNECTED');
  return sessionId;
}

async function launchRealDashboard(page: Page) {
  await page.addInitScript((token) => {
    localStorage.clear();
    sessionStorage.clear();
    sessionStorage.setItem('quiz.adminToken', token);
  }, adminToken);
  await page.goto(dashboardUrl);
  const wizard = page.getByTestId('setup-wizard');
  await expect(wizard.getByTestId('setup-step-health')).toBeVisible();
  await wizard.getByRole('button', { name: 'Tiếp', exact: true }).click();
  const databaseStep = wizard.getByTestId('setup-step-database');
  await databaseStep.getByLabel('Mã quản trị').fill(adminToken);
  await databaseStep.getByRole('button', { name: 'Kết nối và kiểm tra lại' }).click();
  await wizard.getByRole('button', { name: 'Tiếp', exact: true }).click();
  await wizard.getByRole('button', { name: 'Tiếp', exact: true }).click();
  await wizard.getByRole('button', { name: 'Bỏ qua — chạy offline' }).click();
  await wizard.getByRole('button', { name: 'Tiếp', exact: true }).click();
  await wizard.getByRole('button', { name: 'Tiếp', exact: true }).click();
  await wizard.getByRole('button', { name: 'Kiểm tra sau' }).click();
  await wizard.getByRole('button', { name: 'Hoàn tất thiết lập' }).click();
}

async function launchFreshDashboard(page: Page) {
  await page.addInitScript(() => { localStorage.clear(); sessionStorage.clear(); });
  await page.goto(dashboardUrl);
  const wizard = page.getByTestId('setup-wizard');
  await expect(wizard.getByTestId('setup-step-health')).toBeVisible();
  await wizard.getByRole('button', { name: 'Tiếp', exact: true }).click();
  const databaseStep = wizard.getByTestId('setup-step-database');
  await databaseStep.getByLabel('Mã quản trị').fill(adminToken);
  await databaseStep.getByRole('button', { name: 'Kết nối và kiểm tra lại' }).click();
  await wizard.getByRole('button', { name: 'Tiếp', exact: true }).click();
  await wizard.getByRole('button', { name: 'Tiếp', exact: true }).click();
  await wizard.getByRole('button', { name: 'Bỏ qua — chạy offline' }).click();
  await wizard.getByRole('button', { name: 'Tiếp', exact: true }).click();
  await wizard.getByRole('button', { name: 'Tiếp', exact: true }).click();
  await wizard.getByRole('button', { name: 'Kiểm tra sau' }).click();
  await wizard.getByRole('button', { name: 'Hoàn tất thiết lập' }).click();
}

async function issueMediaCommand(request: APIRequestContext, command: { type: 'SELECT'; mediaId: string } | { type: 'PLAY' }) {
  const state = await readCinemaState(request);
  const response = await request.post(`${serverUrl}/api/cinema/commands`, { headers: auth, data: {
    ...command, commandId: `c0620-mode-${Date.now()}-${command.type.toLowerCase()}`, expectedRevision: state.revision,
  } });
  expect(response.status(), await response.text()).toBe(200);
}

async function switchMode(page: Page, request: APIRequestContext, targetMode: 'QUIZ' | 'CINEMA') {
  const before = await readCinemaState(request);
  const needsConfirmation = before.cinema.media.state === 'PLAYING' || before.cinema.poll.state === 'OPEN';
  const modeSwitch = page.getByRole('switch', { name: 'Đổi giữa Quiz và Cinema' });
  const confirmDialog = page.getByRole('dialog', { name: 'Xác nhận thao tác' });
  await modeSwitch.click();
  if (needsConfirmation) {
    await expect(confirmDialog).toBeVisible();
    await confirmDialog.getByRole('button', { name: 'Tiếp tục', exact: true }).click();
  } else {
    await expect(confirmDialog).toBeHidden();
  }
  await expect(modeSwitch).toHaveAttribute('aria-checked', targetMode === 'CINEMA' ? 'true' : 'false');
  await expect.poll(async () => (await readCinemaState(request)).appMode).toBe(targetMode);
}

async function stopCurrentSession(request: APIRequestContext) {
  const current = await request.get(`${serverUrl}/api/sessions/current`);
  const { sessionId } = await current.json() as { sessionId: string | null };
  if (!sessionId) return;
  const state = await request.get(`${serverUrl}/api/sessions/${sessionId}/state`, { headers: auth });
  if (!state.ok()) return;
  const snapshot = await state.json() as { public: { stateVersion: number }; sessionStatus: string };
  if (snapshot.sessionStatus !== 'OPEN') return;
  await request.post(`${serverUrl}/api/sessions/${sessionId}/commands`, { headers: auth, data: {
    commandId: `c0718-cleanup-${Date.now()}`, expectedStateVersion: snapshot.public.stateVersion,
    operatorId: 'e2e', requestedAtMs: Date.now(), command: { type: 'STOP', reason: 'Dọn phiên C-0620.' },
  } });
  await expect.poll(async () => {
    const response = await request.get(`${serverUrl}/api/sessions/current`);
    return (await response.json() as { sessionId: string | null }).sessionId;
  }, { timeout: 5_000 }).toBeNull();
}

async function ensureQuizMode(request: APIRequestContext) {
  const state = await readCinemaState(request);
  if (state.appMode === 'QUIZ') return;
  const response = await request.patch(`${serverUrl}/api/cinema/mode`, { headers: auth, data: {
    commandId: `c0620-mode-${Date.now()}-quiz`, expectedRevision: state.modeEpoch, appMode: 'QUIZ',
  } });
  expect(response.status(), await response.text()).toBe(200);
  await expect.poll(async () => (await readCinemaState(request)).appMode, { timeout: 5_000 }).toBe('QUIZ');
}

test.beforeEach(async ({ request }) => {
  await stopCurrentSession(request);
  await ensureQuizMode(request);
});
test.afterEach(async ({ request }) => {
  try { await stopCurrentSession(request); }
  catch { /* Keep cleanup failures from hiding the test's primary assertion. */ }
});

test('C-0857 fresh setup follows server Cinema mode and first toggle returns to Quiz', async ({ page, request }) => {
  test.skip(process.env.QUIZ_CINEMA_ENABLED !== '1', 'C-0857 cần QUIZ_CINEMA_ENABLED=1.');
  test.setTimeout(120_000);
  await createMockSession(request);
  const before = await readCinemaState(request);
  const modeResponse = await request.patch(`${serverUrl}/api/cinema/mode`, { headers: auth, data: {
    commandId: `c0857-fresh-cinema-${Date.now()}`, expectedRevision: before.modeEpoch, appMode: 'CINEMA',
  } });
  expect(modeResponse.status(), await modeResponse.text()).toBe(200);
  await expect.poll(async () => (await readCinemaState(request)).appMode).toBe('CINEMA');

  await launchFreshDashboard(page);
  const modeSwitch = page.getByRole('switch', { name: 'Đổi giữa Quiz và Cinema' });
  await expect(modeSwitch).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByTestId('cinema-dashboard')).toBeVisible();
  await modeSwitch.click();
  await expect(modeSwitch).toHaveAttribute('aria-checked', 'false');
  await expect.poll(async () => (await readCinemaState(request)).appMode).toBe('QUIZ');
});

test.beforeAll(async () => {
  mkdirSync(getE2eTempDirectory(), { recursive: true });
  execFileSync('ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=size=640x360:rate=30:duration=20',
    '-an', '-c:v', 'libx264', '-preset', 'ultrafast', '-b:v', '64k', '-maxrate', '64k', '-bufsize', '128k',
    '-pix_fmt', 'yuv420p', '-movflags', '+faststart', tempVideo,
  ], { stdio: 'pipe' });

  const dashboardRoot = resolve(process.cwd(), 'apps/dashboard');
  const serverPort = getE2eServerPort();
  const dashboardPort = await getE2eDashboardPort();
  dashboardServer = await createViteServer({
    root: dashboardRoot,
    configFile: resolve(dashboardRoot, 'vite.config.ts'),
    server: {
      host: '127.0.0.1', port: dashboardPort, strictPort: true,
      proxy: {
        '/api': { target: `http://127.0.0.1:${serverPort}`, changeOrigin: true },
        '/assets': { target: `http://127.0.0.1:${serverPort}`, changeOrigin: true },
        '/hud-assets': { target: `http://127.0.0.1:${serverPort}`, changeOrigin: true },
        '/ws': { target: `http://127.0.0.1:${serverPort}`, changeOrigin: true, ws: true },
      },
    },
  });
  await dashboardServer.listen();
  const dashboardAddress = dashboardServer.httpServer?.address();
  if (!dashboardAddress || typeof dashboardAddress === 'string') throw new Error('Không lấy được cổng dashboard E2E.');
  dashboardUrl = `http://127.0.0.1:${dashboardAddress.port}`;
});

test.afterAll(async () => {
  await dashboardServer?.close();
  rmSync(tempVideo, { force: true });
});

test('C-0620 Quiz and Cinema switching preserves the live session and locks during an active Quiz round', async ({ page, context, request }) => {
  test.skip(process.env.QUIZ_CINEMA_ENABLED !== '1', 'C-0620 mode-switch cần QUIZ_CINEMA_ENABLED=1; khi tắt, route Cinema trả 404 theo thiết kế.');
  test.setTimeout(240_000);
  const consoleErrors: string[] = [];
  page.on('pageerror', (error) => consoleErrors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(message.text()); });

  const sessionId = await createMockSession(request);
  const video = readFileSync(tempVideo);
  const upload = await request.post(`${serverUrl}/api/cinema/media/import`, { headers: {
    ...auth, 'content-type': 'application/x-cinema-video', 'x-file-name': 'c0620-mode-switch.mp4', 'x-media-label': 'c0620-mode-switch.mp4',
  }, data: video });
  expect(upload.status(), await upload.text()).toBe(201);
  const uploaded = (await upload.json() as { media: { id: string } }).media;

  await launchRealDashboard(page);
  const loadBoard = page.getByTestId('load-board');
  await expect(loadBoard).toHaveAttribute('data-source', 'live', { timeout: 10_000 });
  await expect(page.getByTestId('load-metric-viewers')).toBeVisible();
  const modeSwitch = page.getByRole('switch', { name: 'Đổi giữa Quiz và Cinema' });
  await expect(modeSwitch).toBeVisible();
  await expect(modeSwitch).toHaveAttribute('aria-checked', 'false');

  await switchMode(page, request, 'CINEMA');
  await expect(page.getByTestId('cinema-dashboard')).toBeVisible();
  await issueMediaCommand(request, { type: 'SELECT', mediaId: uploaded.id });
  await issueMediaCommand(request, { type: 'PLAY' });

  const overlay = await context.newPage();
  await overlay.setViewportSize({ width: 1080, height: 1920 });
  await overlay.goto('/?role=program');
  await expect(overlay.getByTestId('cinema-stage')).toHaveAttribute('data-state', 'PLAYING', { timeout: 10_000 });
  await expect(overlay.getByTestId('cinema-screen-video')).toBeVisible();

  const showMc = await request.post(`${serverUrl}/api/mc/visibility`, { headers: auth, data: { mode: 'MANUAL_SHOW' } });
  expect(showMc.status(), await showMc.text()).toBe(200);
  const openPoll = await request.post(`${serverUrl}/api/cinema/poll/open`, { headers: auth, data: {
    title: 'C-0620 mode-switch cleanup', options: ['A', 'B', 'C'], durationSec: 30, allowChange: false, display: 'FULL',
  } });
  expect(openPoll.status(), await openPoll.text()).toBe(200);

  await switchMode(page, request, 'QUIZ');
  const connected = await request.get(`${serverUrl}/api/sessions/${sessionId}/state`, { headers: auth });
  expect(connected.ok(), await connected.text()).toBe(true);
  expect((await connected.json() as { live: { status: string } }).live.status).toBe('CONNECTED');

  await switchMode(page, request, 'CINEMA');
  const cleanState = await readCinemaState(request);
  expect(cleanState.cinema.media.state).toBe('PAUSED');
  expect(cleanState.cinema.poll.state).toBe('IDLE');
  expect(cleanState.cinema.mc.visible).toBe(false);

  await switchMode(page, request, 'QUIZ');
  await page.getByRole('button', { name: 'Mở sảnh', exact: true }).click();
  const startRound = page.getByRole('button', { name: 'Bắt đầu vòng', exact: true });
  await expect(startRound).toBeVisible();
  await startRound.click();
  await expect.poll(async () => {
    const state = await request.get(`${serverUrl}/api/sessions/${sessionId}/state`, { headers: auth });
    return (await state.json() as { public: { state: string } }).public.state;
  }, { timeout: 10_000 }).not.toBe('LOBBY');
  await expect(modeSwitch).toBeDisabled();
  await expect(modeSwitch).toHaveAttribute('title', /Đang chạy vòng 1 — kết thúc vòng để chuyển\./u);
  expect(consoleErrors).toEqual([]);
});
