import { createHash, randomBytes } from 'node:crypto';
import { mkdir, readdir, unlink, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import type { IncomingMessage } from 'node:http';
import { inflateRawSync } from 'node:zlib';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import type { Question } from '@quiz/contracts';
import {
  applyQuestionXlsxImportPlan,
  createQuestionXlsxImportPlan,
  createQuestionXlsxImportTemplate,
  questionImportBackupPath,
  type QuestionXlsxImportPlan,
  type QuestionXlsxImportResult,
} from '@quiz/persistence/question-xlsx-import';
import { openPinnedHttpRequest } from './cinema/media-http';

export const MAX_QUESTION_SHEET_BYTES = 10 * 1024 * 1024;
export const MAX_QUESTION_SHEET_UNCOMPRESSED_BYTES = 48 * 1024 * 1024;
export const MAX_QUESTION_SHEET_ROWS = 10_000;
export const QUESTION_SHEET_PREVIEW_TTL_MS = 10 * 60 * 1000;
export const QUESTION_SHEET_DOWNLOAD_TIMEOUT_MS = 20_000;
const MAX_ZIP_ENTRIES = 2_000;
const MAX_ZIP_ENTRY_BYTES = 24 * 1024 * 1024;
const MAX_REDIRECTS = 5;
const MAX_PREVIEW_TOKENS = 12;
const TEMP_DIRECTORY = '.quiz-question-sheet-import-tmp';
const TEMP_PREFIX = 'question-sheet-';
const XLSX_CONTENT_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

export class QuestionSheetImportError extends Error {
  constructor(message: string, readonly status: number, readonly code: string) {
    super(message);
    this.name = 'QuestionSheetImportError';
  }
}

export type QuestionSheetImportPreview = {
  token: string;
  expiresAtMs: number;
  plan: QuestionXlsxImportPlan;
};

export type QuestionSheetImportServiceOptions = {
  now?: () => number;
  openRequest?: (url: URL, signal: AbortSignal) => Promise<IncomingMessage>;
};

export type AdminGuard = (request: FastifyRequest, reply: FastifyReply, mutating: boolean) => boolean;

export type RegisterQuestionSheetImportRoutesOptions = {
  app: FastifyInstance;
  databasePath: string;
  enabled: boolean;
  guard: AdminGuard;
  lockReason: () => string | null;
  service?: QuestionSheetImportService;
};

export function questionSheetImportLockReason(state: {
  quizSessionOpen: boolean;
  quizState: string | null;
  cinemaPlaying: boolean;
  cinemaPollOpen: boolean;
}): string | null {
  if (state.quizSessionOpen && state.quizState && state.quizState !== 'IDLE')
    return 'Không thể nạp câu hỏi khi Quiz đang trong phiên LIVE. Hãy dừng phiên trước rồi thử lại.';
  if (state.cinemaPlaying)
    return 'Không thể nạp câu hỏi khi Cinema đang chiếu. Hãy dừng phát trước rồi thử lại.';
  if (state.cinemaPollOpen)
    return 'Không thể nạp câu hỏi khi bình chọn Cinema đang mở. Hãy đóng bình chọn trước rồi thử lại.';
  return null;
}

const PreviewBodySchema = z.object({ url: z.string().trim().min(1).max(4_096) }).strict();
const ApplyBodySchema = z.object({ token: z.string().min(16).max(128) }).strict();

export function googleSheetIdFromLink(value: string): string {
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    throw new QuestionSheetImportError('Hãy dán link Google Sheet hợp lệ.', 400, 'SHEET_LINK_INVALID');
  }
  const match = /^\/spreadsheets\/d\/([A-Za-z0-9_-]+)(?:\/|$)/u.exec(url.pathname);
  if (url.protocol !== 'https:' || url.hostname !== 'docs.google.com' || url.username || url.password || url.port || !match) {
    throw new QuestionSheetImportError('Chỉ nhận link https://docs.google.com/spreadsheets/d/<id>/.', 400, 'SHEET_LINK_INVALID');
  }
  return match[1]!;
}

function validRemoteUrl(url: URL): boolean {
  if (url.protocol !== 'https:' || url.username || url.password || url.port) return false;
  return url.hostname === 'docs.google.com' || url.hostname.endsWith('.googleusercontent.com');
}

