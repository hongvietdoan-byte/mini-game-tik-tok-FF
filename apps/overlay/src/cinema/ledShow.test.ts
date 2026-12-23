import { describe, expect, it } from 'vitest';
import { DEFAULT_CINEMA_HYPE_LED } from '@quiz/contracts';
import {
  CINEMA_LED_COLORS, cinemaLedMusicFrameDelayMs, cinemaLedMusicSectionAt, cinemaLedMusicSectionFactor, cinemaLedMusicTimeline,
  cinemaLedSettingsForPlayback, cinemaLedTapPeriodMs, ledFrame, ledStickFrame, nextCinemaLedBoundary,
  type CinemaLedFrame,
} from './ledShow';

function legacyLedFrame(serverNowMs: number): CinemaLedFrame {
  const now = Number.isFinite(serverNowMs) ? Math.max(0, serverNowMs) : 0;
  const beat = Math.floor(now / 600);
  const modeCycle = Math.floor(beat / (8 * 3));
  const modeBeat = beat % 8;
  const mode: CinemaLedFrame['mode'] = (['same', 'alt', 'wave'] as const)[Math.floor(beat / 8) % 3]!;

  if (mode === 'same') {
    const color = CINEMA_LED_COLORS[(modeCycle + Math.floor(modeBeat / 2)) % CINEMA_LED_COLORS.length]!;
    return { mode, colorA: color, colorB: color };
  }
  if (mode === 'alt') {
    const pairIndex = (modeCycle + Math.floor(modeBeat / 4)) % CINEMA_LED_COLORS.length;
    const first = CINEMA_LED_COLORS[pairIndex]!;
    const second = CINEMA_LED_COLORS[(pairIndex + 1) % CINEMA_LED_COLORS.length]!;
    return modeBeat % 2 === 0 ? { mode, colorA: first, colorB: second } : { mode, colorA: second, colorB: first };
  }
  const color = CINEMA_LED_COLORS[(modeCycle + Math.floor(modeBeat / 2)) % CINEMA_LED_COLORS.length]!;
  return { mode, colorA: color, colorB: color };
}

