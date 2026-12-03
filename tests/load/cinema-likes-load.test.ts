import { performance } from 'node:perf_hooks';
import { describe, expect, it } from 'vitest';
import { applyCinemaLikeEvent, emptyCinemaLikeSeatState, updateCinemaLikeSeats, type CinemaCrowdVariant, type CinemaLikePlayer, type CinemaLikeSeat, type CinemaLikeSeatState } from '@quiz/cinema-core';

describe('Cinema likes load: 20k viewers at 2k events/s for a logical 60-second session', () => {
  it('keeps event batches responsive and 5-second seat updates bounded', () => {
    const players = new Map<string, CinemaLikePlayer>();
    const candidateIds = new Set<string>();
    const batchDurations: number[] = [];
    const assignmentDurations: number[] = [];
    const variants: CinemaCrowdVariant[] = ['A', 'B', 'C'];
    const seats: Record<CinemaCrowdVariant, CinemaLikeSeat[]> = { A: [], B: [], C: [] };
    const states: Record<CinemaCrowdVariant, CinemaLikeSeatState> = { A: emptyCinemaLikeSeatState(), B: emptyCinemaLikeSeatState(), C: emptyCinemaLikeSeatState() };
    const startMs = 1_800_000_000_000;
    for (let second = 0; second < 60; second += 1) {
      const batchStart = performance.now();
      for (let event = 0; event < 2_000; event += 1) {
        const seq = second * 2_000 + event;
        const viewerIndex = seq % 10 < 7 ? seq % 25 : (seq * 7_919) % 20_000;
        const playerId = `viewer-${viewerIndex}`;
        const previous = players.get(playerId);
        const updated = applyCinemaLikeEvent(previous, {
          playerId, safeDisplayName: `Mock Viewer ${viewerIndex + 1}`, likeCount: 1 + (seq % 3),
          receivedAtMs: startMs + second * 1_000 + Math.floor(event / 2),
        });
        if (updated) {
          players.set(playerId, updated);
          if (updated.countedLikes >= 100) candidateIds.add(playerId);
        }
      }
      batchDurations.push(performance.now() - batchStart);
      if ((second + 1) % 5 === 0) {
        const now = startMs + (second + 1) * 1_000;
        const activeIds = new Set(candidateIds);
        for (const current of Object.values(seats)) for (const seat of current) activeIds.add(seat.playerId);
        const candidates = [...activeIds].map((id) => players.get(id)).filter((player): player is CinemaLikePlayer => player !== undefined);
        const assignmentStart = performance.now();
        for (const variant of variants) {
          const update = updateCinemaLikeSeats(candidates, seats[variant], now, variant, states[variant]);
          seats[variant] = update.seats;
          states[variant] = update.state;
        }
        assignmentDurations.push(performance.now() - assignmentStart);
      }
    }
    const sortedBatches = [...batchDurations].sort((a, b) => a - b);
    const p99BatchMs = sortedBatches[Math.ceil(sortedBatches.length * 0.99) - 1]!;
    const maxAssignmentMs = Math.max(...assignmentDurations);
    console.info(`Cinema-like-load viewers=${players.size} candidates=${candidateIds.size} events=120000 batchP99Ms=${p99BatchMs.toFixed(2)} maxSeatUpdatesMs=${maxAssignmentMs.toFixed(2)}`);
    expect(players.size).toBeGreaterThan(0);
    expect(p99BatchMs).toBeLessThan(50);
    expect(maxAssignmentMs).toBeLessThan(5);
    expect(seats.C.length).toBeLessThanOrEqual(50);
  });
});