function xlsxExportUrl(sheetId: string): URL {
  const url = new URL(`https://docs.google.com/spreadsheets/d/${sheetId}/export`);
  url.searchParams.set('format', 'xlsx');
  return url;
}

function htmlResponse(contentType: string | undefined, bytes: Buffer): boolean {
  if (contentType?.toLocaleLowerCase('en').includes('text/html')) return true;
  const prefix = bytes.subarray(0, Math.min(bytes.length, 512)).toString('utf8').replace(/^\uFEFF/u, '').trimStart();
  return /^<(?:!doctype\s+html|html|head|body)\b/iu.test(prefix);
}

function zipError(message = 'Tệp bảng tính XLSX bị hỏng hoặc không hợp lệ.'): never {
  throw new QuestionSheetImportError(message, 422, 'SHEET_XLSX_INVALID');
}

/** Đọc central directory trước khi ExcelJS giải nén, chặn zip bomb và cấu trúc ZIP bất thường. */
export function validateQuestionSheetXlsx(bytes: Buffer): void {
  if (!bytes.length || bytes.length > MAX_QUESTION_SHEET_BYTES) {
    throw new QuestionSheetImportError('Bảng tính vượt quá giới hạn tải 10 MB.', 413, 'SHEET_TOO_LARGE');
  }
  if (bytes.length < 22 || bytes.readUInt32LE(0) !== 0x04034b50) zipError();

  const minOffset = Math.max(0, bytes.length - 22 - 0xffff);
  let endOffset = -1;
  for (let offset = bytes.length - 22; offset >= minOffset; offset -= 1) {
    if (bytes.readUInt32LE(offset) === 0x06054b50) {
      const commentLength = bytes.readUInt16LE(offset + 20);
      if (offset + 22 + commentLength === bytes.length) { endOffset = offset; break; }
    }
  }
  if (endOffset < 0) zipError();
  const diskNumber = bytes.readUInt16LE(endOffset + 4);
  const centralDisk = bytes.readUInt16LE(endOffset + 6);
  const entriesOnDisk = bytes.readUInt16LE(endOffset + 8);
  const entryCount = bytes.readUInt16LE(endOffset + 10);
  const centralSize = bytes.readUInt32LE(endOffset + 12);
  const centralOffset = bytes.readUInt32LE(endOffset + 16);
  if (diskNumber || centralDisk || entriesOnDisk !== entryCount || entryCount === 0 || entryCount > MAX_ZIP_ENTRIES
    || centralSize === 0xffff_ffff || centralOffset === 0xffff_ffff
    || centralOffset + centralSize > endOffset || centralOffset < 4) zipError();

  let offset = centralOffset;
  let uncompressedBytes = 0;
  const entryNames = new Set<string>();
  for (let index = 0; index < entryCount; index += 1) {
    if (offset + 46 > centralOffset + centralSize || bytes.readUInt32LE(offset) !== 0x02014b50) zipError();
    const flags = bytes.readUInt16LE(offset + 8);
    const compression = bytes.readUInt16LE(offset + 10);
    const compressedSize = bytes.readUInt32LE(offset + 20);
    const uncompressedSize = bytes.readUInt32LE(offset + 24);
    const nameLength = bytes.readUInt16LE(offset + 28);
    const extraLength = bytes.readUInt16LE(offset + 30);
    const commentLength = bytes.readUInt16LE(offset + 32);
    const diskStart = bytes.readUInt16LE(offset + 34);
    const localOffset = bytes.readUInt32LE(offset + 42);
    const entryEnd = offset + 46 + nameLength + extraLength + commentLength;
    if (entryEnd > centralOffset + centralSize || flags & 1 || diskStart !== 0
      || compressedSize === 0xffff_ffff || uncompressedSize === 0xffff_ffff || localOffset === 0xffff_ffff
      || uncompressedSize > MAX_ZIP_ENTRY_BYTES || localOffset + 30 > centralOffset
      || bytes.readUInt32LE(localOffset) !== 0x04034b50) zipError('Tệp XLSX chứa mục nén không an toàn hoặc bị hỏng.');
    const localNameLength = bytes.readUInt16LE(localOffset + 26);
    const localExtraLength = bytes.readUInt16LE(localOffset + 28);
    const dataOffset = localOffset + 30 + localNameLength + localExtraLength;
    if (dataOffset + compressedSize > centralOffset || bytes.readUInt16LE(localOffset + 8) !== compression)
      zipError('Tệp XLSX chứa mục nén không an toàn hoặc bị hỏng.');
    uncompressedBytes += uncompressedSize;
    if (uncompressedBytes > MAX_QUESTION_SHEET_UNCOMPRESSED_BYTES) {
      throw new QuestionSheetImportError('Dữ liệu sau giải nén vượt quá giới hạn an toàn 48 MB.', 413, 'SHEET_ZIP_BOMB');
    }
    const name = bytes.subarray(offset + 46, offset + 46 + nameLength).toString('utf8');
    const localName = bytes.subarray(localOffset + 30, localOffset + 30 + localNameLength).toString('utf8');
    if (!name || name !== localName || name.startsWith('/') || name.split(/[\\/]/u).includes('..') || entryNames.has(name)) zipError();
    let actualSize: number;
    try {
      if (compression === 0) actualSize = compressedSize;
      else if (compression === 8)
        actualSize = inflateRawSync(bytes.subarray(dataOffset, dataOffset + compressedSize), { maxOutputLength: MAX_ZIP_ENTRY_BYTES + 1 }).byteLength;
      else zipError('Tệp XLSX dùng thuật toán nén không được hỗ trợ.');
    } catch (error) {
      if (error instanceof QuestionSheetImportError) throw error;
      throw new QuestionSheetImportError('Tệp XLSX bị hỏng hoặc vượt quá giới hạn sau giải nén.', 413, 'SHEET_ZIP_BOMB');
    }
    if (actualSize !== uncompressedSize || actualSize > MAX_ZIP_ENTRY_BYTES)
      zipError('Kích thước dữ liệu giải nén không khớp với XLSX.');
    entryNames.add(name);
    offset = entryEnd;
  }
  if (offset !== centralOffset + centralSize || !entryNames.has('[Content_Types].xml') || !entryNames.has('xl/workbook.xml')) zipError();
}

