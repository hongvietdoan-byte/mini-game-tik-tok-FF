import { describe, expect, it } from 'vitest';
import { CINEMA_LED_COLORS, ledFrame, nextCinemaLedBoundary } from './ledShow';

describe('ledFrame', () => {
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
});
