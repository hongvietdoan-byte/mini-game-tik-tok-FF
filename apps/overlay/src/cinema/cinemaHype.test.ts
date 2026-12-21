import { describe, expect, it } from 'vitest';
import { DEFAULT_CINEMA_HYPE, resolveCinemaHypeMotion } from './cinemaHype';

describe('resolveCinemaHypeMotion', () => {
  it('does not expose motion while the feature is disabled', () => {
    expect(resolveCinemaHypeMotion({ ...DEFAULT_CINEMA_HYPE, actions: [{ playerId: 'p1', kind: 'QUAY', untilMs: 2_000 }] }, 1_000))
      .toMatchObject({ partyActive: false, key: 'off' });
  });

  it('keeps only unexpired, valid actions and reports the live party window', () => {
    const result = resolveCinemaHypeMotion({
      enabled: true,
      energy: 100,
      partyUntilMs: 1_500,
      actions: [
        { playerId: 'p1', kind: 'QUAY', untilMs: 2_000 },
        { playerId: 'p2', kind: 'DEN', untilMs: 999 },
        { playerId: 'p3', kind: 'QUAY', untilMs: 2_000 },
      ],
    }, 1_000);

    expect(result.partyActive).toBe(true);
    expect([...result.byPlayer]).toEqual([['p1', 'QUAY'], ['p3', 'QUAY']]);
    expect(result.key).toBe('party:p1:QUAY|p3:QUAY');
    expect(result.nextExpiryMs).toBe(1_500);
  });

  it('stops all motion at the server expiry time and tolerates older missing state', () => {
    expect(resolveCinemaHypeMotion(undefined, 2_000)).toMatchObject({ partyActive: false, key: 'off' });
    expect(resolveCinemaHypeMotion({ enabled: true, energy: 0, partyUntilMs: 2_000, actions: [] }, 2_000))
      .toMatchObject({ partyActive: false, key: 'idle:' });
    expect(resolveCinemaHypeMotion({ enabled: true, energy: 0, partyUntilMs: null,
      actions: [{ playerId: 'p1', kind: 'QUAY', untilMs: 2_000 }] }, 2_000)).toMatchObject({ byPlayer: new Map(), nextExpiryMs: null });
  });
});
