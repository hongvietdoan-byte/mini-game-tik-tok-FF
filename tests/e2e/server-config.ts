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
