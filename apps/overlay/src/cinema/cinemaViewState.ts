export type CinemaScreenViewState = 'IDLE' | 'PLAYING' | 'POLL' | 'POLLC' | 'RESULT';

const PREVIEW_PHASES = new Set<CinemaScreenViewState>(['PLAYING', 'POLL', 'POLLC', 'RESULT', 'IDLE']);
export const CINEMA_VIDEO_POLL_RESULT_DURATION_MS = 8_000;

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

export function shouldPlayCinemaMedia(mediaKind: string | null, mediaState: string, viewState: CinemaScreenViewState) {
  return mediaKind !== null && mediaState === 'PLAYING' && (viewState === 'PLAYING' || viewState === 'POLLC');
}
