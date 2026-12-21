import type { CinemaMediaState } from '@quiz/contracts';

export function shouldPlayCinemaBackgroundVideo(mediaState: CinemaMediaState, pollState: string, compactPoll = false) {
  const primaryVideoActive = mediaState === 'LOADING' || mediaState === 'PLAYING';
  const pollAllowsWaitingScreen = pollState === 'IDLE' || compactPoll;
  return pollAllowsWaitingScreen && !primaryVideoActive;
}
