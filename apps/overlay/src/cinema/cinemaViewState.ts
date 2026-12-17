export type CinemaScreenViewState = 'IDLE' | 'PLAYING' | 'POLL' | 'POLLC' | 'RESULT';

const PREVIEW_PHASES = new Set<CinemaScreenViewState>(['PLAYING', 'POLL', 'POLLC', 'RESULT', 'IDLE']);

export function resolveCinemaViewState(input: {
  phase: string | null;
  pollState: string;
  pollDisplay: string;
  lighting: string;
}): CinemaScreenViewState {
  if (input.phase && PREVIEW_PHASES.has(input.phase as CinemaScreenViewState)) return input.phase as CinemaScreenViewState;
  if (input.pollState === 'RESULT') return 'RESULT';
  if (input.pollState === 'OPEN') return input.pollDisplay === 'COMPACT' ? 'POLLC' : 'POLL';
  return input.lighting === 'PLAYING' ? 'PLAYING' : 'IDLE';
}

export function shouldRenderCinemaResult(viewState: CinemaScreenViewState, hasPollResult: boolean, phase: string | null) {
  return viewState === 'RESULT' && (hasPollResult || phase === 'RESULT');
}

export function shouldUseCinemaResultPreview(phase: string | null, hasPollResult: boolean) {
  return !hasPollResult && phase === 'RESULT';
}
