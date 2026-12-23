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

  it('uses idle characters first and rotates substitutes without changing their owners', () => {
    const memory = emptyCinemaHypeMemory();
    let state = setCinemaHypeEnabled(EMPTY_CINEMA_HYPE_STATE, memory, true);
    const seats = new Set(['seat-a', 'seat-b', 'seat-c']);
    const seatLastLikeAtMs = new Map([['seat-a', 0], ['seat-b', 1_000], ['seat-c', 119_999]]);
    state = ingestCinemaHypeComment(state, memory, { playerId: 'outside-a', text: 'quẩy' }, seats, 80, 120_000, seatLastLikeAtMs);
    expect(state.actions).toEqual([
      { playerId: 'seat-a', kind: 'QUAY', untilMs: 126_000 },
      { playerId: 'seat-a', kind: 'DEN', untilMs: 126_000 },
    ]);
    expect(memory.substituteActorByCommenter.get('outside-a')).toBe('seat-a');
    expect(memory.recentPeople.has('seat-a')).toBe(false);

    state = ingestCinemaHypeComment(state, memory, { playerId: 'outside-b', text: 'đèn' }, seats, 80, 120_000, seatLastLikeAtMs);
    expect(memory.substituteActorByCommenter.get('outside-b')).toBe('seat-b');
    expect(new Set(state.actions.map((action) => action.playerId))).toEqual(new Set(['seat-a', 'seat-b']));

    state = ingestCinemaHypeComment(state, memory, { playerId: 'outside-a', text: 'đèn' }, seats, 80, 125_000, seatLastLikeAtMs);
    expect(memory.substituteActorByCommenter.get('outside-a')).toBe('seat-a');
    expect(state.actions.filter((action) => action.playerId === 'seat-a').map((action) => action.untilMs)).toEqual([131_000, 131_000]);

    // The character's owner takes over the same action; there is no gap and the link is removed.
    state = ingestCinemaHypeComment(state, memory, { playerId: 'seat-a', text: 'quẩy' }, seats, 80, 126_000, seatLastLikeAtMs);
    expect(state.actions.filter((action) => action.playerId === 'seat-a').map((action) => action.untilMs)).toEqual([136_000, 136_000]);
    expect(memory.substituteActorByCommenter.has('outside-a')).toBe(false);
    expect(memory.substituteCommenterByActor.has('seat-a')).toBe(false);
  });

  it('removes substitute actions when their owner leaves and lets a newly seated commenter use their own seat', () => {
    const memory = emptyCinemaHypeMemory();
    let state = setCinemaHypeEnabled(EMPTY_CINEMA_HYPE_STATE, memory, true);
    state = ingestCinemaHypeComment(state, memory, { playerId: 'outside', text: 'quẩy' }, new Set(['seat-a', 'seat-b']), 80, 10_000);
    expect(memory.substituteActorByCommenter.get('outside')).toBe('seat-a');

    state = ingestCinemaHypeComment(state, memory, { playerId: 'outside', text: 'quẩy' }, new Set(['seat-a', 'seat-b', 'outside']), 80, 15_000);
    expect(state.actions.some((action) => action.playerId === 'outside')).toBe(true);
    expect(memory.substituteActorByCommenter.has('outside')).toBe(false);
    expect(memory.substituteCommenterByActor.get('seat-a')).toBe('outside');

    state = tickCinemaHype(state, memory, 80, 15_001, new Set(['seat-b', 'outside']));
    expect(state.actions.some((action) => action.playerId === 'seat-a')).toBe(false);
    expect(memory.substituteCommenterByActor.has('seat-a')).toBe(false);

    const noSeatMemory = emptyCinemaHypeMemory();
    let noSeatState = setCinemaHypeEnabled(EMPTY_CINEMA_HYPE_STATE, noSeatMemory, true);
    noSeatState = ingestCinemaHypeComment(noSeatState, noSeatMemory, { playerId: 'outside-a', text: 'quẩy' }, new Set(['only-seat']), 80, 20_000);
    noSeatState = ingestCinemaHypeComment(noSeatState, noSeatMemory, { playerId: 'outside-b', text: 'quẩy' }, new Set(['only-seat']), 80, 20_000);
    expect(noSeatState.actions).toHaveLength(2);
    expect(noSeatState.energy).toBe(40);
  });

  it('caps substitutes at twelve, never lets them replace owners, and lets an owner replace a substitute first', () => {
    const memory = emptyCinemaHypeMemory();
    let state = setCinemaHypeEnabled(EMPTY_CINEMA_HYPE_STATE, memory, true);
    const seats = new Set(Array.from({ length: 25 }, (_, index) => `seat-${index}`));
    const atMs = 30_000;
    for (let index = 0; index < 12; index += 1) {
      state = ingestCinemaHypeComment(state, memory, { playerId: `outside-${index}`, text: 'quẩy' }, seats, 600, atMs);
    }
    expect(memory.substituteCommenterByActor.size).toBe(CINEMA_HYPE_RULES.maxSubstituteActingPeople);
    const beforeOverflow = state.actions.map((action) => ({ ...action }));
    state = ingestCinemaHypeComment(state, memory, { playerId: 'outside-overflow', text: 'đèn' }, seats, 600, atMs);
    expect(state.actions).toEqual(beforeOverflow);

    for (let index = 12; index < 24; index += 1) {
      state = ingestCinemaHypeComment(state, memory, { playerId: `seat-${index}`, text: 'quẩy' }, seats, 600, atMs);
    }
    expect(new Set(state.actions.map((action) => action.playerId)).size).toBe(24);
    const substituteActorIds = new Set(memory.substituteCommenterByActor.keys());
    state = ingestCinemaHypeComment(state, memory, { playerId: 'seat-24', text: 'quẩy' }, seats, 600, atMs);
    expect(new Set(state.actions.map((action) => action.playerId)).size).toBe(24);
    expect(memory.substituteCommenterByActor.size).toBe(11);
    expect(state.actions.some((action) => action.playerId === 'seat-24')).toBe(true);
    expect([...substituteActorIds].some((actorId) => !memory.substituteCommenterByActor.has(actorId))).toBe(true);

    const ownersBeforeSubstitute = new Set(state.actions.map((action) => action.playerId).filter((id) => id.startsWith('seat-')));
    state = ingestCinemaHypeComment(state, memory, { playerId: 'outside-after-owner', text: 'đèn' }, seats, 600, atMs);
    for (const ownerId of ['seat-12', 'seat-13', 'seat-14', 'seat-15', 'seat-16', 'seat-17', 'seat-18', 'seat-19', 'seat-20', 'seat-21', 'seat-22', 'seat-23', 'seat-24'])
      expect(state.actions.some((action) => action.playerId === ownerId)).toBe(true);
    expect(ownersBeforeSubstitute.has('seat-24')).toBe(true);
  });

  it('does not substitute anyone during an active whole-rink party', () => {
    const memory = emptyCinemaHypeMemory();
    let state = setCinemaHypeEnabled(EMPTY_CINEMA_HYPE_STATE, memory, true);
    state = startCinemaHypeParty(state, memory, 50_000);
    state = ingestCinemaHypeComment(state, memory, { playerId: 'outside', text: 'quẩy' }, new Set(['seat-a', 'seat-b']), 80, 51_000);
    expect(state.actions).toEqual([]);
    expect(memory.substituteActorByCommenter.size).toBe(0);
    expect(memory.recentPeople.has('outside')).toBe(true);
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
    memory.partyQueued = true;
    state = setCinemaHypeEnabled(state, memory, false);
    expect(state).toEqual(EMPTY_CINEMA_HYPE_STATE);
    expect(memory.recentPeople.size).toBe(0);
    expect(memory.lastActionAtMs.size).toBe(0);
    expect(memory.partyQueued).toBe(false);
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

  it('queues a full bar during an active party and starts it at the exact rest boundary', () => {
    const memory = emptyCinemaHypeMemory();
    let state = setCinemaHypeEnabled(EMPTY_CINEMA_HYPE_STATE, memory, true);
    for (let index = 0; index < 5; index += 1) {
      state = ingestCinemaHypeComment(state, memory, {
        playerId: `first-party-${index}`, text: 'quẩy', eventId: `first-party-${index}`,
      }, new Set(), 80, 1_000 + index);
    }
    expect(state).toMatchObject({ partyUntilMs: 11_004, restUntilMs: 41_004 });

    for (let index = 0; index < 5; index += 1) {
      state = ingestCinemaHypeComment(state, memory, {
        playerId: `queued-party-${index}`, text: 'đèn', eventId: `queued-party-${index}`,
      }, new Set(), 80, 10_000 + index);
    }
    expect(state.energy).toBe(100);
    expect(memory.partyQueued).toBe(true);

    state = tickCinemaHype(state, memory, 80, 11_004);
    expect(state).toMatchObject({ energy: 100, partyUntilMs: 11_004, restUntilMs: 41_004 });
    state = tickCinemaHype(state, memory, 80, 41_003);
    expect(state).toMatchObject({ energy: 100, partyUntilMs: 11_004, restUntilMs: 41_004 });
    state = tickCinemaHype(state, memory, 80, 41_004);
    expect(state).toMatchObject({ energy: 0, partyUntilMs: 51_004, restUntilMs: 81_004 });
    expect(memory.partyQueued).toBe(false);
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
