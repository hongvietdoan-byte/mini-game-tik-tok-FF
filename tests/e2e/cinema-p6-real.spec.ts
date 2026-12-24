import { execFileSync } from 'node:child_process';
import { createServer as createHttpServer, type Server } from 'node:http';
import { mkdirSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createServer as createViteServer, type ViteDevServer } from '../../apps/dashboard/node_modules/vite/dist/node/index.js';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { CINEMA_LAYOUT } from '@quiz/cinema-core';
import { getE2eTempDirectory } from './assets';
import { getE2eDashboardPort, getE2eServerPort, getE2eServerUrl } from './server-config';

const serverUrl = getE2eServerUrl();
const runId = process.env.QUIZ_E2E_RUN_ID ?? String(process.pid);
const serverDataDirectory = resolve(getE2eTempDirectory(), `server-data-${runId}`);
const adminToken = readFileSync(join(serverDataDirectory, 'admin-token.txt'), 'utf8').trim();
const auth = { authorization: `Bearer ${adminToken}` };
const mediaPath = join(getE2eTempDirectory(), `cinema-p6-real-${process.pid}.mp4`);
const evidenceDirectory = 'E:/temp/c-0620';
const hypeLedEvidenceDirectory = 'E:/temp/c-0992';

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
  mkdirSync(hypeLedEvidenceDirectory, { recursive: true });
  execFileSync('ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=size=640x360:rate=30:duration=60',
    '-an', '-c:v', 'libx264', '-preset', 'ultrafast', '-b:v', '24k', '-maxrate', '24k', '-bufsize', '48k',
    '-pix_fmt', 'yuv420p', '-movflags', '+faststart', mediaPath,
  ], { stdio: 'pipe' });
  media = readFileSync(mediaPath);
  if (media.byteLength < 10_000 || media.byteLength >= 256 * 1024)
    throw new Error(`Kích thước video E2E ngoài khoảng đã kiểm tra: ${media.byteLength} byte.`);

  const dashboardRoot = resolve(process.cwd(), 'apps/dashboard');
  const dashboardPort = await getE2eDashboardPort();
  const serverPort = getE2eServerPort();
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
    if (/^\/missing-c0620-\d+\.mp4$/u.test(pathname)) {
      response.writeHead(404, { 'Content-Type': 'text/plain' }).end('missing');
      return;
    }
    if (/^\/video-c0620-\d+\.mp4$/u.test(pathname)) { writeVideo(response, 500); return; }
    if (/^\/slow-cancel-c0620-\d+\.mp4$/u.test(pathname)) { writeVideo(response, 1_000); return; }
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

