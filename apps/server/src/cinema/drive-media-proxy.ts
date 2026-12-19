import type { IncomingMessage } from 'node:http';
import { MAX_REMOTE_DOWNLOAD_BYTES } from '@quiz/contracts';
import { CinemaMediaError, CinemaMediaLibrary } from './media-library';
import { openPinnedHttpRequest, type Resolver } from './media-http';

const MAX_REDIRECTS = 5;
const MAX_CONFIRM_HTML_BYTES = 1024 * 1024;
const MAX_ACTIVE_PER_MEDIA = 4;

type OpenRemoteRequest = (url: URL, options: { range?: string; signal?: AbortSignal }) => Promise<IncomingMessage>;
export type DriveMediaProxyOptions = {
  resolver?: Resolver;
  /** Test-only transport hook. The application never provides this value. */
  openRequest?: OpenRemoteRequest;
  allowPrivateAddressesInTests?: boolean;
  idleTimeoutMs?: number;
};

function allowedDriveHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/\.$/u, '');
  return host === 'drive.google.com' || host === 'drive.usercontent.google.com' || host.endsWith('.googleusercontent.com');
}

function validateDriveUrl(url: URL): void {
  if (url.protocol !== 'https:' || url.username || url.password || url.port || !allowedDriveHost(url.hostname))
    throw new CinemaMediaError('Google Drive chuyển hướng tới máy chủ không được phép.', 502, 'CINEMA_REMOTE_UPSTREAM_FAILED');
}

function upstreamError(statusCode: number, body: string): CinemaMediaError {
  const normalized = body.toLowerCase();
  if (/download quota|quota exceeded|too many users|daily limit/iu.test(normalized))
    return new CinemaMediaError('Tệp Google Drive đã vượt hạn mức tải xuống. Hãy thử lại sau hoặc dùng tệp khác.', 429, 'CINEMA_REMOTE_UPSTREAM_FAILED');
  if (statusCode === 403 || statusCode === 404 || /request access|not shared|you need access/iu.test(normalized))
    return new CinemaMediaError('Không thể truy cập tệp Google Drive. Hãy bật quyền chia sẻ “Bất kỳ ai có liên kết”.', 403, 'CINEMA_DRIVE_FILE_NOT_SHARED');
  return new CinemaMediaError('Google Drive không thể phát tệp lúc này.', 502, 'CINEMA_REMOTE_UPSTREAM_FAILED');
}

async function collectLimited(response: IncomingMessage, limit: number): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let length = 0;
  for await (const value of response) {
    const chunk = Buffer.isBuffer(value) ? value : Buffer.from(value);
    length += chunk.byteLength;
    if (length > limit) {
      response.destroy();
      throw new CinemaMediaError('Phản hồi Google Drive quá lớn để xác minh.', 502, 'CINEMA_REMOTE_UPSTREAM_FAILED');
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks, length);
}

function confirmationToken(html: string): string | null {
  const match = /(?:[?&]|&amp;)confirm=([A-Za-z0-9_-]{1,256})/u.exec(html);
  return match?.[1] ?? null;
}

