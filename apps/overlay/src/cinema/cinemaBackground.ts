import type { CinemaMediaState } from '@quiz/contracts';

export function shouldPlayCinemaBackgroundVideo(mediaState: CinemaMediaState, pollState: string) {
  const primaryVideoActive = mediaState === 'LOADING' || mediaState === 'PLAYING' || mediaState === 'PAUSED';
  return pollState === 'IDLE' && !primaryVideoActive;
}