async function readResponseBody(response: IncomingMessage): Promise<Buffer> {
  const contentLength = response.headers['content-length'];
  if (typeof contentLength === 'string' && /^\d+$/u.test(contentLength) && Number(contentLength) > MAX_QUESTION_SHEET_BYTES) {
    response.destroy();
    throw new QuestionSheetImportError('Bảng tính vượt quá giới hạn tải 10 MB.', 413, 'SHEET_TOO_LARGE');
  }
  const chunks: Buffer[] = [];
  let total = 0;
  try {
    for await (const chunk of response) {
      const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as Uint8Array);
      total += bytes.byteLength;
      if (total > MAX_QUESTION_SHEET_BYTES) {
        response.destroy();
        throw new QuestionSheetImportError('Bảng tính vượt quá giới hạn tải 10 MB.', 413, 'SHEET_TOO_LARGE');
      }
      chunks.push(bytes);
    }
  } catch (error) {
    if (error instanceof QuestionSheetImportError) throw error;
    throw new QuestionSheetImportError('Không tải được bảng tính Google Sheet. Hãy thử lại.', 502, 'SHEET_DOWNLOAD_FAILED');
  }
  return Buffer.concat(chunks, total);
}

export async function downloadQuestionSheetXlsx(
  sheetUrl: string,
  options: QuestionSheetImportServiceOptions = {},
): Promise<Buffer> {
  const sheetId = googleSheetIdFromLink(sheetUrl);
  const openRequest = options.openRequest ?? ((url, signal) => openPinnedHttpRequest(url, {
    signal,
    idleTimeoutMs: QUESTION_SHEET_DOWNLOAD_TIMEOUT_MS,
    headers: { accept: XLSX_CONTENT_TYPE },
  }));
  const controller = new AbortController();
  let timeout: ReturnType<typeof setTimeout> | undefined;
  const timedOut = new Promise<never>((_resolve, reject) => {
    timeout = setTimeout(() => {
      controller.abort();
      reject(new QuestionSheetImportError('Tải bảng tính quá 20 giây; hãy thử lại.', 408, 'SHEET_DOWNLOAD_TIMEOUT'));
    }, QUESTION_SHEET_DOWNLOAD_TIMEOUT_MS);
  });
  const requestChain = async () => {
    let url = xlsxExportUrl(sheetId);
    for (let redirects = 0; ; redirects += 1) {
      if (!validRemoteUrl(url))
        throw new QuestionSheetImportError('Google Sheet chuyển hướng tới địa chỉ không được phép.', 422, 'SHEET_REDIRECT_INVALID');
      let response: IncomingMessage;
      try { response = await openRequest(url, controller.signal); }
      catch (error) {
        if (controller.signal.aborted) throw new QuestionSheetImportError('Tải bảng tính quá 20 giây; hãy thử lại.', 408, 'SHEET_DOWNLOAD_TIMEOUT');
        if (error instanceof QuestionSheetImportError) throw error;
        throw new QuestionSheetImportError('Không tải được bảng tính Google Sheet. Hãy thử lại.', 502, 'SHEET_DOWNLOAD_FAILED');
      }
      const status = response.statusCode ?? 0;
      if ([301, 302, 303, 307, 308].includes(status)) {
        const location = response.headers.location;
        response.destroy();
        if (!location || redirects >= MAX_REDIRECTS)
          throw new QuestionSheetImportError('Google Sheet chuyển hướng quá nhiều lần hoặc thiếu địa chỉ đích.', 502, 'SHEET_REDIRECT_LIMIT');
        try { url = new URL(location, url); }
        catch { throw new QuestionSheetImportError('Google Sheet chuyển hướng tới địa chỉ không hợp lệ.', 502, 'SHEET_REDIRECT_INVALID'); }
        if (!validRemoteUrl(url))
          throw new QuestionSheetImportError('Google Sheet chuyển hướng tới địa chỉ không được phép.', 422, 'SHEET_REDIRECT_INVALID');
        continue;
      }
      if (status === 401 || status === 403) {
        response.destroy();
        throw new QuestionSheetImportError('Bảng tính chưa mở quyền xem bằng link.', 403, 'SHEET_NOT_PUBLIC');
      }
      if (status < 200 || status >= 300) {
        response.destroy();
        throw new QuestionSheetImportError('Không tải được bảng tính Google Sheet. Hãy thử lại.', 502, 'SHEET_DOWNLOAD_FAILED');
      }
      const bytes = await readResponseBody(response);
      if (htmlResponse(response.headers['content-type'], bytes))
        throw new QuestionSheetImportError('Bảng tính chưa mở quyền xem bằng link.', 403, 'SHEET_NOT_PUBLIC');
      validateQuestionSheetXlsx(bytes);
      return bytes;
    }
  };
  try {
    return await Promise.race([requestChain(), timedOut]);
  } finally {
    if (timeout) clearTimeout(timeout);
    controller.abort();
  }
}

