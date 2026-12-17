import { describe, expect, it } from 'vitest';
import { shouldPlayCinemaBackgroundVideo } from './cinemaBackground';

describe('Cinema waiting background video', () => {
  it('plays on an idle poll when the primary video is not loading, playing, or paused', () => {
    for (const mediaState of ['EMPTY', 'READY', 'ENDED', 'ERROR'] as const) {
      expect(shouldPlayCinemaBackgroundVideo(mediaState, 'IDLE')).toBe(true);
    }
  });

  it('does not overlap the primary video or an active/result poll', () => {
    for (const mediaState of ['LOADING', 'PLAYING', 'PAUSED'] as const) {
      expect(shouldPlayCinemaBackgroundVideo(mediaState, 'IDLE')).toBe(false);
    }
    expect(shouldPlayCinemaBackgroundVideo('READY', 'OPEN')).toBe(false);
    expect(shouldPlayCinemaBackgroundVideo('READY', 'RESULT')).toBe(false);
  });
});
