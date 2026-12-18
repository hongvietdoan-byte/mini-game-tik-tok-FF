import { randomUUID } from 'node:crypto';
import { lookup as dnsLookup } from 'node:dns/promises';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, rm } from 'node:fs/promises';
import { request as httpRequest, type IncomingMessage } from 'node:http';
import { isIP, type LookupFunction } from 'node:net';
import { join } from 'node:path';
import { request as httpsRequest } from 'node:https';
import { Transform, type Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { MAX_CINEMA_MEDIA_BYTES } from '@quiz/contracts';
import type { CinemaMediaJob, CinemaMediaRecord } from '@quiz/contracts';
import { CinemaMediaError, CinemaMediaLibrary } from './media-library';

const MAX_REDIRECTS = 5;
const MAX_ACTIVE_DOWNLOADS = 2;
const DEFAULT_IDLE_TIMEOUT_MS = 30_000;
const FAILED_JOB_LIMIT = 100;
const WRONG_LINK = 'Link phải trỏ thẳng tới file .mp4 hoặc .webm.';

async function removeTempFile(path: string): Promise<void> {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      await rm(path, { force: true });
      return;
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if ((code !== 'EBUSY' && code !== 'EPERM') || attempt === 4) return;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }
}

type ResolvedAddress = { address: string; family: 4 | 6 };
type Resolver = (hostname: string) => Promise<ResolvedAddress[]>;
type InternalJob = CinemaMediaJob & { url: string };
type Control = {
  controller: AbortController;
  cancelled: boolean;
  response: IncomingMessage | null;
  fileStream: Readable | null;
  tempPath: string | null;
};

export type CinemaMediaLinkJobsOptions = {
  /** Test injection only; the server application never exposes an option to bypass public-address checks. */
  resolver?: Resolver;
  /** Localhost is allowed only for in-process HTTP-server tests. */
  allowPrivateAddressesInTests?: boolean;
  idleTimeoutMs?: number;
  onChange?: () => void;
  onImported?: (media: CinemaMediaRecord) => unknown;
};

function ipv4Number(address: string): number | null {
  if (isIP(address) !== 4) return null;
  return address.split('.').reduce((value, octet) => (value * 256 + Number(octet)) >>> 0, 0);
}

function ipv4In(address: number, base: string, prefix: number): boolean {
  const network = ipv4Number(base)!;
  return (address >>> (32 - prefix)) === (network >>> (32 - prefix));
}

function ipv6Groups(address: string): number[] | null {
  let value = address.toLowerCase().split('%')[0]!;
  if (value.includes('.')) {
    const splitAt = value.lastIndexOf(':');
    const ipv4 = ipv4Number(value.slice(splitAt + 1));
    if (ipv4 === null) return null;
    value = `${value.slice(0, splitAt)}:${(ipv4 >>> 16).toString(16)}:${(ipv4 & 0xffff).toString(16)}`;
  }
  const halves = value.split('::');
  if (halves.length > 2) return null;
  const left = halves[0] ? halves[0].split(':').map((part) => Number.parseInt(part, 16)) : [];
  const right = halves[1] ? halves[1].split(':').map((part) => Number.parseInt(part, 16)) : [];
  if ([...left, ...right].some((part) => !Number.isInteger(part) || part < 0 || part > 0xffff)) return null;
  const missing = 8 - left.length - right.length;
  if ((halves.length === 1 && missing !== 0) || (halves.length === 2 && missing < 1)) return null;
  return [...left, ...Array(missing).fill(0), ...right];
}