function decodeHtmlAttribute(value: string): string {
  return value
    .replace(/&amp;/giu, '&')
    .replace(/&quot;/giu, '"')
    .replace(/&#39;|&apos;/giu, "'")
    .replace(/&lt;/giu, '<')
    .replace(/&gt;/giu, '>')
    .replace(/&#(\d+);/gu, (_entity, decimal: string) => String.fromCodePoint(Number(decimal)))
    .replace(/&#x([\da-f]+);/giu, (_entity, hexadecimal: string) => String.fromCodePoint(Number.parseInt(hexadecimal, 16)));
}

function htmlAttribute(attributes: string, name: string): string | null {
  const escapedName = name.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');
  const match = new RegExp(`(?:^|\\s)${escapedName}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'iu').exec(attributes);
  const value = match?.[1] ?? match?.[2] ?? match?.[3];
  return value === undefined ? null : decodeHtmlAttribute(value);
}

function confirmationFormUrl(html: string, responseUrl: URL): URL | null {
  const forms = html.matchAll(/<form\b([^>]*)>([\s\S]*?)<\/form\s*>/giu);
  for (const form of forms) {
    const attributes = form[1] ?? '';
    const action = htmlAttribute(attributes, 'action');
    const method = htmlAttribute(attributes, 'method')?.toLowerCase();
    if (!action || (method && method !== 'get')) continue;

    const fields: [string, string][] = [];
    for (const input of (form[2] ?? '').matchAll(/<input\b([^>]*)\/?>/giu)) {
      const inputAttributes = input[1] ?? '';
      if (htmlAttribute(inputAttributes, 'type')?.toLowerCase() !== 'hidden') continue;
      const name = htmlAttribute(inputAttributes, 'name');
      if (!name) continue;
      fields.push([name, htmlAttribute(inputAttributes, 'value') ?? '']);
    }
    if (!fields.some(([name]) => name.toLowerCase() === 'confirm')) continue;
    if (fields.length > 128) throw new CinemaMediaError('Trang xác nhận Google Drive không hợp lệ.', 502, 'CINEMA_REMOTE_UPSTREAM_FAILED');

    let nextUrl: URL;
    try { nextUrl = new URL(action, responseUrl); }
    catch { throw new CinemaMediaError('Đích xác nhận Google Drive không hợp lệ.', 502, 'CINEMA_REMOTE_UPSTREAM_FAILED'); }
    validateDriveUrl(nextUrl);
    for (const [name, value] of fields) nextUrl.searchParams.append(name, value);
    return nextUrl;
  }
  return null;
}

function driveStartUrl(remoteId: string): URL {
  const url = new URL('https://drive.google.com/uc');
  url.searchParams.set('export', 'download');
  url.searchParams.set('id', remoteId);
  return url;
}

export class DriveMediaProxy {
  private readonly activeByMedia = new Map<string, number>();
  private readonly openRequest: OpenRemoteRequest;

  constructor(private readonly library: CinemaMediaLibrary, private readonly options: DriveMediaProxyOptions = {}) {
    this.openRequest = options.openRequest ?? ((url, requestOptions) => openPinnedHttpRequest(url, {
      resolver: options.resolver,
      allowPrivateAddressesInTests: options.allowPrivateAddressesInTests,
      idleTimeoutMs: options.idleTimeoutMs,
      headers: { accept: 'video/mp4, video/webm, application/octet-stream, text/html' },
      range: requestOptions.range,
      signal: requestOptions.signal,
    }));
  }

  async open(mediaId: string, rangeHeader?: string, signal?: AbortSignal): Promise<IncomingMessage> {
    const media = this.library.get(mediaId);
    if (!media) throw new CinemaMediaError('Không tìm thấy video.', 404, 'CINEMA_MEDIA_NOT_FOUND');
    if (media.kind !== 'DRIVE') throw new CinemaMediaError('Chỉ video Google Drive được phát qua luồng này.', 404, 'CINEMA_REMOTE_SOURCE_UNSUPPORTED');
    const active = this.activeByMedia.get(mediaId) ?? 0;
    if (active >= MAX_ACTIVE_PER_MEDIA)
      throw new CinemaMediaError('Video đang có quá nhiều lượt phát đồng thời. Hãy thử lại sau.', 429, 'CINEMA_REMOTE_UPSTREAM_FAILED');
    this.activeByMedia.set(mediaId, active + 1);
    let released = false;
    const release = () => {
      if (released) return;
      released = true;
      const count = this.activeByMedia.get(mediaId) ?? 1;
      if (count <= 1) this.activeByMedia.delete(mediaId);
      else this.activeByMedia.set(mediaId, count - 1);
    };
    try {
      let url = driveStartUrl(media.remoteId);
      let confirmationAttempted = false;
      let redirects = 0;
      for (;;) {
        validateDriveUrl(url);
        const response = await this.openRequest(url, { range: rangeHeader, signal });
        const status = response.statusCode ?? 0;
        if ([301, 302, 303, 307, 308].includes(status)) {
          const location = response.headers.location;
          response.destroy();
          if (!location || redirects >= MAX_REDIRECTS)
            throw new CinemaMediaError('Google Drive chuyển hướng quá nhiều lần.', 502, 'CINEMA_REMOTE_UPSTREAM_FAILED');
          redirects += 1;
          try { url = new URL(location, url); }
          catch { throw new CinemaMediaError('Đích chuyển hướng từ Google Drive không hợp lệ.', 502, 'CINEMA_REMOTE_UPSTREAM_FAILED'); }
          continue;
        }
        if (status === 403 || status === 404) {
          const body = (await collectLimited(response, MAX_CONFIRM_HTML_BYTES)).toString('utf8');
          throw upstreamError(status, body);
        }
        const contentType = (response.headers['content-type'] ?? '').split(';', 1)[0]!.trim().toLowerCase();
        if (status >= 200 && status < 300 && contentType === 'text/html') {
          const html = (await collectLimited(response, MAX_CONFIRM_HTML_BYTES)).toString('utf8');
          const formUrl = confirmationFormUrl(html, url);
          const token = confirmationToken(html);
          if ((!formUrl && !token) || confirmationAttempted)
            throw upstreamError(status, html);
          confirmationAttempted = true;
          if (formUrl) url = formUrl;
          else {
            url = driveStartUrl(media.remoteId);
            url.searchParams.set('confirm', token!);
          }
          continue;
        }
        if (status !== 200 && status !== 206 && status !== 416) {
          response.destroy();
          throw upstreamError(status, '');
        }
        const rawLength = response.headers['content-length'];
        if (rawLength !== undefined && (!/^\d+$/u.test(rawLength) || Number(rawLength) > MAX_REMOTE_DOWNLOAD_BYTES)) {
          response.destroy();
          throw new CinemaMediaError('Tệp Google Drive vượt quá giới hạn phát.', 413, 'CINEMA_REMOTE_UPSTREAM_FAILED');
        }
        if (status !== 416 && contentType && !contentType.startsWith('video/') && contentType !== 'application/octet-stream') {
          response.destroy();
          throw upstreamError(status, '');
        }
        response.once('end', release);
        response.once('close', release);
        response.once('error', release);
        return response;
      }
    } catch (error) {
      release();
      if (signal?.aborted) throw new CinemaMediaError('Luồng video đã bị hủy.', 499, 'CINEMA_REMOTE_UPSTREAM_FAILED');
      if (error instanceof CinemaMediaError) {
        if (error.code.startsWith('CINEMA_MEDIA_LINK'))
          throw new CinemaMediaError('Không thể mở máy chủ Google Drive an toàn.', 502, 'CINEMA_REMOTE_UPSTREAM_FAILED');
        throw error;
      }
      throw new CinemaMediaError('Không thể mở luồng Google Drive.', 502, 'CINEMA_REMOTE_UPSTREAM_FAILED');
    }
  }
}