describe('ledFrame', () => {
  it('keeps the legacy AUTO/AUTO/NORMAL output exactly at 10,000 server times', () => {
    const samples = Array.from({ length: 10_000 }, (_, index) => index * 431.75);
    expect(samples.map((now) => ledFrame(now, DEFAULT_CINEMA_HYPE_LED))).toEqual(samples.map(legacyLedFrame));
  });

  it('runs same, alt, and wave for eight 600ms beats each', () => {
    expect(ledFrame(0)).toMatchObject({ mode: 'same', colorA: CINEMA_LED_COLORS[0], colorB: CINEMA_LED_COLORS[0] });
    expect(ledFrame(1_200)).toMatchObject({ mode: 'same', colorA: CINEMA_LED_COLORS[1], colorB: CINEMA_LED_COLORS[1] });
    expect(ledFrame(4_799).mode).toBe('same');
    expect(ledFrame(4_800)).toMatchObject({ mode: 'alt', colorA: CINEMA_LED_COLORS[0], colorB: CINEMA_LED_COLORS[1] });
    expect(ledFrame(5_400)).toMatchObject({ mode: 'alt', colorA: CINEMA_LED_COLORS[1], colorB: CINEMA_LED_COLORS[0] });
    expect(ledFrame(7_200)).toMatchObject({ mode: 'alt', colorA: CINEMA_LED_COLORS[1], colorB: CINEMA_LED_COLORS[2] });
    expect(ledFrame(9_600)).toMatchObject({ mode: 'wave', colorA: CINEMA_LED_COLORS[0], colorB: CINEMA_LED_COLORS[0] });
    expect(ledFrame(10_800)).toMatchObject({ mode: 'wave', colorA: CINEMA_LED_COLORS[1], colorB: CINEMA_LED_COLORS[1] });
    expect(ledFrame(14_400)).toMatchObject({ mode: 'same', colorA: CINEMA_LED_COLORS[1], colorB: CINEMA_LED_COLORS[1] });
  });

  it('chooses the next beat boundary without accumulating timer drift', () => {
    expect(nextCinemaLedBoundary(0)).toBe(600);
    expect(nextCinemaLedBoundary(599)).toBe(600);
    expect(nextCinemaLedBoundary(600)).toBe(1_200);
    expect(nextCinemaLedBoundary(Number.NaN)).toBe(600);
  });

  it('supports single color, steady dual colors, and brightness settings', () => {
    const single = { ...DEFAULT_CINEMA_HYPE_LED, colorMode: 'SINGLE' as const, colorA: '#123456', pattern: 'STEADY' as const, brightnessPercent: 63 };
    expect(ledFrame(123_456, single)).toEqual({ mode: 'same', colorA: '#123456', colorB: '#123456' });
    expect(ledStickFrame(123_456, single, 'player-1').brightnessPercent).toBe(63);

    const dual = { ...DEFAULT_CINEMA_HYPE_LED, colorMode: 'DUAL' as const, colorA: '#123456', colorB: '#abcdef', pattern: 'STEADY' as const };
    const groupA = ledStickFrame(0, dual, 'find-a');
    let idB = 'find-b';
    while (ledStickFrame(0, dual, idB).group === groupA.group) idB += 'b';
    const groupB = ledStickFrame(0, dual, idB);
    expect(new Set([groupA.color, groupB.color])).toEqual(new Set(['#123456', '#abcdef']));
    expect(groupA.brightnessPercent).toBe(100);
    expect(groupB.brightnessPercent).toBe(100);
  });

  it('uses stable per-person colors and predictable blink, twinkle, and wave phases', () => {
    const perPerson = { ...DEFAULT_CINEMA_HYPE_LED, colorMode: 'PER_PERSON' as const };
    expect(ledStickFrame(0, perPerson, 'stable-user').color).toBe(ledStickFrame(40_000, perPerson, 'stable-user').color);

    const blink = { ...DEFAULT_CINEMA_HYPE_LED, pattern: 'BLINK' as const };
    expect(ledStickFrame(0, blink, 'user').brightnessPercent).toBe(100);
    expect(ledStickFrame(600, blink, 'user').brightnessPercent).toBe(55);

    const twinkle = { ...DEFAULT_CINEMA_HYPE_LED, pattern: 'TWINKLE' as const };
    const even = ledStickFrame(0, twinkle, 'user-a');
    const odd = ledStickFrame(600, twinkle, 'user-a');
    expect([even.brightnessPercent, odd.brightnessPercent].sort((left, right) => left - right)).toEqual([55, 100]);

    const wave = { ...DEFAULT_CINEMA_HYPE_LED, pattern: 'WAVE' as const, speed: 'FAST' as const };
    expect(ledStickFrame(0, wave, 'user', 0).brightnessPercent).toBe(100);
    expect(ledStickFrame(0, wave, 'user', 1).brightnessPercent).toBe(55);
    expect(ledStickFrame(400, wave, 'user', 1).brightnessPercent).toBe(100);
  });

  it('uses the speed and tapped server-time anchor for beat boundaries', () => {
    const slow = { ...DEFAULT_CINEMA_HYPE_LED, speed: 'SLOW' as const };
    const fast = { ...DEFAULT_CINEMA_HYPE_LED, speed: 'FAST' as const };
    const tap = { ...DEFAULT_CINEMA_HYPE_LED, speed: 'TAP' as const, tap: { periodMs: 400, anchorServerMs: 1_000 } };
    expect(nextCinemaLedBoundary(899, slow)).toBe(900);
    expect(nextCinemaLedBoundary(399, fast)).toBe(400);
    expect(nextCinemaLedBoundary(1_200, tap)).toBe(1_400);
    expect(nextCinemaLedBoundary(1_400, tap)).toBe(1_800);
  });

  it('keeps MUSIC identical to NORMAL until ready, playing video beat data is active', () => {
    const normal = { ...DEFAULT_CINEMA_HYPE_LED, speed: 'NORMAL' as const };
    const music = { ...normal, speed: 'MUSIC' as const };
    const fallback = cinemaLedSettingsForPlayback(music, false);

    expect(fallback).toEqual(normal);
    expect(Array.from({ length: 20 }, (_, index) => ledFrame(index * 397, fallback)))
      .toEqual(Array.from({ length: 20 }, (_, index) => ledFrame(index * 397, normal)));
    expect(cinemaLedSettingsForPlayback(music, true)).toEqual(music);
  });

  it('maps the actual media position to beat phase, pause/seek/re-entry and loop positions without wall-clock drift', () => {
    const beatsMs = [0, 500, 1_000, 1_500, 2_000];
    expect(cinemaLedMusicTimeline(0, 120, beatsMs)).toEqual({ virtualNowMs: 0, pulseIndex: 0, nextBeatPositionMs: 500 });
    expect(cinemaLedMusicTimeline(250, 120, beatsMs)).toEqual({ virtualNowMs: 300, pulseIndex: 0, nextBeatPositionMs: 500 });
    expect(cinemaLedMusicTimeline(1_250, 120, beatsMs)).toEqual({ virtualNowMs: 1_500, pulseIndex: 2, nextBeatPositionMs: 1_500 });
    expect(cinemaLedMusicTimeline(-5, 120, beatsMs)).toMatchObject({ virtualNowMs: 0, pulseIndex: -1, nextBeatPositionMs: 0 });
    expect(cinemaLedMusicTimeline(0, 120, [])).toBeNull();
  });

  it('drops every other beat above 120 BPM and keeps MID/HIGH section brightness visible', () => {
    const beatsMs = [0, 400, 800, 1_200, 1_600, 2_000];
    expect(cinemaLedMusicTimeline(399, 150, beatsMs)?.pulseIndex).toBe(0);
    expect(cinemaLedMusicTimeline(400, 150, beatsMs)?.pulseIndex).toBe(0);
    expect(cinemaLedMusicTimeline(800, 150, beatsMs)?.pulseIndex).toBe(1);
    expect(cinemaLedMusicTimeline(1_200, 150, beatsMs)?.pulseIndex).toBe(1);
    const sections = [
      { startMs: 0, endMs: 1_000, level: 'MID' as const },
      { startMs: 1_000, endMs: 2_000, level: 'HIGH' as const },
    ];
    expect(cinemaLedMusicSectionAt(999, sections)).toBe('MID');
    expect(cinemaLedMusicSectionAt(1_000, sections)).toBe('HIGH');
    expect(cinemaLedMusicSectionAt(2_000, sections)).toBeNull();
    expect(cinemaLedMusicSectionFactor('MID')).toBe(0.8);
    expect(cinemaLedMusicSectionFactor('HIGH')).toBe(1);
    expect(cinemaLedMusicSectionFactor(null)).toBe(0.65);
  });

  it('schedules music boundaries on the next 30fps frame instead of a 1ms currentTime retry', () => {
    expect(cinemaLedMusicFrameDelayMs(1)).toBeCloseTo(1_000 / 30 + 1, 5);
    expect(cinemaLedMusicFrameDelayMs(34)).toBeCloseTo((2 * 1_000 / 30) + 1, 5);
    expect(cinemaLedMusicFrameDelayMs(34, 2)).toBeCloseTo((2 * 1_000 / 30 / 2) + 1, 5);
    expect(cinemaLedMusicFrameDelayMs(Number.NaN)).toBe(34);
  });

  it('needs four taps, drops intervals over 25% from the median, and doubles sub-400ms beats', () => {
    expect(cinemaLedTapPeriodMs([1_000, 1_500, 2_000])).toBeNull();
    expect(cinemaLedTapPeriodMs([1_000, 1_500, 2_000, 3_500])).toBe(500);
    expect(cinemaLedTapPeriodMs([1_000, 1_300, 1_600, 1_900])).toBe(600);
    expect(cinemaLedTapPeriodMs([1_000, 1_300, 1_600, 2_500])).toBe(600);
  });
});
