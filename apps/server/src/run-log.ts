import { appendFile as appendFileDefault, mkdir, readdir, stat, unlink, writeFile } from 'node:fs/promises';
import { appendFileSync, closeSync, openSync, readdirSync, unlinkSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { format } from 'node:util';

export type RunLogLevel = 'INFO' | 'WARN' | 'ERROR';
export const RUN_LOG_MAX_BYTES = 20 * 1024 * 1024;
export const RUN_LOG_MAX_FILES = 20;
export const RUN_LOG_MAX_QUEUE_LINES = 1_024;
const MAX_LINE_BYTES = 64 * 1024;
const RUN_FILE_NAME = /^run-\d{8}-\d{6}\.log$/u;
const SENSITIVE_FIELD = /(["']?(?:admin[-_ ]?token|access[-_ ]?token|refresh[-_ ]?token|authorization|cookie|set-cookie|password|secret|api[-_ ]?key|key|token|(?:player|viewer|user|unique|operator|channel)[\w-]*(?:id|name)|displayName|rawName|comment|chat(?:Text|Message)?|content|message|text|name|id)["']?\s*[:=]\s*)(?:"(?:\\.|[^"])*"|'(?:\\.|[^'])*'|[^\s,}\]]+)/giu;
const URL_QUERY = /\b((?:https?|wss?):\/\/[^\s"'<>?]+)\?[^\s"'<>]*/giu;
const SENSITIVE_HEADER = /\b(authorization|cookie|set-cookie)(\s*[:=]\s*)[^\r\n]*/giu;
const BEARER_VALUE = /\bBearer\s+[^\s,}\]]+/giu;

type AppendFile = (path: string, data: string) => Promise<unknown>;
type RunLoggerOptions = {
  dataDir: string;
  enabled?: boolean;
  maxFileBytes?: number;
  maxFiles?: number;
  maxQueueLines?: number;
  now?: () => Date;
  appendFile?: AppendFile;
  warn?: (message: string) => void;
};

function pad(value: number, width = 2): string {
  return String(value).padStart(width, '0');
}

export function formatLocalRunLogTime(date: Date): string {
  const offsetMinutes = -date.getTimezoneOffset();
  const sign = offsetMinutes >= 0 ? '+' : '-';
  const absoluteOffset = Math.abs(offsetMinutes);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}.${pad(date.getMilliseconds(), 3)} ${sign}${pad(Math.floor(absoluteOffset / 60))}:${pad(absoluteOffset % 60)}`;
}

export function redactRunLogMessage(message: string): string {
  return message
    .replace(URL_QUERY, (_match, base: string) => `${base}?[REDACTED]`)
    .replace(SENSITIVE_HEADER, (_match, field: string, separator: string) => `${field}${separator}[REDACTED]`)
    .replace(BEARER_VALUE, 'Bearer [REDACTED]')
    .replace(SENSITIVE_FIELD, (_match, prefix: string) => `${prefix}[REDACTED]`);
}

function fileStamp(date: Date): string {
  return `run-${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}.log`;
}

function truncateLine(line: string, maxBytes: number): string {
  if (maxBytes <= 0) return '';
  const bytes = Buffer.from(line, 'utf8');
  if (bytes.byteLength <= maxBytes) return line;
  const marker = Buffer.from(' [TRUNCATED]\n', 'utf8');
  const budget = marker.byteLength < maxBytes ? maxBytes - marker.byteLength : maxBytes;
  let end = Math.min(bytes.byteLength, budget);
  let prefix = '';
  while (end > 0) {
    try {
      prefix = new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(0, end));
      break;
    } catch {
      end -= 1;
    }
  }
  return marker.byteLength < maxBytes ? `${prefix}${marker.toString('utf8')}` : prefix;
}

function safeErrorCode(error: unknown): string {
  const candidate = typeof error === 'object' && error !== null && 'code' in error
    ? (error as { code?: unknown }).code
    : undefined;
  return typeof candidate === 'string' && /^[A-Z0-9_]{1,64}$/u.test(candidate) ? candidate : 'UNKNOWN';
}

export class RunLogger {
  private readonly enabled: boolean;
  private readonly dataDir: string;
  private readonly maxFileBytes: number;
  private readonly maxFiles: number;
  private readonly maxQueueLines: number;
  private readonly now: () => Date;
  private readonly appendFile: AppendFile;
  private readonly warn: (message: string) => void;
  private readonly logDir: string;
  private filePath: string | null = null;
  private fileBytes = 0;
  private disabled = false;
  private warned = false;
  private readonly queue: string[] = [];
  private readonly secrets = new Set<string>();
  private pendingLines = 0;
  private droppedLines = 0;
  private drainPromise: Promise<void> | null = null;
  private readonly ready: Promise<void>;

  constructor(options: RunLoggerOptions) {
    this.enabled = options.enabled ?? process.env.QUIZ_RUN_LOG !== '0';
    this.dataDir = resolve(options.dataDir);
    this.logDir = resolve(this.dataDir, 'logs');
    this.maxFileBytes = options.maxFileBytes ?? RUN_LOG_MAX_BYTES;
    this.maxFiles = options.maxFiles ?? RUN_LOG_MAX_FILES;
    this.maxQueueLines = options.maxQueueLines ?? RUN_LOG_MAX_QUEUE_LINES;
    this.now = options.now ?? (() => new Date());
    this.appendFile = options.appendFile ?? ((path, data) => appendFileDefault(path, data, 'utf8'));
    this.warn = options.warn ?? ((message) => console.warn(message));
    if (!Number.isSafeInteger(this.maxFileBytes) || this.maxFileBytes < 128) throw new RangeError('maxFileBytes phải từ 128 byte trở lên.');
    if (!Number.isSafeInteger(this.maxFiles) || this.maxFiles < 1) throw new RangeError('maxFiles phải là số nguyên dương.');
    if (!Number.isSafeInteger(this.maxQueueLines) || this.maxQueueLines < 1) throw new RangeError('maxQueueLines phải là số nguyên dương.');
    this.disabled = !this.enabled;
    this.ready = this.enabled ? this.initialize().catch((error: unknown) => this.disable(error)) : Promise.resolve();
  }

  async getFilePath(): Promise<string | null> {
    await this.ready;
    return this.filePath;
  }

  async readyForLogging(): Promise<void> {
    await this.ready;
  }

  addSecret(secret: string): void {
    if (secret.length >= 4) this.secrets.add(secret);
  }

  log(level: RunLogLevel, ...args: unknown[]): void {
    if (this.disabled) return;
    const message = this.redact(format(...args));
    const line = truncateLine(`${formatLocalRunLogTime(this.now())} [${level}] ${message}\n`, this.maxFileBytes);
    if (this.pendingLines >= this.maxQueueLines) {
      this.droppedLines += 1;
      this.ensureDrain();
      return;
    }
    this.queue.push(line);
    this.pendingLines += 1;
    this.ensureDrain();
  }

  /** This monitor records fatal throws (including default unhandled-rejection throws) without installing a handler that would change Node's exit policy. */
  logFatal(level: RunLogLevel, ...args: unknown[]): void {
    if (this.disabled) return;
    const message = this.redact(format(...args));
    const line = truncateLine(`${formatLocalRunLogTime(this.now())} [${level}] ${message}\n`, this.maxFileBytes);
    const path = this.filePath;
    if (!path) {
      this.log(level, ...args);
      return;
    }
    try {
      if (this.fileBytes + Buffer.byteLength(line, 'utf8') > this.maxFileBytes) this.rotateSync();
      appendFileSync(this.filePath!, line, 'utf8');
      this.fileBytes += Buffer.byteLength(line, 'utf8');
    } catch (error) {
      this.disable(error);
    }
  }

  async flush(): Promise<void> {
    await this.ready;
    while (!this.disabled && (this.pendingLines > 0 || this.droppedLines > 0 || this.drainPromise)) {
      this.ensureDrain();
      const active = this.drainPromise;
      if (active) await active;
      else break;
    }
  }

  private redact(message: string): string {
    let result = redactRunLogMessage(message);
    for (const secret of this.secrets) result = result.split(secret).join('[REDACTED]');
    return result;
  }

  private async initialize(): Promise<void> {
    await mkdir(this.logDir, { recursive: true });
    const provided = process.env.QUIZ_RUN_LOG_FILE;
    const requestedPath = provided ? resolve(provided) : join(this.logDir, fileStamp(this.now()));
    if (dirname(requestedPath) === this.logDir && RUN_FILE_NAME.test(basename(requestedPath))) {
      try {
        await writeFile(requestedPath, '', { flag: 'a' });
        this.filePath = requestedPath;
        this.fileBytes = (await stat(requestedPath)).size;
        if (this.fileBytes > this.maxFileBytes) {
          this.filePath = null;
          await this.createNewFile();
        }
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
        await this.createNewFile();
      }
    } else {
      await this.createNewFile();
    }
    await this.pruneFiles();
  }

  private async createNewFile(): Promise<void> {
    const baseTime = this.now();
    for (let offset = 0; offset < 24 * 60 * 60; offset += 1) {
      const candidate = join(this.logDir, fileStamp(new Date(baseTime.getTime() + offset * 1_000)));
      try {
        await writeFile(candidate, '', { flag: 'wx' });
        this.filePath = candidate;
        this.fileBytes = 0;
        await this.pruneFiles();
        return;
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
      }
    }
    throw new Error('Không tạo được tên file run log duy nhất trong ngày.');
  }

  private async pruneFiles(): Promise<void> {
    const entries = await readdir(this.logDir, { withFileTypes: true });
    const candidates = entries
      .filter((entry) => entry.isFile() && RUN_FILE_NAME.test(entry.name))
      .map((entry) => entry.name)
      .sort()
      .reverse();
    for (const name of candidates.slice(this.maxFiles)) await unlink(join(this.logDir, name));
  }

  private async append(line: string): Promise<void> {
    let payload = truncateLine(line, this.maxFileBytes);
    let size = Buffer.byteLength(payload, 'utf8');
    if (!this.filePath) throw new Error('Run log chưa được khởi tạo.');
    if (this.fileBytes + size > this.maxFileBytes) {
      await this.createNewFile();
    }
    if (!this.filePath) throw new Error('Không có file run log.');
    payload = truncateLine(payload, this.maxFileBytes - this.fileBytes);
    size = Buffer.byteLength(payload, 'utf8');
    await this.appendFile(this.filePath, payload);
    this.fileBytes += size;
  }

  private ensureDrain(): void {
    if (this.drainPromise || this.disabled) return;
    this.drainPromise = this.drain().finally(() => {
      this.drainPromise = null;
      if (this.pendingLines > 0 || this.droppedLines > 0) this.ensureDrain();
    });
  }

  private async drain(): Promise<void> {
    await this.ready;
    while (!this.disabled && (this.queue.length > 0 || this.droppedLines > 0)) {
      if (this.queue.length > 0) {
        const line = this.queue.shift()!;
        try {
          await this.append(line);
          this.pendingLines -= 1;
        } catch (error) {
          this.disable(error);
        }
        continue;
      }
      const dropped = this.droppedLines;
      this.droppedLines = 0;
      const line = `${formatLocalRunLogTime(this.now())} [WARN] run-log dropped ${dropped} line(s): bounded queue full\n`;
      try {
        await this.append(line);
      } catch (error) {
        this.disable(error);
      }
    }
  }

  private rotateSync(): void {
    const baseTime = this.now();
    for (let offset = 0; offset < 24 * 60 * 60; offset += 1) {
      const candidate = join(this.logDir, fileStamp(new Date(baseTime.getTime() + offset * 1_000)));
      try {
        const fd = openSync(candidate, 'wx');
        closeSync(fd);
        this.filePath = candidate;
        this.fileBytes = 0;
        const candidates = readdirSync(this.logDir)
          .filter((name) => RUN_FILE_NAME.test(name))
          .sort()
          .reverse();
        for (const old of candidates.slice(this.maxFiles)) unlinkSync(join(this.logDir, old));
        return;
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
      }
    }
    throw new Error('Không tạo được file run log khi ghi lỗi nghiêm trọng.');
  }

  private disable(error: unknown): void {
    if (this.disabled) return;
    this.disabled = true;
    this.queue.length = 0;
    this.pendingLines = 0;
    this.droppedLines = 0;
    if (!this.warned) {
      this.warned = true;
      this.warn(`[run-log] không ghi được log runtime; tắt ghi log: ${safeErrorCode(error)}`);
    }
  }
}

export function installRunLogging(logger: RunLogger): void {
  const originalLog = console.log.bind(console);
  const originalWarn = console.warn.bind(console);
  const originalError = console.error.bind(console);
  console.log = (...args: unknown[]) => {
    logger.log('INFO', ...args);
    originalLog(...args);
  };
  console.warn = (...args: unknown[]) => {
    logger.log('WARN', ...args);
    originalWarn(...args);
  };
  console.error = (...args: unknown[]) => {
    logger.log('ERROR', ...args);
    originalError(...args);
  };
  process.on('uncaughtExceptionMonitor', (error, origin) => logger.logFatal('ERROR', `uncaughtException origin=${origin}`, error));
}
