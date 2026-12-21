export interface CinemaPlaybackClockState {
  state: string;
  positionMs: number;
  durationMs: number | null;
  startsAtServerMs: number | null;
}

export function cinemaMediaPositionAt(media: CinemaPlaybackClockState, nowServerMs: number): number {
  const positionMs = Number.isFinite(media.positionMs) ? Math.max(0, media.positionMs) : 0;
  const startsAtServerMs = media.startsAtServerMs ?? nowServerMs;
  const elapsedMs = media.state === 'PLAYING' && Number.isFinite(nowServerMs) && Number.isFinite(startsAtServerMs)
    ? Math.max(0, nowServerMs - startsAtServerMs) : 0;
  const currentPositionMs = positionMs + elapsedMs;
  const durationMs = media.durationMs;
  if (durationMs === null || !Number.isFinite(durationMs) || durationMs <= 0) return currentPositionMs;
  return Math.min(durationMs, currentPositionMs);
}

export function formatCinemaPlaybackTime(milliseconds: number | null | undefined): string {
  if (milliseconds === null || milliseconds === undefined || !Number.isFinite(milliseconds)) return '--:--';
  const seconds = Math.floor(Math.max(0, milliseconds) / 1_000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}
