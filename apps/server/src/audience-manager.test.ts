import { describe, expect, it, vi } from 'vitest';
import type { Store } from '@quiz/persistence';
import { AudienceManager } from './audience';

function makeManager() {
  const names = new Map<string, string>();
  const assignments = new Map<string, string>();
  const store = {
    assignCharacter: (_roundId: string, playerId: string, proposed: string) => {
      const existing = assignments.get(playerId);
      if (existing) return existing;
      assignments.set(playerId, proposed);
      return proposed;
    },
    displayNames: (playerIds: readonly string[]) => new Map(playerIds.map((id) => [id, names.get(id) ?? id])),
    saveAudienceState: () => {},
  } as unknown as Store;
  return new AudienceManager(store, ['chibi-a', 'chibi-b', 'chibi-c'], 42);
}

function addPlayers(manager: AudienceManager, count: number) {
  manager.startRound('round-1', 0);
  for (let index = 0; index < count; index += 1) manager.onAccepted(`player-${index}`, `player-${index}`, index);
}

function standings(count: number, scoreFor: (index: number) => number, correctFor: (index: number) => number = () => 1) {
  return Array.from({ length: count }, (_, index) => ({
    playerId: `player-${index}`,
    score: scoreFor(index),
    correctCount: correctFor(index),
  })).sort((a, b) => b.score - a.score || b.correctCount - a.correctCount || (a.playerId < b.playerId ? -1 : a.playerId > b.playerId ? 1 : 0));
}

function queuedIds(manager: AudienceManager) {
  return [...(manager as unknown as { state: { queue: string[] } }).state.queue];
}

function orderedSeatNames(manager: AudienceManager) {
  return manager.view(null, 1)?.seats
    .sort((a, b) => b.rowIndex - a.rowIndex || Math.abs(a.seatIndex - 2) - Math.abs(b.seatIndex - 2) || a.seatIndex - b.seatIndex)
    .flatMap((seat) => seat.occupant ? [seat.occupant.safeDisplayName] : []) ?? [];
}