function normalizedTopic(value: string): string {
  return value.normalize('NFKC').replace(/\s+/gu, ' ').trim().toLocaleLowerCase('vi');
}

function planSignature(plan: QuestionXlsxImportPlan): string {
  const newTopics = new Map(plan.topicsToCreate.map((topic) => [topic.id, `${topic.packId}\u0000${normalizedTopic(topic.name)}`]));
  const topicRef = (id: string) => newTopics.get(id) ?? id;
  const normalizeQuestion = (question: Question, omitId = false) => {
    const value: Record<string, unknown> = { ...question, subtopicId: topicRef(question.subtopicId) };
    if (omitId) delete value.id;
    return value;
  };
  const signature = {
    packId: plan.packId,
    counts: plan.counts,
    correctAnswerChanges: plan.correctAnswerChanges,
    tooLongWarnings: plan.tooLongWarnings,
    errors: plan.errors,
    warnings: plan.warnings,
    topicsToCreate: plan.topicsToCreate.map(({ packId, name }) => ({ packId, name: normalizedTopic(name) })),
    operations: plan.operations.map((operation) => operation.kind === 'add'
      ? { kind: operation.kind, rowNumber: operation.rowNumber, topicName: normalizedTopic(operation.topicName),
        after: normalizeQuestion(operation.after, true) }
      : operation.kind === 'edit'
        ? { kind: operation.kind, rowNumber: operation.rowNumber, before: normalizeQuestion(operation.before),
          after: normalizeQuestion(operation.after), changes: operation.changes }
        : { kind: operation.kind, rowNumber: operation.rowNumber, before: normalizeQuestion(operation.before) }),
  };
  return createHash('sha256').update(JSON.stringify(signature)).digest('hex');
}