/** Allow only globally routable addresses and pin the chosen DNS answer for the socket. */
function isPublicAddress(address: string, family: number): boolean {
  if (family === 4) {
    const value = ipv4Number(address);
    if (value === null) return false;
    const denied: [string, number][] = [
      ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16],
      ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.88.99.0', 24], ['192.168.0.0', 16],
      ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4],
    ];
    return !denied.some(([base, prefix]) => ipv4In(value, base, prefix));
  }
  if (family !== 6) return false;
  const groups = ipv6Groups(address);
  if (!groups) return false;
  // Global unicast only; exclude documentation, 6to4, Teredo and reserved documentation allocations.
  const globalUnicast = (groups[0]! & 0xe000) === 0x2000;
  const documentation = groups[0] === 0x2001 && groups[1] === 0x0db8;
  const special2001 = groups[0] === 0x2001 && groups[1]! <= 0x01ff;
  const sixToFour = groups[0] === 0x2002;
  const reservedDocumentation = groups[0] === 0x3fff && (groups[1]! & 0xf000) === 0;
  return globalUnicast && !documentation && !special2001 && !sixToFour && !reservedDocumentation;
}

async function resolveAddresses(hostname: string): Promise<ResolvedAddress[]> {
  const literalFamily = isIP(hostname);
  if (literalFamily) return [{ address: hostname, family: literalFamily as 4 | 6 }];
  return (await dnsLookup(hostname, { all: true, verbatim: true }))
    .map(({ address, family }) => ({ address, family: family as 4 | 6 }));
}

function validateUrl(value: string): URL {
  let url: URL;
  try { url = new URL(value); }
  catch { throw new CinemaMediaError('Liên kết video không hợp lệ.', 422, 'CINEMA_MEDIA_LINK_INVALID'); }
  if ((url.protocol !== 'http:' && url.protocol !== 'https:') || !url.hostname || url.username || url.password)
    throw new CinemaMediaError('Chỉ chấp nhận liên kết HTTP/HTTPS không có thông tin đăng nhập.', 422, 'CINEMA_MEDIA_LINK_INVALID');
  return url;
}

function urlFileName(url: URL): string {
  const segment = url.pathname.split('/').filter(Boolean).at(-1) ?? '';
  let decoded: string;
  try { decoded = decodeURIComponent(segment); }
  catch { throw new CinemaMediaError('Tên video trong liên kết không hợp lệ.', 422, 'CINEMA_MEDIA_LINK_INVALID'); }
  if (!decoded || decoded === '.' || decoded === '..' || /[\\/\0]/u.test(decoded) || decoded.length > 255 || !/\.(?:mp4|webm)$/iu.test(decoded))
    throw new CinemaMediaError('Liên kết phải có tên tệp .mp4 hoặc .webm.', 422, 'CINEMA_MEDIA_LINK_INVALID');
  return decoded;
}

function safeJobError(error: unknown): string {
  if (error instanceof CinemaMediaError) {
    if (error.code === 'CINEMA_MEDIA_TOO_LARGE') return 'Video vượt quá giới hạn 10 GB.';
    if (error.code === 'CINEMA_MEDIA_INSUFFICIENT_SPACE' || error.code === 'CINEMA_MEDIA_DISK_SPACE_UNAVAILABLE') return error.message;
    if (error.code === 'CINEMA_MEDIA_PROBE_FAILED') return 'Không kiểm tra được video bằng ffprobe.';
    if (error.code === 'CINEMA_MEDIA_LINK_INVALID_FORMAT') return WRONG_LINK;
    if (error.code === 'CINEMA_MEDIA_LINK_TIMEOUT') return error.message;
    if (error.code === 'CINEMA_MEDIA_LINK_HTTP') return error.message;
    if (error.code === 'CINEMA_MEDIA_LINK_INVALID') return error.message;
  }
  return 'Không thể tải hoặc kiểm tra video từ liên kết.';
}

function mediaSniffer(extension: '.mp4' | '.webm'): Transform {
  let prefix = Buffer.alloc(0);
  let checked = false;
  return new Transform({
    transform(chunk: Buffer, _encoding, callback) {
      if (checked) return callback(null, chunk);
      const required = 8 - prefix.length;
      const take = Math.min(required, chunk.length);
      prefix = Buffer.concat([prefix, chunk.subarray(0, take)]);
      if (prefix.length < 8) return callback();
      checked = true;
      const mp4 = prefix.subarray(4, 8).toString('ascii') === 'ftyp';
      const webm = prefix.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]));
      if ((extension === '.mp4' && !mp4) || (extension === '.webm' && !webm))
        return callback(new CinemaMediaError(WRONG_LINK, 422, 'CINEMA_MEDIA_LINK_INVALID_FORMAT'));
      callback(null, Buffer.concat([prefix, chunk.subarray(take)]));
    },
    flush(callback) {
      if (!checked) callback(new CinemaMediaError(WRONG_LINK, 422, 'CINEMA_MEDIA_LINK_INVALID_FORMAT'));
      else callback();
    },
  });
}

