import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { expect, test, type APIRequestContext, type WebSocketRoute } from '@playwright/test';
import { getE2eTempDirectory } from './assets';

const serverUrl = `http://127.0.0.1:${Number(process.env.PLAYWRIGHT_SERVER_PORT ?? 18787)}`;
const runId = process.env.QUIZ_E2E_RUN_ID ?? String(process.pid);
const dataDirectory = resolve(getE2eTempDirectory(), `server-data-${runId}`);
const adminToken = readFileSync(join(dataDirectory, 'admin-token.txt'), 'utf8').trim();
const auth = { authorization: `Bearer ${adminToken}` };

test.skip(process.env.QUIZ_CINEMA_ENABLED !== '1' || process.env.QUIZ_CINEMA_WS_PUSH !== '1',
  'C-0617 push E2E chỉ chạy khi bật Cinema và QUIZ_CINEMA_WS_PUSH.');

type CinemaState = { appMode: 'QUIZ' | 'CINEMA'; modeEpoch: number };

async function readCinemaState(request: APIRequestContext) {
  const response = await request.get(`${serverUrl}/api/cinema/state`);
  expect(response.ok(), await response.text()).toBe(true);
  return await response.json() as CinemaState;
}

async function setCinemaMode(request: APIRequestContext, appMode: 'QUIZ' | 'CINEMA') {
  const state = await readCinemaState(request);
  if (state.appMode === appMode) return;
  const response = await request.patch(`${serverUrl}/api/cinema/mode`, { headers: auth, data: {
    commandId: `p4-ws-mode-${appMode}-${Date.now()}`, expectedRevision: state.modeEpoch, appMode,
  } });
  expect(response.status(), await response.text()).toBe(200);
}

async function stopCurrentSession(request: APIRequestContext) {
  const current = await request.get(`${serverUrl}/api/sessions/current`);
  const sessionId = (await current.json() as { sessionId: string | null }).sessionId;
  if (!sessionId) return;
  const response = await request.get(`${serverUrl}/api/sessions/${sessionId}/state`, { headers: auth });
  if (!response.ok()) return;
  const snapshot = await response.json() as { public: { stateVersion: number }; sessionStatus: string };
  if (snapshot.sessionStatus === 'OPEN') await request.post(`${serverUrl}/api/sessions/${sessionId}/commands`, { headers: auth, data: {
    commandId: `p4-ws-cleanup-${Date.now()}`, expectedStateVersion: snapshot.public.stateVersion,
    operatorId: 'e2e', requestedAtMs: Date.now(), command: { type: 'STOP', reason: 'Dọn phiên P4 WebSocket.' },
  } });
  await expect.poll(async () => {
    const active = await request.get(`${serverUrl}/api/sessions/current`);
    return (await active.json() as { sessionId: string | null }).sessionId;
  }, { timeout: 5_000 }).toBeNull();
}

test.beforeEach(async ({ request }) => {
  await stopCurrentSession(request);
  await setCinemaMode(request, 'QUIZ');
});

test.afterEach(async ({ request }) => {
  try {
    await stopCurrentSession(request);
    await setCinemaMode(request, 'QUIZ');
  } catch {
    // Giữ nguyên lỗi assertion gốc nếu server đã dừng sau E2E thất bại.
  }
});

test('C-0617 pushes Cinema state promptly and falls back to HTTP after a WebSocket outage', async ({ page, request }) => {
  test.setTimeout(45_000);
  const created = await request.post(`${serverUrl}/api/sessions`, { headers: auth, data: {
    name: 'C-0617 Cinema WebSocket push',
    config: { mode: 'MOCK', packId: 'demo', questionsPerRound: 10, allowDemoQuestions: true, seed: 617 },
  } });
  expect(created.status(), await created.text()).toBe(201);
  await setCinemaMode(request, 'QUIZ');

  let allowWebSocket = true;
  let activeRoute: WebSocketRoute | null = null;
  await page.routeWebSocket('**/ws', (route) => {
    if (!allowWebSocket) {
      void route.close();
      return;
    }
    route.connectToServer();
    activeRoute = route;
  });
  await page.goto('/');
  await setCinemaMode(request, 'CINEMA');
  const stage = page.getByTestId('cinema-stage');
  await expect(stage).toBeVisible({ timeout: 1_500 });

  const mcLayer = page.getByTestId('cinema-mc-layer');
  for (const [index, mode] of (['MANUAL_SHOW', 'AUTO', 'MANUAL_SHOW', 'AUTO', 'MANUAL_SHOW'] as const).entries()) {
    const startedAt = Date.now();
    const response = await request.post(`${serverUrl}/api/mc/visibility`, { headers: auth, data: { mode } });
    expect(response.status(), await response.text()).toBe(200);
    await expect(mcLayer).toHaveAttribute('data-visible', mode === 'MANUAL_SHOW' ? 'true' : 'false', { timeout: 500 });
    expect(Date.now() - startedAt, `Lần đẩy ${index + 1} vượt 500 ms`).toBeLessThan(500);
  }

  const show = await request.post(`${serverUrl}/api/mc/visibility`, { headers: auth, data: { mode: 'MANUAL_SHOW' } });
  expect(show.status(), await show.text()).toBe(200);
  await expect(mcLayer).toHaveAttribute('data-visible', 'true', { timeout: 500 });
  allowWebSocket = false;
  expect(activeRoute).not.toBeNull();
  await activeRoute!.close();

  const hide = await request.post(`${serverUrl}/api/mc/visibility`, { headers: auth, data: { mode: 'AUTO' } });
  expect(hide.status(), await hide.text()).toBe(200);
  await expect(mcLayer).toHaveAttribute('data-visible', 'false', { timeout: 5_000 });
});
