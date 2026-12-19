import { execFileSync } from 'node:child_process';
import { createServer as createHttpServer, type Server } from 'node:http';
import { mkdirSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createServer as createViteServer, type ViteDevServer } from '../../apps/dashboard/node_modules/vite/dist/node/index.js';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { getE2eTempDirectory } from './assets';

const serverUrl = `http://127.0.0.1:${Number(process.env.PLAYWRIGHT_SERVER_PORT ?? 18787)}`;
const runId = process.env.QUIZ_E2E_RUN_ID ?? String(process.pid);
const serverDataDirectory = resolve(getE2eTempDirectory(), `server-data-${runId}`);
const adminToken = readFileSync(join(serverDataDirectory, 'admin-token.txt'), 'utf8').trim();
const auth = { authorization: `Bearer ${adminToken}` };
const mediaPath = join(getE2eTempDirectory(), `cinema-p6-real-${process.pid}.mp4`);
const evidenceDirectory = 'E:/temp/c-0620';

let media = Buffer.alloc(0);
let dashboardUrl = '';
let dashboardServer: ViteDevServer | undefined;
let mediaServer: Server | undefined;
let mediaServerUrl = '';
const streamTimers = new Set<NodeJS.Timeout>();

function writeVideo(response: import('node:http').ServerResponse, delayMs: number) {
  response.writeHead(200, {
    'Accept-Ranges': 'none',
    'Cache-Control': 'no-store',
    'Content-Length': String(media.byteLength),
    'Content-Type': 'video/mp4',
  });
  let offset = 0;
  const timer = setInterval(() => {
    if (response.destroyed) {
      clearInterval(timer);
      streamTimers.delete(timer);
      return;
    }
    if (offset >= media.byteLength) {
      clearInterval(timer);
      streamTimers.delete(timer);
      response.end();
      return;
    }
    const end = Math.min(offset + 64 * 1024, media.byteLength);
    response.write(media.subarray(offset, end));
    offset = end;
  }, delayMs);
  streamTimers.add(timer);
  response.once('close', () => {
    clearInterval(timer);
    streamTimers.delete(timer);
  });
}

