import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { formatLocalRunLogTime, redactRunLogMessage, RunLogger } from './run-log';

const roots: string[] = [];
async function makeDataDir(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), 'quiz-run-log-'));
  roots.push(root);
  return root;
}
async function waitFor(predicate: () => boolean): Promise<void> {
  for (let tries = 0; tries < 100; tries += 1) {
    if (predicate()) return;
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  throw new Error('Timed out waiting for the run-log writer.');
}

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

describe('RunLogger', () => {
  it('formats local time with an offset and redacts private field values and URL queries', () => {
    const formatted = formatLocalRunLogTime(new Date(2025, 4, 6, 7, 8, 9, 12));
    expect(formatted).toMatch(/^2025-05-06 07:08:09\.012 [+-]\d{2}:\d{2}$/u);

    const message = redactRunLogMessage(
      "playerId: 'viewer-88', displayName: 'Alice', comment='secret comment', key=key-secret, url=https://example.test/watch?token=private&x=1",
    );
    const headers = redactRunLogMessage('Cookie: abc; another=private-cookie\nAuthorization: Bearer auth-private');
    for (const secret of ['viewer-88', 'Alice', 'secret comment', 'abc', 'private-cookie', 'key-secret', 'auth-private', 'private&x=1'])
      expect(`${message}\n${headers}`).not.toContain(secret);
    expect(message).toContain('https://example.test/watch?[REDACTED]');
  });

  it('writes one run file, includes Error stacks and redacts the registered admin token', async () => {
    const dataDir = await makeDataDir();
    const logger = new RunLogger({ dataDir, now: () => new Date(2025, 4, 6, 7, 8, 9) });
    await logger.readyForLogging();
    const path = await logger.getFilePath();
    expect(path).toMatch(/\\logs\\run-20250506-070809\.log$/u);
    logger.addSecret('ADMIN_TOKEN_SAMPLE_123');
    logger.addSecret('DEEPIX_TOKEN_SAMPLE_456');
    logger.log('INFO', 'SERVER_READY port=%d', 8787);
    logger.logFatal('ERROR', new Error('adminToken=ADMIN_TOKEN_SAMPLE_123 deePix=DEEPIX_TOKEN_SAMPLE_456'));
    await logger.flush();

    const contents = await readFile(path!, 'utf8');
    expect(contents).toContain('[INFO] SERVER_READY port=8787');
    expect(contents).toContain('[ERROR] Error: adminToken=[REDACTED]');
    expect(contents).toContain('at ');
    expect(contents).not.toContain('ADMIN_TOKEN_SAMPLE_123');
    expect(contents).not.toContain('DEEPIX_TOKEN_SAMPLE_456');
  });

  it('rotates at the byte cap and keeps only the newest 20 run files', async () => {
    const dataDir = await makeDataDir();
    const logDir = join(dataDir, 'logs');
    await mkdir(logDir, { recursive: true });
    for (let index = 0; index < 22; index += 1) {
      const stamp = String(index).padStart(6, '0');
      await writeFile(join(logDir, `run-20240101-${stamp}.log`), 'old\n');
    }
    await writeFile(join(logDir, 'keep-this.log'), 'unrelated\n');
    const logger = new RunLogger({ dataDir, maxFileBytes: 128, maxFiles: 20, now: () => new Date(2025, 4, 6, 7, 8, 9) });
    await logger.readyForLogging();
    for (let index = 0; index < 8; index += 1) logger.log('INFO', 'sample %s', 'x'.repeat(80));
    await logger.flush();

    const entries = await readdir(logDir);
    const runFiles = entries.filter((name) => /^run-\d{8}-\d{6}\.log$/u.test(name));
    expect(runFiles).toHaveLength(20);
    expect(entries).toContain('keep-this.log');
    for (const name of runFiles) expect((await readFile(join(logDir, name))).byteLength).toBeLessThanOrEqual(128);
  });

  it('bounds the queue and records the number of dropped lines', async () => {
    const dataDir = await makeDataDir();
    const written: string[] = [];
    let releaseFirst: (() => void) | undefined;
    const logger = new RunLogger({
      dataDir,
      maxQueueLines: 1,
      appendFile: async (_path, content) => {
        written.push(content);
        if (written.length === 1) await new Promise<void>((resolve) => { releaseFirst = resolve; });
      },
    });
    await logger.readyForLogging();
    logger.log('INFO', 'kept');
    await waitFor(() => releaseFirst !== undefined);
    logger.log('INFO', 'dropped-one');
    logger.log('INFO', 'dropped-two');
    releaseFirst!();
    await logger.flush();

    expect(written).toHaveLength(2);
    expect(written[0]).toContain('kept');
    expect(written[1]).toContain('dropped 2 line(s)');
    expect(written.join('')).not.toContain('dropped-one');
  });

  it('warns once and disables file logging after an unwritable append', async () => {
    const dataDir = await makeDataDir();
    const warnings: string[] = [];
    const logger = new RunLogger({
      dataDir,
      appendFile: async () => { throw Object.assign(new Error('permission denied'), { code: 'EACCES' }); },
      warn: (message) => warnings.push(message),
    });
    await logger.readyForLogging();
    logger.log('INFO', 'first');
    await logger.flush();
    logger.log('INFO', 'second');
    await logger.flush();
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain('EACCES');
  });

  it('does not create a file or queue output when disabled', async () => {
    const dataDir = await makeDataDir();
    const logger = new RunLogger({ dataDir, enabled: false });
    logger.log('INFO', 'ignored');
    await logger.flush();
    expect(await logger.getFilePath()).toBeNull();
    expect(await readdir(dataDir)).toHaveLength(0);
  });
});
