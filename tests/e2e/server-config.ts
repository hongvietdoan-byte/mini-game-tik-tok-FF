import { createServer } from 'node:net';

/** Shared server port for Playwright's E2E webServer and API-backed specs. */
export function getE2eServerPort() {
  const port = Number(process.env.PLAYWRIGHT_SERVER_PORT ?? 18_787);
  if (!Number.isInteger(port) || port < 1 || port > 65_535)
    throw new Error('PLAYWRIGHT_SERVER_PORT phải là cổng TCP hợp lệ.');
  return port;
}

export function getE2eServerUrl() {
  return `http://127.0.0.1:${getE2eServerPort()}`;
}

/**
 * The API CORS allow-list has both dashboard dev ports. Prefer 5174, but let
 * real-Cinema specs fall back to 5173 when another local dashboard owns it.
 */
export async function getE2eDashboardPort() {
  for (const port of [5174, 5173]) {
    const available = await new Promise<boolean>((resolve) => {
      const probe = createServer();
      probe.once('error', () => resolve(false));
      probe.listen(port, '127.0.0.1', () => {
        probe.close((error) => resolve(!error));
      });
    });
    if (available) return port;
  }
  throw new Error('Không còn cổng dashboard E2E được CORS cho phép (5174/5173).');
}
