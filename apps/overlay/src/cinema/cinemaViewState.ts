export type CinemaScreenViewState = 'IDLE' | 'PLAYING' | 'POLL' | 'POLLC' | 'RESULT';

const PREVIEW_PHASES = new Set<CinemaScreenViewState>(['PLAYING', 'POLL', 'POLLC', 'RESULT', 'IDLE']);
export const CINEMA_VIDEO_POLL_RESULT_DURATION_MS = 8_000;
export const CINEMA_PAUSE_HIDDEN_MEDIA = true;
export const CINEMA_MEDIA_SEEK_TOLERANCE_MS = 750;
export const CINEMA_YOUTUBE_SEEK_RETRY_DELAY_MS = 5_000;

export function cinemaPlaybackPositionMs(input: {
  state: string;
  positionMs: number;
  durationMs: number | null;
  startsAtServerMs: number | null;
  serverNowMs: number;
}): number {
  const startsAt = input.startsAtServerMs ?? input.serverNowMs;
  const elapsed = input.state === 'PLAYING' && startsAt <= input.serverNowMs
    ? Math.max(0, input.serverNowMs - startsAt)
    : 0;
  return Math.min(input.durationMs ?? Number.MAX_SAFE_INTEGER, Math.max(0, Math.floor(input.positionMs + elapsed)));
}

export function cinemaMcVolumeMultiplier(mcVoiceActive: boolean): number {
  return mcVoiceActive ? 0.3 : 1;
}

export function shouldIgnoreCinemaYoutubeError(deliberatePausePending: boolean): boolean {
  return deliberatePausePending;
}

export function shouldDeferCinemaYoutubeError(playbackSuppressed: boolean, deliberatePausePending: boolean): boolean {
  return playbackSuppressed && !deliberatePausePending;
}

export function shouldRetryCinemaYoutubeError(errorCode: number | undefined, retryCount: number): boolean {
  return errorCode === 5 && retryCount < 3;
}

export function shouldIssueCinemaYoutubeSeek(input: {
  currentMs: number;
  targetMs: number;
  lastSeekKey: string | null;
  lastSeekAtMs: number | null;
  seekKey: string;
  nowMs: number;
}): boolean {
  return Number.isFinite(input.currentMs) && Number.isFinite(input.targetMs)
    && Math.abs(input.currentMs - input.targetMs) > CINEMA_MEDIA_SEEK_TOLERANCE_MS
    && (input.lastSeekKey !== input.seekKey || (input.lastSeekAtMs !== null
      && input.nowMs - input.lastSeekAtMs >= CINEMA_YOUTUBE_SEEK_RETRY_DELAY_MS));
}

export function resolveCinemaViewState(input: {
  phase: string | null;
  pollState: string;
  pollDisplay: string;
  lighting: string;
  mediaState?: string;
  pollQuestionId?: string | null;
  pollClosedAtMs?: number | null;
  rememberedVideoPollQuestionId?: string | null;
  nowMs?: number;
}): CinemaScreenViewState {
  if (input.phase && PREVIEW_PHASES.has(input.phase as CinemaScreenViewState)) return input.phase as CinemaScreenViewState;
  if (input.pollState === 'RESULT') {
    const videoActive = input.mediaState === 'LOADING' || input.mediaState === 'PLAYING';
    const resultBelongsToVideo = videoActive || Boolean(input.pollQuestionId
      && input.pollQuestionId === input.rememberedVideoPollQuestionId);
    if (resultBelongsToVideo) {
      const resultIsRecent = input.pollClosedAtMs !== null && input.pollClosedAtMs !== undefined
        && input.nowMs !== undefined
        && input.nowMs < input.pollClosedAtMs + CINEMA_VIDEO_POLL_RESULT_DURATION_MS;
      if (resultIsRecent) return 'POLLC';
      if (videoActive) return 'PLAYING';
      return input.lighting === 'PLAYING' ? 'PLAYING' : 'IDLE';
    }
    return 'RESULT';
  }
  if (input.pollState === 'OPEN') return input.pollDisplay === 'COMPACT' ? 'POLLC' : 'POLL';
  return input.lighting === 'PLAYING' ? 'PLAYING' : 'IDLE';
}

export function shouldRenderCinemaResult(viewState: CinemaScreenViewState, hasPollResult: boolean, phase: string | null) {
  return viewState === 'RESULT' && (hasPollResult || phase === 'RESULT');
}

export function shouldUseCinemaResultPreview(phase: string | null, hasPollResult: boolean) {
  return !hasPollResult && phase === 'RESULT';
}

export function shouldPlayCinemaMedia(
  mediaKind: string | null,
  mediaState: string,
  viewState: CinemaScreenViewState,
  pauseWhenHidden = CINEMA_PAUSE_HIDDEN_MEDIA,
) {
  return mediaKind !== null && mediaState === 'PLAYING'
    && (!pauseWhenHidden || viewState === 'PLAYING' || viewState === 'POLLC');
}