test('C-0992 Đèn quẩy không che preview, khớp bố cục và lưu lại sau tải trang', async ({ browser, page, request }) => {
  test.skip(process.env.QUIZ_CINEMA_ENABLED !== '1', 'C-0992 cần Cinema server thật bật trong môi trường E2E.');
  test.setTimeout(90_000);
  page.setDefaultTimeout(15_000);
  await createMockSession(request);
  await ensureCinemaMode(request);
  await launchRealDashboard(page);
  const cinemaModeHint = 'Đổi sang Cinema bằng nút trên cùng để phát và điều khiển video.';
  await expect(page.getByText(cinemaModeHint)).toHaveCount(0, { timeout: 15_000 });
  const ledToggle = page.getByTestId('cinema-hype-led-toggle');
  await expect(ledToggle).toHaveAttribute('aria-expanded', 'false');
  await expect(page.getByTestId('cinema-hype-led-panel')).toHaveCount(0);
  async function expectNarrowLiveContentFits(state: 'closed' | 'open', width: number) {
    if (width > 1_100) return;
    const metrics = await page.evaluate(() => {
      const live = document.querySelector<HTMLElement>('[data-testid="cinema-col-live"]');
      const card = document.querySelector<HTMLElement>('[data-testid="cinema-playback-card"]');
      const load = document.querySelector<HTMLElement>('.cinema-load');
      if (!live || !card || !load) throw new Error('Thiếu thẻ live, phát hoặc Đo tải để kiểm bbox khổ hẹp.');
      const liveBounds = live.getBoundingClientRect();
      const cardBounds = card.getBoundingClientRect();
      const loadBounds = load.getBoundingClientRect();
      const playback = Array.from(card.querySelectorAll<HTMLElement>(
        '.cinema-controls button, .cinema-loop-toggle, .cinema-seek-row button, [data-testid="cinema-seek-slider"], [data-testid="cinema-main-video-volume-slider"]',
      )).map((element) => {
        const bounds = element.getBoundingClientRect();
        return { label: element.getAttribute('aria-label') ?? element.textContent?.trim(), insideCard:
          bounds.left >= cardBounds.left - 1 && bounds.right <= cardBounds.right + 1
          && bounds.top >= cardBounds.top - 1 && bounds.bottom <= cardBounds.bottom + 1 };
      });
      return { liveScrollExcess: live.scrollHeight - live.clientHeight,
        loadInsideLive: loadBounds.left >= liveBounds.left - 1 && loadBounds.right <= liveBounds.right + 1
          && loadBounds.top >= liveBounds.top - 1 && loadBounds.bottom <= liveBounds.bottom + 1,
        playback };
    });
    expect(metrics.liveScrollExcess, `${width}px ${state}: one-column live card must grow with content: ${JSON.stringify(metrics)}`).toBeLessThanOrEqual(1);
    expect(metrics.loadInsideLive, `${width}px ${state}: load card was clipped outside live column`).toBe(true);
    for (const control of metrics.playback) expect(control.insideCard, `${width}px ${state}: playback control clipped: ${JSON.stringify(control)}`).toBe(true);
  }

  for (const width of [900, 1_100, 1_360, 1_920]) {
    await page.setViewportSize({ width, height: 1_000 });
    await expect(page.getByTestId('cinema-dashboard')).toBeVisible();
    await expect(ledToggle).toHaveAttribute('aria-expanded', 'false');
    const gridBoxesBefore = await page.evaluate(() => Array.from(document.querySelector<HTMLElement>('.cinema-dashboard-grid')?.children ?? [])
      .filter((element) => (element as HTMLElement).offsetWidth > 0)
      .map((element) => {
        const bounds = (element as HTMLElement).getBoundingClientRect();
        return { id: (element as HTMLElement).dataset.testid ?? element.className, x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height };
      }));
    const closedGridIntersections: string[] = [];
    for (let first = 0; first < gridBoxesBefore.length; first += 1) {
      for (let second = first + 1; second < gridBoxesBefore.length; second += 1) {
        const a = gridBoxesBefore[first]!;
        const b = gridBoxesBefore[second]!;
        if (a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y)
          closedGridIntersections.push(`${a.id} intersects ${b.id}`);
      }
    }
    expect(closedGridIntersections, `${width}px closed grid intersections: ${closedGridIntersections.join('; ')}`).toEqual([]);
    await expectNarrowLiveContentFits('closed', width);
    const pollBefore = width === 1_920 ? await page.getByTestId('cinema-poll-panel').boundingBox() : null;
    const mcBefore = width === 1_920 ? await page.getByTestId('cinema-tabpanel').boundingBox() : null;
    await page.screenshot({ path: join(hypeLedEvidenceDirectory, `panel-closed-${width}.png`), fullPage: true });
    if (width !== 1_920) await page.getByTestId('cinema-seek-slider').scrollIntoViewIfNeeded();
    const closedPlaybackHits = await page.evaluate(() => Array.from(document.querySelectorAll<HTMLElement>(
      '.cinema-controls button, .cinema-loop-toggle input, .cinema-seek-row button, [data-testid="cinema-seek-slider"], [data-testid="cinema-main-video-volume-slider"]',
    )).map((element) => {
      const bounds = element.getBoundingClientRect();
      const x = bounds.left + bounds.width / 2;
      const y = bounds.top + bounds.height / 2;
      const hit = x >= 0 && y >= 0 && x < innerWidth && y < innerHeight ? document.elementFromPoint(x, y) : null;
      return { label: element.getAttribute('aria-label') ?? element.textContent?.trim(), visible: bounds.top >= 0 && bounds.bottom <= innerHeight,
        hit: hit === element || (hit !== null && element.contains(hit)) };
    }));
    for (const control of closedPlaybackHits) {
      expect(control.hit, `${width}px closed playback hit-test: ${JSON.stringify(control)}`).toBe(true);
      if (width === 1_920) expect(control.visible, `1920px closed playback visibility: ${JSON.stringify(control)}`).toBe(true);
    }
    if (width !== 1_920) await page.evaluate(() => {
      window.scrollTo(0, 0);
      const live = document.querySelector<HTMLElement>('[data-testid="cinema-col-live"]');
      if (live) live.scrollTop = 0;
    });
    const hypeBox = await page.getByTestId('cinema-hype-control').boundingBox();
    const previewClosedBox = await page.getByTestId('cinema-preview').boundingBox();
    expect(hypeBox, `closed hype row at ${width}`).not.toBeNull();
    expect(previewClosedBox, `closed preview at ${width}`).not.toBeNull();
    if (width === 1_920) {
      expect(previewClosedBox!.y - (hypeBox!.y + hypeBox!.height), 'closed 1920px hype-to-preview gap').toBeGreaterThanOrEqual(8);
      const energyCenter = await page.getByTestId('cinema-hype-energy').evaluate((element) => {
        const bounds = element.getBoundingClientRect();
        return bounds.y + bounds.height / 2;
      });
      expect(energyCenter, '1920px energy label must remain on the hype row').toBeCloseTo(hypeBox!.y + hypeBox!.height / 2, 0);
    }
    await ledToggle.click();
    const panel = page.getByTestId('cinema-hype-led-panel');
    await expect(panel).toBeVisible();
    const panelBox = await panel.boundingBox();
    const previewBox = await page.getByTestId('cinema-preview').boundingBox();
    expect(panelBox, `panel box at ${width}`).not.toBeNull();
    expect(previewBox, `preview box at ${width}`).not.toBeNull();
    expect(panelBox!.y + panelBox!.height, `panel must push preview down at ${width}`).toBeLessThanOrEqual(previewBox!.y + 1);
    expect(previewBox!.height, `preview minimum height at ${width}`).toBeGreaterThanOrEqual(160);
    const overflow = await page.evaluate(() => ({
      page: document.documentElement.scrollWidth,
      panel: document.querySelector<HTMLElement>('[data-testid="cinema-hype-led-panel"]')?.scrollWidth ?? 0,
      panelClient: document.querySelector<HTMLElement>('[data-testid="cinema-hype-led-panel"]')?.clientWidth ?? 0,
    }));
    expect(overflow.page, `page horizontal overflow at ${width}: ${JSON.stringify(overflow)}`).toBeLessThanOrEqual(width);
    expect(overflow.panel, `panel horizontal overflow at ${width}: ${JSON.stringify(overflow)}`).toBeLessThanOrEqual(overflow.panelClient + 1);
    const overlapFailures = await panel.evaluate((element) => {
      const bounds = element.getBoundingClientRect();
      return Array.from(element.querySelectorAll<HTMLElement>('button,input,select')).flatMap((control) => {
        const rect = control.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) return [];
        const outside = rect.left < bounds.left - 1 || rect.right > bounds.right + 1;
        const x = rect.left + rect.width / 2;
        const y = rect.top + rect.height / 2;
        const hit = x >= 0 && y >= 0 && x < innerWidth && y < innerHeight ? document.elementFromPoint(x, y) : null;
        const obscured = hit !== null && hit !== control && !control.contains(hit);
        return outside || obscured ? [`${control.tagName} ${control.getAttribute('aria-label') ?? control.textContent?.trim()} bounds/center invalid`] : [];
      });
    });
    expect(overlapFailures, `${width}px control overlap: ${overlapFailures.join('; ')}`).toEqual([]);
    const layoutChecks = await page.evaluate(() => {
      const rect = (selector: string) => {
        const element = document.querySelector<HTMLElement>(selector);
        if (!element) return null;
        const box = element.getBoundingClientRect();
        return { x: box.x, y: box.y, right: box.right, bottom: box.bottom, width: box.width, height: box.height };
      };
      const gridRects = Array.from(document.querySelector<HTMLElement>('.cinema-dashboard-grid')?.children ?? [])
        .filter((element) => (element as HTMLElement).offsetWidth > 0)
        .map((element) => ({ id: (element as HTMLElement).dataset.testid ?? String(element.className), box: (element as HTMLElement).getBoundingClientRect() }));
      const intersections: string[] = [];
      for (let first = 0; first < gridRects.length; first += 1) {
        for (let second = first + 1; second < gridRects.length; second += 1) {
          const a = gridRects[first]!.box;
          const b = gridRects[second]!.box;
          if (a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top) {
            intersections.push(`${gridRects[first]!.id} intersects ${gridRects[second]!.id}`);
          }
        }
      }
      const liveSelectors = ['.cinema-card-title', '[data-testid="cinema-hype-led-panel"]', '[data-testid="cinema-preview"]', '.cinema-controls', '.cinema-seek-row'];
      const liveRects = liveSelectors.flatMap((selector) => {
        const box = rect(selector);
        return box ? [{ selector, box }] : [];
      });
      for (let first = 0; first < liveRects.length; first += 1) {
        for (let second = first + 1; second < liveRects.length; second += 1) {
          const a = liveRects[first]!.box;
          const b = liveRects[second]!.box;
          if (a.x < b.right && a.right > b.x && a.y < b.bottom && a.bottom > b.y) {
            intersections.push(`${liveRects[first]!.selector} intersects ${liveRects[second]!.selector}`);
          }
        }
      }
      const playback = Array.from(document.querySelectorAll<HTMLElement>('.cinema-controls button, .cinema-loop-toggle input, .cinema-seek-row button, [data-testid="cinema-seek-slider"], [data-testid="cinema-main-video-volume-slider"]')).map((element) => {
        const box = element.getBoundingClientRect();
        const x = box.left + box.width / 2;
        const y = box.top + box.height / 2;
        const hit = x >= 0 && y >= 0 && x < innerWidth && y < innerHeight ? document.elementFromPoint(x, y) : null;
        return { label: element.getAttribute('aria-label') ?? element.textContent?.trim(), visible: box.top >= 0 && box.bottom <= innerHeight,
          hit: hit === element || (hit !== null && element.contains(hit)) };
      });
      return { intersections, gridRects: gridRects.map((item) => ({ id: item.id, box: rect(`[data-testid="${item.id}"]`) })), playback,
        live: liveRects.map((item) => ({ id: item.selector, box: item.box })), documentHeight: document.documentElement.scrollHeight,
        viewportHeight: innerHeight };
    });
    expect(layoutChecks.intersections, `${width}px overlapping layout pairs: ${JSON.stringify(layoutChecks.intersections)}`).toEqual([]);
    await expectNarrowLiveContentFits('open', width);
    if (width === 1_920) {
      expect(await page.getByTestId('cinema-poll-panel').boundingBox(), 'opening LED changed Poll bbox').toEqual(pollBefore);
      expect(await page.getByTestId('cinema-tabpanel').boundingBox(), 'opening LED changed MC bbox').toEqual(mcBefore);
      for (const control of layoutChecks.playback) {
        expect(control.hit, `1920px playback hit-test: ${JSON.stringify(control)}`).toBe(true);
        expect(control.visible, `1920px playback visibility: ${JSON.stringify(control)}`).toBe(true);
      }
    } else {
      await page.getByTestId('cinema-seek-slider').scrollIntoViewIfNeeded();
      const playbackHits = await page.evaluate(() => Array.from(document.querySelectorAll<HTMLElement>('.cinema-controls button, .cinema-loop-toggle input, .cinema-seek-row button, [data-testid="cinema-seek-slider"], [data-testid="cinema-main-video-volume-slider"]')).map((element) => {
        const bounds = element.getBoundingClientRect();
        const x = bounds.left + bounds.width / 2;
        const y = bounds.top + bounds.height / 2;
        const hit = x >= 0 && y >= 0 && x < innerWidth && y < innerHeight ? document.elementFromPoint(x, y) : null;
        return { label: element.getAttribute('aria-label') ?? element.textContent?.trim(), hit: hit === element || (hit !== null && element.contains(hit)) };
      }));
      for (const control of playbackHits) expect(control.hit, `${width}px playback hit-test: ${JSON.stringify(control)}`).toBe(true);
      await page.evaluate(() => {
        window.scrollTo(0, 0);
        const live = document.querySelector<HTMLElement>('[data-testid="cinema-col-live"]');
        if (live) live.scrollTop = 0;
      });
    }
    expect(gridBoxesBefore.length, `grid column count at ${width} should remain fixed while opening LED`).toBeGreaterThan(0);
    const gridBoxesAfter = layoutChecks.gridRects.filter((item) => item.box !== null);
    expect(gridBoxesAfter.length, `grid item count changed after opening LED at ${width}`).toBe(gridBoxesBefore.length);
    await page.screenshot({ path: join(hypeLedEvidenceDirectory, `panel-open-${width}.png`), fullPage: true });
    await ledToggle.click();
  }

  const zoomContext = await browser.newContext({ viewport: { width: 1_536, height: 800 }, deviceScaleFactor: 1.25 });
  try {
    const zoomPage = await zoomContext.newPage();
    await launchRealDashboard(zoomPage);
    const zoomToggle = zoomPage.getByTestId('cinema-hype-led-toggle');
    await ensureCinemaMode(request);
    await expect.poll(async () => (await readCinemaState(request)).appMode, { timeout: 10_000 }).toBe('CINEMA');
    await expect(zoomToggle, '125% dashboard should be in Cinema mode before layout checks').toBeEnabled();
    await expect(zoomPage.getByText(cinemaModeHint)).toHaveCount(0);
    const pollAtZoom = await zoomPage.getByTestId('cinema-poll-panel').boundingBox();
    const mcAtZoom = await zoomPage.getByTestId('cinema-tabpanel').boundingBox();
    const closedZoomIntersections = await zoomPage.evaluate(() => {
      const boxes = Array.from(document.querySelector<HTMLElement>('.cinema-dashboard-grid')?.children ?? [])
        .filter((element) => (element as HTMLElement).offsetWidth > 0)
        .map((element) => ({ id: (element as HTMLElement).dataset.testid ?? String(element.className), box: (element as HTMLElement).getBoundingClientRect() }));
      return boxes.flatMap((first, firstIndex) => boxes.slice(firstIndex + 1).flatMap((second) =>
        first.box.left < second.box.right && first.box.right > second.box.left && first.box.top < second.box.bottom && first.box.bottom > second.box.top
          ? [`${first.id} intersects ${second.id}`] : []));
    });
    expect(closedZoomIntersections, `125% closed grid intersections: ${closedZoomIntersections.join('; ')}`).toEqual([]);
    await zoomPage.getByTestId('cinema-seek-slider').scrollIntoViewIfNeeded();
    const closedZoomPlayback = await zoomPage.evaluate(() => Array.from(document.querySelectorAll<HTMLElement>(
      '.cinema-controls button, .cinema-loop-toggle input, .cinema-seek-row button, [data-testid="cinema-seek-slider"], [data-testid="cinema-main-video-volume-slider"]',
    )).map((element) => {
      const bounds = element.getBoundingClientRect();
      const x = bounds.left + bounds.width / 2;
      const y = bounds.top + bounds.height / 2;
      const hit = x >= 0 && y >= 0 && x < innerWidth && y < innerHeight ? document.elementFromPoint(x, y) : null;
      return { label: element.getAttribute('aria-label') ?? element.textContent?.trim(), visible: bounds.top >= 0 && bounds.bottom <= innerHeight,
        hit: hit === element || (hit !== null && element.contains(hit)) };
    }));
    for (const control of closedZoomPlayback) {
      expect(control.hit, `125% closed playback hit-test: ${JSON.stringify(control)}`).toBe(true);
      expect(control.visible, `125% closed playback visibility: ${JSON.stringify(control)}`).toBe(true);
    }
    await zoomPage.evaluate(() => {
      window.scrollTo(0, 0);
      const live = document.querySelector<HTMLElement>('[data-testid="cinema-col-live"]');
      if (live) live.scrollTop = 0;
    });
    await zoomToggle.click();
    const zoomOverflow = await zoomPage.evaluate(() => document.documentElement.scrollWidth);
    expect(zoomOverflow, `horizontal overflow at 125% zoom: ${zoomOverflow}`).toBeLessThanOrEqual(1_536);
    expect(await zoomPage.getByTestId('cinema-poll-panel').boundingBox(), 'opening LED changed Poll bbox at 125% zoom').toEqual(pollAtZoom);
    expect(await zoomPage.getByTestId('cinema-tabpanel').boundingBox(), 'opening LED changed MC bbox at 125% zoom').toEqual(mcAtZoom);
    const zoomPanelBox = await zoomPage.getByTestId('cinema-hype-led-panel').boundingBox();
    const zoomPreviewBox = await zoomPage.getByTestId('cinema-preview').boundingBox();
    expect(zoomPanelBox, '125% LED panel').not.toBeNull();
    expect(zoomPreviewBox, '125% preview').not.toBeNull();
    expect(zoomPanelBox!.y + zoomPanelBox!.height, '125% panel must stay above preview').toBeLessThanOrEqual(zoomPreviewBox!.y + 1);
    expect(zoomPreviewBox!.height, '125% preview minimum height').toBeGreaterThanOrEqual(160);
    const zoomGridIntersections = await zoomPage.evaluate(() => {
      const children = Array.from(document.querySelector<HTMLElement>('.cinema-dashboard-grid')?.children ?? [])
        .filter((element) => (element as HTMLElement).offsetWidth > 0)
        .map((element) => ({ id: (element as HTMLElement).dataset.testid ?? String(element.className), box: (element as HTMLElement).getBoundingClientRect() }));
      return children.flatMap((first, firstIndex) => children.slice(firstIndex + 1).flatMap((second) =>
        first.box.left < second.box.right && first.box.right > second.box.left && first.box.top < second.box.bottom && first.box.bottom > second.box.top
          ? [`${first.id} intersects ${second.id}`] : []));
    });
    expect(zoomGridIntersections, `125% grid intersections: ${zoomGridIntersections.join('; ')}`).toEqual([]);
    await zoomPage.screenshot({ path: join(hypeLedEvidenceDirectory, 'panel-open-zoom-125.png'), fullPage: true });
    const pageScrollBeforeInternal = await zoomPage.evaluate(() => document.documentElement.scrollTop);
    await zoomPage.getByTestId('cinema-col-live').evaluate((live) => {
      const seek = live.querySelector<HTMLElement>('.cinema-seek-row');
      if (!seek) return;
      const liveBounds = live.getBoundingClientRect();
      const seekBounds = seek.getBoundingClientRect();
      live.scrollTop += Math.max(0, seekBounds.bottom - liveBounds.bottom);
    });
    expect(await zoomPage.evaluate(() => document.documentElement.scrollTop), '125% playback must use only the live-column scroll').toBe(pageScrollBeforeInternal);
    const zoomPlayback = await zoomPage.evaluate(() => Array.from(document.querySelectorAll<HTMLElement>('.cinema-controls button, .cinema-loop-toggle input, .cinema-seek-row button, [data-testid="cinema-seek-slider"], [data-testid="cinema-main-video-volume-slider"]')).map((element) => {
      const box = element.getBoundingClientRect();
      const x = box.left + box.width / 2;
      const y = box.top + box.height / 2;
      const hit = x >= 0 && y >= 0 && x < innerWidth && y < innerHeight ? document.elementFromPoint(x, y) : null;
      return { label: element.getAttribute('aria-label') ?? element.textContent?.trim(), visible: box.top >= 0 && box.bottom <= innerHeight,
        hit: hit === element || (hit !== null && element.contains(hit)), hitTarget: hit ? `${hit.tagName}.${String(hit.className)}[${hit.getAttribute('data-testid') ?? ''}]` : null,
        box: { x: box.x, y: box.y, width: box.width, height: box.height } };
    }));
    for (const control of zoomPlayback) {
      expect(control.hit, `125% playback hit-test: ${JSON.stringify(control)}`).toBe(true);
      expect(control.visible, `125% playback visibility: ${JSON.stringify(control)}`).toBe(true);
    }
  } finally {
    await zoomContext.close();
  }

  await ledToggle.click();
  await page.getByLabel('Màu đèn quẩy').selectOption('SINGLE');
  await page.getByRole('button', { name: 'Chọn màu #35f05a' }).click();
  await page.getByLabel('Kiểu sáng đèn quẩy').selectOption('TWINKLE');
  await page.getByRole('button', { name: 'Nhanh', exact: true }).click();
  const brightness = page.getByTestId('cinema-hype-led-brightness');
  await brightness.evaluate((element: HTMLInputElement) => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    setter?.call(element, '72');
    element.dispatchEvent(new Event('input', { bubbles: true }));
    element.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await brightness.dispatchEvent('pointerup');

  async function persistedLedSettings() {
    const response = await request.get(`${serverUrl}/api/cinema/state`);
    expect(response.ok(), await response.text()).toBe(true);
    const body = await response.json() as { cinema: { hypeLed: Record<string, unknown> } };
    return body.cinema.hypeLed;
  }
  await expect.poll(persistedLedSettings, { timeout: 15_000 }).toMatchObject({
    colorMode: 'SINGLE', colorA: '#35f05a', pattern: 'TWINKLE', speed: 'FAST', brightnessPercent: 72,
  });
  const tapButton = page.getByTestId('cinema-hype-led-tap');
  await tapButton.focus();
  for (let index = 0; index < 4; index += 1) {
    await page.keyboard.press('Space');
    if (index < 3) await page.waitForTimeout(300);
  }
  await expect(page.getByText(/^Nhịp: \d+\/phút$/u)).toBeVisible();
  await expect.poll(persistedLedSettings, { timeout: 15_000 }).toMatchObject({ speed: 'TAP' });
  const tapped = await persistedLedSettings();
  const tapSettings = tapped.tap as { periodMs: number; anchorServerMs: number };
  expect(tapSettings.periodMs).toBeGreaterThanOrEqual(400);
  expect(tapSettings.periodMs).toBeLessThanOrEqual(1_500);
  expect(tapSettings.anchorServerMs).toBeGreaterThan(0);
  await page.reload();
  await expect(page.getByTestId('cinema-dashboard')).toBeVisible();
  await expect(page.getByTestId('cinema-hype-led-panel')).toHaveCount(0);
  await page.getByTestId('cinema-hype-led-toggle').click();
  await expect(page.getByLabel('Màu đèn quẩy')).toHaveValue('SINGLE');
  await expect(page.getByLabel('Kiểu sáng đèn quẩy')).toHaveValue('TWINKLE');
  await expect(page.getByTestId('cinema-hype-led-brightness')).toHaveValue('72');
  await expect(page.getByTestId('cinema-hype-led-tap')).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(persistedLedSettings).toMatchObject({
    colorMode: 'SINGLE', colorA: '#35f05a', pattern: 'TWINKLE', speed: 'TAP', brightnessPercent: 72,
  });
  await expect(page.getByTestId('cinema-hype-led-preview')).toHaveAttribute('data-frame-mode', /same|alt|wave/u);
});

