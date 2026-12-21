import { describe, expect, it } from 'vitest';
import { shouldPlayCinemaBackgroundVideo } from './cinemaBackground';

describe('Cinema waiting background video', () => {
  it('plays on an idle poll when the primary video is not loading or playing, including pause', () => {
    for (const mediaState of ['EMPTY', 'READY', 'ENDED', 'ERROR'] as const) {
      expect(shouldPlayCinemaBackgroundVideo(mediaState, 'IDLE')).toBe(true);
    }
    expect(shouldPlayCinemaBackgroundVideo('PAUSED', 'IDLE')).toBe(true);
  });

  it('does not overlap the primary video or a full active/result poll', () => {
    for (const mediaState of ['LOADING', 'PLAYING'] as const) {
      expect(shouldPlayCinemaBackgroundVideo(mediaState, 'IDLE')).toBe(false);
    }
    expect(shouldPlayCinemaBackgroundVideo('READY', 'OPEN')).toBe(false);
    expect(shouldPlayCinemaBackgroundVideo('READY', 'RESULT')).toBe(false);
  });

  it('plays a waiting background under a compact poll but never over a loading or playing video', () => {
    expect(shouldPlayCinemaBackgroundVideo('PAUSED', 'OPEN', true)).toBe(true);
    expect(shouldPlayCinemaBackgroundVideo('READY', 'RESULT', true)).toBe(true);
    expect(shouldPlayCinemaBackgroundVideo('LOADING', 'OPEN', true)).toBe(false);
    expect(shouldPlayCinemaBackgroundVideo('PLAYING', 'OPEN', true)).toBe(false);
  });
});
