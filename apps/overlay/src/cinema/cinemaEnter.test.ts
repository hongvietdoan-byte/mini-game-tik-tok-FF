import { describe, expect, it } from 'vitest';
import { cinemaEnterDelays } from './cinemaEnter';

describe('Cinema enter delays', () => {
  const keys = Array.from({ length: 50 }, (_, index) => `player-${index}`);

  it('spreads a full house over at most 3.5 seconds without two people entering together', () => {
    const delays = [...cinemaEnterDelays(new Map(), keys).values()];
    expect(delays).toHaveLength(50);
    expect(new Set(delays).size).toBe(50);
    expect(Math.min(...delays)).toBe(0);
    expect(Math.max(...delays)).toBeLessThanOrEqual(3_500);
  });

  it('starts a single newcomer at once and leaves seated viewers unchanged', () => {
    const first = cinemaEnterDelays(new Map(), keys);
    const next = cinemaEnterDelays(first, [...keys, 'newcomer']);
    expect(next.get('newcomer')).toBe(0);
    for (const key of keys) expect(next.get(key)).toBe(first.get(key));
  });

  it('forgets people who left so they enter again later', () => {
    const first = cinemaEnterDelays(new Map(), ['a', 'b']);
    const without = cinemaEnterDelays(first, ['b']);
    expect(without.has('a')).toBe(false);
    expect(cinemaEnterDelays(without, ['a', 'b']).get('a')).toBe(0);
  });
});
