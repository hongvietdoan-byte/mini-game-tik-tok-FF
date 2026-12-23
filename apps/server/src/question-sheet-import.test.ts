import { Readable } from 'node:stream';
import type { IncomingMessage } from 'node:http';
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import Fastify from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { ManualScheduler } from '@quiz/live-adapters';
import { DEMO_PACK, DEMO_QUESTIONS } from '../../../fixtures/questions';
import { Store } from '@quiz/persistence';
import { testTempRootAsync } from '../../../tests/support/tempRoot';
import { buildApp, type QuizApp } from './app';
import {
  MAX_QUESTION_SHEET_BYTES,
  MAX_QUESTION_SHEET_UNCOMPRESSED_BYTES,
  QuestionSheetImportError,
  QuestionSheetImportService,
  downloadQuestionSheetXlsx,
  googleSheetIdFromLink,
  questionSheetImportLockReason,
  registerQuestionSheetImportRoutes,
  validateQuestionSheetXlsx,
} from './question-sheet-import';
import { createQuestionXlsxImportTemplate } from '@quiz/persistence/question-xlsx-import';

const TOKEN = 'question-sheet-import-test-token-0123456789';
const SHEET_URL = 'https://docs.google.com/spreadsheets/d/synthetic-sheet-123/edit?gid=0';
const cleanup: Array<() => Promise<void>> = [];

function fakeResponse(statusCode: number, headers: IncomingMessage['headers'], bytes = Buffer.alloc(0)): IncomingMessage {
  return Object.assign(Readable.from(bytes.length ? [bytes] : []), { statusCode, headers }) as IncomingMessage;
}

function findEndOfCentralDirectory(bytes: Buffer): number {
  for (let offset = bytes.length - 22; offset >= Math.max(0, bytes.length - 22 - 0xffff); offset -= 1)
    if (bytes.readUInt32LE(offset) === 0x06054b50) return offset;
  throw new Error('test workbook has no end of central directory');
}

function makeZipBomb(bytes: Buffer): Buffer {
  const copy = Buffer.from(bytes);
  const end = findEndOfCentralDirectory(copy);
  let offset = copy.readUInt32LE(end + 16);
  const count = copy.readUInt16LE(end + 10);
  let changed = 0;
  for (let index = 0; index < count && changed < 3; index += 1) {
    if (copy.readUInt32LE(offset) !== 0x02014b50) throw new Error('test workbook central directory is invalid');
    copy.writeUInt32LE(17 * 1024 * 1024, offset + 24);
    changed += 1;
    offset += 46 + copy.readUInt16LE(offset + 28) + copy.readUInt16LE(offset + 30) + copy.readUInt16LE(offset + 32);
  }
  if (changed !== 3) throw new Error('test workbook needs three entries for zip bomb test');
  return copy;
}

