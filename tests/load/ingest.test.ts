import { monitorEventLoopDelay, performance } from 'node:perf_hooks';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { OptionId } from '@quiz/contracts';
import { ManualScheduler, MockAdapter } from '@quiz/live-adapters';
import { Store } from '@quiz/persistence';
import { buildApp } from '@quiz/server';
import { boot, command, createSession, makeQuestions, referenceScores, rt, runUntil, storedScores, tempDbPath, TOKEN, type Harness } from '../integration/helpers';

/**
 * Test tải MOCK (mục 13 đặc tả): 500 người chơi, burst comment. Đây là số đo của server cục bộ,
 * KHÔNG phải cam kết về tốc độ giao comment của TikTok.
 */
const open: Harness[] = [];
afterEach(async () => {
  for (const h of open.splice(0)) {
    await h.quiz.close().catch(() => {});
    await h.store.closeAsync();
  }
  vi.restoreAllMocks();
}, 120_000);

function pct(sorted: number[], p: number) {
  return sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))]!;
}

async function bootWithWorker(questions = 40, commentPersistenceMode: 'sync' | 'worker' = 'worker') {
  const scheduler = new ManualScheduler();
  const store = new Store(tempDbPath(), { commentPersistenceMode });
  store.seedQuestions({ id: 'demo', name: 'Demo' }, makeQuestions(questions), scheduler.now());
  const adapter = new MockAdapter();
  const quiz = await buildApp({ store, scheduler, adminToken: TOKEN, adapterFactory: () => adapter });
  return { scheduler, store, adapter, quiz };
}

async function waitForReal(predicate: () => boolean, timeoutMs = 5_000) {
  const deadline = performance.now() + timeoutMs;
  while (!predicate()) {
    if (performance.now() >= deadline) throw new Error(`Timed out waiting ${timeoutMs} ms for worker-backed transition.`);
    await new Promise<void>((resolve) => setTimeout(resolve, 5));
  }
}

function activeQuestionSnapshot(runtime: ReturnType<typeof rt>) {
  const round = runtime.engine.round!;
  const questionId = round.questionInstanceIds[round.questionIndex]!;
  const snapshots = (runtime as unknown as { snapshots: Map<string, { correctOptionId: OptionId }> }).snapshots;
  return { id: questionId, correctOptionId: snapshots.get(questionId)!.correctOptionId };
}