export class CinemaMediaLinkJobs {
  private readonly jobs = new Map<string, InternalJob>();
  private readonly controls = new Map<string, Control>();
  private queue: string[] = [];
  private active = 0;
  private closed = false;
  private readonly resolver: Resolver;
  private readonly allowPrivateAddressesInTests: boolean;
  private readonly idleTimeoutMs: number;
  private readonly onChange: () => void;
  private readonly onImported: (media: CinemaMediaRecord) => unknown;

  constructor(private readonly library: CinemaMediaLibrary, private readonly now: () => number = Date.now, options: CinemaMediaLinkJobsOptions = {}) {
    this.resolver = options.resolver ?? resolveAddresses;
    this.allowPrivateAddressesInTests = options.allowPrivateAddressesInTests ?? false;
    this.idleTimeoutMs = options.idleTimeoutMs ?? DEFAULT_IDLE_TIMEOUT_MS;
    this.onChange = options.onChange ?? (() => undefined);
    this.onImported = options.onImported ?? (() => undefined);
  }

  create(urlValue: string, labelValue?: string): CinemaMediaJob {
    if (this.closed) throw new CinemaMediaError('Dịch vụ tải video đã dừng.', 503, 'CINEMA_MEDIA_JOBS_CLOSED');
    const url = validateUrl(urlValue);
    const fileName = urlFileName(url);
    const label = (labelValue?.trim() || fileName).slice(0, 255);
    const job: InternalJob = {
      id: randomUUID(), source: 'LINK', label, fileName, state: 'QUEUED', receivedBytes: 0,
      totalBytes: null, error: null, createdAtMs: Math.floor(this.now()), url: url.toString(),
    };
    this.jobs.set(job.id, job);
    this.controls.set(job.id, this.newControl());
    this.queue.push(job.id);
    this.pump();
    this.onChange();
    return this.publicJob(job);
  }

  list(): CinemaMediaJob[] {
    return [...this.jobs.values()].map((job) => this.publicJob(job));
  }

  cancel(id: string): boolean {
    const job = this.jobs.get(id);
    const control = this.controls.get(id);
    if (!job || !control) return false;
    control.cancelled = true;
    this.jobs.delete(id);
    this.controls.delete(id);
    this.queue = this.queue.filter((queuedId) => queuedId !== id);
    control.controller.abort();
    control.response?.destroy();
    control.fileStream?.destroy();
    this.pump();
    this.onChange();
    return true;
  }

  retry(id: string): CinemaMediaJob | null {
    if (this.closed) return null;
    const job = this.jobs.get(id);
    if (!job || job.state !== 'FAILED') return null;
    job.state = 'QUEUED';
    job.receivedBytes = 0;
    job.totalBytes = null;
    job.error = null;
    this.controls.set(id, this.newControl());
    this.queue.push(id);
    this.pump();
    this.onChange();
    return this.publicJob(job);
  }

  dispose(): void {
    this.closed = true;
    for (const id of [...this.controls.keys()]) this.cancel(id);
    this.queue = [];
    this.jobs.clear();
  }

  private newControl(): Control {
    return { controller: new AbortController(), cancelled: false, response: null, fileStream: null, tempPath: null };
  }

  private publicJob(job: InternalJob): CinemaMediaJob {
    const { url: _url, ...publicValue } = job;
    return { ...publicValue };
  }

