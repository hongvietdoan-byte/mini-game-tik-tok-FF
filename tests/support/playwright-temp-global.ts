import { rmSync } from 'node:fs';
import { mkdir, readdir, rm } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..', '.tmp-test');

export default async function setupPlaywrightTempRoot() {
  await mkdir(root, { recursive: true });
  const activeServerDataDirectory = 'server-data-' + process.env.QUIZ_E2E_RUN_ID;
  for (const entry of await readdir(root)) {
    if (entry === activeServerDataDirectory) continue;
    await rm(resolve(root, entry), { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  }
  // Playwright writes .last-run.json after global teardown; remove that final metadata at process exit too.
  process.once('exit', () => {
    try {
      rmSync(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
    } catch (error) {
      console.warn('[test-temp] Không dọn được ' + root + ': ' + String(error));
    }
  });
}
