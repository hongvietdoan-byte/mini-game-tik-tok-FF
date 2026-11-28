import { performance } from 'node:perf_hooks';
import { afterEach, describe, expect, it } from 'vitest';
import { ManualScheduler, MockAdapter } from '@quiz/live-adapters';
import { currentQuestionInstanceId } from '@quiz/quiz-core';
import { DEFAULT_TIMINGS } from '@quiz/contracts';
import { Store } from '@quiz/persistence';
import { buildApp } from '@quiz/server';
import { command, createSession, makeQuestions, rt, runUntil, tempDbPath, TOKEN, type Harness } from '../integration/helpers';

const open: Harness[] = [];
afterEach(async () => {
  for (const h of open.splice(0)) {
    await h.quiz.close().catch(() => {});
    await h.store.closeAsync();
  }
});

function percentile(sorted: number[], p: number): number {
  return sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))]!;
}

async function bootWithWorker() {
  const scheduler = new ManualScheduler();
  const store = new Store(tempDbPath(), { commentPersistenceMode: 'worker' });
  store.seedQuestions({ id: 'demo', name: 'Demo' }, makeQuestions(40), scheduler.now());
  const adapter = new MockAdapter();
  const quiz = await buildApp({ store, scheduler, adminToken: TOKEN, adapterFactory: () => adapter });
  return { scheduler, store, adapter, quiz };
}

describe('tải Audience V3', () => {
  it('2000 người vào trong 20 giây ảo + 2 spam/người: đúng 30 ghế, 1970 chờ, p99 dưới 50 ms', async () => {
    // The HTTP server uses the worker-backed comment writer in production; keep
    // this load probe on the same path so its p99 does not measure legacy sync
    // SQLite writes on the test runner's event loop.
    const h = await createSession(await bootWithWorker(), {
      questionsPerRound: 10,
      timings: { ...DEFAULT_TIMINGS, answerMs: 60_000 },
      audienceRotateEvery: 0,
    });
    open.push(h);
    expect((await command(h, { type: 'OPEN_LOBBY' })).status).toBe(200);
    expect((await command(h, { type: 'START_ROUND' })).status).toBe(200);
    const r = rt(h);
    runUntil(h, () => r.engine.state === 'ACCEPTING');
    const correct = r.adminSnapshot().current!.correctOptionId;
    const latencies: number[] = [];
    const originalEmitBatch = h.adapter.emitBatch.bind(h.adapter);
    h.adapter.emitBatch = (comments) => {
      const startedAt = performance.now();
      const result = originalEmitBatch(comments);
      latencies.push(performance.now() - startedAt);
      return result;
    };
    let batch: Parameters<typeof h.adapter.emitBatch>[0][number][] = [];
    const deliver = () => {
      if (!batch.length) return;
      h.adapter.emitBatch(batch);
      batch = [];
    };

    // 2,000 first answers over 20 virtual seconds: 100 distinct players/s.
    for (let player = 0; player < 2_000; player += 1) {
      batch.push({
        userId: `audience-load-${String(player).padStart(4, '0')}`,
        displayName: `Khán giả tải ${player}`,
        text: correct,
        eventId: `audience-load-first-${player}`,
      });
      if (player % 10 === 9) {
        deliver();
        h.scheduler.advance(100);
      }
    }
    deliver();
    h.scheduler.advance(1_000);

    // Two extra comments per player arrive after the join window; each has a
    // distinct event ID, so they exercise duplicate-answer handling, not event dedupe.
    for (let player = 0; player < 2_000; player += 1) {
      const userId = `audience-load-${String(player).padStart(4, '0')}`;
      for (let spam = 0; spam < 2; spam += 1) {
        batch.push({
          userId,
          displayName: `Khán giả tải ${player}`,
          text: correct,
          eventId: `audience-load-spam-${player}-${spam}`,
        });
        if (batch.length === 20) deliver();
      }
    }
    deliver();

    expect(await r.flushCommentPersistence()).toBe(true);

    latencies.sort((a, b) => a - b);
    const p50 = percentile(latencies, 50);
    const p99 = percentile(latencies, 99);
    const max = latencies.at(-1)!;
    console.log(
      `[load audience] unique=2000/20s ảo (100/s), spam=4000, ingest p50=${p50.toFixed(3)} ms p99=${p99.toFixed(3)} ms max=${max.toFixed(3)} ms`,
    );

    expect(r.metrics.received).toBe(6_000);
    expect(r.metrics.accepted).toBe(2_000);
    expect(r.metrics.rejected.DUPLICATE_ANSWER).toBe(4_000);
    expect(p99).toBeLessThan(50);

    const audience = r.publicSnapshot().audience!;
    expect(audience.total).toBe(2_000);
    expect(audience.seats.filter((seat) => seat.occupant !== null)).toHaveLength(30);
    expect(audience.queued).toBe(1_970);

    runUntil(h, () => r.engine.state === 'REVEAL');
    // The runtime does not wait for the worker during REVEAL; drain here only so the test can inspect durable rows.
    expect(await r.flushCommentPersistence()).toBe(true);
    const roundId = r.engine.round!.roundId;
    const questionId = currentQuestionInstanceId(r.engine)!;
    const answers = h.store.raw
      .prepare('SELECT COUNT(*) AS n, COUNT(DISTINCT player_id) AS players FROM answers WHERE round_id = ? AND question_instance_id = ?')
      .get(roundId, questionId) as { n: number; players: number };
    const scores = h.store.raw
      .prepare("SELECT COUNT(*) AS n, COUNT(DISTINCT player_id) AS players FROM score_events WHERE round_id = ? AND question_instance_id = ? AND score_reason = 'CORRECT'")
      .get(roundId, questionId) as { n: number; players: number };
    const duplicateScores = h.store.raw
      .prepare('SELECT COUNT(*) AS n FROM (SELECT 1 FROM score_events WHERE round_id = ? AND question_instance_id = ? GROUP BY player_id, score_reason HAVING COUNT(*) > 1)')
      .get(roundId, questionId) as { n: number };
    expect(answers).toEqual({ n: 2_000, players: 2_000 });
    expect(scores).toEqual({ n: 2_000, players: 2_000 });
    expect(duplicateScores.n).toBe(0);
  });
});