async function boot(options: { enabled?: boolean; now?: () => number; bytes?: Buffer; staleTemp?: boolean } = {}) {
  const root = await testTempRootAsync('quiz-question-sheet-import-');
  const dataDir = join(root, 'data');
  mkdirSync(dataDir, { recursive: true });
  const store = new Store(join(dataDir, 'quiz.db'));
  store.seedQuestions(DEMO_PACK, DEMO_QUESTIONS, 1_800_000_000_000);
  const staleTempPath = join(dataDir, '.quiz-question-sheet-import-tmp', 'question-sheet-stale.xlsx');
  if (options.staleTemp) {
    mkdirSync(join(dataDir, '.quiz-question-sheet-import-tmp'), { recursive: true });
    writeFileSync(staleTempPath, 'left over from a stopped process');
  }
  const workbookBytes = options.bytes ?? await createQuestionXlsxImportTemplate();
  let latestBytes = workbookBytes;
  let requestCount = 0;
  const service = new QuestionSheetImportService(store.path, {
    now: options.now,
    openRequest: async () => {
      requestCount += 1;
      return fakeResponse(200, { 'content-type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }, latestBytes);
    },
  });
  const quiz = await buildApp({
    store,
    scheduler: new ManualScheduler(1_800_000_000_000),
    adminToken: TOKEN,
    questionSheetImportEnabled: options.enabled ?? true,
    questionSheetImportService: service,
  });
  const harness = { root, dataDir, store, quiz, service, staleTempPath,
    get requestCount() { return requestCount; }, setLatestBytes(value: Buffer) { latestBytes = value; } };
  cleanup.push(async () => {
    await quiz.close().catch(() => {});
    store.close();
    await rm(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  });
  return harness;
}

afterEach(async () => {
  for (const close of cleanup.splice(0)) await close();
});

describe('Google Sheet URL and XLSX safety', () => {
  it('only extracts an ID from an HTTPS docs.google.com spreadsheet URL', () => {
    expect(googleSheetIdFromLink(SHEET_URL)).toBe('synthetic-sheet-123');
    for (const value of [
      'https://docs.google.com.evil.test/spreadsheets/d/sheet-id/edit',
      'https://user@docs.google.com/spreadsheets/d/sheet-id/edit',
      'http://docs.google.com/spreadsheets/d/sheet-id/edit',
      'https://drive.google.com/spreadsheets/d/sheet-id/edit',
      'https://docs.google.com/spreadsheets/u/0/d/sheet-id/edit',
    ]) expect(() => googleSheetIdFromLink(value)).toThrow(QuestionSheetImportError);
  });

  it('rejects an unusual redirect host and accepts only the specified Google redirect hosts', async () => {
    const calls: string[] = [];
    await expect(downloadQuestionSheetXlsx(SHEET_URL, { openRequest: async (url) => {
      calls.push(url.hostname);
      return fakeResponse(302, { location: 'https://docs.google.com.evil.test/download' });
    } })).rejects.toMatchObject({ code: 'SHEET_REDIRECT_INVALID' });
    expect(calls).toEqual(['docs.google.com']);

    const template = await createQuestionXlsxImportTemplate();
    const allowedCalls: string[] = [];
    const downloaded = await downloadQuestionSheetXlsx(SHEET_URL, { openRequest: async (url) => {
      allowedCalls.push(url.hostname);
      return allowedCalls.length === 1
        ? fakeResponse(302, { location: 'https://lh3.googleusercontent.com/synthetic/export' })
        : fakeResponse(200, { 'content-type': 'application/octet-stream' }, template);
    } });
    expect(allowedCalls).toEqual(['docs.google.com', 'lh3.googleusercontent.com']);
    expect(downloaded.equals(template)).toBe(true);
  });

  it('rejects an oversized download, HTML login page, corrupt workbook, and zip bomb', async () => {
    const oversized = await downloadQuestionSheetXlsx(SHEET_URL, { openRequest: async () => fakeResponse(200, { 'content-length': String(MAX_QUESTION_SHEET_BYTES + 1) }) })
      .catch((error: unknown) => error);
    expect(oversized).toMatchObject({ code: 'SHEET_TOO_LARGE' });

    const html = await downloadQuestionSheetXlsx(SHEET_URL, { openRequest: async () => fakeResponse(200, { 'content-type': 'text/html' }, Buffer.from('<!doctype html><title>Sign in</title>')) })
      .catch((error: unknown) => error);
    expect(html).toMatchObject({ status: 403, message: 'Bảng tính chưa mở quyền xem bằng link.' });

    expect(() => validateQuestionSheetXlsx(Buffer.from('not a workbook'))).toThrow(/bị hỏng hoặc không hợp lệ/u);
    const template = await createQuestionXlsxImportTemplate();
    expect(() => validateQuestionSheetXlsx(makeZipBomb(template))).toThrow(/48 MB/u);
    expect(MAX_QUESTION_SHEET_UNCOMPRESSED_BYTES).toBe(48 * 1024 * 1024);
  });
});

describe('Google Sheet import API', () => {
  it('previews without writing, applies the exact downloaded bytes, backs up the DB, and requires review', async () => {
    const harness = await boot({ staleTemp: true });
    expect(existsSync(harness.staleTempPath)).toBe(false);
    const headers = { authorization: `Bearer ${TOKEN}` };
    const before = harness.store.listQuestions(DEMO_PACK.id).length;
    const preview = await harness.quiz.app.inject({
      method: 'POST', url: '/api/admin/questions/sheet-import/preview', headers, payload: { url: SHEET_URL },
    });
    expect(preview.statusCode).toBe(200);
    const body = preview.json() as { token: string; plan: { counts: { add: number }; errors: unknown[] } };
    expect(body.plan.counts.add).toBe(3);
    expect(body.plan.errors).toEqual([]);
    expect(harness.store.listQuestions(DEMO_PACK.id)).toHaveLength(before);
    expect(readdirSync(join(harness.dataDir, '.quiz-question-sheet-import-tmp'))).toEqual([]);
    expect(harness.requestCount).toBe(1);

    // Apply must use the previewed bytes and must not request the link a second time.
    harness.setLatestBytes(Buffer.from('this would fail if apply refetched'));
    const applied = await harness.quiz.app.inject({
      method: 'POST', url: '/api/admin/questions/sheet-import/apply', headers, payload: { token: body.token },
    });
    expect(applied.statusCode).toBe(200);
    const result = applied.json().result as { added: number; edited: number; archived: number; backupPath: string | null };
    expect(result).toMatchObject({ added: 3, edited: 0, archived: 0 });
    expect(result.backupPath).toBeTruthy();
    expect(existsSync(result.backupPath!)).toBe(true);
    expect(harness.requestCount).toBe(1);
    const imported = harness.store.raw.prepare("SELECT approval_status, verification_status FROM questions WHERE prompt LIKE 'Trong bản đồ hư cấu Sao Cát%' ").get() as Record<string, unknown>;
    expect(imported).toMatchObject({ approval_status: 'PENDING_REVIEW', verification_status: 'UNVERIFIED' });
    const reused = await harness.quiz.app.inject({
      method: 'POST', url: '/api/admin/questions/sheet-import/apply', headers, payload: { token: body.token },
    });
    expect(reused.statusCode).toBe(410);
  });

  it('expires preview tokens and rejects a changed DB before writing', async () => {
    let now = 10_000;
    const harness = await boot({ now: () => now });
    const headers = { authorization: `Bearer ${TOKEN}` };
    const preview = await harness.quiz.app.inject({
      method: 'POST', url: '/api/admin/questions/sheet-import/preview', headers, payload: { url: SHEET_URL },
    });
    const token = (preview.json() as { token: string }).token;
    now += 10 * 60 * 1000 + 1;
    const expired = await harness.quiz.app.inject({
      method: 'POST', url: '/api/admin/questions/sheet-import/apply', headers, payload: { token },
    });
    expect(expired.statusCode).toBe(410);

    now = 20_000;
    const secondPreview = await harness.quiz.app.inject({
      method: 'POST', url: '/api/admin/questions/sheet-import/preview', headers, payload: { url: SHEET_URL },
    });
    const secondToken = (secondPreview.json() as { token: string }).token;
    harness.store.seedQuestions({ id: 'second-active-pack', name: 'Another active pack' }, [], now);
    const stale = await harness.quiz.app.inject({
      method: 'POST', url: '/api/admin/questions/sheet-import/apply', headers, payload: { token: secondToken },
    });
    expect(stale.statusCode).toBe(409);
    expect(stale.json().code).toBe('SHEET_PREVIEW_STALE');
  });

  it('creates a backup and rolls back when a write fails inside the transaction', async () => {
    const harness = await boot();
    const headers = { authorization: `Bearer ${TOKEN}` };
    const beforeQuestions = harness.store.raw.prepare('SELECT COUNT(*) AS count FROM questions').get() as { count: number };
    const beforeTopics = harness.store.raw.prepare('SELECT COUNT(*) AS count FROM subtopics').get() as { count: number };
    const preview = await harness.quiz.app.inject({
      method: 'POST', url: '/api/admin/questions/sheet-import/preview', headers, payload: { url: SHEET_URL },
    });
    const token = (preview.json() as { token: string }).token;
    harness.store.raw.exec(`CREATE TRIGGER fail_sheet_import BEFORE INSERT ON questions
      WHEN NEW.prompt LIKE '%bản đồ hư cấu Sao Cát%'
      BEGIN SELECT RAISE(ABORT, 'synthetic transaction failure'); END;`);
    const applied = await harness.quiz.app.inject({
      method: 'POST', url: '/api/admin/questions/sheet-import/apply', headers, payload: { token },
    });
    expect(applied.statusCode).toBe(500);
    expect(harness.store.raw.prepare('SELECT COUNT(*) AS count FROM questions').get()).toEqual(beforeQuestions);
    expect(harness.store.raw.prepare('SELECT COUNT(*) AS count FROM subtopics').get()).toEqual(beforeTopics);
    const backupDir = join(harness.dataDir, 'backups');
    expect(existsSync(backupDir)).toBe(true);
  });

  it('returns 404 for all import endpoints when the feature flag is off', async () => {
    const harness = await boot({ enabled: false });
    const headers = { authorization: `Bearer ${TOKEN}` };
    const requests = [
      harness.quiz.app.inject({ url: '/api/admin/questions/sheet-import/status', headers }),
      harness.quiz.app.inject({ url: '/api/admin/questions/sheet-import/template', headers }),
      harness.quiz.app.inject({ method: 'POST', url: '/api/admin/questions/sheet-import/preview', headers, payload: { url: SHEET_URL } }),
      harness.quiz.app.inject({ method: 'POST', url: '/api/admin/questions/sheet-import/apply', headers, payload: { token: 'synthetic-preview-token' } }),
    ];
    expect((await Promise.all(requests)).map((response) => response.statusCode)).toEqual([404, 404, 404, 404]);
  });
});

describe('Google Sheet import activity locks', () => {
  it('blocks every live Quiz phase, Cinema playback, and an open Cinema poll with 409', async () => {
    const app = Fastify();
    let lock = 'locked';
    await registerQuestionSheetImportRoutes({
      app,
      databasePath: join(process.cwd(), 'unused-sheet-test.db'),
      enabled: true,
      guard: () => true,
      lockReason: () => lock,
    });
    const quizStates = ['LOBBY', 'PREPARE', 'READING', 'ACCEPTING', 'REVEAL', 'LEADERBOARD', 'INTERIM_TOP10', 'ROUND_END', 'VICTORY', 'INTERMISSION', 'PAUSED', 'CONNECTION_INTERRUPTED', 'ERROR'];
    const reasons = quizStates.map((quizState) => questionSheetImportLockReason({ quizSessionOpen: true, quizState, cinemaPlaying: false, cinemaPollOpen: false }));
    reasons.push(
      questionSheetImportLockReason({ quizSessionOpen: true, quizState: 'IDLE', cinemaPlaying: true, cinemaPollOpen: false }),
      questionSheetImportLockReason({ quizSessionOpen: true, quizState: 'IDLE', cinemaPlaying: false, cinemaPollOpen: true }),
    );
    expect(reasons.every((reason) => reason !== null)).toBe(true);
    expect(questionSheetImportLockReason({ quizSessionOpen: true, quizState: 'IDLE', cinemaPlaying: false, cinemaPollOpen: false })).toBeNull();

    for (const reason of reasons) {
      lock = reason!;
      const preview = await app.inject({ method: 'POST', url: '/api/admin/questions/sheet-import/preview', payload: { url: SHEET_URL } });
      const apply = await app.inject({ method: 'POST', url: '/api/admin/questions/sheet-import/apply', payload: { token: 'synthetic-preview-token' } });
      expect(preview.statusCode).toBe(409);
      expect(preview.json().message).toBe(reason);
      expect(apply.statusCode).toBe(409);
      expect(apply.json().message).toBe(reason);
    }
    await app.close();
  });
});
