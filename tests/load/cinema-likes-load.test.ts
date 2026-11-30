import { performance } from 'node:perf_hooks';
import { describe, expect, it } from 'vitest';
import { applyCinemaLikeEvent, CinemaLikeTopIndex, updateCinemaLikeSeats, type CinemaLikePlayer, type CinemaLikeSeat } from '@quiz/cinema-core';

describe('Cinema likes load: 20k viewers at 2k events/s for a logical 60-second session', () => {
  it('keeps event batches responsive and 5-second top-slot updates bounded', () => {
    const players = new Map<string, CinemaLikePlayer>();
    const topIndex = new CinemaLikeTopIndex(100);
    for (let index = 0; index < 20_000; index += 1) {
      const playerId = `viewer-${index}`;
      players.set(playerId, { playerId, safeDisplayName: `Mock Viewer ${index + 1}`, likeCount: 0, firstReachedAtMs: 0 });
    }
    const batchDurations: number[] = [];
    const rankingDurations: number[] = [];
    const selectionDurations: number[] = [];
    const seatAssignmentDurations: number[] = [];
    let seats: Record<'A' | 'B' | 'C', CinemaLikeSeat[]> = { A: [], B: [], C: [] };
    const startMs = 1_800_000_000_000;
    for (let second = 0; second < 60; second += 1) {
      const batchStart = performance.now();
      for (let event = 0; event < 2_000; event += 1) {
        const seq = second * 2_000 + event;
        const viewerIndex = seq % 10 < 7 ? seq % 25 : (seq * 7_919) % 20_000;
        const playerId = `viewer-${viewerIndex}`;
        const previous = players.get(playerId)!;
        const updated = applyCinemaLikeEvent(previous, {
          playerId, safeDisplayName: previous.safeDisplayName, likeCount: 1 + (seq % 3),
          receivedAtMs: startMs + second * 1_000 + Math.floor(event / 2),
        });
        if (updated) {
          players.set(playerId, updated);
          topIndex.update(updated);
        }
      }
      batchDurations.push(performance.now() - batchStart);
      if ((second + 1) % 5 === 0) {
        const rankStart = performance.now();
        const selectionStart = performance.now();
        const top = topIndex.values();
        selectionDurations.push(performance.now() - selectionStart);
        const candidates = new Map(top.map((player) => [player.playerId, player]));
        for (const current of Object.values(seats)) for (const seat of current) {
          const incumbent = players.get(seat.playerId);
          if (incumbent) candidates.set(incumbent.playerId, incumbent);
        }
        const refreshCandidates = [...candidates.values()];
        const assignmentStart = performance.now();
        seats = {
          A: updateCinemaLikeSeats(refreshCandidates, seats.A, startMs + (second + 1) * 1_000, 'A'),
          B: updateCinemaLikeSeats(refreshCandidates, seats.B, startMs + (second + 1) * 1_000, 'B'),
          C: updateCinemaLikeSeats(refreshCandidates, seats.C, startMs + (second + 1) * 1_000, 'C'),
        };
        seatAssignmentDurations.push(performance.now() - assignmentStart);
        rankingDurations.push(performance.now() - rankStart);
      }
    }
    const sortedBatches = [...batchDurations].sort((a, b) => a - b);
    const p99BatchMs = sortedBatches[Math.ceil(sortedBatches.length * 0.99) - 1]!;
    const maxRankingMs = Math.max(...rankingDurations);
    console.info(`Cinema-like-load viewers=20000 events=120000 logicalSeconds=60 batchP99Ms=${p99BatchMs.toFixed(2)} maxTopSelectionMs=${Math.max(...selectionDurations).toFixed(2)} maxSeatAssignmentMs=${Math.max(...seatAssignmentDurations).toFixed(2)} maxRankingMs=${maxRankingMs.toFixed(2)}`);
    expect(players.size).toBe(20_000);
    expect(p99BatchMs).toBeLessThan(50);
    expect(maxRankingMs).toBeLessThan(5);
    expect(seats.C.length).toBeLessThanOrEqual(50);
  });
});