describe('AudienceManager rank-based seating', () => {
  it('không cảnh báo khi sửa nhân vật cho người đã biết nhưng đang chờ ghế', () => {
    const manager = makeManager();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    manager.startRound('round-1', 0);
    manager.onAccepted('player-0', 'Player 0', 1);
    const assigned = manager.characterOf('player-0', 2);
    (manager as unknown as { chars: Map<string, string> }).chars.delete('player-0');

    const snapshot = manager.view(null, 3);
    expect(snapshot?.seats.find((seat) => seat.occupant?.safeDisplayName === 'Player 0')?.occupant?.characterId).toBe(assigned);
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it('cảnh báo khi sửa nhân vật cho người chưa từng được biết', () => {
    const manager = makeManager();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    manager.startRound('round-1', 0);

    expect(manager.characterOf('unknown-player', 1)).toBeTruthy();
    expect(warn).toHaveBeenCalledWith(
      'Missing character assignment repaired before public snapshot.',
      expect.objectContaining({ playerId: 'unknown-player' }),
    );
    warn.mockRestore();
  });

  it('selects the Top 30 of 40 standings, excludes the throne holder, and promotes rank 31 after overtaking rank 30', () => {
    const manager = makeManager();
    addPlayers(manager, 40);
    const rank = (index: number) => 100 - index;

    manager.reorderByRank(standings(40, rank), 'player-0');

    expect(orderedSeatNames(manager)).toEqual(Array.from({ length: 30 }, (_, index) => `player-${index + 1}`));
    expect(manager.seatForPlayer('player-0')).toBeNull();
    expect(manager.view(null, 100, ['player-0'])).toMatchObject({ queued: 9, total: 40 });
    expect(new Set(orderedSeatNames(manager)).size).toBe(30);

    manager.reorderByRank(standings(40, (index) => index === 31 ? 71 : rank(index)), 'player-0');

    expect(manager.seatForPlayer('player-31')).not.toBeNull();
    expect(manager.seatForPlayer('player-30')).toBeNull();
    expect(orderedSeatNames(manager)).toEqual([
      'player-1', 'player-2', 'player-3', 'player-4', 'player-5',
      'player-6', 'player-7', 'player-8', 'player-9', 'player-10',
      'player-11', 'player-12', 'player-13', 'player-14', 'player-15',
      'player-16', 'player-17', 'player-18', 'player-19', 'player-20',
      'player-21', 'player-22', 'player-23', 'player-24', 'player-25',
      'player-26', 'player-27', 'player-28', 'player-29', 'player-31',
    ]);
  });

  it('keeps a seated player over an earlier-joined waiting player on an exact tie', () => {
    const manager = makeManager();
    addPlayers(manager, 32);
    manager.reorderByRank(standings(32, () => 10));
    expect(manager.seatForPlayer('player-0')).not.toBeNull();

    manager.reorderByRank(standings(32, (index) => index === 30 ? 20 : 10));
    expect(manager.seatForPlayer('player-30')).not.toBeNull();
    expect(manager.seatForPlayer('player-0')).not.toBeNull();
    expect(manager.seatForPlayer('player-29')).toBeNull();

    manager.reorderByRank(standings(32, () => 10));

    expect(manager.seatForPlayer('player-30')).not.toBeNull();
    expect(manager.seatForPlayer('player-0')).not.toBeNull();
    expect(manager.seatForPlayer('player-29')).toBeNull();
    expect(manager.view(null, 300)).toMatchObject({ queued: 2, total: 32 });
  });

  it('removes the new throne holder and re-seats the former holder by score without leaving an empty chair', () => {
    const manager = makeManager();
    addPlayers(manager, 40);
    const initial = standings(40, (index) => 100 - index);

    manager.reorderByRank(initial, 'player-0');
    expect(manager.seatForPlayer('player-0')).toBeNull();
    expect(manager.seatForPlayer('player-1')).not.toBeNull();

    manager.reorderByRank(initial, 'player-1');

    expect(manager.seatForPlayer('player-1')).toBeNull();
    expect(manager.seatForPlayer('player-0')).not.toBeNull();
    expect(orderedSeatNames(manager)).toHaveLength(30);
    expect(new Set(orderedSeatNames(manager)).size).toBe(30);
    expect(manager.view(null, 200, ['player-1'])).toMatchObject({ queued: 9, total: 40 });
  });

  it('keeps LOBBY arrival order and starts a waiting list after the 30th commenter', () => {
    const manager = makeManager();
    manager.openLobby();
    for (let index = 0; index < 40; index += 1) manager.onLobbyKeyword(`player-${index}`, `player-${index}`, index);

    expect(manager.view(null, 50)).toMatchObject({ queued: 10, total: 40 });
    expect(orderedSeatNames(manager)).toEqual(Array.from({ length: 30 }, (_, index) => `player-${index}`));
    expect(manager.seatForPlayer('player-0')).not.toBeNull();
    expect(manager.seatForPlayer('player-29')).not.toBeNull();
    expect(manager.seatForPlayer('player-30')).toBeNull();
  });

  it('keeps 20,000 lobby entries unique with exactly 30 seats and a FIFO waiting list', () => {
    const manager = makeManager();
    manager.openLobby();
    for (let index = 0; index < 20_000; index += 1)
      manager.onLobbyKeyword(`player-${index}`, `player-${index}`, index);

    const privateState = (manager as unknown as {
      state: { seats: Record<string, { playerId: string; pinned: boolean } | null>; queue: string[] };
    }).state;
    const seated = Object.values(privateState.seats).flatMap((occupant) => occupant ? [occupant.playerId] : []);
    const all = [...seated, ...privateState.queue];
    expect(seated).toHaveLength(30);
    expect(privateState.queue).toHaveLength(19_970);
    expect(new Set(all).size).toBe(20_000);
    expect(manager.view(null, 20_000)).toMatchObject({ queued: 19_970, total: 20_000 });
  });

  it('persists only seats and restores the 20k ANSWER waitlist from round_players after restart', () => {
    const roundPlayers: { playerId: string; joinedAtMs: number }[] = [];
    const characters = new Map<string, string>();
    let persisted: unknown = null;
    const store = {
      assignCharacter: (_roundId: string, playerId: string, proposed: string) => {
        characters.set(playerId, proposed);
        return proposed;
      },
      characterAssignments: () => new Map(characters),
      displayNames: (playerIds: readonly string[]) => new Map(playerIds.map((id) => [id, id])),
      saveAudienceState: (_roundId: string, _rotationId: number, state: unknown) => {
        persisted = structuredClone(state);
        return new TextEncoder().encode(JSON.stringify(state)).byteLength;
      },
      loadAudienceState: () => persisted,
      roundPlayerJoinOrder: () => roundPlayers,
    } as unknown as Store;

    const original = new AudienceManager(store, ['chibi-a', 'chibi-b', 'chibi-c'], 42);
    original.openLobby();
    for (let index = 0; index < 20_000; index += 1)
      original.onLobbyKeyword(`player-${index}`, `player-${index}`, index);
    original.startRound('round-1', 20_000);
    for (let index = 0; index < 20_000; index += 1)
      roundPlayers.push({ playerId: `player-${index}`, joinedAtMs: index });

    expect(Object.keys(persisted as object).sort()).toEqual(['rotationId', 'seatOrder', 'seats']);
    expect(new TextEncoder().encode(JSON.stringify(persisted)).byteLength).toBeLessThan(16_384);

    // A process restart drops in-memory state; recovery rebuilds the FIFO and activity times from SQLite rows.
    const recovered = new AudienceManager(store, ['chibi-a', 'chibi-b', 'chibi-c'], 42);
    recovered.load('round-1', 20_001);
    const state = (recovered as unknown as { state: { seats: Record<string, { playerId: string } | null>; queue: string[]; joinOrder: string[]; lastActiveAt: Record<string, number> } }).state;
    const seated = Object.values(state.seats).flatMap((occupant) => occupant ? [occupant.playerId] : []);
    expect(seated).toHaveLength(30);
    expect(seated).toEqual(Object.values((persisted as { seats: Record<string, { playerId: string } | null> }).seats)
      .flatMap((occupant) => occupant ? [occupant.playerId] : []));
    expect(state.queue).toHaveLength(19_970);
    expect(state.queue[0]).toBe('player-30');
    expect(state.queue.at(-1)).toBe('player-19999');
    expect(new Set([...seated, ...state.queue]).size).toBe(20_000);
    expect(state.joinOrder).toEqual(roundPlayers.map((player) => player.playerId));
    expect(state.lastActiveAt['player-12345']).toBe(12_345);
    expect(recovered.view(null, 20_002)).toMatchObject({ queued: 19_970, total: 20_000 });

    // Queue-only arrivals are reconstructed in memory; the beat writes seats at most once per 10 seconds.
    recovered.onAccepted('player-extra', 'player-extra', 20_003);
    expect(recovered.shouldFlushAtBeat(20_004)).toBe(false);
    expect(recovered.shouldFlushAtBeat(30_001)).toBe(true);
    recovered.flush(30_001, undefined, true);
    expect(Object.keys(persisted as object).sort()).toEqual(['rotationId', 'seatOrder', 'seats']);
  });

  it('persists lobby characters only for the 30 visible seats, not the waiting list', () => {
    const assigned = new Map<string, string>();
    const persistCharacter = vi.fn((_roundId: string, playerId: string, proposed: string) => {
      const existing = assigned.get(playerId);
      if (existing) return existing;
      assigned.set(playerId, proposed);
      return proposed;
    });
    const store = {
      assignCharacter: persistCharacter,
      displayNames: (playerIds: readonly string[]) => new Map(playerIds.map((id) => [id, id])),
      saveAudienceState: () => {},
    } as unknown as Store;
    const manager = new AudienceManager(store, ['chibi-a', 'chibi-b', 'chibi-c'], 42);

    manager.openLobby();
    for (let index = 0; index < 20_000; index += 1)
      manager.onLobbyKeyword(`player-${index}`, `player-${index}`, index);

    expect((manager as unknown as { chars: Map<string, string> }).chars.size).toBe(30);
    manager.startRound('round-1', 20_001);

    expect(persistCharacter).toHaveBeenCalledTimes(30);
    expect(assigned.size).toBe(30);
    expect(manager.view(null, 20_002)).toMatchObject({ queued: 19_970, total: 20_000 });
  });

  it('reuses the first answer character during audience registration without re-reading all assignments', () => {
    const assignments = new Map<string, string>();
    const assignCharacter = vi.fn((_roundId: string, playerId: string, proposed: string) => {
      if (!assignments.has(playerId)) assignments.set(playerId, proposed);
      return assignments.get(playerId)!;
    });
    const characterAssignments = vi.fn(() => new Map(assignments));
    const store = {
      assignCharacter,
      characterAssignments,
      displayNames: (playerIds: readonly string[]) => new Map(playerIds.map((id) => [id, id])),
      saveAudienceState: () => {},
    } as unknown as Store;
    const manager = new AudienceManager(store, ['chibi-a', 'chibi-b', 'chibi-c'], 42);
    manager.startRound('round-1', 0);

    const characterId = manager.persistRoundCharacter('player-1', 1);
    expect(manager.onAccepted('player-1', 'player-1', 1)).toBe(true);

    expect(assignments.get('player-1')).toBe(characterId);
    expect(assignCharacter).toHaveBeenCalledTimes(1);
    expect(characterAssignments).not.toHaveBeenCalled();
  });

  it('keeps the existing queue FIFO when waiting ranks change and appends people leaving seats', () => {
    const manager = makeManager();
    addPlayers(manager, 35);
    const score = (index: number) => index < 30 ? 100 - index : 66 + index - 30;

    manager.reorderByRank(standings(35, score));
    expect(queuedIds(manager)).toEqual(['player-30', 'player-31', 'player-32', 'player-33', 'player-34']);

    // The waiting players' score order differs from their arrival order, but
    // REVEAL must not reshuffle the invisible FIFO queue.
    manager.reorderByRank(standings(35, score));
    expect(queuedIds(manager)).toEqual(['player-30', 'player-31', 'player-32', 'player-33', 'player-34']);

    manager.reorderByRank(standings(35, (index) => index === 34 ? 1_000 : score(index)));
    expect(manager.seatForPlayer('player-34')).not.toBeNull();
    expect(manager.seatForPlayer('player-29')).toBeNull();
    expect(queuedIds(manager)).toEqual(['player-30', 'player-31', 'player-32', 'player-33', 'player-29']);
    const allPlayers = [
      ...orderedSeatNames(manager),
      ...queuedIds(manager),
    ];
    expect(new Set(allPlayers).size).toBe(allPlayers.length);
  });

  it('ignores unaccepted leaderboard entries and warns once', () => {
    const manager = makeManager();
    addPlayers(manager, 30);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const ranked = [
      { playerId: 'not-accepted', score: 10_000, correctCount: 10_000 },
      ...standings(30, (index) => 30 - index),
    ];

    try {
      manager.reorderByRank(ranked);
      manager.reorderByRank(ranked);
      expect(manager.seatForPlayer('not-accepted')).toBeNull();
      expect(manager.view(null, 1)).toMatchObject({ queued: 0, total: 30 });
      expect(warn).toHaveBeenCalledTimes(1);
    } finally {
      warn.mockRestore();
    }
  });
});