test('C-0992 lưu sáu clip 6 giây với 50 khán giả, phòng tối 55% và que đèn 100%', async ({ browser, request }) => {
  test.skip(process.env.QUIZ_CINEMA_ENABLED !== '1', 'C-0992 cần Cinema server thật bật trong môi trường E2E.');
  test.setTimeout(300_000);
  await createMockSession(request);
  await ensureCinemaMode(request);
  const allPatterns = ['AUTO', 'STEADY', 'BLINK', 'ALT', 'WAVE', 'TWINKLE'] as const;
  const selectedPattern = process.env.QUIZ_CINEMA_LED_PATTERN?.toUpperCase();
  const patterns = selectedPattern ? allPatterns.filter((pattern) => pattern === selectedPattern) : allPatterns;
  expect(patterns.length, `unsupported QUIZ_CINEMA_LED_PATTERN=${selectedPattern}`).toBeGreaterThan(0);
  const slots = CINEMA_LAYOUT.seats.slice(0, 50).map((seat, index) => ({
    slotId: seat.seatId, spriteId: seat.referenceSprite, safeDisplayName: `Khán giả ${index + 1}`,
    playerId: `c0992-led-preview-${index + 1}`, tier: 'audience' as const,
  }));
  const overlayPort = Number(process.env.PLAYWRIGHT_OVERLAY_PORT ?? 15_176);
  const auditSampleASticks = async (page: Page) => page.evaluate(() => {
    const audience = new Map(Array.from(document.querySelectorAll<HTMLElement>('[data-testid="cinema-audience-slot"][data-seat-id]'))
      .map((person) => [person.dataset.seatId ?? '', person]));
    const energyBar = document.querySelector<HTMLElement>('.cinema-hype-bar:not(.is-prompt-only)');
    if (!energyBar) throw new Error('C-1014 không tìm thấy thanh Độ cháy để kiểm vùng an toàn.');
    const barBottom = energyBar.getBoundingClientRect().bottom;
    return Array.from(document.querySelectorAll<HTMLElement>('[data-testid="cinema-hype-light-stick"]')).map((stick) => {
      const person = audience.get(stick.dataset.seatId ?? '');
      if (!person) throw new Error(`C-1014 thiếu nhân vật của ghế ${stick.dataset.seatId ?? '(rỗng)'}.`);
      const headWidth = Number(stick.dataset.stickHeadWidth);
      const stickTop = Number(stick.dataset.stickTop);
      const exposed = Number(stick.dataset.stickNameplateExposedHeight);
      const nameplateTop = Number(person.dataset.nameplateTop);
      const visibleProtrusion = Math.max(0, Math.min(exposed, nameplateTop - stickTop));
      return { row: Number(stick.dataset.row), seatId: stick.dataset.seatId, headWidth, visibleProtrusion,
        requiredProtrusion: headWidth * 0.55, stickTop, barBottom };
    });
  });

  for (const pattern of patterns) {
    let cachedState: { serverTimeMs: number; cinema: Record<string, any> } | null = null;
    let freezeStateUpdates = false;
    let activeStateRoutes = 0;
    const context = await browser.newContext({
      viewport: { width: 1_080, height: 1_920 },
      recordVideo: { dir: hypeLedEvidenceDirectory, size: { width: 1_080, height: 1_920 } },
    });
    const recordingStartedAtMs = Date.now();
    const page = await context.newPage();
    await page.route('**/api/cinema/state', async (route) => {
      activeStateRoutes += 1;
      try {
        if (freezeStateUpdates && cachedState) {
          await route.fulfill({ status: 200, contentType: 'application/json',
            body: JSON.stringify({ ...cachedState, serverTimeMs: Date.now() }) });
          return;
        }
        const response = await route.fetch();
        const body = await response.json() as { serverTimeMs: number; cinema: Record<string, any> };
        body.cinema.audience = { variant: 'A', slots };
        body.cinema.hype = { enabled: true, energy: 55, partyUntilMs: body.serverTimeMs + 100_000,
          restUntilMs: body.serverTimeMs + 130_000, actions: [] };
        body.cinema.fx = { ...body.cinema.fx, lightsMode: 'MANUAL', manualLightsOn: false, dimPercent: 55, transition: 'FAST' };
        body.cinema.hypeLed = { colorMode: 'AUTO', colorA: '#ff2f9a', colorB: '#12b8ff', pattern,
          speed: 'NORMAL', brightnessPercent: 100, tap: null };
        cachedState = body;
        await route.fulfill({ response, body: JSON.stringify(body) });
      } finally {
        activeStateRoutes -= 1;
      }
    });
    await page.goto(`http://127.0.0.1:${overlayPort}/?role=program`);
    await expect(page.getByTestId('cinema-stage')).toBeVisible();
    await expect(page.getByTestId('cinema-hype-light-stick')).toHaveCount(50, { timeout: 15_000 });
    await expect.poll(() => page.locator('.cinema-nameplate[data-ready]').count(), { timeout: 30_000 }).toBe(50);
    await page.waitForTimeout(600);
    const stickAudit = await auditSampleASticks(page);
    const rowOne = stickAudit.filter((stick) => stick.row === 1);
    const rowsTwoToSix = stickAudit.filter((stick) => stick.row >= 2 && stick.row <= 6);
    const passingRowsTwoToSix = rowsTwoToSix.filter((stick) => stick.visibleProtrusion >= 12
      && stick.visibleProtrusion + 0.5 >= stick.requiredProtrusion);
    console.info(`[C-1014] que mẫu A trừ bảng tên: hàng 1=${rowOne.filter((stick) => stick.visibleProtrusion >= 12).length}/${rowOne.length} >=12px; hàng 2-6=${passingRowsTwoToSix.length}/${rowsTwoToSix.length} >=max(12px, 0.55×headWidth);`);
    expect(rowOne, 'C-1014 row-one sample count').toHaveLength(10);
    expect(rowsTwoToSix, 'C-1014 rows two through six sample count').toHaveLength(40);
    expect(passingRowsTwoToSix.map((stick) => stick.seatId),
      `C-1014 insufficient exposed sample-A sticks: ${JSON.stringify(rowsTwoToSix.filter((stick) => !passingRowsTwoToSix.includes(stick)))}`)
      .toHaveLength(40);

    if (pattern === 'AUTO') {
      const motionAudit = await page.evaluate(async () => {
        const stick = Array.from(document.querySelectorAll<HTMLElement>('[data-testid="cinema-hype-light-stick"]'))
          .find((element) => element.parentElement?.dataset.hypeDance === 'on');
        const energyBar = document.querySelector<HTMLElement>('.cinema-hype-bar:not(.is-prompt-only)');
        if (!stick?.parentElement || !energyBar) throw new Error('C-1014 không tìm thấy ghế đang nhún hoặc thanh Độ cháy.');
        const seatId = stick.dataset.seatId ?? '';
        const person = document.querySelector<HTMLElement>(`[data-testid="cinema-audience-slot"][data-seat-id="${CSS.escape(seatId)}"]`);
        if (!person) throw new Error(`C-1014 thiếu nhân vật đang nhún ở ghế ${seatId}.`);
        const transformValues = (element: HTMLElement) => {
          const style = getComputedStyle(element);
          const translate = style.translate === 'none' ? [0, 0] : style.translate.split(/\s+/u).map(Number.parseFloat);
          const scale = style.scale === 'none' ? [1, 1] : style.scale.split(/\s+/u).map(Number.parseFloat);
          return [translate[0] ?? 0, translate[1] ?? 0, scale[0] ?? 1, scale[1] ?? 1,
            style.rotate === 'none' ? 0 : Number.parseFloat(style.rotate)];
        };
        const stickFrame = stick.parentElement;
        const relativeErrors: number[] = [];
        const stickY: number[] = [];
        const clearances: number[] = [];
        const barBottom = energyBar.getBoundingClientRect().bottom;
        const blur = Number(stick.dataset.stickBlur) + 3;
        const startedAt = performance.now();
        await new Promise<void>((resolve) => {
          const sample = () => {
            const stickTransform = transformValues(stickFrame);
            const personTransform = transformValues(person);
            relativeErrors.push(Math.max(...stickTransform.map((value, index) => Math.abs(value - personTransform[index]!))));
            stickY.push(stickTransform[1]!);
            clearances.push(stick.getBoundingClientRect().top - blur - barBottom);
            if (performance.now() - startedAt >= 650) { resolve(); return; }
            requestAnimationFrame(sample);
          };
          requestAnimationFrame(sample);
        });
        return { seatId, samples: relativeErrors.length, maxRelativeTransformError: Math.max(...relativeErrors),
          movementRange: Math.max(...stickY) - Math.min(...stickY), minEnergyBarClearance: Math.min(...clearances) };
      });
      console.info(`[C-1014] chuyển động que theo nhân vật và cách thanh Độ cháy: ${JSON.stringify(motionAudit)}`);
      expect(motionAudit.samples).toBeGreaterThan(20);
      expect(motionAudit.movementRange, 'C-1014 selected dancer must visibly hop').toBeGreaterThan(4);
      expect(motionAudit.maxRelativeTransformError, 'C-1014 stick and person must share the same hop transform').toBeLessThan(0.5);
      expect(motionAudit.minEnergyBarClearance, 'C-1014 stick glow must stay below the energy bar').toBeGreaterThanOrEqual(0);
    }
    const lightSettings = await page.evaluate(() => ({
      roomDim: Number.parseFloat(getComputedStyle(document.querySelector<HTMLElement>('[data-testid="cinema-house-dim"]')!).opacity),
      stickOpacity: document.querySelector<HTMLElement>('[data-testid="cinema-hype-light-stick"]')?.style.getPropertyValue('--hype-stick-opacity'),
      lights: document.querySelector<HTMLElement>('[data-testid="cinema-stage"]')?.dataset.lights,
    }));
    expect(lightSettings.roomDim, 'room dim must be 55%, separate from LED brightness').toBeCloseTo(0.55, 2);
    const stickOpacity = Number.parseFloat(lightSettings.stickOpacity ?? 'NaN');
    expect(stickOpacity, `${pattern} LED output at 100% configured brightness`).toBeGreaterThanOrEqual(pattern === 'AUTO' ? 0.5 : pattern === 'STEADY' ? 1 : 0.55);
    expect(stickOpacity, `${pattern} LED output cannot exceed 100% configured brightness`).toBeLessThanOrEqual(1);
    expect(lightSettings.lights, 'house lights should be dimmed/off').toBe('off');
    const readyOffsetMs = Date.now() - recordingStartedAtMs;
    await page.waitForTimeout(8_000);
    freezeStateUpdates = true;
    await expect.poll(() => activeStateRoutes, { timeout: 5_000, intervals: [25, 50, 100] }).toBe(0);
    const video = page.video();
    await context.close();
    if (!video) throw new Error(`Không tạo được video cho kiểu ${pattern}.`);
    const path = join(hypeLedEvidenceDirectory, `led-${pattern.toLowerCase()}-50people-room55-led100-raw.webm`);
    await video.saveAs(path);
    console.info(`[C-0992] clip ${pattern}: ${path}; readyOffsetMs=${readyOffsetMs}; captured-after-ready=8s; final-clip=6s-from-ready; room=55%; LED=100%.`);
  }
});

