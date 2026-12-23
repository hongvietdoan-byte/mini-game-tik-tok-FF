import { randomUUID } from 'node:crypto';
import { execFile } from 'node:child_process';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, readdir, rename, rm, stat, statfs } from 'node:fs/promises';
import { basename, extname, join, resolve, sep } from 'node:path';
import { Transform, type Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { promisify } from 'node:util';
import type { Store } from '@quiz/persistence';
import { MAX_REMOTE_DOWNLOAD_BYTES } from '@quiz/contracts';
import type { CinemaMediaKind, CinemaMediaRecord, CinemaMediaUsage } from '@quiz/contracts';

const execFileAsync = promisify(execFile);
export { MAX_CINEMA_MEDIA_BYTES, MAX_REMOTE_DOWNLOAD_BYTES } from '@quiz/contracts';
const MIME_BY_EXTENSION: Record<string, 'video/mp4' | 'video/webm'> = { '.mp4': 'video/mp4', '.webm': 'video/webm' };

export type AvailableSpaceProbe = (directory: string) => Promise<number>;

async function availableSpace(directory: string): Promise<number> {
  const filesystem = await statfs(directory);
  return Number(filesystem.bavail) * Number(filesystem.bsize);
}

export class CinemaMediaError extends Error {
  constructor(message: string, readonly statusCode = 400, readonly code = 'CINEMA_MEDIA_INVALID') {
    super(message);
    this.name = 'CinemaMediaError';
  }
}

type ProbeResult = { durationMs: number; videoCodec: string | null; audioCodec: string | null };
export type MediaProbe = (path: string, signal?: AbortSignal) => Promise<ProbeResult>;

async function ffprobe(path: string, signal?: AbortSignal): Promise<ProbeResult> {
  try {
    const { stdout } = await execFileAsync('ffprobe', [
      '-v', 'error', '-show_entries', 'format=duration:stream=codec_type,codec_name', '-of', 'json', path,
    ], { timeout: 15_000, windowsHide: true, maxBuffer: 128 * 1024, signal });
    const parsed = JSON.parse(stdout) as {
      format?: { duration?: string };
      streams?: Array<{ codec_type?: string; codec_name?: string }>;
    };
    const durationMs = Math.round(Number(parsed.format?.duration) * 1000);
    if (!Number.isFinite(durationMs) || durationMs <= 0) throw new Error('Không đọc được thời lượng video.');
    return {
      durationMs,
      videoCodec: parsed.streams?.find((stream) => stream.codec_type === 'video')?.codec_name ?? null,
      audioCodec: parsed.streams?.find((stream) => stream.codec_type === 'audio')?.codec_name ?? null,
    };
  } catch (error) {
    const detail = error instanceof Error ? error.message : 'ffprobe không đọc được tệp.';
    throw new CinemaMediaError(`Không kiểm tra được video bằng ffprobe: ${detail}`, 422, 'CINEMA_MEDIA_PROBE_FAILED');
  }
}

type MediaRow = {
  id: string; label: string; file_rel_path: string; duration_ms: number | null;
  video_codec: string | null; audio_codec: string | null; size_bytes: number; source?: string;
  kind?: string; usage?: string; remote_ref?: string | null; is_live?: number;
};

function toRecord(row: MediaRow): CinemaMediaRecord {
  const kind = row.kind === 'YOUTUBE' || row.kind === 'DRIVE' ? row.kind : 'LOCAL';
  const usage = row.usage === 'BACKGROUND' ? 'BACKGROUND' : 'PLAYBACK';
  if (kind === 'YOUTUBE') {
    const expectedPrefix = `${kind}:`;
    const remoteId = row.remote_ref?.startsWith(expectedPrefix) ? row.remote_ref.slice(expectedPrefix.length) : '';
    if (!remoteId) throw new CinemaMediaError('Thông tin video từ xa không hợp lệ.', 500, 'CINEMA_REMOTE_UPSTREAM_FAILED');
    return {
      id: row.id, label: row.label, kind: 'YOUTUBE', usage: 'PLAYBACK', remoteId,
      isLive: row.is_live === 1,
      fileName: null, mimeType: null, sizeBytes: 0,
      durationMs: row.duration_ms === null ? null : Number(row.duration_ms),
      videoCodec: null, audioCodec: null, warning: null, source: 'LINK',
    };
  }
  if (kind === 'DRIVE') {
    const remoteId = row.remote_ref?.startsWith('DRIVE:') ? row.remote_ref.slice('DRIVE:'.length) : '';
    if (!remoteId) throw new CinemaMediaError('Thông tin video từ xa không hợp lệ.', 500, 'CINEMA_REMOTE_UPSTREAM_FAILED');
    return {
      id: row.id, label: row.label, kind: 'DRIVE', usage: 'PLAYBACK', remoteId,
      fileName: null, mimeType: null, sizeBytes: 0,
      durationMs: row.duration_ms === null ? null : Number(row.duration_ms),
      videoCodec: null, audioCodec: null, warning: null, source: 'LINK',
    };
  }
  const extension = extname(row.file_rel_path).toLowerCase();
  const hevc = /^(?:hevc|h265)$/iu.test(row.video_codec ?? '');
  return {
    id: row.id,
    label: row.label,
    kind: 'LOCAL',
    usage,
    remoteId: null,
    fileName: row.file_rel_path,
    mimeType: MIME_BY_EXTENSION[extension] ?? 'video/mp4',
    sizeBytes: Number(row.size_bytes),
    durationMs: row.duration_ms === null ? null : Number(row.duration_ms),
    videoCodec: row.video_codec,
    audioCodec: row.audio_codec,
    warning: hevc ? 'Video dùng HEVC/H.265; Edge hoặc LIVE Studio có thể không giải mã được. Nên chuyển sang H.264.' : null,
    source: row.source === 'LINK' ? 'LINK' : 'FILE',
  };
}

function safeFileName(input: string): { fileName: string; extension: '.mp4' | '.webm' } {
  const fileName = basename(input.trim());
  if (!fileName || fileName !== input.trim() || fileName === '.' || fileName === '..' || /[\\/\0]/u.test(fileName))
    throw new CinemaMediaError('Tên tệp không hợp lệ.');
  const extension = extname(fileName).toLowerCase();
  if (extension !== '.mp4' && extension !== '.webm')
    throw new CinemaMediaError('Chỉ chấp nhận tệp .mp4 hoặc .webm.');
  return { fileName, extension };
}

export class CinemaMediaLibrary {
  readonly directory: string;

  constructor(
    private readonly store: Store,
    directory: string,
    private readonly now: () => number = Date.now,
    private readonly probe: MediaProbe = ffprobe,
    private readonly probeAvailableSpace: AvailableSpaceProbe = availableSpace,
  ) {
    this.directory = resolve(directory);
  }

  async list(): Promise<CinemaMediaRecord[]> {
    const rows = this.store.raw.prepare('SELECT id, kind, usage, remote_ref, is_live, label, file_rel_path, duration_ms, video_codec, audio_codec, size_bytes, source FROM cinema_media ORDER BY created_at_ms, id').all() as MediaRow[];
    const records: CinemaMediaRecord[] = [];
    for (const row of rows) {
      if (row.kind === 'YOUTUBE' || row.kind === 'DRIVE') {
        records.push(toRecord(row));
        continue;
      }
      try { await stat(this.pathFor(row.file_rel_path)); records.push(toRecord(row)); }
      catch {
        await this.removeBeatSidecars(row.file_rel_path);
        this.store.raw.prepare('DELETE FROM cinema_media WHERE id = ?').run(row.id);
      }
    }
    return records;
  }

  get(mediaId: string): CinemaMediaRecord | null {
    const row = this.store.raw.prepare('SELECT id, kind, usage, remote_ref, is_live, label, file_rel_path, duration_ms, video_codec, audio_codec, size_bytes, source FROM cinema_media WHERE id = ?').get(mediaId) as MediaRow | undefined;
    return row ? toRecord(row) : null;
  }

  pathForMedia(mediaId: string): string {
    const record = this.get(mediaId);
    if (!record) throw new CinemaMediaError('Không tìm thấy video.', 404, 'CINEMA_MEDIA_NOT_FOUND');
    if (record.kind !== 'LOCAL' || record.fileName === null)
      throw new CinemaMediaError('Video từ xa không có tệp cục bộ.', 400, 'CINEMA_REMOTE_SOURCE_UNSUPPORTED');
    return this.pathFor(record.fileName);
  }

  addRemote(kind: Exclude<CinemaMediaKind, 'LOCAL'>, remoteId: string, labelInput?: string, isLive = false): CinemaMediaRecord {
    if (!remoteId || remoteId.length > 256 || /[^A-Za-z0-9_-]/u.test(remoteId))
      throw new CinemaMediaError('Mã video từ xa không hợp lệ.', 422, 'CINEMA_REMOTE_URL_INVALID');
    const requestedLabel = labelInput?.trim() ?? '';
    if (/https?:\/\//iu.test(requestedLabel))
      throw new CinemaMediaError('Tên video không được chứa liên kết.', 422, 'CINEMA_REMOTE_URL_INVALID');
    const label = (requestedLabel || (kind === 'YOUTUBE' ? 'Video YouTube' : 'Video Drive')).slice(0, 255);
    const remoteRef = `${kind}:${remoteId}`;
    const fileRelPath = `remote:${kind}:${remoteId}`;
    const id = randomUUID();
    const now = Math.floor(this.now());
    this.store.raw.prepare(
      `INSERT OR IGNORE INTO cinema_media (id, kind, usage, source, is_live, label, file_rel_path, remote_ref, duration_ms, codec_ok, video_codec, audio_codec, size_bytes, created_at_ms, updated_at_ms)
       VALUES (?, ?, 'PLAYBACK', 'LINK', ?, ?, ?, ?, NULL, 0, NULL, NULL, 0, ?, ?)`,
    ).run(id, kind, kind === 'YOUTUBE' && isLive ? 1 : 0, label, fileRelPath, remoteRef, now, now);
    if (kind === 'YOUTUBE' && isLive)
      this.store.raw.prepare("UPDATE cinema_media SET is_live = 1, duration_ms = NULL, updated_at_ms = ? WHERE remote_ref = ?")
        .run(now, remoteRef);
    const record = this.store.raw.prepare('SELECT id, kind, usage, remote_ref, is_live, label, file_rel_path, duration_ms, video_codec, audio_codec, size_bytes, source FROM cinema_media WHERE remote_ref = ?').get(remoteRef) as MediaRow | undefined;
    if (!record) throw new CinemaMediaError('Không lưu được video từ xa.', 500, 'CINEMA_REMOTE_UPSTREAM_FAILED');
    return toRecord(record);
  }

  setRemoteDuration(mediaId: string, durationMs: number | null): CinemaMediaRecord | null {
    if (durationMs !== null && (!Number.isSafeInteger(durationMs) || durationMs < 1_000 || durationMs > 43_200_000))
      throw new CinemaMediaError('Thời lượng video từ xa không hợp lệ.', 422, 'VALIDATION_FAILED');
    const record = this.get(mediaId);
    const isLiveYoutube = record?.kind === 'YOUTUBE' && record.isLive;
    if (durationMs === null && !isLiveYoutube)
      throw new CinemaMediaError('Chỉ video live được phép không khai báo thời lượng.', 422, 'VALIDATION_FAILED');
    if (durationMs !== null && isLiveYoutube)
      throw new CinemaMediaError('Video live không có thời lượng hữu hạn.', 422, 'VALIDATION_FAILED');
    this.store.raw.prepare(
      "UPDATE cinema_media SET duration_ms = ?, updated_at_ms = ? WHERE id = ? AND kind IN ('YOUTUBE', 'DRIVE')",
    ).run(durationMs, Math.floor(this.now()), mediaId);
    return this.get(mediaId);
  }

  async ensureFreeSpace(requiredBytes: number): Promise<number> {
    if (!Number.isSafeInteger(requiredBytes) || requiredBytes < 0)
      throw new CinemaMediaError('Kích thước video không hợp lệ.', 422, 'CINEMA_MEDIA_SIZE_INVALID');
    await mkdir(this.directory, { recursive: true });
    let freeBytes: number;
    try { freeBytes = await this.probeAvailableSpace(this.directory); }
    catch {
      throw new CinemaMediaError('Không kiểm tra được dung lượng trống của ổ chứa video.', 503, 'CINEMA_MEDIA_DISK_SPACE_UNAVAILABLE');
    }
    if (!Number.isSafeInteger(freeBytes) || freeBytes < 0)
      throw new CinemaMediaError('Không kiểm tra được dung lượng trống của ổ chứa video.', 503, 'CINEMA_MEDIA_DISK_SPACE_UNAVAILABLE');
    if (freeBytes < requiredBytes)
      throw new CinemaMediaError('Ổ chứa video không đủ dung lượng trống để nhập tệp.', 507, 'CINEMA_MEDIA_INSUFFICIENT_SPACE');
    return freeBytes;
  }

  async delete(mediaId: string): Promise<void> {
    const row = this.store.raw.prepare('SELECT id, kind, file_rel_path FROM cinema_media WHERE id = ?').get(mediaId) as Pick<MediaRow, 'id' | 'file_rel_path' | 'kind'> | undefined;
    if (!row) throw new CinemaMediaError('Không tìm thấy video trong thư viện.', 404, 'CINEMA_MEDIA_NOT_FOUND');
    if (row.kind !== 'YOUTUBE' && row.kind !== 'DRIVE') {
      await rm(this.pathFor(row.file_rel_path), { force: true });
      await this.removeBeatSidecars(row.file_rel_path);
    }
    const result = this.store.raw.prepare('DELETE FROM cinema_media WHERE id = ?').run(mediaId);
    if (Number(result.changes) === 0)
      throw new CinemaMediaError('Không tìm thấy video trong thư viện.', 404, 'CINEMA_MEDIA_NOT_FOUND');
  }

  async addFromStream(fileNameInput: string, source: Readable, labelInput?: string, mediaSource: 'FILE' | 'LINK' = 'FILE', signal?: AbortSignal, expectedBytes?: number, usage: CinemaMediaUsage = 'PLAYBACK'): Promise<CinemaMediaRecord> {
    const { fileName, extension } = safeFileName(fileNameInput);
    if (expectedBytes !== undefined && (!Number.isSafeInteger(expectedBytes) || expectedBytes < 0))
      throw new CinemaMediaError('Kích thước video không hợp lệ.', 422, 'CINEMA_MEDIA_SIZE_INVALID');
    if (mediaSource === 'LINK' && expectedBytes !== undefined && expectedBytes > MAX_REMOTE_DOWNLOAD_BYTES)
      throw new CinemaMediaError('Video từ liên kết vượt quá giới hạn 10 GB.', 413, 'CINEMA_MEDIA_TOO_LARGE');
    const label = (labelInput?.trim() || fileName).slice(0, 255);
    await mkdir(this.directory, { recursive: true });
    const freeBytes = await this.ensureFreeSpace(expectedBytes ?? 1);
    const writableLimit = mediaSource === 'LINK' ? Math.min(MAX_REMOTE_DOWNLOAD_BYTES, freeBytes) : freeBytes;
    const id = randomUUID();
    const storedName = `${id}${extension}`;
    const destination = this.pathFor(storedName);
    const temp = `${destination}.upload`;
    let sizeBytes = 0;
    const count = new Transform({
      transform(chunk: Buffer, _encoding, callback) {
        sizeBytes += chunk.byteLength;
        if (mediaSource === 'LINK' && sizeBytes > MAX_REMOTE_DOWNLOAD_BYTES) callback(new CinemaMediaError('Video từ liên kết vượt quá giới hạn 10 GB.', 413, 'CINEMA_MEDIA_TOO_LARGE'));
        else if (sizeBytes > writableLimit) callback(new CinemaMediaError('Ổ chứa video không đủ dung lượng trống để nhập tệp.', 507, 'CINEMA_MEDIA_INSUFFICIENT_SPACE'));
        else callback(null, chunk);
      },
    });
    try {
      await pipeline(source, count, createWriteStream(temp, { flags: 'wx' }), { signal });
      if (sizeBytes === 0) throw new CinemaMediaError('Tệp video rỗng.');
      const metadata = await this.probe(temp, signal);
      if (signal?.aborted) throw signal.reason ?? new Error('Video import aborted');
      await rename(temp, destination);
      const now = Math.floor(this.now());
      this.store.raw.prepare(
        `INSERT INTO cinema_media (id, kind, usage, source, label, file_rel_path, duration_ms, codec_ok, video_codec, audio_codec, size_bytes, created_at_ms, updated_at_ms)
         VALUES (?, 'LOCAL', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(id, usage, mediaSource, label, storedName, metadata.durationMs, /^(?:hevc|h265)$/iu.test(metadata.videoCodec ?? '') ? 0 : 1,
        metadata.videoCodec, metadata.audioCodec, sizeBytes, now, now);
      const record = this.get(id);
      if (!record) throw new CinemaMediaError('Không lưu được video vào thư viện.', 500, 'CINEMA_MEDIA_SAVE_FAILED');
      return record;
    } catch (error) {
      this.store.raw.prepare('DELETE FROM cinema_media WHERE id = ?').run(id);
      await rm(temp, { force: true });
      await rm(destination, { force: true });
      if (error instanceof CinemaMediaError) throw error;
      if (error && typeof error === 'object' && 'code' in error && ['ENOSPC', 'EDQUOT'].includes(String(error.code)))
        throw new CinemaMediaError('Ổ chứa video không đủ dung lượng trống để nhập tệp.', 507, 'CINEMA_MEDIA_INSUFFICIENT_SPACE');
      throw new CinemaMediaError(error instanceof Error ? error.message : 'Không thể nhập video.', 422, 'CINEMA_MEDIA_IMPORT_FAILED');
    }
  }

  open(mediaId: string) {
    return createReadStream(this.pathForMedia(mediaId));
  }

  async size(mediaId: string): Promise<number> {
    try { return (await stat(this.pathForMedia(mediaId))).size; }
    catch (error) {
      if (error instanceof CinemaMediaError) throw error;
      throw new CinemaMediaError('Không tìm thấy tệp video.', 404, 'CINEMA_MEDIA_NOT_FOUND');
    }
  }

  private pathFor(relative: string): string {
    if (!relative || basename(relative) !== relative || relative === '.' || relative === '..' || /[\\/\0]/u.test(relative))
      throw new CinemaMediaError('Đường dẫn video không hợp lệ.', 400, 'CINEMA_MEDIA_PATH_INVALID');
    const candidate = resolve(this.directory, relative);
    if (!candidate.startsWith(`${this.directory}${sep}`))
      throw new CinemaMediaError('Đường dẫn video vượt khỏi thư mục cho phép.', 400, 'CINEMA_MEDIA_PATH_INVALID');
    return candidate;
  }

  private async removeBeatSidecars(fileRelPath: string): Promise<void> {
    if (!fileRelPath || basename(fileRelPath) !== fileRelPath || /[\\/\0]/u.test(fileRelPath)) return;
    let files: string[];
    try { files = await readdir(this.directory); }
    catch { return; }
    const prefix = `${fileRelPath}.`;
    await Promise.all(files
      .filter((file) => file.startsWith(prefix) && (file.includes('.beats.json') || file.endsWith('.beats.json')))
      .map((file) => rm(join(this.directory, file), { force: true }).catch(() => undefined)));
  }
}

export type ByteRange = { start: number; end: number };
export function parseByteRange(header: string | undefined, size: number): ByteRange | null | false {
  if (header === undefined) return null;
  const match = /^bytes=(\d*)-(\d*)$/u.exec(header.trim());
  if (!match || (!match[1] && !match[2]) || size <= 0) return false;
  if (!match[1]) {
    const suffixSize = Number(match[2]);
    if (!Number.isSafeInteger(suffixSize) || suffixSize <= 0) return false;
    return { start: Math.max(0, size - suffixSize), end: size - 1 };
  }
  const start = Number(match[1]);
  const requestedEnd = match[2] ? Number(match[2]) : size - 1;
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(requestedEnd) || start >= size || requestedEnd < start) return false;
  return { start, end: Math.min(requestedEnd, size - 1) };
}
