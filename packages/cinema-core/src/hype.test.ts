import { describe, expect, it } from 'vitest';
import {
  CINEMA_HYPE_RULES,
  EMPTY_CINEMA_HYPE_STATE,
  cinemaHypeCommentKind,
  emptyCinemaHypeMemory,
  ingestCinemaHypeComment,
  setCinemaHypeEnabled,
  tickCinemaHype,
} from './hype';

describe('Cinema Hype', () => {
  it('accepts only exact quẩy/đèn keywords, ignoring case and canonical Unicode form', () => {
    for (const accepted of ['quẩy', 'Quẩy', 'QUẨY', ' đèn ', 'Đèn', 'ĐÈN', 'quẩy'.normalize('NFD'), 'đèn'.normalize('NFD')]) {
      expect(cinemaHypeCommentKind(accepted), accepted).toBe(accepted.normalize('NFC').trim().toLocaleLowerCase('vi') === 'quẩy' ? 'QUAY' : 'DEN');
    }
    for (const rejected of [
      'quay', 'den', 'đen', 'quẩyyy', 'quẩy quẩy', 'quẩy lên', 'đèn đẹp quá', 'không quẩy',
      'quẩy🔥', 'mới đến', 'quầy', '', 'quẩy!', null, 42,
    ]) {
      expect(cinemaHypeCommentKind(rejected), String(rejected)).toBeNull();
    }
    expect(cinemaHypeCommentKind('x'.repeat(17))).toBeNull();
  });

  it('keeps a movement for six seconds and the per-person cooldown at five seconds', () => {
    expect(CINEMA_HYPE_RULES.actionDurationMs).toBe(6_000);
    expect(CINEMA_HYPE_RULES.commentCooldownMs).toBe(5_000);
    const memory = emptyCinemaHypeMemory();
    let state = setCinemaHypeEnabled(EMPTY_CINEMA_HYPE_STATE, memory, true);
    state = ingestCinemaHypeComment(state, memory, { playerId: 'seat-1', text: 'quẩy', eventId: 'first' }, new Set(['seat-1']), 80, 1_000);
    expect(state.actions).toEqual([{ playerId: 'seat-1', kind: 'QUAY', untilMs: 7_000 }]);
    const duringCooldown = ingestCinemaHypeComment(state, memory, { playerId: 'seat-1', text: 'đèn', eventId: 'cooldown' }, new Set(['seat-1']), 80, 5_999);
    expect(duringCooldown.actions).toEqual(state.actions);
    const afterCooldown = ingestCinemaHypeComment(state, memory, { playerId: 'seat-1', text: 'đèn', eventId: 'accepted' }, new Set(['seat-1']), 80, 6_000);
    expect(afterCooldown.actions).toEqual([{ playerId: 'seat-1', kind: 'DEN', untilMs: 12_000 }]);
  });

  it('stays off until enabled, counts people once, and enforces event and five-second cooldowns', () => {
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
    expect(state.energy).toBe(13);
    expect(state.partyUntilMs).toBeNull();
    const duplicate = ingestCinemaHypeComment(state, memory, {
      playerId: 'mock-viewer-2', text: 'quẩy', eventId: 'e99',
    }, new Set(), 80, 500_000);
    expect(duplicate.energy).toBe(13);
  });

  it('lets unseated people fill the bar and starts a ten-second party with a sixty-second rest', () => {
    const memory = emptyCinemaHypeMemory();
    let state = setCinemaHypeEnabled(EMPTY_CINEMA_HYPE_STATE, memory, true);
    for (let index = 0; index < 8; index += 1) {
      state = ingestCinemaHypeComment(state, memory, {
        playerId: `unseated-${index}`, text: 'đèn', eventId: `first-${index}`,
      }, new Set(), 80, 1_000 + index);
    }
    expect(state).toMatchObject({ energy: 0, partyUntilMs: 11_007, actions: [] });
    expect(memory.partyCooldownUntilMs).toBe(71_007);

    for (let index = 0; index < 8; index += 1) {
      state = ingestCinemaHypeComment(state, memory, {
        playerId: `rest-${index}`, text: 'quẩy', eventId: `rest-${index}`,
      }, new Set(), 80, 70_999);
    }
    expect(state.energy).toBe(100);
    expect(state.partyUntilMs).toBeNull();
    state = tickCinemaHype(state, memory, 80, 71_007);
    expect(state.partyUntilMs).toBe(81_007);
    expect(state.energy).toBe(0);
  });

  it('caps active actions at 24 and replaces the person who moved least recently', () => {
    const memory = emptyCinemaHypeMemory();
    let state = setCinemaHypeEnabled(EMPTY_CINEMA_HYPE_STATE, memory, true);
    for (let index = 0; index < 25; index += 1) {
      state = ingestCinemaHypeComment(state, memory, {
        playerId: `seat-${index}`, text: 'quẩy', eventId: `seat-event-${index}`,
      }, new Set(Array.from({ length: 25 }, (_, seat) => `seat-${seat}`)), 1_000, index);
    }
    expect(state.actions).toHaveLength(24);
    expect(state.actions.some((action) => action.playerId === 'seat-0')).toBe(false);
    expect(state.actions.some((action) => action.playerId === 'seat-24')).toBe(true);
    expect(new Set(state.actions.map((action) => action.playerId)).size).toBe(24);
  });

  it('clears state and cooldown when the operator turns Hype off', () => {
    const memory = emptyCinemaHypeMemory();
    let state = setCinemaHypeEnabled(EMPTY_CINEMA_HYPE_STATE, memory, true);
    state = ingestCinemaHypeComment(state, memory, { playerId: 'seat-1', text: 'đèn' }, new Set(['seat-1']), 80, 100);
    state = setCinemaHypeEnabled(state, memory, false);
    expect(state).toEqual(EMPTY_CINEMA_HYPE_STATE);
    expect(memory.recentPeople.size).toBe(0);
    expect(memory.lastActionAtMs.size).toBe(0);
  });

  it('bounds remembered people and event IDs at 5,000 under a high-volume burst', () => {
    const memory = emptyCinemaHypeMemory();
    let state = setCinemaHypeEnabled(EMPTY_CINEMA_HYPE_STATE, memory, true);
    for (let index = 0; index < 6_000; index += 1) {
      state = ingestCinemaHypeComment(state, memory, {
        playerId: `burst-viewer-${index}`, text: 'quẩy', eventId: `burst-event-${index}`,
      }, new Set(), 100, 10_000);
    }
    expect(memory.seenEventIds.size).toBe(CINEMA_HYPE_RULES.maxRememberedEventIds);
    expect(memory.lastAcceptedAtMs.size).toBe(CINEMA_HYPE_RULES.maxRememberedPeople);
    expect(memory.recentPeople.size).toBe(CINEMA_HYPE_RULES.maxRememberedPeople);
    expect(state.energy).toBe(100);
  });
});
