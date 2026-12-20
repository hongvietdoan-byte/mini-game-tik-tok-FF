import { createServer as createHttpServer, type Server } from 'node:http';
import { resolve } from 'node:path';
import { expect, test } from '@playwright/test';
import { createServer as createViteServer, type ViteDevServer } from '../../apps/dashboard/node_modules/vite/dist/node/index.js';
import { getE2eServerUrl } from './server-config';

test('C-0858: proxy P3 không gửi request tới cổng LIVE 8787', async ({ request }, testInfo) => {
  test.skip(process.env.QUIZ_E2E_ASSERT_8787_SENTINEL !== '1', 'Chỉ chạy riêng khi xác minh proxy không chạm cổng 8787.');

  let requestsToLivePort = 0;
  const livePortSentinel: Server = createHttpServer((_request, response) => {
    requestsToLivePort += 1;
    response.setHeader('connection', 'close');
    response.writeHead(204).end();
  });
  try {
    await new Promise<void>((resolveListen, rejectListen) => {
      livePortSentinel.once('error', rejectListen);
      livePortSentinel.listen(8787, '127.0.0.1', resolveListen);
    });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'EADDRINUSE')
      test.skip(true, 'Cổng 8787 đang được tiến trình khác sử dụng; không chạm vào listener đó.');
    throw error;
  }

  let dashboardServer: ViteDevServer | undefined;
  try {
    const dashboardRoot = resolve(process.cwd(), 'apps/dashboard');
    const e2eServerUrl = getE2eServerUrl();
    const dashboardPort = 30_000 + (process.pid % 10_000) + testInfo.repeatEachIndex;
    dashboardServer = await createViteServer({
      root: dashboardRoot,
      configFile: resolve(dashboardRoot, 'vite.config.ts'),
      server: {
        host: '127.0.0.1',
        port: dashboardPort,
        strictPort: true,
        proxy: {
          '/api': {
            target: e2eServerUrl,
            configure: (proxy) => proxy.on('proxyReq', (proxyRequest) => proxyRequest.setHeader('origin', 'http://127.0.0.1:5173')),
          },
          '/ws': { target: e2eServerUrl.replace('http:', 'ws:'), ws: true },
        },
      },
    });
    await dashboardServer.listen();
    const address = dashboardServer.httpServer?.address();
    if (!address || typeof address === 'string') throw new Error('Không lấy được cổng dashboard proxy sentinel.');
    const dashboardUrl = `http://127.0.0.1:${address.port}`;

    const dashboardResponse = await request.get(dashboardUrl);
    expect(dashboardResponse.status()).toBe(200);
    const entryResponse = await request.get(`${dashboardUrl}/src/main.tsx`);
    expect(entryResponse.status()).toBe(200);
    const response = await request.get(`${dashboardUrl}/api/cinema/state`);
    expect(response.status(), await response.text()).toBe(200);
    expect(response.headers()['content-type']).toContain('application/json');
    expect(requestsToLivePort, 'Vite proxy P3 không được gửi request tới 127.0.0.1:8787').toBe(0);
  } finally {
    livePortSentinel.closeAllConnections?.();
    await new Promise<void>((resolveClose, rejectClose) => livePortSentinel.close((error) => error ? rejectClose(error) : resolveClose()));
    await dashboardServer?.close();
  }
});
