import { describe, expect, it } from 'vitest';
import { CinemaHypeStateSchema } from '@quiz/contracts';
import {
  CINEMA_HYPE_RULES,
  EMPTY_CINEMA_HYPE_STATE,
  cinemaHypeCommentKind,
  emptyCinemaHypeMemory,
  ingestCinemaHypeComment,
  setCinemaHypeEnabled,
  startCinemaHypeParty,
  tickCinemaHype,
} from './hype';

describe('Cinema Hype', () => {
  it('normalizes one-to-six allowed words and rejects unrelated words or long comments', () => {
    for (const accepted of [
      'quẩy', 'QUẨY!!!', 'quay', 'quẩyyyy', 'quẩy quẩy quẩy', 'quẩy 🔥🔥', 'đèn 💡', 'đèn quẩy',
      'quẩy [fire]', 'quẩy[laughwithtears][fire]',
      'quẫy', 'Quẩy', 'QUẨY', ' ĐÈN ', 'quẩy'.normalize('NFD'), 'đèn'.normalize('NFD'),
      `${'quẩy '.repeat(5)}quẩy`, `${'quẩy'.padEnd(60, '!')}`,
    ]) expect(cinemaHypeCommentKind(accepted), accepted).not.toBeNull();
    expect(cinemaHypeCommentKind('đèn')).toBe('DEN');
    expect(cinemaHypeCommentKind('quẩy đèn')).toBe('QUAY');
    for (const rejected of [
      'quầy', 'quây', 'đen', 'đến', 'den', 'mới đến', 'quay phim', 'đi quẩy', '1 quẩy',
      '[quẩy]', '[fire]',
      '🔥🔥', '', '   ', 'quẩy quẩy quẩy quẩy quẩy quẩy quẩy', 'quẩy'.padEnd(61, '!'), null, 42,
    ]) expect(cinemaHypeCommentKind(rejected), String(rejected)).toBeNull();
    expect(cinemaHypeCommentKind(`quẩy${'[fire]'.repeat(19)}`)).toBe('QUAY');
    expect(cinemaHypeCommentKind(`quẩy${'[fire]'.repeat(20)}`)).toBeNull();
    expect(cinemaHypeCommentKind(`quẩy [fire]${'quẩy '.repeat(11)}quẩy`)).toBeNull();
    expect(cinemaHypeCommentKind(`${'x'.repeat(121)}[fire]`)).toBeNull();
  });

  it('classifies every exact keyword in a 5,000-comment correctness burst', () => {
    const counts = { QUAY: 0, DEN: 0, rejected: 0 };
    for (let index = 0; index < 5_000; index += 1) {
      const text = index % 2 === 0 ? 'Quẩy' : 'ĐÈN';
      const kind = cinemaHypeCommentKind(text);
      if (kind) counts[kind] += 1;
      else counts.rejected += 1;
    }
    expect(counts).toEqual({ QUAY: 2_500, DEN: 2_500, rejected: 0 });
  });

  it('starts both actions together, keeps their expiry in sync, and shares the five-second cooldown', () => {
    expect(CINEMA_HYPE_RULES.actionDurationMs).toBe(10_000);
    expect(CINEMA_HYPE_RULES.commentCooldownMs).toBe(5_000);
    const memory = emptyCinemaHypeMemory();
    let state = setCinemaHypeEnabled(EMPTY_CINEMA_HYPE_STATE, memory, true);
    state = ingestCinemaHypeComment(state, memory, { playerId: 'seat-1', text: 'quẩy', eventId: 'first' }, new Set(['seat-1']), 80, 1_000);
    expect(state.actions).toEqual([
      { playerId: 'seat-1', kind: 'QUAY', untilMs: 11_000 },
      { playerId: 'seat-1', kind: 'DEN', untilMs: 11_000 },
    ]);
    state = ingestCinemaHypeComment(state, memory, { playerId: 'seat-1', text: 'đèn', eventId: 'other-kind' }, new Set(['seat-1']), 80, 2_000);
    expect(state.actions).toEqual([
      { playerId: 'seat-1', kind: 'QUAY', untilMs: 11_000 },
      { playerId: 'seat-1', kind: 'DEN', untilMs: 11_000 },
    ]);
    const duringCooldown = ingestCinemaHypeComment(state, memory, { playerId: 'seat-1', text: 'quẩy', eventId: 'quay-cooldown' }, new Set(['seat-1']), 80, 5_999);
    expect(duringCooldown.actions).toEqual(state.actions);
    state = ingestCinemaHypeComment(state, memory, { playerId: 'seat-1', text: 'quẩy', eventId: 'quay-accepted' }, new Set(['seat-1']), 80, 6_000);
    expect(state.actions).toEqual([
      { playerId: 'seat-1', kind: 'QUAY', untilMs: 16_000 },
      { playerId: 'seat-1', kind: 'DEN', untilMs: 16_000 },
    ]);
    expect(tickCinemaHype(state, memory, 80, 16_000).actions).toEqual([]);
    expect(memory.recentPeople.size).toBe(1);
    expect(state.energy).toBe(20);
  });

  it('stays off until enabled, counts people once, and shares the five-second cooldown', () => {
    const memory = emptyCinemaHypeMemory();
    let state = EMPTY_CINEMA_HYPE_STATE;
    state = ingestCinemaHypeComment(state, memory, { playerId: 'mock-viewer-1', text: 'quẩy', eventId: 'e0' }, new Set(['mock-viewer-1']), 80, 0);
    expect(state).toBe(EMPTY_CINEMA_HYPE_STATE);

    state = setCinemaHypeEnabled(state, memory, true);
    for (let index = 0; index < 100; index += 1) {
      state = ingestCinemaHypeComment(state, memory, {
        playerId: 'mock-viewer-1', text: 'quẩy', eventId: `e${index}`,
      }, new Set(['mock-viewer-1']), 80, index * CINEMA_HYPE_RULES.commentCooldownMs);
    }
    expect(state.energy).toBe(20);
    expect(state.partyUntilMs).toBeNull();
    const duplicate = ingestCinemaHypeComment(state, memory, {
      playerId: 'mock-viewer-2', text: 'quẩy', eventId: 'e99',
    }, new Set(), 80, 500_000);
    expect(duplicate.energy).toBe(20);
  });

  it('lets unseated people fill the bar and starts a ten-second party with a thirty-second rest', () => {
    const memory = emptyCinemaHypeMemory();
    let state = setCinemaHypeEnabled(EMPTY_CINEMA_HYPE_STATE, memory, true);
    for (let index = 0; index < 5; index += 1) {
      state = ingestCinemaHypeComment(state, memory, {
        playerId: `unseated-${index}`, text: 'đèn', eventId: `first-${index}`,
      }, new Set(), 80, 1_000 + index);
    }
    expect(state).toMatchObject({ energy: 0, partyUntilMs: 11_004, restUntilMs: 41_004, actions: [] });
    expect(memory.partyCooldownUntilMs).toBe(41_004);

    for (let index = 0; index < 8; index += 1) {
      state = ingestCinemaHypeComment(state, memory, {
        playerId: `rest-${index}`, text: 'quẩy', eventId: `rest-${index}`,
      }, new Set(), 80, 40_999);
    }
    expect(state.energy).toBe(100);
    expect(state).toMatchObject({ partyUntilMs: 11_004, restUntilMs: 41_004 });
    state = tickCinemaHype(state, memory, 80, 41_004);
    expect(state).toMatchObject({ partyUntilMs: 51_004, restUntilMs: 81_004 });
    expect(state.energy).toBe(0);
  });

  it('caps at 24 people/48 actions and replaces every action from the least-recent person', () => {
    const memory = emptyCinemaHypeMemory();
    let state = setCinemaHypeEnabled(EMPTY_CINEMA_HYPE_STATE, memory, true);
    for (let index = 0; index < 25; index += 1) {
      state = ingestCinemaHypeComment(state, memory, {
        playerId: `seat-${index}`, text: 'quẩy', eventId: `seat-quay-${index}`,
      }, new Set(Array.from({ length: 25 }, (_, seat) => `seat-${seat}`)), 1_000, index * 2);
      state = ingestCinemaHypeComment(state, memory, {
        playerId: `seat-${index}`, text: 'đèn', eventId: `seat-den-${index}`,
      }, new Set(Array.from({ length: 25 }, (_, seat) => `seat-${seat}`)), 1_000, index * 2 + 1);
    }
    expect(state.actions).toHaveLength(48);
    expect(state.actions.some((action) => action.playerId === 'seat-0')).toBe(false);
    expect(state.actions.some((action) => action.playerId === 'seat-24')).toBe(true);
    expect(new Set(state.actions.map((action) => action.playerId)).size).toBe(24);
    expect(CinemaHypeStateSchema.safeParse(state).success).toBe(true);
    expect(CINEMA_HYPE_RULES.maxActions).toBe(48);
    expect(CinemaHypeStateSchema.safeParse({ ...state, actions: [...state.actions, { playerId: 'seat-extra', kind: 'QUAY', untilMs: 10_000 }] }).success).toBe(false);
    for (const playerId of new Set(state.actions.map((action) => action.playerId))) {
      const own = state.actions.filter((action) => action.playerId === playerId);
      expect(own.map((action) => action.kind).sort()).toEqual(['DEN', 'QUAY']);
      expect(new Set(own.map((action) => action.untilMs)).size).toBe(1);
    }
  });

  it('clears state and cooldown when the operator turns Hype off', () => {
    const memory = emptyCinemaHypeMemory();
    let state = setCinemaHypeEnabled(EMPTY_CINEMA_HYPE_STATE, memory, true);
    state = ingestCinemaHypeComment(state, memory, { playerId: 'seat-1', text: 'đèn' }, new Set(['seat-1']), 80, 100);
    state = setCinemaHypeEnabled(state, memory, false);
    expect(state).toEqual(EMPTY_CINEMA_HYPE_STATE);
    expect(memory.recentPeople.size).toBe(0);
    expect(memory.lastActionAtMs.size).toBe(0);
    state = setCinemaHypeEnabled(state, memory, true);
    expect(state).toMatchObject({ restUntilMs: null, partyUntilMs: null });
  });

  it('starts a manual party during rest and clears queued energy and remembered people', () => {
    const memory = emptyCinemaHypeMemory();
    memory.recentPeople.set('viewer-1', 18_000);
    memory.recentPeople.set('viewer-2', 19_000);
    memory.partyQueued = true;
    memory.partyCooldownUntilMs = 60_000;
    const current = {
      enabled: true,
      energy: 100,
      partyUntilMs: null,
      restUntilMs: 50_000,
      actions: [{ playerId: 'seat-1', kind: 'QUAY' as const, untilMs: 24_000 }],
    };

    const next = startCinemaHypeParty(current, memory, 20_000);

    expect(next).toEqual({
      enabled: true, energy: 0, partyUntilMs: 30_000, restUntilMs: 60_000,
      actions: [{ playerId: 'seat-1', kind: 'QUAY', untilMs: 24_000 }],
    });
    expect(memory.recentPeople.size).toBe(0);
    expect(memory.partyQueued).toBe(false);
    expect(memory.partyCooldownUntilMs).toBe(60_000);
  });

  it('keeps the rest window until its exact end when energy fills during rest', () => {
    const memory = emptyCinemaHypeMemory();
    let state = setCinemaHypeEnabled(EMPTY_CINEMA_HYPE_STATE, memory, true);
    for (let index = 0; index < 5; index += 1) {
      state = ingestCinemaHypeComment(state, memory, { playerId: `party-${index}`, text: 'quẩy' }, new Set(), 80, 1_000 + index);
    }
    expect(state).toMatchObject({ partyUntilMs: 11_004, restUntilMs: 41_004 });
    state = tickCinemaHype(state, memory, 80, 11_004);
    expect(state).toMatchObject({ partyUntilMs: 11_004, restUntilMs: 41_004 });

    for (let index = 0; index < 5; index += 1) {
      state = ingestCinemaHypeComment(state, memory, { playerId: `rest-${index}`, text: 'đèn' }, new Set(), 80, 40_000 + index);
    }
    expect(state).toMatchObject({ energy: 100, partyUntilMs: 11_004, restUntilMs: 41_004 });
    state = tickCinemaHype(state, memory, 80, 41_003);
    expect(state).toMatchObject({ energy: 100, partyUntilMs: 11_004, restUntilMs: 41_004 });
    state = tickCinemaHype(state, memory, 80, 41_004);
    expect(state).toMatchObject({ energy: 0, partyUntilMs: 51_004, restUntilMs: 81_004 });
  });

  it('clears party and rest timestamps at the rest boundary when energy is below the threshold', () => {
    const memory = emptyCinemaHypeMemory();
    let state = setCinemaHypeEnabled(EMPTY_CINEMA_HYPE_STATE, memory, true);
    for (let index = 0; index < 5; index += 1) {
      state = ingestCinemaHypeComment(state, memory, { playerId: `p${index}`, text: 'quẩy' }, new Set(), 80, 1_000 + index);
    }
    state = tickCinemaHype(state, memory, 80, 41_004);
    expect(state).toMatchObject({ energy: 0, partyUntilMs: null, restUntilMs: null });
  });

  it('bounds remembered people and event IDs at 5,000 under a high-volume burst', () => {
    const memory = emptyCinemaHypeMemory();
    let state = setCinemaHypeEnabled(EMPTY_CINEMA_HYPE_STATE, memory, true);
    for (let index = 0; index < 6_000; index += 1) {
      state = ingestCinemaHypeComment(state, memory, {
        playerId: `burst-viewer-${index}`, text: 'quẩy', eventId: `burst-event-${index}`,
      }, new Set(), 100, 10_000);
      state = ingestCinemaHypeComment(state, memory, {
        playerId: `burst-viewer-${index}`, text: 'đèn', eventId: `burst-den-event-${index}`,
      }, new Set(), 100, 10_000);
    }
    expect(memory.seenEventIds.size).toBe(CINEMA_HYPE_RULES.maxRememberedEventIds);
    expect(memory.lastAcceptedAtMs.size).toBe(CINEMA_HYPE_RULES.maxRememberedPeople);
    expect(memory.recentPeople.size).toBe(CINEMA_HYPE_RULES.maxRememberedPeople);
    expect(state.energy).toBe(100);
  });
});
