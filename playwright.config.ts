import { defineConfig } from '@playwright/test';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getE2eAssetDirectory, getE2eTempDirectory } from './tests/e2e/assets';
import { getE2eServerPort } from './tests/e2e/server-config';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const repoTempRoot = resolve(repoRoot, '.tmp-test');
// Playwright tạo user-data-dir nội bộ qua os.tmpdir(); ép nó vào vùng tạm được teardown dọn.
process.env.TMPDIR = repoTempRoot;
process.env.TMP = repoTempRoot;
process.env.TEMP = repoTempRoot;

const localAssetDirectory = getE2eAssetDirectory();
// Keep test workers on the same asset mode as the servers started by this config.
process.env.QUIZ_ASSETS_DIR = localAssetDirectory;
process.env.QUIZ_E2E_RUN_ID ??= String(process.pid);
const e2eTempDirectory = getE2eTempDirectory();
const serverDataDirectory = resolve(e2eTempDirectory, 'server-data-' + process.env.QUIZ_E2E_RUN_ID);
const commentPersistenceMode = process.env.QUIZ_PERSIST_MODE === 'sync' ? 'sync' : 'worker';
const serverPort = getE2eServerPort();
const overlayPort = Number(process.env.PLAYWRIGHT_OVERLAY_PORT ?? 15176);
if (!Number.isInteger(serverPort) || !Number.isInteger(overlayPort) || serverPort === overlayPort)
  throw new Error('Cổng E2E phải là hai cổng nguyên khác nhau.');
const serverUrl = 'http://127.0.0.1:' + serverPort;
const overlayUrl = 'http://127.0.0.1:' + overlayPort;

export default defineConfig({
  globalSetup: './tests/support/playwright-temp-global.ts',
  testDir: 'tests/e2e',
  outputDir: resolve(e2eTempDirectory, 'playwright'),
  snapshotPathTemplate: '{testDir}/__screenshots__/{arg}{ext}',
  fullyParallel: false,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: overlayUrl,
    // Không dùng 'msedge': Edge headless vẫn đăng ký từng tab vào Alt+Tab của Windows và Explorer giữ lại sau khi đóng.
    channel: process.env.CI ? undefined : 'chromium',
    headless: true,
    viewport: { width: 1080, height: 1920 },
    deviceScaleFactor: 1,
  },
  webServer: [
    {
      command: 'corepack pnpm --filter @quiz/server dev',
      url: serverUrl + '/health',
      reuseExistingServer: false,
      timeout: 180_000,
      env: {
        CLIPAI_TOKEN: '',
        DEEPIX_TOKEN: '',
        QUIZ_PORT: String(serverPort),
        QUIZ_DB: commentPersistenceMode === 'worker'
          ? resolve(serverDataDirectory, 'quiz.db')
          : ':memory:',
        QUIZ_DATA_DIR: serverDataDirectory,
        QUIZ_ASSETS_DIR: localAssetDirectory,
        QUIZ_CINEMA_ENABLED: process.env.QUIZ_CINEMA_ENABLED === '1' ? '1' : '0',
        QUIZ_CINEMA_WS_PUSH: process.env.QUIZ_CINEMA_WS_PUSH === '1' ? '1' : '0',
        QUIZ_E2E_ALLOW_PRIVATE_MEDIA_LINKS: '1',
      },
    },
    {
      command: 'corepack pnpm --filter @quiz/overlay dev',
      url: overlayUrl,
      reuseExistingServer: false,
      timeout: 180_000,
      env: {
        QUIZ_PORT: String(serverPort),
        VITE_PORT: String(overlayPort),
      },
    },
  ],
});