type StoredPreview = { bytes: Buffer; signature: string; expiresAtMs: number };

export class QuestionSheetImportService {
  private readonly now: () => number;
  private readonly previews = new Map<string, StoredPreview>();
  private downloading = false;

  constructor(private readonly databasePath: string, private readonly options: QuestionSheetImportServiceOptions = {}) {
    this.now = options.now ?? Date.now;
  }

  async preview(sheetUrl: string): Promise<QuestionSheetImportPreview> {
    if (this.downloading)
      throw new QuestionSheetImportError('Đang tải một bảng tính khác; hãy thử lại sau.', 429, 'SHEET_DOWNLOAD_BUSY');
    this.downloading = true;
    let bytes: Buffer;
    try { bytes = await downloadQuestionSheetXlsx(sheetUrl, this.options); }
    finally { this.downloading = false; }
    const plan = await this.planFromBytes(bytes);
    const now = this.now();
    this.prune(now);
    while (this.previews.size >= MAX_PREVIEW_TOKENS) this.previews.delete(this.previews.keys().next().value as string);
    const token = randomBytes(32).toString('base64url');
    const expiresAtMs = now + QUESTION_SHEET_PREVIEW_TTL_MS;
    this.previews.set(token, { bytes: Buffer.from(bytes), signature: planSignature(plan), expiresAtMs });
    return { token, expiresAtMs, plan };
  }

  async apply(token: string): Promise<QuestionXlsxImportResult> {
    this.prune(this.now());
    const preview = this.previews.get(token);
    if (!preview) throw new QuestionSheetImportError('Mã xem trước đã hết hạn hoặc đã được dùng. Hãy xem trước lại.', 410, 'SHEET_PREVIEW_EXPIRED');
    this.previews.delete(token);
    const plan = await this.planFromBytes(preview.bytes);
    if (planSignature(plan) !== preview.signature)
      throw new QuestionSheetImportError('Câu hỏi trong DB đã thay đổi từ lúc xem trước. Hãy xem trước lại trước khi nhập.', 409, 'SHEET_PREVIEW_STALE');
    if (plan.errors.length > 0)
      throw new QuestionSheetImportError('Bản xem trước hiện có lỗi; hãy sửa bảng tính và xem trước lại.', 409, 'SHEET_PREVIEW_HAS_ERRORS');
    const suggestedBackupPath = questionImportBackupPath(this.databasePath, new Date(this.now()));
    const backupPath = suggestedBackupPath.replace(/\.sqlite$/u, `-${randomBytes(4).toString('hex')}.sqlite`);
    try {
      return await applyQuestionXlsxImportPlan(plan, this.databasePath, backupPath, this.now());
    } catch (error) {
      const message = error instanceof Error ? error.message : '';
      if (/đã đổi trong lúc|đã tồn tại; DB thay đổi|không thể (?:cập nhật|ARCHIVED)/iu.test(message))
        throw new QuestionSheetImportError('Câu hỏi trong DB vừa thay đổi. Giao dịch đã huỷ; hãy xem trước lại.', 409, 'SHEET_PREVIEW_STALE');
      throw new QuestionSheetImportError('Không thể ghi bộ câu hỏi. DB đã được giữ nguyên; hãy thử xem trước lại.', 500, 'SHEET_APPLY_FAILED');
    }
  }

  private prune(now: number) {
    for (const [token, preview] of this.previews) if (preview.expiresAtMs <= now) this.previews.delete(token);
  }

  private async planFromBytes(bytes: Buffer): Promise<QuestionXlsxImportPlan> {
    validateQuestionSheetXlsx(bytes);
    const dir = join(dirname(resolve(this.databasePath)), TEMP_DIRECTORY);
    await mkdir(dir, { recursive: true });
    const path = join(dir, `${TEMP_PREFIX}${randomBytes(16).toString('hex')}.xlsx`);
    try {
      await writeFile(path, bytes, { flag: 'wx', mode: 0o600 });
      return await createQuestionXlsxImportPlan(path, this.databasePath);
    } catch (error) {
      if (error instanceof QuestionSheetImportError) throw error;
      const message = error instanceof Error ? error.message : '';
      if (/vượt quá giới hạn \d+ dòng/u.test(message))
        throw new QuestionSheetImportError(message, 413, 'SHEET_TOO_MANY_ROWS');
      throw new QuestionSheetImportError(message || 'Workbook sai mẫu cột hoặc bị hỏng.', 422, 'SHEET_WORKBOOK_INVALID');
    } finally {
      await unlink(path).catch(() => {});
    }
  }
}

