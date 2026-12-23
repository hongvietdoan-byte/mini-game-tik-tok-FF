import { describe, expect, it } from 'vitest';
import { cinemaHypeHintText, DEFAULT_CINEMA_HYPE, resolveCinemaHypeBarView, resolveCinemaHypeMotion, resolvePersonHype } from './cinemaHype';

describe('cinemaHypeHintText', () => {
  it.each([50, 100, 1_000])('uses the configured %i-like audience threshold in both playback hints', (threshold) => {
    expect(cinemaHypeHintText(threshold)).toEqual({
      command: 'Gõ "QUẨY"',
      threshold: `Đủ ${threshold} tim là có ghế`,
      promptOnly: `Thả tim để có ghế · Đủ ${threshold} tim là vào rạp`,
    });
  });

  it('falls back safely when the server threshold is invalid', () => {
    expect(cinemaHypeHintText(Number.NaN).threshold).toBe('Đủ 100 tim là có ghế');
    expect(cinemaHypeHintText(-4).threshold).toBe('Đủ 0 tim là có ghế');
  });
});

describe('resolveCinemaHypeBarView', () => {
  it('counts down the party even when the server energy has already risen', () => {
    const hype = { energy: 100, partyUntilMs: 10_000, restUntilMs: 70_000 };
    expect(resolveCinemaHypeBarView(hype, 0)).toMatchObject({ phase: 'PARTY', energy: 100, secondsRemaining: 10 });
    expect(resolveCinemaHypeBarView(hype, 5_100)).toMatchObject({ phase: 'PARTY', energy: 49, secondsRemaining: 5 });
    expect(resolveCinemaHypeBarView(hype, 9_999)).toMatchObject({ phase: 'PARTY', energy: 1, secondsRemaining: 1 });
  });

  it('mounts in rest, counts 60 through 1, and returns to normal at the exact boundary', () => {
    const hype = { energy: 100, partyUntilMs: 10_000, restUntilMs: 70_000 };
    expect(resolveCinemaHypeBarView(hype, 10_000)).toMatchObject({ phase: 'REST', energy: 0, secondsRemaining: 60 });
    expect(resolveCinemaHypeBarView(hype, 11_000)).toMatchObject({ phase: 'REST', energy: 1, secondsRemaining: 59 });
    expect(resolveCinemaHypeBarView(hype, 69_000)).toMatchObject({ phase: 'REST', energy: 98, secondsRemaining: 1 });
    expect(resolveCinemaHypeBarView(hype, 70_000)).toMatchObject({ phase: 'NORMAL', energy: 100, secondsRemaining: null });
  });

  it('uses the 10-second party plus 30-second rest window', () => {
    const hype = { energy: 100, partyUntilMs: 10_000, restUntilMs: 40_000 };
    expect(resolveCinemaHypeBarView(hype, 0)).toMatchObject({ phase: 'PARTY', secondsRemaining: 10 });
    expect(resolveCinemaHypeBarView(hype, 10_000)).toMatchObject({ phase: 'REST', secondsRemaining: 30 });
    expect(resolveCinemaHypeBarView(hype, 11_000)).toMatchObject({ phase: 'REST', secondsRemaining: 29 });
  });

  it('uses normal energy for a legacy payload with no rest timestamp', () => {
    expect(resolveCinemaHypeBarView({ energy: 45, partyUntilMs: null }, 1_000))
      .toEqual({ phase: 'NORMAL', energy: 45, secondsRemaining: null });
  });
});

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
    expect([...result.byPlayer].map(([playerId, actions]) => [playerId, actions.map((action) => action.kind)])).toEqual([['p1', ['QUAY']], ['p3', ['QUAY']]]);
    expect(result.key).toBe('party:p1:QUAY|p3:QUAY');
    expect(result.nextExpiryMs).toBe(1_500);
  });

  it('keeps QUAY and DEN together for the same player', () => {
    const result = resolveCinemaHypeMotion({ ...DEFAULT_CINEMA_HYPE, enabled: true, actions: [
      { playerId: 'p1', kind: 'QUAY', untilMs: 2_000 },
      { playerId: 'p1', kind: 'DEN', untilMs: 3_000 },
    ] }, 1_000);
    expect(result.byPlayer.get('p1')?.map((action) => action.kind).sort()).toEqual(['DEN', 'QUAY']);
    expect(result.key).toBe('idle:p1:DEN+QUAY');
    expect(result.nextExpiryMs).toBe(2_000);
  });

  it('stops all motion at the server expiry time and tolerates older missing state', () => {
    expect(resolveCinemaHypeMotion(undefined, 2_000)).toMatchObject({ partyActive: false, key: 'off' });
    expect(resolveCinemaHypeMotion({ enabled: true, energy: 0, partyUntilMs: 2_000, actions: [] }, 2_000))
      .toMatchObject({ partyActive: false, key: 'idle:' });
    expect(resolveCinemaHypeMotion({ enabled: true, energy: 0, partyUntilMs: null,
      actions: [{ playerId: 'p1', kind: 'QUAY', untilMs: 2_000 }] }, 2_000)).toMatchObject({ byPlayer: new Map(), nextExpiryMs: null });
  });
});

describe('resolvePersonHype', () => {
  const cases = [
    { name: 'none', actions: [] },
    { name: 'QUAY', actions: [{ playerId: 'p1', kind: 'QUAY' as const, untilMs: 2_000 }] },
    { name: 'DEN', actions: [{ playerId: 'p1', kind: 'DEN' as const, untilMs: 2_000 }] },
    { name: 'QUAY and DEN', actions: [
      { playerId: 'p1', kind: 'QUAY' as const, untilMs: 2_000 },
      { playerId: 'p1', kind: 'DEN' as const, untilMs: 2_000 },
    ] },
  ] as const;

  it.each(cases.flatMap((actionCase) => [false, true].flatMap((party) => [0, 1].map((column) => ({
    name: `${actionCase.name} / ${party ? 'party' : 'normal'} / ${column % 2 ? 'odd' : 'even'}`,
    actions: actionCase.actions,
    party,
    column,
  })))))('$name', ({ actions, party, column }) => {
    const actionKinds = new Set(actions.map((action) => action.kind));
    const expectedDance = actionKinds.has('QUAY') || (party && column % 2 === 0);
    const expectedLight = actionKinds.has('DEN') || party;
    expect(resolvePersonHype(actions, party, { row: 1, column }, 1_000)).toEqual({ dance: expectedDance, light: expectedLight });
  });

  it('ignores expired actions and does not infer an individual light from QUAY', () => {
    expect(resolvePersonHype([
      { playerId: 'p1', kind: 'DEN', untilMs: 1_000 },
      { playerId: 'p1', kind: 'QUAY', untilMs: 2_000 },
    ], false, { row: 2, column: 1 }, 1_000)).toEqual({ dance: true, light: false });
  });
});
