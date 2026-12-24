import { describe, expect, it } from 'vitest';
import { cinemaPlaybackPosition, cinemaWaitingMusicEligible, isNewCinemaAudioCommand, nextCinemaTrackIndex, previousCinemaTrackIndex } from './cinemaAudioMachine';

describe('Cinema waiting music state machine', () => {
  it('plays whenever no main video is running, including during a poll', () => {
    const idle = { appMode: 'CINEMA' as const, mediaState: 'READY', lighting: 'WAITING' };
    expect(cinemaWaitingMusicEligible(idle)).toBe(true);
    expect(cinemaWaitingMusicEligible({ ...idle, mediaState: 'PLAYING' })).toBe(false);
    expect(cinemaWaitingMusicEligible({ ...idle, mediaState: 'PAUSED' })).toBe(false);
    expect(cinemaWaitingMusicEligible({ ...idle, mediaState: 'ENDED' })).toBe(true);
    expect(cinemaWaitingMusicEligible({ ...idle, mediaState: 'ENDED', lighting: 'RESULT' })).toBe(true);
    expect(cinemaWaitingMusicEligible({ ...idle, lighting: 'PLAYING' })).toBe(false);
    expect(cinemaWaitingMusicEligible({ ...idle, appMode: 'QUIZ' })).toBe(false);
  });

  it('rotates, repeats one, and wraps previous/next on the two-track list', () => {
    expect(nextCinemaTrackIndex(0, 'ROTATE')).toBe(1);
    expect(nextCinemaTrackIndex(1, 'ROTATE')).toBe(0);
    expect(nextCinemaTrackIndex(1, 'REPEAT_ONE')).toBe(1);
    expect(previousCinemaTrackIndex(0)).toBe(1);
    expect(previousCinemaTrackIndex(1)).toBe(0);
    expect(nextCinemaTrackIndex(0, 'ROTATE', 1)).toBe(0);
  });

  it('accepts only strictly increasing server command sequences', () => {
    expect(isNewCinemaAudioCommand(5, 4)).toBe(true);
    expect(isNewCinemaAudioCommand(5, 5)).toBe(false);
    expect(isNewCinemaAudioCommand(4, 5)).toBe(false);
  });

  it('keeps a live position on resume and clamps to duration', () => {
    expect(cinemaPlaybackPosition({ state: 'PLAYING', trackId: 'cinema-waiting-1', positionMs: 1200, durationMs: 5000, updatedAtMs: 1000 }, 2500)).toBe(2700);
    expect(cinemaPlaybackPosition({ state: 'PAUSED', trackId: 'cinema-waiting-1', positionMs: 4900, durationMs: 5000, updatedAtMs: 1000 }, 2500)).toBe(4900);
    expect(cinemaPlaybackPosition({ state: 'PLAYING', trackId: 'cinema-waiting-1', positionMs: 4900, durationMs: 5000, updatedAtMs: 1000 }, 2500)).toBe(5000);
  });
});
