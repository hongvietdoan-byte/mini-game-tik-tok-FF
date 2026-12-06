import { performance } from 'node:perf_hooks';
import { describe, expect, it } from 'vitest';
import { CommentCounter } from './comment-counter';

describe('CommentCounter 1M-comment bench', () => {
  it.runIf(process.env.QUIZ_RUN_COUNTER_BENCH === '1')('processes one million comments without persistence', () => {
    const counter = new CommentCounter({
      id: 'bench-poll', title: 'Bench', allowChange: true, openedAtMs: 0, closesAtMs: 2_000_000,
      options: ['A', 'B', 'C', 'D'].map((label, index) => ({ index, label })),
    });
    const startedAt = performance.now();
    for (let sequence = 0; sequence < 1_000_000; sequence += 1) {
      counter.ingest({
        source: 'MOCK', userId: `user-${sequence % 20_000}`, text: String.fromCharCode(65 + sequence % 4),
        sequence, receivedAtMs: sequence,
      });
    }
    const elapsedMs = performance.now() - startedAt;
    console.log(`[comment-counter-bench] events=1000000 elapsedMs=${elapsedMs.toFixed(2)}`);
    expect(counter.snapshot(1_000_001)?.validVotes).toBe(20_000);
    expect(elapsedMs).toBeLessThan(1_000);
  }, 30_000);
});
