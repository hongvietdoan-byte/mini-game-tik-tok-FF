import { describe, expect, it } from 'vitest';
import { cinemaMediaPositionAt, formatCinemaPlaybackTime } from './cinemaPlayback';

const playing = { state: 'PLAYING', positionMs: 5_000, durationMs: 20_000, startsAtServerMs: 10_000 } as const;

describe('Cinema dashboard playback clock', () => {
  it('advances PLAYING position from the server start time', () => {
    expect(cinemaMediaPositionAt(playing, 13_250)).toBe(8_250);
  });

  it('clamps the position at duration', () => {
    expect(cinemaMediaPositionAt(playing, 40_000)).toBe(20_000);
  });

  it('does not advance a paused position', () => {
    expect(cinemaMediaPositionAt({ ...playing, state: 'PAUSED' }, 19_000)).toBe(5_000);
  });

  it('keeps the base position while a scheduled start is still in the future', () => {
    expect(cinemaMediaPositionAt({ ...playing, startsAtServerMs: 15_000 }, 14_999)).toBe(5_000);
  });

  it('continues the server clock when duration is unknown or zero', () => {
    expect(cinemaMediaPositionAt({ ...playing, positionMs: 1_500, durationMs: null }, 13_250)).toBe(4_750);
    expect(cinemaMediaPositionAt({ ...playing, positionMs: 1_500, durationMs: 0 }, 13_250)).toBe(4_750);
  });

  it('falls back to the saved base position when PLAYING has no server start time', () => {
    expect(cinemaMediaPositionAt({ ...playing, positionMs: 7_000, startsAtServerMs: null }, 19_000)).toBe(7_000);
  });

  it('formats playback time as minutes and two-digit seconds', () => {
    expect(formatCinemaPlaybackTime(65_999)).toBe('1:05');
    expect(formatCinemaPlaybackTime(278_000)).toBe('4:38');
    expect(formatCinemaPlaybackTime(null)).toBe('--:--');
  });
});