describe('tải ingest', () => {
  it.each(['sync', 'worker'] as const)('cô lập comment lỗi và vẫn chấm 999 comment hợp lệ ở chế độ %s', async (mode) => {
    const h = await createSession(await bootWithWorker(15, mode));
    open.push(h);
    await command(h, { type: 'OPEN_LOBBY' });
    await command(h, { type: 'START_ROUND' });
    const r = rt(h);
    runUntil(h, () => r.engine.state === 'ACCEPTING');
    const questionId = activeQuestionSnapshot(r).id;
    expect(questionId).toBeDefined();

    const comments = Array.from({ length: 1_000 }, (_, index) => ({
      source: 'MOCK' as const,
      userId: `isolated-${index}`,
      displayName: `Người xem ${index}`,
      text: 'A',
      eventId: `isolated-event-${index}`,
    }));
    const broken = new Proxy(comments[500]!, {
      get(target, property, receiver) {
        if (property === 'text') throw new Error('fixture-only malformed comment');
        return Reflect.get(target, property, receiver);
      },
    });
    comments[500] = broken;
    (r as unknown as { ingestBatch: (batch: unknown[]) => void }).ingestBatch(comments as unknown[]);

    expect(r.metrics.accepted).toBe(999);
    expect(r.metrics.rejected.INVALID_EVENT).toBe(1);
    expect(await h.store.flushCommentPersistence(5_000)).toBe(true);
    expect(h.store.optionCounts(questionId!)).toEqual({ A: 999, B: 0, C: 0, D: 0 });
  });

  it('worker treo không làm timer chờ đĩa; đáp án RAM vẫn đủ để qua REVEAL đúng nhịp', async () => {
    const warnings: string[] = [];
    vi.spyOn(console, 'warn').mockImplementation((...args) => { warnings.push(args.map(String).join(' ')); });
    const scheduler = new ManualScheduler();
    const store = new Store(tempDbPath(), { commentPersistenceMode: 'worker', warn: (message) => warnings.push(message) });
    store.seedQuestions({ id: 'demo', name: 'Demo' }, makeQuestions(15), scheduler.now());
    const adapter = new MockAdapter();
    const quiz = await buildApp({ store, scheduler, adminToken: TOKEN, adapterFactory: () => adapter });
    const h = await createSession({ scheduler, store, adapter, quiz });
    open.push(h);
    await command(h, { type: 'OPEN_LOBBY' });
    await command(h, { type: 'START_ROUND' });
    const r = rt(h);
    runUntil(h, () => r.engine.state === 'ACCEPTING');
    const roundId = r.engine.round!.roundId;
    const activeQuestion = activeQuestionSnapshot(r);
    const questionId = activeQuestion.id;
    // Keep the worker alive but hold dispatch/ACK so its payload stays queued.
    const writer = (h.store as unknown as { commentBatchWriter: {
      pauseDispatchForTest: () => void; resumeDispatchForTest: () => void;
    } }).commentBatchWriter;
    writer.pauseDispatchForTest();
    const correctOption = activeQuestion.correctOptionId;
    h.adapter.emitBatch([{ userId: 'fallback-answer', displayName: 'Người xem', text: correctOption, eventId: 'fallback-answer' }]);
    expect(h.store.hasPendingCommentPersistence).toBe(true);
    const startedAt = performance.now();
    const deadline = r.engine.timer?.deadlineMs;
    expect(deadline).toBeTypeOf('number');
    h.scheduler.advance(deadline! - h.scheduler.now() + 1);
    await waitForReal(() => r.engine.state === 'REVEAL', 100);

    expect(performance.now() - startedAt).toBeLessThan(100);
    expect(h.store.hasPendingCommentPersistence).toBe(true);
    expect(h.store.optionCounts(questionId!)[correctOption]).toBe(1);
    expect(warnings.some((message) => message.includes('sau 15 giây'))).toBe(false);
    writer.resumeDispatchForTest();
    expect(await h.store.flushCommentPersistence(5_000)).toBe(true);
    expect(h.store.hasPendingCommentPersistence).toBe(false);
    expect(h.store.optionCounts(questionId!)[correctOption]).toBe(1);
    expect(h.store.rankedStandings(roundId).find((entry) => entry.playerId === 'MOCK:fallback-answer'))
      .toMatchObject({ correctCount: 1, score: expect.any(Number) });
  });

  it('không kẹt READING khi comment mới vào hàng đợi trong lúc chờ worker ACK', async () => {
    const h = await createSession(await bootWithWorker(15), { mcVoiceEnabled: true });
    open.push(h);
    await command(h, { type: 'OPEN_LOBBY' });
    await command(h, { type: 'START_ROUND' });
    const r = rt(h);
    runUntil(h, () => r.engine.state === 'READING');

    const readingDeadline = r.engine.timer?.deadlineMs;
    const roundId = r.engine.round!.roundId;
    const questionId = activeQuestionSnapshot(r).id;
    expect(readingDeadline).toBeTypeOf('number');
    expect(questionId).toBeDefined();

    // The timer fires at deadline - 1 ms. Queue one accepted comment before it,
    // then another immediately after the first flush starts but before its ACK.
    h.adapter.emitBatch([{ userId: 'flush-before', displayName: 'Before', text: 'A', eventId: 'flush-before' }]);
    expect(h.store.hasPendingCommentPersistence).toBe(true);
    h.scheduler.setTimeout(() => {
      h.adapter.emitBatch([{ userId: 'flush-during', displayName: 'During', text: 'B', eventId: 'flush-during' }]);
    }, readingDeadline! - h.scheduler.now() + 1);
    h.scheduler.advance(readingDeadline! - h.scheduler.now() + 2);

    expect(r.metrics.accepted).toBe(2);
    await waitForReal(() => r.engine.state === 'ACCEPTING');
    expect(await r.flushCommentPersistence()).toBe(true);
    expect(h.store.optionCounts(questionId!)).toEqual({ A: 1, B: 1, C: 0, D: 0 });
  });

  it.each([10_000, 20_000])('%i đáp án dồn trong 2 giây: không mất, đếm lặp hoặc lệch Top 10', async (playerCount) => {
    const h = await createSession(await bootWithWorker(15));
    open.push(h);
    await command(h, { type: 'OPEN_LOBBY' });
    await command(h, { type: 'START_ROUND' });
    const r = rt(h);
    runUntil(h, () => r.engine.state === 'ACCEPTING');

    const roundId = r.engine.round!.roundId;
    const questionId = activeQuestionSnapshot(r).id;
    const burst = Array.from({ length: playerCount }, (_, index) => ({
      userId: `burst-${String(index).padStart(5, '0')}`,
      displayName: `Người xem ${index}`,
      text: 'A',
      eventId: `burst-event-${index}`,
    }));
    const startedAt = performance.now();
    const eventLoopDelay = monitorEventLoopDelay({ resolution: 10 });
    eventLoopDelay.enable();
    const batchLatencies: number[] = [];
    const ingestLatencies: number[] = [];
    const beginBatchLatencies: number[] = [];
    const commitBatchLatencies: number[] = [];
    const audienceLatencies: number[] = [];
    const originalBeginBatch = h.store.beginCommentBatch.bind(h.store);
    h.store.beginCommentBatch = (input) => {
      const started = performance.now();
      try { return originalBeginBatch(input); }
      finally { beginBatchLatencies.push(performance.now() - started); }
    };
    const runtimeInternals = r as unknown as { ingestInternal: (...args: any[]) => unknown };
    const originalIngestInternal = runtimeInternals.ingestInternal.bind(r);
    runtimeInternals.ingestInternal = (...args) => {
      const started = performance.now();
      try { return originalIngestInternal(...args); }
      finally { ingestLatencies.push(performance.now() - started); }
    };
    const originalCommitBatch = h.store.commitCommentBatch.bind(h.store);
    h.store.commitCommentBatch = () => {
      const started = performance.now();
      try { return originalCommitBatch(); }
      finally { commitBatchLatencies.push(performance.now() - started); }
    };
    const audience = (r as unknown as { audience: { onAccepted: (...args: any[]) => boolean } }).audience;
    const originalOnAccepted = audience.onAccepted.bind(audience);
    audience.onAccepted = (...args) => {
      const started = performance.now();
      try { return originalOnAccepted(...args); }
      finally { audienceLatencies.push(performance.now() - started); }
    };
    const batchCount = 200;
    const batchSize = burst.length / batchCount;
    await Promise.all(Array.from({ length: batchCount }, (_, index) => new Promise<void>((resolve) => {
      setTimeout(() => {
        const batchStartedAt = performance.now();
        h.adapter.emitBatch(burst.slice(index * batchSize, (index + 1) * batchSize));
        batchLatencies.push(performance.now() - batchStartedAt);
        resolve();
      }, index * 10);
    })));
    eventLoopDelay.disable();
    batchLatencies.sort((a, b) => a - b);
    const ingestSorted = ingestLatencies.sort((a, b) => a - b);
    console.log(`[load] ${playerCount.toLocaleString('vi-VN')} answers / 2 s input: accepted=${r.metrics.accepted}, callback p99=${pct(batchLatencies, 99).toFixed(1)} ms max=${batchLatencies.at(-1)!.toFixed(1)} ms avg=${(batchLatencies.reduce((sum, value) => sum + value, 0) / batchLatencies.length).toFixed(1)} ms; event-loop p99=${(eventLoopDelay.percentile(99) / 1e6).toFixed(1)} ms max=${(eventLoopDelay.max / 1e6).toFixed(1)} ms; ingest p99=${pct(ingestSorted, 99).toFixed(3)} ms avg=${(ingestSorted.reduce((sum, value) => sum + value, 0) / ingestSorted.length).toFixed(3)} ms; elapsed=${(performance.now() - startedAt).toFixed(1)} ms`);
    console.log(`[load-prof] beginBatch p99=${pct(beginBatchLatencies.sort((a, b) => a - b), 99).toFixed(1)} ms; commitBatch p99=${pct(commitBatchLatencies.sort((a, b) => a - b), 99).toFixed(3)} ms; audience p99=${pct(audienceLatencies.sort((a, b) => a - b), 99).toFixed(3)} ms`);
    expect(r.metrics.accepted).toBe(playerCount);
    expect(pct(batchLatencies, 99)).toBeLessThan(100);
    expect(batchLatencies.at(-1)!).toBeLessThan(250);
    expect(eventLoopDelay.percentile(99) / 1e6).toBeLessThan(100);
    expect(eventLoopDelay.max / 1e6).toBeLessThan(250);
    expect(h.store.optionCounts(questionId!)).toEqual({ A: playerCount, B: 0, C: 0, D: 0 });
    expect(await r.flushCommentPersistence()).toBe(true);

    const duplicateCount = Math.min(100, playerCount);
    h.adapter.emitBatch(burst.slice(0, duplicateCount));
    expect(r.metrics.accepted).toBe(playerCount);
    expect(r.metrics.rejected.DUPLICATE_EVENT).toBe(duplicateCount);

    runUntil(h, () => r.engine.state === 'REVEAL');
    await h.store.flushCommentPersistence(5_000);
    h.adapter.emit({ userId: 'late-user', displayName: 'Người đến muộn', text: 'A', eventId: 'late-event' });
    expect(r.metrics.accepted).toBe(playerCount);
    expect(h.store.participantCount(roundId)).toBe(playerCount);

    const reference = referenceScores(h.store, roundId);
    expect(storedScores(h.store, roundId)).toEqual(reference);
    const expectedTop10 = [...reference]
      .map(([playerId, score]) => ({ playerId, score: score.score, correctCount: score.correct }))
      .sort((a, b) => b.score - a.score || b.correctCount - a.correctCount || (a.playerId < b.playerId ? -1 : a.playerId > b.playerId ? 1 : 0))
      .slice(0, 10);
    expect(h.store.rankedStandings(roundId).slice(0, 10).map(({ playerId, score, correctCount }) => ({ playerId, score, correctCount })))
      .toEqual(expectedTop10);
  }, 120_000);

  it('500 người chơi × (1 đáp án + 2 spam) trong một câu: không mất, không trùng, độ trễ xử lý thấp', async () => {
    const h = await createSession(await bootWithWorker(15));
    open.push(h);
    await command(h, { type: 'OPEN_LOBBY' });
    await command(h, { type: 'START_ROUND' });
    const r = rt(h);
    runUntil(h, () => r.engine.state === 'ACCEPTING');

    const batchLatencies: number[] = [];
    const opts = ['A', 'B', 'C', 'D'];
    let sent = 0;
    const originalEmitBatch = h.adapter.emitBatch.bind(h.adapter);
    h.adapter.emitBatch = (comments) => {
      const startedAt = performance.now();
      const result = originalEmitBatch(comments);
      batchLatencies.push(performance.now() - startedAt);
      return result;
    };
    let batch: Parameters<typeof h.adapter.emitBatch>[0][number][] = [];
    const deliver = () => {
      if (!batch.length) return;
      h.adapter.emitBatch(batch);
      batch = [];
    };
    // 1500 comment trải đều 10 s ảo = 150 comment/s (vượt mục tiêu burst 100/s)
    for (let i = 0; i < 1500; i++) {
      const player = i % 500;
      batch.push({ userId: `load-${player}`, displayName: `Tải ${player}`, text: opts[(player + Math.floor(i / 500)) % 4]!, eventId: `ev-${i}` });
      sent++;
      if (i % 15 === 14) {
        deliver();
        h.scheduler.advance(100);
      }
    }
    deliver();
    batchLatencies.sort((a, b) => a - b);
    const p50 = pct(batchLatencies, 50);
    const p99 = pct(batchLatencies, 99);
    const max = batchLatencies.at(-1)!;
    console.log(`[load] ${sent} comment / ${batchLatencies.length} batch, callback p50=${p50.toFixed(3)} ms p99=${p99.toFixed(3)} ms max=${max.toFixed(3)} ms`);

    expect(r.metrics.accepted).toBe(500);
    expect(r.metrics.rejected.DUPLICATE_ANSWER).toBe(1000);
    expect(p99).toBeLessThan(100);
    expect(max).toBeLessThan(250);
    expect(await r.flushCommentPersistence()).toBe(true);

    runUntil(h, () => r.engine.state === 'REVEAL');
    const rid = r.engine.round!.roundId;
    await h.store.flushCommentPersistence(5_000);
    const ref = referenceScores(h.store, rid);
    expect(storedScores(h.store, rid)).toEqual(ref);
    expect(ref.size).toBe(500);
  });
});
