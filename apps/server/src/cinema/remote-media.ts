import type { CinemaMediaKind } from '@quiz/contracts';
import { CinemaMediaError } from './media-library';

export type ParsedCinemaRemoteMedia = {
  kind: Exclude<CinemaMediaKind, 'LOCAL'>;
  remoteId: string;
  isLive: boolean;
};

const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/u;
const DRIVE_ID = /^[A-Za-z0-9_-]{10,256}$/u;

function videoId(value: string | null | undefined, kind: 'YOUTUBE' | 'DRIVE'): string {
  const id = value?.trim() ?? '';
  const valid = kind === 'YOUTUBE' ? YOUTUBE_ID.test(id) : DRIVE_ID.test(id);
  if (!valid) throw new CinemaMediaError('Liên kết không chứa mã video hợp lệ.', 422, 'CINEMA_REMOTE_URL_INVALID');
  return id;
}

/** Recognizes provider links while retaining only the opaque provider ID. */
export function parseCinemaRemoteUrl(value: string): ParsedCinemaRemoteMedia {
  let url: URL;
  try { url = new URL(value); }
  catch { throw new CinemaMediaError('Liên kết video từ xa không hợp lệ.', 422, 'CINEMA_REMOTE_URL_INVALID'); }
  if (url.protocol !== 'https:' || url.username || url.password || url.port)
    throw new CinemaMediaError('Liên kết video từ xa phải dùng HTTPS.', 422, 'CINEMA_REMOTE_URL_INVALID');

  const host = url.hostname.toLowerCase();
  if (['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be', 'www.youtu.be', 'youtube-nocookie.com', 'www.youtube-nocookie.com'].includes(host)) {
    let id: string | undefined;
    if (host.endsWith('youtu.be')) id = url.pathname.split('/').filter(Boolean)[0];
    else {
      const parts = url.pathname.split('/').filter(Boolean);
      if (url.pathname === '/watch') id = url.searchParams.get('v') ?? undefined;
      else if (['shorts', 'embed', 'live'].includes(parts[0] ?? '')) id = parts[1];
    }
    return { kind: 'YOUTUBE', remoteId: videoId(id, 'YOUTUBE'), isLive: url.pathname.split('/').filter(Boolean)[0] === 'live' };
  }

  if (['drive.google.com', 'docs.google.com'].includes(host)) {
    const parts = url.pathname.split('/').filter(Boolean);
    let id: string | undefined;
    if (parts[0] === 'file' && parts[1] === 'd') id = parts[2];
    else if (parts[0] === 'open' || parts[0] === 'uc') id = url.searchParams.get('id') ?? undefined;
    if (!id) throw new CinemaMediaError('Chỉ hỗ trợ liên kết tệp Google Drive; thư mục không được hỗ trợ.', 422, 'CINEMA_REMOTE_SOURCE_UNSUPPORTED');
    return { kind: 'DRIVE', remoteId: videoId(id, 'DRIVE'), isLive: false };
  }

  throw new CinemaMediaError('Chỉ hỗ trợ liên kết YouTube hoặc tệp Google Drive.', 422, 'CINEMA_REMOTE_SOURCE_UNSUPPORTED');
}
