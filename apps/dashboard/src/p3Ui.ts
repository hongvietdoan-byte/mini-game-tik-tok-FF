export function validateDirectVideoUrl(raw: string) {
  let url: URL;
  try { url = new URL(raw.trim()); } catch { return 'Dán đường dẫn http(s) tới video.'; }
  if (!['http:', 'https:'].includes(url.protocol)) return 'Dán đường dẫn http(s) tới video.';
  const unsupportedHosts = ['youtube.com', 'youtu.be', 'tiktok.com', 'facebook.com', 'drive.google.com'];
  if (unsupportedHosts.some((domain) => url.hostname === domain || url.hostname.endsWith(`.${domain}`)))
    return 'Link phải trỏ thẳng tới file .mp4 hoặc .webm. Link trang YouTube/TikTok chưa hỗ trợ.';
  if (!/\.(mp4|webm)$/iu.test(url.pathname)) return 'Link phải trỏ thẳng tới file .mp4 hoặc .webm.';
  return null;
}

export type RemoteCinemaMediaKind = 'YOUTUBE' | 'DRIVE';

export function remoteCinemaMediaKind(raw: string): RemoteCinemaMediaKind | null {
  let url: URL;
  try { url = new URL(raw.trim()); } catch { return null; }
  if (!['http:', 'https:'].includes(url.protocol)) return null;
  const host = url.hostname.toLowerCase();
  if (host === 'youtu.be' || host === 'youtube.com' || host.endsWith('.youtube.com')) return 'YOUTUBE';
  if (host === 'drive.google.com') return 'DRIVE';
  return null;
}

export function validateCinemaMediaUrl(raw: string) {
  if (remoteCinemaMediaKind(raw)) return null;
  return validateDirectVideoUrl(raw);
}

export function formatBytes(bytes: number) {
  const safeBytes = Math.max(0, Number.isFinite(bytes) ? bytes : 0);
  const unit = safeBytes >= 1_000_000_000 ? 'GB' : 'MB';
  const value = safeBytes / (unit === 'GB' ? 1_000_000_000 : 1_000_000);
  return `${value.toLocaleString('vi-VN', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} ${unit}`;
}

export function normalizePollOption(value: string) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/gu, '').trim().toLocaleLowerCase('vi-VN').replace(/\s+/gu, ' ');
}

export function pollLeadOptionIndexes(options: readonly { index: number; votes: number }[], otherCount: number) {
  const maxCount = Math.max(1, otherCount, ...options.map((option) => option.votes));
  return new Set(options
    .filter((option) => option.votes > 0 && option.votes === maxCount)
    .map((option) => option.index));
}

export function validatePollDraft(draft: { title: string; options: string[] }) {
  if (!draft.title.trim()) return { title: 'Nhập câu hỏi bình chọn.', options: [] as Array<string | null> };
  const errors: Array<string | null> = draft.options.map((option) => option.trim() ? null : 'Nhập lựa chọn.');
  if (draft.options.length < 2) return { title: '', options: errors, form: 'Cần ít nhất 2 lựa chọn.' };
  const seen = new Set<string>();
  draft.options.forEach((option, index) => {
    const key = normalizePollOption(option);
    if (!key) return;
    if (seen.has(key)) errors[index] = 'Lựa chọn bị trùng sau khi chuẩn hoá.';
    else seen.add(key);
  });
  return { title: '', options: errors, form: draft.options.length > 6 ? 'Tối đa 6 lựa chọn.' : '' };
}

export function buildPollOpenInput(draft: {
  title: string; subtitle: string; options: string[]; durationSec: number;
  allowChange: boolean; display: 'FULL' | 'COMPACT';
}) {
  return {
    title: draft.title.trim(),
    subtitle: draft.subtitle.trim() || null,
    options: draft.options.map((option) => option.trim()),
    durationSec: draft.durationSec,
    allowChange: draft.allowChange,
    display: draft.display,
  };
}

export function pollRemainingMs(closesAtMs: number, clientNowMs: number, serverOffsetMs: number) {
  return Math.max(0, closesAtMs - (clientNowMs + serverOffsetMs));
}

export function formatPollTime(ms: number) {
  const seconds = Math.max(0, Math.floor(ms / 1_000));
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}

export function cinemaPageStatus(mediaState: string | null | undefined, hasSelectedMedia: boolean) {
  if (mediaState === 'LOADING') return 'ĐANG TẢI';
  if (!hasSelectedMedia) return 'CHƯA CHỌN VIDEO';
  return mediaState ?? 'SẴN SÀNG';
}