export async function cleanupQuestionSheetImportTempFiles(databasePath: string): Promise<void> {
  const directory = join(dirname(resolve(databasePath)), TEMP_DIRECTORY);
  let entries: Awaited<ReturnType<typeof readdir>>;
  try { entries = await readdir(directory, { withFileTypes: true }); }
  catch { return; }
  await Promise.all(entries.filter((entry) => entry.isFile() && entry.name.startsWith(TEMP_PREFIX) && entry.name.endsWith('.xlsx'))
    .map((entry) => unlink(join(directory, entry.name)).catch(() => {})));
}

function sendError(reply: FastifyReply, error: unknown) {
  if (error instanceof QuestionSheetImportError)
    return reply.code(error.status).send({ ok: false, code: error.code, message: error.message });
  return reply.code(500).send({ ok: false, code: 'SHEET_IMPORT_FAILED', message: 'Không thể xử lý bảng tính. Hãy thử lại.' });
}

export async function registerQuestionSheetImportRoutes(options: RegisterQuestionSheetImportRoutesOptions): Promise<void> {
  const { app, databasePath, enabled, guard, lockReason } = options;
  const service = options.service ?? new QuestionSheetImportService(databasePath);
  app.get('/api/admin/questions/sheet-import/status', async (request, reply) => {
    if (!guard(request, reply, false)) return reply;
    if (!enabled) return reply.code(404).send({ ok: false, code: 'NOT_FOUND', message: 'Không tìm thấy.' });
    return { ok: true, enabled: true };
  });
  app.get('/api/admin/questions/sheet-import/template', async (request, reply) => {
    if (!guard(request, reply, false)) return reply;
    if (!enabled) return reply.code(404).send({ ok: false, code: 'NOT_FOUND', message: 'Không tìm thấy.' });
    const bytes = await createQuestionXlsxImportTemplate();
    return reply.header('Content-Type', XLSX_CONTENT_TYPE)
      .header('Content-Disposition', 'attachment; filename="mau-cau-hoi.xlsx"')
      .send(bytes);
  });
  app.post<{ Body: z.infer<typeof PreviewBodySchema> }>('/api/admin/questions/sheet-import/preview', async (request, reply) => {
    if (!guard(request, reply, true)) return reply;
    if (!enabled) return reply.code(404).send({ ok: false, code: 'NOT_FOUND', message: 'Không tìm thấy.' });
    const locked = lockReason();
    if (locked) return reply.code(409).send({ ok: false, code: 'SHEET_IMPORT_LOCKED', message: locked });
    const parsed = PreviewBodySchema.safeParse(request.body ?? {});
    if (!parsed.success) return reply.code(400).send({ ok: false, code: 'SHEET_LINK_INVALID', message: 'Hãy dán link Google Sheet hợp lệ.' });
    try {
      const preview = await service.preview(parsed.data.url);
      return { ok: true, ...preview };
    } catch (error) { return sendError(reply, error); }
  });
  app.post<{ Body: z.infer<typeof ApplyBodySchema> }>('/api/admin/questions/sheet-import/apply', async (request, reply) => {
    if (!guard(request, reply, true)) return reply;
    if (!enabled) return reply.code(404).send({ ok: false, code: 'NOT_FOUND', message: 'Không tìm thấy.' });
    const locked = lockReason();
    if (locked) return reply.code(409).send({ ok: false, code: 'SHEET_IMPORT_LOCKED', message: locked });
    const parsed = ApplyBodySchema.safeParse(request.body ?? {});
    if (!parsed.success) return reply.code(400).send({ ok: false, code: 'SHEET_PREVIEW_INVALID', message: 'Bản xem trước không hợp lệ. Hãy xem trước lại.' });
    try { return { ok: true, result: await service.apply(parsed.data.token) }; }
    catch (error) { return sendError(reply, error); }
  });
}

\n