test('C-0992 CPU 50 que từng kiểu không vượt AUTO quá 0,5 điểm phần trăm', async ({ browser, request }) => {
  test.skip(process.env.QUIZ_CINEMA_ENABLED !== '1', 'C-0992 cần Cinema server thật bật trong môi trường E2E.');
  test.setTimeout(300_000);
  await createMockSession(request);
  await ensureCinemaMode(request);
  const patterns = ['STEADY', 'BLINK', 'ALT', 'WAVE', 'TWINKLE'] as const;
  const slots = CINEMA_LAYOUT.seats.slice(0, 50).map((seat, index) => ({
    slotId: seat.seatId, spriteId: seat.referenceSprite, safeDisplayName: `Khán giả ${index + 1}`,
    playerId: `c0992-led-cpu-${index + 1}`, tier: 'audience' as const,
  }));
  const overlayPort = Number(process.env.PLAYWRIGHT_OVERLAY_PORT ?? 15_176);
  const context = await browser.newContext({ viewport: { width: 1_080, height: 1_920 } });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send('Performance.enable');
  let patternNow: 'AUTO' | typeof patterns[number] = 'AUTO';
  await page.route('**/api/cinema/state', async (route) => {
    const response = await route.fetch();
    const body = await response.json() as { serverTimeMs: number; cinema: Record<string, any> };
    body.cinema.audience = { variant: 'A', slots };
    body.cinema.hype = { enabled: true, energy: 55, partyUntilMs: body.serverTimeMs + 100_000,
      restUntilMs: body.serverTimeMs + 130_000, actions: [] };
    body.cinema.hypeLed = { colorMode: 'AUTO', colorA: '#ff2f9a', colorB: '#12b8ff', pattern: patternNow,
      speed: 'NORMAL', brightnessPercent: 55, tap: null };
    await route.fulfill({ response, body: JSON.stringify(body) });
  });
  const cpuPercentSamples = new Map<string, number[]>();
  try {
    for (const pattern of patterns) {
      for (const measuredPattern of ['AUTO', pattern] as const) {
        patternNow = measuredPattern;
        await page.goto(`http://127.0.0.1:${overlayPort}/?role=program`);
        await expect(page.getByTestId('cinema-stage')).toBeVisible();
        await expect(page.getByTestId('cinema-hype-light-stick')).toHaveCount(50, { timeout: 15_000 });
        await page.waitForTimeout(1_000);
        const readTaskDuration = async () => {
          const result = await cdp.send('Performance.getMetrics') as { metrics: Array<{ name: string; value: number }> };
          const metric = result.metrics.find((item) => item.name === 'TaskDuration');
          if (!metric) throw new Error('Chromium không trả Performance.TaskDuration cho C-0992.');
          return metric.value;
        };
        const before = await readTaskDuration();
        const startedAt = performance.now();
        await page.waitForTimeout(15_000);
        const elapsedMs = performance.now() - startedAt;
        const after = await readTaskDuration();
        const cpuPercent = (after - before) / (elapsedMs / 1_000) * 100;
        const samples = cpuPercentSamples.get(measuredPattern) ?? [];
        samples.push(cpuPercent);
        cpuPercentSamples.set(measuredPattern, samples);
        console.info(`[C-0992] CPU ${measuredPattern}, 50 người, 15s: ${cpuPercent.toFixed(3)}%.`);
      }
    }
  } finally {
    await context.close();
  }
  const autoSamples = cpuPercentSamples.get('AUTO') ?? [];
  const autoCpuPercent = autoSamples.reduce((sum, value) => sum + value, 0) / autoSamples.length;
  for (const pattern of patterns) {
    const samples = cpuPercentSamples.get(pattern) ?? [];
    const cpuPercent = samples.reduce((sum, value) => sum + value, 0) / samples.length;
    const delta = cpuPercent - autoCpuPercent;
    console.info(`[C-0992] CPU ${pattern} mean=${cpuPercent.toFixed(3)}%, AUTO mean=${autoCpuPercent.toFixed(3)}%, delta=${delta.toFixed(3)} pp.`);
    expect(delta, `${pattern} vượt AUTO ${delta.toFixed(3)} điểm phần trăm`).toBeLessThanOrEqual(0.5);
  }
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
    if (!sessionStorage.getItem('c0620DashboardInitialized')) {
      localStorage.clear();
      sessionStorage.clear();
      sessionStorage.setItem('c0620DashboardInitialized', '1');
    }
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

async function readCinemaPollSnapshot(request: APIRequestContext) {
  const response = await request.get(`${serverUrl}/api/cinema/state`);
  const bodyText = await response.text();
  expect(response.ok(), bodyText).toBe(true);
  const body = JSON.parse(bodyText) as {
    revision: number;
    cinema: {
      media: { state: string };
      poll: { state: string; tally?: { options: Array<{ votes: number }>; otherCount: number } } | null;
    };
  };
  const tally = body.cinema.poll?.tally;
  return {
    mediaState: body.cinema.media.state,
    pollState: body.cinema.poll?.state ?? 'MISSING',
    revision: body.revision,
    tally: tally ? [...tally.options.map((option) => option.votes), tally.otherCount] : null,
  };
}

test('C-0620 real Cinema upload, link jobs, playback, MC and poll run twice without stale votes', async ({ page, context, request }) => {
  test.skip(process.env.QUIZ_CINEMA_ENABLED !== '1', 'C-0620 real Cinema cần QUIZ_CINEMA_ENABLED=1; khi tắt, route Cinema trả 404 theo thiết kế.');
  test.setTimeout(240_000);
  page.setDefaultTimeout(15_000);
  const uploadFileName = `c0620-upload-${Date.now()}.mp4`;
  const linkSuffix = Date.now();
  const validLinkFileName = `video-c0620-${linkSuffix}.mp4`;
  const missingLinkFileName = `missing-c0620-${linkSuffix}.mp4`;
  const cancelLinkFileName = `slow-cancel-c0620-${linkSuffix}.mp4`;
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

  const uploadRow = library.getByTestId('cinema-media-row').filter({ hasText: uploadFileName });
  await library.getByLabel('Chọn video phát từ máy').setInputFiles({
    name: uploadFileName, mimeType: 'video/mp4', buffer: media,
  });
  const uploadJob = library.getByTestId('cinema-media-job').filter({ hasText: uploadFileName });
  await expect.poll(async () => await uploadRow.count() === 1
    || await uploadJob.locator('.cinema-p3-job-progress').isVisible().catch(() => false), { timeout: 30_000 })
    .toBe(true);
  await expect(uploadRow).toHaveCount(1, { timeout: 30_000 });
  await expect(uploadRow).toContainText('Từ máy');

  await library.getByLabel('Gắn link video').fill(`${mediaServerUrl}/${validLinkFileName}`);
  await library.getByRole('button', { name: 'Thêm link', exact: true }).click();
  const validLinkJob = library.getByTestId('cinema-media-job').filter({ hasText: validLinkFileName });
  await expect(validLinkJob).toBeVisible();
  await expect(validLinkJob.locator('.cinema-p3-job-progress')).toBeVisible();
  await page.screenshot({ path: join(evidenceDirectory, 'dashboard-link-downloading.png'), fullPage: true });
  const linkRow = library.getByTestId('cinema-media-row').filter({ hasText: validLinkFileName });
  await expect(linkRow).toHaveCount(1, { timeout: 30_000 });
  await expect(linkRow).toContainText(validLinkFileName);

  await library.getByLabel('Gắn link video').fill(`${mediaServerUrl}/${missingLinkFileName}`);
  await library.getByRole('button', { name: 'Thêm link', exact: true }).click();
  const missingJob = library.getByTestId('cinema-media-job').filter({ hasText: missingLinkFileName });
  await expect(missingJob).toHaveAttribute('data-status', 'FAILED', { timeout: 10_000 });
  await expect(missingJob.getByRole('button', { name: 'Thử lại' })).toBeVisible();

  await library.getByLabel('Gắn link video').fill(`${mediaServerUrl}/${cancelLinkFileName}`);
  await library.getByRole('button', { name: 'Thêm link', exact: true }).click();
  const cancelJob = library.getByTestId('cinema-media-job').filter({ hasText: cancelLinkFileName });
  await expect(cancelJob).toHaveAttribute('data-status', 'DOWNLOADING', { timeout: 10_000 });
  await expect(cancelJob.locator('.cinema-p3-job-progress')).toBeVisible();
  await cancelJob.getByRole('button', { name: 'Huỷ' }).click();
  await expect(cancelJob).toHaveCount(0);
  const mediaDirectory = join(serverDataDirectory, 'cinema', 'media');
  await expect.poll(() => {
    try { return readdirSync(mediaDirectory).filter((name) => name.includes('.link-') || name.endsWith('.download') || name.endsWith('.upload')); }
    catch { return []; }
  }, { timeout: 5_000 }).toEqual([]);

  const uploaded = library.getByTestId('cinema-media-row').filter({ hasText: uploadFileName });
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
    // MV đang chiếu: mặc định dùng thanh gọn, người điều khiển vẫn đổi sang khung lớn được.
    await expect(overlay.getByTestId('cinema-stage')).toHaveAttribute('data-state', 'POLLC', { timeout: 10_000 });
    await expect(overlay.getByTestId('cinema-poll-compact-option')).toHaveCount(3);
    await pollPanel.getByRole('button', { name: 'Khung lớn' }).click();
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
    const serverTallyReadyPromise = expect.poll(
      async () => await readCinemaPollSnapshot(request),
      { timeout: 10_000, intervals: [50, 100, 150, 200] },
    ).toMatchObject({ pollState: 'OPEN', tally: [1, 1, 1, 1] }).then(() => Date.now());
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
    const tallyLatencyMs = await uiTallyPromise;
    const pushEnabled = process.env.QUIZ_CINEMA_WS_PUSH === '1';
    const pushStatesDuringVotes = cinemaPollPushStates.slice(pushStateCountBeforeVotes);
    console.info(`[C-0620] push=${pushEnabled ? 1 : 0}, lượt ${iteration}: dashboard WS states=${JSON.stringify(pushStatesDuringVotes)}`);
    console.info(`[C-0620] push=${pushEnabled ? 1 : 0}, lượt ${iteration}: dashboard + overlay cập nhật 3 phiếu và Khác sau server tally trong ${tallyLatencyMs} ms (giới hạn 5000 ms).`);
    expect(tallyLatencyMs).toBeLessThanOrEqual(5_000);
    if (iteration === 1) await page.screenshot({ path: join(evidenceDirectory, 'dashboard-poll-open.png'), fullPage: true });

    await pollPanel.getByRole('button', { name: 'Đóng ngay' }).click();
    // Video đang phát: kết quả hiện ở thanh gọn, không che video (C-0896).
    await expect(overlay.getByTestId('cinema-stage')).toHaveAttribute('data-state', 'POLLC', { timeout: 10_000 });
    await expect(overlay.getByTestId('cinema-poll-heading')).toHaveText('KẾT QUẢ');
    await expect(overlay.getByTestId('cinema-poll-question')).toContainText('P6 câu hỏi');
    await expect(overlay.locator('[data-testid="cinema-poll-compact-option"].is-lead').first()).toHaveAttribute('data-count', '1');
    await expect(overlay.getByTestId('cinema-result-card')).toHaveCount(0);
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
      await expect(overlay.getByTestId('cinema-stage')).toHaveAttribute('data-state', 'POLLC', { timeout: 10_000 });
      await expect.poll(() => pollOpenBodies.length).toBe(previousOpenCount + 1);
      expect(pollOpenBodies.at(-1)).toMatchObject({ title: 'P6 câu hỏi lượt 1', display: 'COMPACT' });
      await pollPanel.getByRole('button', { name: 'Đóng ngay' }).click();
      await expect(overlay.getByTestId('cinema-stage')).toHaveAttribute('data-state', 'POLLC', { timeout: 10_000 });
    }
    await pollPanel.getByRole('button', { name: 'Xoá bình chọn' }).click();
    const clearPollConfirmation = page.getByRole('dialog', { name: 'Xác nhận thao tác' });
    await expect(clearPollConfirmation).toContainText('Xoá bình chọn hiện tại?');
    await clearPollConfirmation.getByRole('button', { name: 'Tiếp tục' }).click();
    const cinemaStage = overlay.getByTestId('cinema-stage');
    await expect.poll(async () => {
      const state = await readCinemaState(request);
      const stageState = await cinemaStage.getAttribute('data-state');
      return { ready: state.cinema.poll.state === 'IDLE' && (
        state.cinema.media.state === 'PLAYING' ? stageState === 'PLAYING'
          : state.cinema.media.state === 'ENDED' && (stageState === 'IDLE' || stageState === 'RESULT')
      ), mediaState: state.cinema.media.state, pollState: state.cinema.poll.state, revision: state.revision, stageState };
    }, { timeout: 10_000 }).toMatchObject({ ready: true });
    const pollResultQuestion = overlay.getByTestId('cinema-result-question');
    if (process.env.QUIZ_CINEMA_WS_PUSH === '1')
      await expect.poll(() => cinemaPollPushStates.at(-1)).toBe('IDLE');
    await expect.poll(async () => {
      const state = await readCinemaState(request);
      const stageState = await cinemaStage.getAttribute('data-state');
      const mediaState = state.cinema.media.state;
      const visibleResultText = await pollResultQuestion.count() ? await pollResultQuestion.textContent() : null;
      return { ready: mediaState === 'PLAYING'
        ? stageState === 'PLAYING' && visibleResultText === null
        : mediaState === 'ENDED' && (stageState === 'IDLE' || stageState === 'RESULT')
          && visibleResultText !== `P6 câu hỏi lượt ${iteration}`,
        mediaState, pollState: state.cinema.poll.state, revision: state.revision, stageState, visibleResultText };
    }, { timeout: 10_000 }).toMatchObject({ ready: true });
    if (iteration === 1) {
      await expect.poll(async () => await Promise.all([
        pollPanel.getByTestId('cinema-poll-bar-row').count(),
        overlay.getByTestId('cinema-poll-result-tally').count(),
      ])).toEqual([0, 0]);
    }
  }
  expect(pageErrors).toEqual([]);
});
