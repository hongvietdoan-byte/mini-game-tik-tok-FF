export interface CinemaPlaybackClockState {
  state: string;
  positionMs: number;
  durationMs: number | null;
  startsAtServerMs: number | null;
}

export function cinemaMediaPositionAt(media: CinemaPlaybackClockState, nowServerMs: number): number {
  if (media.durationMs === null || !Number.isFinite(media.durationMs)) return 0;
  const durationMs = Math.max(0, media.durationMs);
  const positionMs = Number.isFinite(media.positionMs) ? Math.max(0, media.positionMs) : 0;
  const startsAtServerMs = media.startsAtServerMs ?? nowServerMs;
  const elapsedMs = media.state === 'PLAYING' ? Math.max(0, nowServerMs - startsAtServerMs) : 0;
  return Math.min(durationMs, positionMs + elapsedMs);
}

export function formatCinemaPlaybackTime(milliseconds: number | null | undefined): string {
  const seconds = Number.isFinite(milliseconds) ? Math.floor(Math.max(0, milliseconds ?? 0) / 1_000) : 0;
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}