  private pump(): void {
    while (!this.closed && this.active < MAX_ACTIVE_DOWNLOADS && this.queue.length) {
      const id = this.queue.shift()!;
      const job = this.jobs.get(id);
      const control = this.controls.get(id);
      if (!job || !control || control.cancelled || job.state !== 'QUEUED') continue;
      this.active += 1;
      job.state = 'DOWNLOADING';
      this.onChange();
      void this.run(job, control).finally(() => {
        this.active -= 1;
        if (this.controls.get(id) === control) this.controls.delete(id);
        this.pump();
      });
    }
  }

  private async run(job: InternalJob, control: Control): Promise<void> {
    let failed = false;
    let failure: unknown;
    try {
      await mkdir(this.library.directory, { recursive: true });
      control.tempPath = join(this.library.directory, `.link-${job.id}.download`);
      await this.download(job, control, control.tempPath);
      if (control.cancelled || control.controller.signal.aborted) return;
      job.state = 'PROBING';
      this.onChange();
      const fileStream = createReadStream(control.tempPath);
      control.fileStream = fileStream;
      const media = await this.library.addFromStream(job.fileName, fileStream, job.label, 'LINK', control.controller.signal, job.receivedBytes);
      if (!control.cancelled && this.jobs.get(job.id) === job) await this.onImported(media);
      if (!control.cancelled && this.jobs.get(job.id) === job) {
        this.jobs.delete(job.id);
        this.controls.delete(job.id);
        this.onChange();
      }
    } catch (error) {
      failed = true;
      failure = error;
    } finally {
      if (control.tempPath) await removeTempFile(control.tempPath);
    }
    if (failed && !control.cancelled && this.jobs.get(job.id) === job) {
      job.state = 'FAILED';
      job.error = safeJobError(failure);
      this.pruneFailedJobs();
      this.onChange();
    }
  }

  private pruneFailedJobs(): void {
    const failed = [...this.jobs.values()].filter((job) => job.state === 'FAILED');
    failed.sort((a, b) => a.createdAtMs - b.createdAtMs);
    while (failed.length > FAILED_JOB_LIMIT) {
      const oldest = failed.shift()!;
      this.jobs.delete(oldest.id);
      this.controls.delete(oldest.id);
    }
  }