test.beforeAll(async () => {
  mkdirSync(getE2eTempDirectory(), { recursive: true });
  mkdirSync(evidenceDirectory, { recursive: true });
  execFileSync('ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=size=640x360:rate=30:duration=20',
    '-an', '-c:v', 'libx264', '-preset', 'ultrafast', '-b:v', '64k', '-maxrate', '64k', '-bufsize', '128k',
    '-pix_fmt', 'yuv420p', '-movflags', '+faststart', mediaPath,
  ], { stdio: 'pipe' });
  media = readFileSync(mediaPath);
  if (media.byteLength < 10_000 || media.byteLength >= 256 * 1024)
    throw new Error(`Kích thước video E2E ngoài khoảng đã kiểm tra: ${media.byteLength} byte.`);

  const dashboardRoot = resolve(process.cwd(), 'apps/dashboard');
  // The server CORS allow-list includes the dashboard dev origin on 5174.
  const dashboardPort = 5174;
  const serverPort = Number(process.env.PLAYWRIGHT_SERVER_PORT ?? 18787);
  dashboardServer = await createViteServer({
    root: dashboardRoot,
    configFile: resolve(dashboardRoot, 'vite.config.ts'),
    server: {
      host: '127.0.0.1', port: dashboardPort, strictPort: true,
      proxy: {
        '/api': { target: `http://127.0.0.1:${serverPort}`, changeOrigin: true },
        '/cinema': { target: `http://127.0.0.1:${serverPort}`, changeOrigin: true },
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

  mediaServer = createHttpServer((request, response) => {
    const pathname = new URL(request.url ?? '/', 'http://127.0.0.1').pathname;
    if (pathname === '/missing.mp4') {
      response.writeHead(404, { 'Content-Type': 'text/plain' }).end('missing');
      return;
    }
    if (pathname === '/video.mp4') { writeVideo(response, 500); return; }
    if (pathname === '/slow-cancel.mp4') { writeVideo(response, 1_000); return; }
    response.writeHead(404, { 'Content-Type': 'text/plain' }).end('not found');
  });
  await new Promise<void>((resolveListen, reject) => {
    mediaServer!.once('error', reject);
    mediaServer!.listen(0, '127.0.0.1', resolveListen);
  });
  const address = mediaServer.address();
  if (!address || typeof address === 'string') throw new Error('Không mở được HTTP media server cục bộ.');
  mediaServerUrl = `http://127.0.0.1:${address.port}`;
});

test.afterAll(async () => {
  for (const timer of streamTimers) clearInterval(timer);
  streamTimers.clear();
  await dashboardServer?.close();
  if (mediaServer) {
    mediaServer.closeAllConnections();
    await new Promise<void>((resolveClose) => mediaServer!.close(() => resolveClose()));
  }
  rmSync(mediaPath, { force: true });
});

async function readCinemaState(request: APIRequestContext) {
  const response = await request.get(`${serverUrl}/api/cinema/state`);
  expect(response.ok(), await response.text()).toBe(true);
  return await response.json() as {
    appMode: 'QUIZ' | 'CINEMA'; modeEpoch: number; revision: number;
    cinema: { poll: { state: 'IDLE' | 'OPEN' | 'RESULT' }; media: { state: string } };
  };
}

async function createMockSession(request: APIRequestContext) {
  const config = { mode: 'MOCK' as const, packId: 'demo', questionsPerRound: 10, allowDemoQuestions: true, seed: 620 };
  const response = await request.post(`${serverUrl}/api/sessions`, { headers: auth, data: {
    name: 'C-0620 P6 real Cinema E2E',
    config,
  } });
  expect(response.status(), await response.text()).toBe(201);
  const created = await response.json() as { sessionId: string };
  const connect = await request.post(`${serverUrl}/api/live/connect`, { headers: auth, data: { config } });
  expect(connect.status(), await connect.text()).toBe(200);
  await expect.poll(async () => {
    const state = await request.get(`${serverUrl}/api/sessions/${created.sessionId}/state`, { headers: auth });
    if (!state.ok()) return 'MISSING';
    return (await state.json() as { live: { status: string } }).live.status;
  }, { timeout: 10_000 }).toBe('CONNECTED');
  return created.sessionId;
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

test.beforeEach(async ({ request }) => stopCurrentSession(request));
test.afterEach(async ({ request }) => {
  try {
    await stopCurrentSession(request);
    await ensureQuizMode(request);
  }
  catch { /* Keep cleanup failures from hiding the test's primary assertion. */ }
});

async function ensureCinemaMode(request: APIRequestContext) {
  const state = await readCinemaState(request);
  if (state.appMode === 'CINEMA') return;
  const response = await request.patch(`${serverUrl}/api/cinema/mode`, { headers: auth, data: {
    commandId: `c0620-mode-${Date.now()}`, expectedRevision: state.modeEpoch, appMode: 'CINEMA',
  } });
  expect(response.status(), await response.text()).toBe(200);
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
  const cinemaTab = page.getByRole('button', { name: 'Cinema', exact: true });
  await expect(cinemaTab).toBeVisible();
  await cinemaTab.click();
  await expect(page.getByTestId('cinema-dashboard')).toBeVisible();
  const loadBoard = page.getByTestId('load-board');
  await expect(loadBoard).toHaveAttribute('data-source', 'live', { timeout: 10_000 });
  await expect(page.getByTestId('load-metric-viewers')).toBeVisible();
}

async function postMockComments(request: APIRequestContext, sessionId: string, texts: string[], iteration: number) {
  for (const [index, text] of texts.entries()) {
    const route = `/api/sessions/${sessionId}/comments`;
    const response = await request.post(`${serverUrl}${route}`, { headers: auth, data: {
      userId: `c0620-${iteration}-viewer-${index}`,
      displayName: `C0620 viewer ${index + 1}`,
      text,
      eventId: `c0620-${iteration}-vote-${index}`,
    } });
    const body = await response.text();
    console.info(`[C-0620] POST ${route} #${index + 1} status=${response.status()} body=${body}`);
    expect(response.ok(), body).toBe(true);
  }
}

async function logCinemaPollSample(request: APIRequestContext, iteration: number, offsetMs: number) {
  const response = await request.get(`${serverUrl}/api/cinema/state`);
  const bodyText = await response.text();
  expect(response.ok(), bodyText).toBe(true);
  const body = JSON.parse(bodyText) as { appMode: string; cinema: { poll: unknown } };
  console.info(`[C-0620] push=${process.env.QUIZ_CINEMA_WS_PUSH === '1' ? 1 : 0}, lượt ${iteration}, +${offsetMs}ms GET /api/cinema/state status=${response.status()} poll=${JSON.stringify(body.cinema.poll)}`);
}

async function readCinemaPollTally(request: APIRequestContext) {
  const response = await request.get(`${serverUrl}/api/cinema/state`);
  const bodyText = await response.text();
  expect(response.ok(), bodyText).toBe(true);
  const body = JSON.parse(bodyText) as {
    cinema: { poll: { tally?: { options: Array<{ votes: number }>; otherCount: number } } | null };
  };
  const tally = body.cinema.poll?.tally;
  if (!tally) return null;
  return [...tally.options.map((option) => option.votes), tally.otherCount];
}

test('C-0620 real Cinema upload, link jobs, playback, MC and poll run twice without stale votes', async ({ page, context, request }) => {
  test.skip(process.env.QUIZ_CINEMA_ENABLED !== '1', 'C-0620 real Cinema cần QUIZ_CINEMA_ENABLED=1; khi tắt, route Cinema trả 404 theo thiết kế.');
  test.setTimeout(240_000);
  page.setDefaultTimeout(15_000);
  const pageErrors: string[] = [];
  const pollOpenBodies: Record<string, unknown>[] = [];
  const cinemaPollPushStates: string[] = [];
  page.on('request', (requestEvent) => {
    if (!requestEvent.url().includes('/api/cinema/poll/open')) return;
    try { pollOpenBodies.push(requestEvent.postDataJSON() as Record<string, unknown>); }
    catch { /* The assertion below reports a missing or invalid open payload. */ }
  });
  page.on('pageerror', (error) => pageErrors.push(error.message));
  await page.setViewportSize({ width: 1440, height: 1000 });
  const sessionId = await createMockSession(request);
  await ensureCinemaMode(request);
  await launchRealDashboard(page);
  await page.getByRole('tab', { name: 'Video' }).click();
  const library = page.getByTestId('cinema-library');
  const overlay = await context.newPage();
  await overlay.setViewportSize({ width: 1080, height: 1920 });
  overlay.on('websocket', (websocket) => websocket.on('framereceived', (frame) => {
    try {
      const message = JSON.parse(String(frame.payload)) as {
        type?: string;
        payload?: { state?: { cinema?: { poll?: { state?: string } } } };
      };
      const pollState = message.payload?.state?.cinema?.poll?.state;
      if (message.type === 'CINEMA_STATE' && typeof pollState === 'string') cinemaPollPushStates.push(pollState);
    } catch { /* Ignore non-JSON WebSocket frames. */ }
  }));
  await overlay.goto('/?role=program');
  await expect(overlay.getByTestId('cinema-stage')).toBeVisible();

  const uploadRow = library.getByTestId('cinema-media-row').filter({ hasText: 'c0620-upload.mp4' });
  await library.getByLabel('Chọn video phát từ máy').setInputFiles({
    name: 'c0620-upload.mp4', mimeType: 'video/mp4', buffer: media,
  });
  const uploadJob = library.getByTestId('cinema-media-job').filter({ hasText: 'c0620-upload.mp4' });
  await expect.poll(async () => await uploadRow.count() === 1
    || await uploadJob.locator('.cinema-p3-job-progress').isVisible().catch(() => false), { timeout: 30_000 })
    .toBe(true);
  await expect(uploadRow).toHaveCount(1, { timeout: 30_000 });
  await expect(uploadRow).toContainText('Từ máy');

  await library.getByLabel('Gắn link video').fill(`${mediaServerUrl}/video.mp4`);
  await library.getByRole('button', { name: 'Thêm link', exact: true }).click();
  const validLinkJob = library.getByTestId('cinema-media-job').filter({ hasText: 'video.mp4' });
  await expect(validLinkJob).toBeVisible();
  await expect(validLinkJob.locator('.cinema-p3-job-progress')).toBeVisible();
  await page.screenshot({ path: join(evidenceDirectory, 'dashboard-link-downloading.png'), fullPage: true });
  const linkRow = library.getByTestId('cinema-media-row').filter({ hasText: 'Link' });
  await expect(linkRow).toHaveCount(1, { timeout: 30_000 });
  await expect(linkRow).toContainText('Link');

  await library.getByLabel('Gắn link video').fill(`${mediaServerUrl}/missing.mp4`);
  await library.getByRole('button', { name: 'Thêm link', exact: true }).click();
  const missingJob = library.getByTestId('cinema-media-job').filter({ hasText: 'missing.mp4' });
  await expect(missingJob).toHaveAttribute('data-status', 'FAILED', { timeout: 10_000 });
  await expect(missingJob.getByRole('button', { name: 'Thử lại' })).toBeVisible();

  await library.getByLabel('Gắn link video').fill(`${mediaServerUrl}/slow-cancel.mp4`);
  await library.getByRole('button', { name: 'Thêm link', exact: true }).click();
  const cancelJob = library.getByTestId('cinema-media-job').filter({ hasText: 'slow-cancel.mp4' });
  await expect(cancelJob).toHaveAttribute('data-status', 'DOWNLOADING', { timeout: 10_000 });
  await expect(cancelJob.locator('.cinema-p3-job-progress')).toBeVisible();
  await cancelJob.getByRole('button', { name: 'Huỷ' }).click();
  await expect(cancelJob).toHaveCount(0);
  const mediaDirectory = join(serverDataDirectory, 'cinema', 'media');
  await expect.poll(() => {
    try { return readdirSync(mediaDirectory).filter((name) => name.includes('.link-') || name.endsWith('.download') || name.endsWith('.upload')); }
    catch { return []; }
  }, { timeout: 5_000 }).toEqual([]);

  const uploaded = library.getByTestId('cinema-media-row').filter({ hasText: 'c0620-upload.mp4' });
  await uploaded.getByRole('button', { name: 'Chọn' }).click();
  await expect(uploaded.getByRole('button', { name: 'Đang chọn' })).toBeVisible();
  await page.getByRole('button', { name: 'Phát ngay', exact: true }).click();
  await expect(overlay.getByTestId('cinema-stage')).toHaveAttribute('data-state', 'PLAYING', { timeout: 10_000 });
  await expect(overlay.getByTestId('cinema-screen-video')).toBeVisible();

  await page.getByRole('tab', { name: 'MC' }).click();
  const mcPanel = page.getByTestId('cinema-mc-panel');
  await mcPanel.getByRole('button', { name: 'Luôn hiện' }).click();
  const speakCheckbox = mcPanel.getByLabel('Đọc giọng');
  if (await speakCheckbox.isChecked()) await speakCheckbox.uncheck();
  const mcText = `C0620 MC ${Date.now()}`;
  await mcPanel.getByTestId('cinema-mc-input').fill(mcText);
  await mcPanel.getByRole('button', { name: 'Gửi', exact: true }).click();
  await expect(overlay.getByTestId('cinema-mc-text')).toContainText(mcText, { timeout: 10_000 });
  await expect(overlay.getByTestId('cinema-mc-layer')).toHaveAttribute('data-visible', 'true');
  await mcPanel.getByRole('button', { name: 'Luôn ẩn' }).click();
  await expect(overlay.getByTestId('cinema-mc-layer')).toHaveAttribute('data-visible', 'false');

  const pollPanel = page.getByTestId('cinema-poll-panel');
  for (let iteration = 1; iteration <= 2; iteration += 1) {
    await pollPanel.getByLabel('Câu hỏi').fill(`P6 câu hỏi lượt ${iteration}`);
    await pollPanel.getByRole('textbox', { name: 'Lựa chọn 1' }).fill('Alpha');
    await pollPanel.getByRole('textbox', { name: 'Lựa chọn 2' }).fill('Bravo');
    if (await pollPanel.getByRole('textbox', { name: 'Lựa chọn 3' }).count() === 0)
      await pollPanel.getByRole('button', { name: '+ Thêm lựa chọn' }).click();
    await pollPanel.getByRole('textbox', { name: 'Lựa chọn 3' }).fill('Charlie');
    await pollPanel.getByRole('button', { name: 'Mở bình chọn' }).click();
    const loadConfirmation = page.getByRole('dialog', { name: 'Phòng đang đông' });
    if (await loadConfirmation.isVisible().catch(() => false)) {
      await expect(loadConfirmation.getByTestId('load-metric-commentsPerSec')).toBeVisible();
      await expect(loadConfirmation.getByTestId('load-metric-eventLoopP99Ms')).toBeVisible();
      await loadConfirmation.getByRole('button', { name: 'Vẫn mở' }).click();
    }
    const overlayTally = overlay.getByTestId('cinema-poll-result-tally');
    await expect(overlay.getByTestId('cinema-stage')).toHaveAttribute('data-state', 'POLL', { timeout: 10_000 });
    await expect(overlayTally.getByTestId('cinema-poll-tally-row')).toHaveCount(3);
    await expect.poll(async () => await Promise.all([
      pollPanel.getByTestId('cinema-poll-bar-row').nth(0).locator('.cinema-p3-num').textContent(),
      pollPanel.getByTestId('cinema-poll-bar-row').nth(1).locator('.cinema-p3-num').textContent(),
      pollPanel.getByTestId('cinema-poll-bar-row').nth(2).locator('.cinema-p3-num').textContent(),
      overlay.getByTestId('cinema-poll-tally-other').getAttribute('data-count'),
    ]), { timeout: 5_000 }).toEqual(['0', '0', '0', '0']);
    await expect.poll(async () => await Promise.all([
      overlayTally.getByTestId('cinema-poll-tally-row').nth(0).getAttribute('data-count'),
      overlayTally.getByTestId('cinema-poll-tally-row').nth(1).getAttribute('data-count'),
      overlayTally.getByTestId('cinema-poll-tally-row').nth(2).getAttribute('data-count'),
      overlay.getByTestId('cinema-poll-tally-other').getAttribute('data-count'),
    ]), { timeout: 5_000 }).toEqual(['0', '0', '0', '0']);

    const pushStateCountBeforeVotes = cinemaPollPushStates.length;
    await postMockComments(request, sessionId, ['1', '2', '3', 'xylophone'], iteration);
    const commentsPostedAt = Date.now();
    const stateSamplesPromise = (async () => {
      for (const offsetMs of [1_000, 10_000]) {
        const remaining = commentsPostedAt + offsetMs - Date.now();
        if (remaining > 0) await new Promise((resolveDelay) => setTimeout(resolveDelay, remaining));
        await logCinemaPollSample(request, iteration, offsetMs);
      }
    })();
    const serverTallyReadyPromise = expect.poll(
      async () => await readCinemaPollTally(request),
      { timeout: 10_000, intervals: [50, 100, 150, 200] },
    ).toEqual([1, 1, 1, 1]).then(() => Date.now());
    const uiTallyPromise = (async () => {
      const serverTallyReadyAt = await serverTallyReadyPromise;
      console.info(`[C-0620] push=${process.env.QUIZ_CINEMA_WS_PUSH === '1' ? 1 : 0}, lượt ${iteration}: server tally đúng sau ${serverTallyReadyAt - commentsPostedAt} ms.`);
      await Promise.all([
        expect.poll(async () => await Promise.all([
          pollPanel.getByTestId('cinema-poll-bar-row').nth(0).locator('.cinema-p3-num').textContent(),
          pollPanel.getByTestId('cinema-poll-bar-row').nth(1).locator('.cinema-p3-num').textContent(),
          pollPanel.getByTestId('cinema-poll-bar-row').nth(2).locator('.cinema-p3-num').textContent(),
          pollPanel.getByTestId('cinema-poll-bar-row').nth(3).locator('.cinema-p3-num').textContent(),
        ]), { timeout: 5_000, intervals: [50, 100, 150, 200] }).toEqual(['1', '1', '1', '1']),
        expect.poll(async () => await Promise.all([
          overlayTally.getByTestId('cinema-poll-tally-row').nth(0).getAttribute('data-count'),
          overlayTally.getByTestId('cinema-poll-tally-row').nth(1).getAttribute('data-count'),
          overlayTally.getByTestId('cinema-poll-tally-row').nth(2).getAttribute('data-count'),
          overlay.getByTestId('cinema-poll-tally-other').getAttribute('data-count'),
        ]), { timeout: 5_000, intervals: [50, 100, 150, 200] }).toEqual(['1', '1', '1', '1']),
      ]);
      return Date.now() - serverTallyReadyAt;
    })();
    const [uiTallyResult, stateSamplesResult] = await Promise.allSettled([uiTallyPromise, stateSamplesPromise]);
    if (stateSamplesResult.status === 'rejected') throw stateSamplesResult.reason;
    if (uiTallyResult.status === 'rejected') throw uiTallyResult.reason;
    const tallyLatencyMs = uiTallyResult.value;
    const pushEnabled = process.env.QUIZ_CINEMA_WS_PUSH === '1';
    const pushStatesDuringVotes = cinemaPollPushStates.slice(pushStateCountBeforeVotes);
    console.info(`[C-0620] push=${pushEnabled ? 1 : 0}, lượt ${iteration}: dashboard WS states=${JSON.stringify(pushStatesDuringVotes)}`);
    console.info(`[C-0620] push=${pushEnabled ? 1 : 0}, lượt ${iteration}: dashboard + overlay cập nhật 3 phiếu và Khác sau server tally trong ${tallyLatencyMs} ms (giới hạn 5000 ms).`);
    expect(tallyLatencyMs).toBeLessThanOrEqual(5_000);
    if (iteration === 1) await page.screenshot({ path: join(evidenceDirectory, 'dashboard-poll-open.png'), fullPage: true });

    await pollPanel.getByRole('button', { name: 'Đóng ngay' }).click();
    await expect(overlay.getByTestId('cinema-stage')).toHaveAttribute('data-state', 'RESULT', { timeout: 10_000 });
    await expect(overlay.getByTestId('cinema-result-question')).toHaveText(`P6 câu hỏi lượt ${iteration}`);
    await expect(overlay.getByTestId('cinema-result-card')).toHaveCount(3);
    await expect(overlay.getByTestId('cinema-result-card').nth(0).getByTestId('cinema-result-vote-count')).toContainText('1');
    await expect(overlay.getByTestId('cinema-result-card').nth(1).getByTestId('cinema-result-vote-count')).toContainText('1');
    await expect(overlay.getByTestId('cinema-result-card').nth(2).getByTestId('cinema-result-vote-count')).toContainText('1');
    await expect(overlay.getByTestId('cinema-result-footer')).toHaveText('4 người bình chọn · Khác 1 (25%)');
    if (iteration === 1) await overlay.screenshot({ path: join(evidenceDirectory, 'overlay-poll-result.png'), fullPage: true });
    await expect.poll(async () => await Promise.all([
      pollPanel.getByTestId('cinema-poll-bar-row').nth(0).locator('.cinema-p3-num').textContent(),
      pollPanel.getByTestId('cinema-poll-bar-row').nth(1).locator('.cinema-p3-num').textContent(),
      pollPanel.getByTestId('cinema-poll-bar-row').nth(2).locator('.cinema-p3-num').textContent(),
      pollPanel.getByTestId('cinema-poll-bar-row').nth(3).locator('.cinema-p3-num').textContent(),
    ]), { timeout: 3_000 }).toEqual(['1', '1', '1', '1']);
    if (iteration === 1) {
      await pollPanel.getByRole('button', { name: 'Câu hỏi mới' }).click();
      const newQuestionConfirmation = page.getByRole('dialog', { name: 'Xác nhận thao tác' });
      await expect(newQuestionConfirmation).toContainText('Xoá bình chọn hiện tại?');
      await newQuestionConfirmation.getByRole('button', { name: 'Tiếp tục' }).click();
      await expect(pollPanel.getByLabel('Câu hỏi')).toHaveValue('P6 câu hỏi lượt 1');
      const previousOpenCount = pollOpenBodies.length;
      await pollPanel.getByRole('button', { name: 'Mở bình chọn' }).click();
      const newQuestionLoadConfirmation = page.getByRole('dialog', { name: 'Phòng đang đông' });
      if (await newQuestionLoadConfirmation.isVisible().catch(() => false))
        await newQuestionLoadConfirmation.getByRole('button', { name: 'Vẫn mở' }).click();
      await expect(overlay.getByTestId('cinema-stage')).toHaveAttribute('data-state', 'POLL', { timeout: 10_000 });
      await expect.poll(() => pollOpenBodies.length).toBe(previousOpenCount + 1);
      expect(pollOpenBodies.at(-1)).toMatchObject({ title: 'P6 câu hỏi lượt 1', display: 'FULL' });
      await pollPanel.getByRole('button', { name: 'Đóng ngay' }).click();
      await expect(overlay.getByTestId('cinema-stage')).toHaveAttribute('data-state', 'RESULT', { timeout: 10_000 });
    }
    await pollPanel.getByRole('button', { name: 'Xoá bình chọn' }).click();
    const clearPollConfirmation = page.getByRole('dialog', { name: 'Xác nhận thao tác' });
    await expect(clearPollConfirmation).toContainText('Xoá bình chọn hiện tại?');
    await clearPollConfirmation.getByRole('button', { name: 'Tiếp tục' }).click();
    const cinemaStage = overlay.getByTestId('cinema-stage');
    await expect.poll(async () => {
      const state = await readCinemaState(request);
      const stageState = await cinemaStage.getAttribute('data-state');
      return state.cinema.poll.state === 'IDLE' && (
        state.cinema.media.state === 'PLAYING' ? stageState === 'PLAYING'
          : state.cinema.media.state === 'ENDED' && (stageState === 'IDLE' || stageState === 'RESULT')
      );
    }, { timeout: 10_000 }).toBe(true);
    const pollResultQuestion = overlay.getByTestId('cinema-result-question');
    if (process.env.QUIZ_CINEMA_WS_PUSH === '1')
      await expect.poll(() => cinemaPollPushStates.at(-1)).toBe('IDLE');
    await expect.poll(async () => {
      const stageState = await cinemaStage.getAttribute('data-state');
      const mediaState = await cinemaStage.getAttribute('data-media-state');
      const visibleResultText = await pollResultQuestion.count() ? await pollResultQuestion.textContent() : null;
      return mediaState === 'PLAYING'
        ? stageState === 'PLAYING' && visibleResultText === null
        : mediaState === 'ENDED' && (stageState === 'IDLE' || stageState === 'RESULT')
          && visibleResultText !== `P6 câu hỏi lượt ${iteration}`;
    }, { timeout: 10_000 }).toBe(true);
    if (iteration === 1) {
      await expect.poll(async () => await Promise.all([
        pollPanel.getByTestId('cinema-poll-bar-row').count(),
        overlay.getByTestId('cinema-poll-result-tally').count(),
      ])).toEqual([0, 0]);
    }
  }
  expect(pageErrors).toEqual([]);
});