  private async download(job: InternalJob, control: Control, tempPath: string): Promise<void> {
    let url = validateUrl(job.url);
    let response: IncomingMessage | null = null;
    for (let redirects = 0; ; redirects += 1) {
      response = await this.open(url, control);
      const status = response.statusCode ?? 0;
      if ([301, 302, 303, 307, 308].includes(status)) {
        const location = response.headers.location;
        if (!location || redirects >= MAX_REDIRECTS) {
          response.destroy();
          throw new CinemaMediaError('Liên kết có quá nhiều chuyển hướng hoặc thiếu đích.', 422, 'CINEMA_MEDIA_LINK_INVALID');
        }
        response.destroy();
        url = validateUrl(new URL(location, url).toString());
        continue;
      }
      if (status < 200 || status >= 300) {
        response.destroy();
        throw new CinemaMediaError(`Máy chủ video trả về HTTP ${status || 'không xác định'}.`, 422, 'CINEMA_MEDIA_LINK_HTTP');
      }
      break;
    }
    if (!response) throw new Error('No response');
    control.response = response;
    const rawLength = response.headers['content-length'];
    let totalBytes: number | null = null;
    let freeBytes: number;
    if (rawLength !== undefined) {
      if (!/^\d+$/u.test(rawLength)) {
        response.destroy();
        throw new CinemaMediaError('Content-Length không hợp lệ.', 422, 'CINEMA_MEDIA_LINK_INVALID');
      }
      totalBytes = Number(rawLength);
      if (!Number.isSafeInteger(totalBytes) || totalBytes < 0) {
        response.destroy();
        throw new CinemaMediaError('Content-Length không hợp lệ.', 422, 'CINEMA_MEDIA_LINK_INVALID');
      }
      if (totalBytes > MAX_CINEMA_MEDIA_BYTES) {
        response.destroy();
        throw new CinemaMediaError('Video vượt quá giới hạn 10 GB.', 413, 'CINEMA_MEDIA_TOO_LARGE');
      }
      job.totalBytes = totalBytes;
      this.onChange();
    }
    try { freeBytes = await this.library.ensureFreeSpace(totalBytes ?? 1); }
    catch (error) {
      response.destroy();
      throw error;
    }
    const contentType = (response.headers['content-type'] ?? '').split(';', 1)[0]!.trim().toLowerCase();
    if (!['video/mp4', 'video/webm', 'application/octet-stream'].includes(contentType)) {
      response.destroy();
      throw new CinemaMediaError(WRONG_LINK, 422, 'CINEMA_MEDIA_LINK_INVALID_FORMAT');
    }
    const isOctetStream = contentType === 'application/octet-stream';
    const extension = job.fileName.toLowerCase().endsWith('.webm') ? '.webm' : '.mp4';
    if (!isOctetStream && ((contentType === 'video/webm') !== (extension === '.webm'))) {
      response.destroy();
      throw new CinemaMediaError(WRONG_LINK, 422, 'CINEMA_MEDIA_LINK_INVALID_FORMAT');
    }
    const counter = new Transform({
      transform: (chunk: Buffer, _encoding, callback) => {
        job.receivedBytes += chunk.byteLength;
        this.onChange();
        if (job.receivedBytes > MAX_CINEMA_MEDIA_BYTES) callback(new CinemaMediaError('Video vượt quá giới hạn 10 GB.', 413, 'CINEMA_MEDIA_TOO_LARGE'));
        else if (job.receivedBytes > freeBytes) callback(new CinemaMediaError('Ổ chứa video không đủ dung lượng trống để nhập tệp.', 507, 'CINEMA_MEDIA_INSUFFICIENT_SPACE'));
        else callback(null, chunk);
      },
    });
    const writer = createWriteStream(tempPath, { flags: 'wx' });
    const writerClosed = new Promise<void>((resolve) => writer.once('close', resolve));
    try {
      if (isOctetStream) await pipeline(response, mediaSniffer(extension), counter, writer, { signal: control.controller.signal });
      else await pipeline(response, counter, writer, { signal: control.controller.signal });
    } finally {
      if (!writer.closed) await writerClosed;
    }
    if (job.receivedBytes === 0) throw new CinemaMediaError('Tệp video rỗng.', 422, 'CINEMA_MEDIA_LINK_INVALID_FORMAT');
    control.response = null;
  }

  private async open(url: URL, control: Control): Promise<IncomingMessage> {
    const hostname = url.hostname.replace(/^\[|\]$/gu, '');
    const addresses = await this.resolver(hostname);
    if (!addresses.length || (!this.allowPrivateAddressesInTests && addresses.some(({ address, family }) => !isPublicAddress(address, family))))
      throw new CinemaMediaError('Địa chỉ liên kết không được phép.', 422, 'CINEMA_MEDIA_LINK_INVALID');
    const target = addresses[0]!;
    const lookup = ((lookupHostname: string, options: { all?: boolean }, callback: (...args: unknown[]) => void) => {
      if (lookupHostname.replace(/^\[|\]$/gu, '') !== hostname) return callback(new Error('Unexpected hostname'));
      if (options?.all) return callback(null, [target]);
      return callback(null, target.address, target.family);
    }) as LookupFunction;
    return new Promise((resolve, reject) => {
      const request = (url.protocol === 'https:' ? httpsRequest : httpRequest)(url, {
        method: 'GET',
        headers: { accept: 'video/mp4, video/webm, application/octet-stream' },
        agent: false,
        lookup,
        signal: control.controller.signal,
      }, resolve);
      request.setTimeout(this.idleTimeoutMs, () => request.destroy(new CinemaMediaError('Tải video bị gián đoạn do quá 30 giây không có dữ liệu.', 408, 'CINEMA_MEDIA_LINK_TIMEOUT')));
      request.once('error', reject);
      request.end();
    });
  }
}
