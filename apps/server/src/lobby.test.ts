import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CreateSessionRequestSchema, type CommandBody, type QuestionSnapshot, type RawComment } from '@quiz/contracts';
import { rankPlayers } from '@quiz/quiz-core';
import { ManualScheduler, MockAdapter } from '@quiz/live-adapters';
import { DEMO_PACK, DEMO_QUESTIONS } from '../../../fixtures/questions';
import { Store } from '@quiz/persistence';
import { SessionRuntime } from './runtime';
import { testTempRootAsync } from '../../../tests/support/tempRoot';

type Harness = {
  root: string;
  runtime: SessionRuntime;
  scheduler: ManualScheduler;
  store: Store;
  adapter: MockAdapter;
  setPreflightStatus: (status: 'PASS' | 'WARN' | 'FAIL') => void;
};
type PendingComment = { comment: RawComment; receivedAtMs: number; benchBatchId: string | null; benchEmitAtMs?: number | null };
type RuntimeInternals = {
  preparedLobbyRound: { selection: { snapshots: QuestionSnapshot[] } } | null;
  readyQuestionVoiceKeys: Set<string>;
  questionVoiceKey(snapshot: QuestionSnapshot): string;
  lobbyOpenedAtMs: number | null;
  lobbyAutoStartGatesPass(now: number): boolean;
  roundScores: Map<string, { playerId: string; score: number; correctCount: number; streak: number }>;
  roundPlayersWithStreak: Set<string>;
  correctAnswerRowsByQuestion: Map<string, Array<{ answerId: number; playerId: string; option: string; receivedAtMs: number }>>;
  throne: { correctElapsedMs: Map<string, number> };
  roundTotalsForPersistence(): IterableIterator<{ playerId: string; score: number; correctCount: number; streak: number }>;
  roundPlayerNames: Map<string, string>;
  ranked: Array<{ playerId: string; score: number; correctCount: number; displayName: string; rank: number; tied: boolean }>;
  rankRound(changedPlayerIds?: ReadonlySet<string>): void;
  pendingCommentIngest: PendingComment[];
  pendingCommentIngestOffset: number;
  processPendingCommentIngest(): void;
  ingestBatchChunk(comments: PendingComment[], tickStartedAt: number): number;
};

const opened: Harness[] = [];

afterEach(async () => {
  for (const item of opened.splice(0)) {
    item.runtime.dispose();
    await item.store.closeAsync();
    await rm(item.root, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  }
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function makeRuntime(options: { worker?: boolean; fastTimers?: boolean; singleComments?: boolean } = {}): Promise<Harness> {
  const root = await testTempRootAsync('lobby-seat-');
  const store = new Store(join(root, 'quiz.db'), { commentPersistenceMode: options.worker ? 'worker' : 'sync' });
  const scheduler = new ManualScheduler();
  store.seedQuestions(DEMO_PACK, DEMO_QUESTIONS, scheduler.now());
  const adapter = new MockAdapter();
  const runtimeAdapter = options.singleComments ? {
    source: adapter.source,
    connect: () => adapter.connect(),
    disconnect: () => adapter.disconnect(),
    status: () => adapter.status(),
    onComment: (callback: Parameters<MockAdapter['onComment']>[0]) => adapter.onComment(callback),
    onStatus: (callback: Parameters<MockAdapter['onStatus']>[0]) => adapter.onStatus(callback),
    healthCheck: () => adapter.healthCheck(),
  } : adapter;
  let preflightStatus: 'PASS' | 'WARN' | 'FAIL' = 'PASS';
  const runtime = await SessionRuntime.create({
    store,
    scheduler,
    adapter: runtimeAdapter,
    preflight: () => ({ checks: [{ id: 'test', status: preflightStatus, reason: 'mock' }] }),
  }, CreateSessionRequestSchema.parse({
    name: 'Lobby seat test',
    config: {
      mode: 'MOCK', packId: DEMO_PACK.id, allowDemoQuestions: true, questionsPerRound: 10,
      mcVoiceEnabled: options.fastTimers === true,
      ...(options.fastTimers ? { timings: {
        prepareMs: 500, answerMs: 3_000, revealMs: 500, leaderboardMs: 500, bigLeaderboardMs: 500,
        roundEndMs: 0, victoryMs: 1_000, intermissionMs: 1_000,
      } } : {}),
    },
  }));
  const harness = { root, runtime, scheduler, store, adapter, setPreflightStatus: (status: 'PASS' | 'WARN' | 'FAIL') => { preflightStatus = status; } };
  opened.push(harness);
  return harness;
}

function command(runtime: SessionRuntime, scheduler: ManualScheduler, body: CommandBody) {
  return runtime.dispatch({
    commandId: randomUUID(), expectedStateVersion: runtime.engine.stateVersion, operatorId: 'test-operator',
    requestedAtMs: scheduler.now(), command: body,
  });
}

function reserve(runtime: SessionRuntime, count: number, offset = 0) {
  for (let index = offset; index < offset + count; index += 1) {
    runtime.ingest({ source: 'MOCK', userId: `viewer-${index}`, displayName: `Viewer ${index}`, text: 'FF FREE FIRE!!!' });
  }
}

function internals(runtime: SessionRuntime) {
  return runtime as unknown as RuntimeInternals;
}

function stubImmediateQueue() {
  const scheduled: Array<() => void> = [];
  vi.stubGlobal('setImmediate', ((callback: () => void) => {
    scheduled.push(callback);
    return undefined as unknown as ReturnType<typeof setImmediate>;
  }) as typeof setImmediate);
  return {
    drain() {
      let turns = 0;
      while (scheduled.length > 0) {
        if (++turns > 10_000) throw new Error('setImmediate queue did not drain.');
        scheduled.shift()!();
      }
    },
  };
}

async function openLobby(harness: Harness) {
  const { runtime, scheduler } = harness;
  expect(command(runtime, scheduler, { type: 'OPEN_LOBBY' }).result.ok).toBe(true);
  await Promise.resolve();
}

describe('ghế giành được ở LOBBY', () => {
  it('trả mã từ chối theo từng batch mock ingest', async () => {
    const { runtime } = await makeRuntime();
    const { batchId } = runtime.mockCommentBatch([
      { userId: '', displayName: 'Invalid', text: 'FF', eventId: 'invalid-user' },
      { userId: 'valid-user', displayName: 'Valid', text: 'FF', eventId: 'valid-user' },
    ]);
    let status: ReturnType<SessionRuntime['mockCommentBatchStatus']> = null;
    await vi.waitFor(() => {
      status = runtime.mockCommentBatchStatus(batchId);
      expect(status?.done).toBe(true);
    }, { timeout: 2_000 });

    expect(status).toMatchObject({
      received: 2,
      rejectedByCode: { INVALID_EVENT: 1 },
      done: true,
    });
  });

  it('queues mock batches immediately, chunks by 250, and preserves FIFO across consecutive batches', async () => {
    const { runtime, adapter, scheduler } = await makeRuntime();
    const immediates = stubImmediateQueue();
    const emittedIds: string[] = [];
    const chunkSizes: number[] = [];
    const emitBatch = vi.spyOn(adapter, 'emitBatch').mockImplementation((comments) => {
      if (comments.length > 0) {
        chunkSizes.push(comments.length);
        emittedIds.push(...comments.map((comment) => comment.eventId ?? ''));
      }
      return MockAdapter.prototype.emitBatch.call(adapter, comments);
    });

    const empty = runtime.mockCommentBatch([]);
    const firstComments = Array.from({ length: 500 }, (_, index) => ({
      userId: `fifo-first-${index}`, displayName: `First ${index}`, text: 'FF', eventId: `first-${index}`,
    }));
    const secondComments = Array.from({ length: 3 }, (_, index) => ({
      userId: `fifo-second-${index}`, displayName: `Second ${index}`, text: 'FF', eventId: `second-${index}`,
    }));
    const first = runtime.mockCommentBatch(firstComments);
    const second = runtime.mockCommentBatch(secondComments);

    expect(empty.ok).toBe(true);
    expect(runtime.mockCommentBatchStatus(empty.batchId)).toMatchObject({ done: true, remaining: 0 });
    expect(first).toMatchObject({ ok: true, received: 500 });
    expect(second).toMatchObject({ ok: true, received: 3 });
    expect(emitBatch).not.toHaveBeenCalled();

    scheduler.advance(7);
    immediates.drain();

    expect(chunkSizes).toEqual([250, 250, 3]);
    expect(emittedIds).toEqual([
      ...firstComments.map((comment) => comment.eventId),
      ...secondComments.map((comment) => comment.eventId),
    ]);
    const firstStatus = runtime.mockCommentBatchStatus(first.batchId);
    const secondStatus = runtime.mockCommentBatchStatus(second.batchId);
    expect(firstStatus).toMatchObject({ done: true, remaining: 0, received: 500 });
    expect(secondStatus).toMatchObject({ done: true, remaining: 0, received: 3 });
    expect(firstStatus?.mockQueueWaitMs).toMatchObject({ count: 2, p50: 7, p99: 7, max: 7 });
    expect(firstStatus?.mockQueueWaitMsSamples).toEqual([7, 7]);
  });

  it('finishes a bench batch with an error if the mock adapter refuses a later chunk', async () => {
    const { runtime, adapter } = await makeRuntime();
    const immediates = stubImmediateQueue();
    const emitBatch = vi.spyOn(adapter, 'emitBatch');
    const realEmitBatch = MockAdapter.prototype.emitBatch.bind(adapter);
    let nonEmptyCalls = 0;
    emitBatch.mockImplementation((comments) => {
      if (comments.length > 0 && ++nonEmptyCalls === 2) return false;
      return realEmitBatch(comments);
    });
    const comments = Array.from({ length: 500 }, (_, index) => ({
      userId: `refused-${index}`, displayName: `Refused ${index}`, text: 'FF', eventId: `refused-${index}`,
    }));

    const queued = runtime.mockCommentBatch(comments);
    expect(queued).toMatchObject({ ok: true, received: 500 });
    expect(emitBatch).not.toHaveBeenCalled();

    immediates.drain();

    expect(nonEmptyCalls).toBe(2);
    expect(runtime.mockCommentBatchStatus(queued.batchId)).toMatchObject({
      done: true, remaining: 0, received: 250, error: 'Mock adapter did not accept the benchmark batch.',
    });
  });

  it('chia 200 comment theo lát 8 ms, giữ nguyên thứ tự và xử lý đủ số', async () => {
    const harness = await makeRuntime();
    await openLobby(harness);
    const state = internals(harness.runtime);
    const comments: RawComment[] = Array.from({ length: 200 }, (_, index) => ({
      source: 'MOCK',
      userId: `slice-${index}`,
      displayName: `Slice ${index}`,
      text: 'FF FREE FIRE!!!',
      eventId: `slice-event-${index}`,
    }));
    state.pendingCommentIngest = comments.map((comment) => ({
      comment,
      receivedAtMs: harness.scheduler.now(),
      benchBatchId: null,
    }));
    state.pendingCommentIngestOffset = 0;

    const scheduled: Array<() => void> = [];
    vi.stubGlobal('setImmediate', ((callback: () => void) => {
      scheduled.push(callback);
      return undefined as unknown as ReturnType<typeof setImmediate>;
    }) as typeof setImmediate);
    let elapsedMs = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => elapsedMs);
    const processedIds: string[] = [];
    const chunkSizes: number[] = [];
    vi.spyOn(state, 'ingestBatchChunk').mockImplementation((chunk) => {
      chunkSizes.push(chunk.length);
      processedIds.push(...chunk.map(({ comment }) => comment.userId));
      elapsedMs += 4;
      return chunk.length;
    });

    state.processPendingCommentIngest();
    const sliceDurations: number[] = [];
    while (scheduled.length > 0) {
      const callback = scheduled.shift()!;
      const startedAt = elapsedMs;
      callback();
      sliceDurations.push(elapsedMs - startedAt);
      expect(sliceDurations.length).toBeLessThanOrEqual(10);
    }

    expect(processedIds).toEqual(comments.map((comment) => comment.userId));
    expect(chunkSizes).toEqual(Array(8).fill(25));
    expect(sliceDurations).toEqual([8, 8, 8, 8]);
    expect(state.pendingCommentIngest).toEqual([]);
    expect(state.pendingCommentIngestOffset).toBe(0);
  });

  it('duy trì cùng thứ tự và hạng khi merge phần người chơi vừa đổi điểm', async () => {
    const harness = await makeRuntime();
    await openLobby(harness);
    const { runtime, scheduler } = harness;
    reserve(runtime, 4);
    expect(command(runtime, scheduler, { type: 'START_ROUND' }).result.ok).toBe(true);
    const state = internals(runtime);
    const totals = [
      { playerId: 'MOCK:viewer-0', score: 50, correctCount: 2, streak: 0 },
      { playerId: 'MOCK:viewer-1', score: 30, correctCount: 1, streak: 0 },
      { playerId: 'MOCK:viewer-2', score: 30, correctCount: 1, streak: 0 },
      { playerId: 'MOCK:viewer-3', score: 0, correctCount: 0, streak: 0 },
    ];
    state.roundScores = new Map(totals.map((total) => [total.playerId, total]));
    state.roundPlayerNames = new Map(totals.map((total) => [total.playerId, total.playerId]));
    const expected = () => rankPlayers(totals.map((total) => ({
      playerId: total.playerId,
      score: state.roundScores.get(total.playerId)!.score,
      correctCount: state.roundScores.get(total.playerId)!.correctCount,
      displayName: state.roundPlayerNames.get(total.playerId)!,
    })));

    state.rankRound();
    expect(state.ranked).toEqual(expected());

    state.roundScores.set('MOCK:viewer-2', { playerId: 'MOCK:viewer-2', score: 60, correctCount: 2, streak: 0 });
    state.rankRound(new Set(['MOCK:viewer-2']));
    expect(state.ranked).toEqual(expected());

    state.roundScores.set('MOCK:viewer-0', { playerId: 'MOCK:viewer-0', score: 30, correctCount: 1, streak: 0 });
    state.rankRound(new Set(['MOCK:viewer-0']));
    expect(state.ranked).toEqual(expected());
  });

  it('giữ chuỗi đúng liên tiếp và reset chuỗi khi bỏ lỡ câu hỏi', async () => {
    const harness = await makeRuntime({ fastTimers: true });
    await openLobby(harness);
    const { runtime, scheduler, store } = harness;
    reserve(runtime, 35);
    expect(command(runtime, scheduler, { type: 'START_ROUND' }).result.ok).toBe(true);
    const roundId = runtime.engine.round!.roundId;
    const playerId = 'MOCK:streak-player';

    const advanceUntilAccepting = (questionIndex: number) => {
      for (let step = 0; step < 30; step += 1) {
        if (runtime.engine.state === 'ACCEPTING' && runtime.engine.round?.questionIndex === questionIndex) return;
        const deadline = runtime.engine.timer?.deadlineMs;
        expect(deadline).not.toBeNull();
        scheduler.advance(Math.max(0, deadline! - scheduler.now()));
      }
      expect(runtime.engine.state).toBe('ACCEPTING');
      expect(runtime.engine.round?.questionIndex).toBe(questionIndex);
    };
    const closeCurrentQuestion = () => {
      const deadline = runtime.engine.timer?.deadlineMs;
      expect(deadline).not.toBeNull();
      scheduler.advance(Math.max(0, deadline! - scheduler.now()));
    };
    const answerCorrectly = (questionIndex: number) => {
      const question = store.roundQuestions(roundId)[questionIndex]!;
      scheduler.advance(250);
      expect(runtime.ingest({
        source: 'MOCK', userId: 'streak-player', displayName: 'Streak Player',
        text: question.snapshot.correctOptionId,
      })).toEqual({ accepted: true });
      return question;
    };

    advanceUntilAccepting(0);
    answerCorrectly(0);
    const firstQuestionInstanceId = runtime.engine.round!.questionInstanceIds[0]!;
    const state = internals(runtime);
    const elapsedBeforeReveal = state.throne.correctElapsedMs.get(playerId);
    expect(elapsedBeforeReveal).toBeGreaterThan(0);
    expect(state.correctAnswerRowsByQuestion.get(firstQuestionInstanceId)?.map((answer) => answer.playerId))
      .toEqual([playerId]);
    closeCurrentQuestion();
    expect(state.roundPlayersWithStreak.has(playerId)).toBe(true);
    expect(state.throne.correctElapsedMs.get(playerId)).toBe(elapsedBeforeReveal);
    const ranking = store.latestRankingSnapshot(roundId, 'QUESTION', firstQuestionInstanceId, 'FASTEST_CORRECT');
    expect(ranking?.entries.map((entry) => entry.playerId)).toEqual([playerId]);
    expect(ranking?.totalQualified).toBe(1);

    advanceUntilAccepting(1);
    closeCurrentQuestion(); // bỏ lỡ câu thứ hai
    expect(internals(runtime).roundPlayersWithStreak.has(playerId)).toBe(false);
    expect([...internals(runtime).roundTotalsForPersistence()].find((total) => total.playerId === playerId)?.streak).toBe(0);

    advanceUntilAccepting(2);
    answerCorrectly(2);
    closeCurrentQuestion();
    expect(internals(runtime).roundPlayersWithStreak.has(playerId)).toBe(true);
  });

  it('khôi phục đúng điểm sau restart giữa ACCEPTING dù round_players chưa ghi điểm từng câu', async () => {
    const harness = await makeRuntime();
    await openLobby(harness);
    const { runtime, scheduler, store } = harness;
    expect(command(runtime, scheduler, { type: 'START_ROUND' }).result.ok).toBe(true);
    const advanceUntil = (state: string) => {
      for (let step = 0; step < 30 && runtime.engine.state !== state; step += 1) {
        const deadline = runtime.engine.timer?.deadlineMs;
        expect(deadline).not.toBeNull();
        scheduler.advance(Math.max(0, deadline! - scheduler.now()));
      }
      expect(runtime.engine.state).toBe(state);
    };
    advanceUntil('ACCEPTING');

    const roundId = runtime.engine.round!.roundId;
    const questionId = runtime.engine.round!.questionInstanceIds[0]!;
    const playerId = 'MOCK:recover-scored-player';
    const correctOption = store.roundQuestions(roundId)[0]!.snapshot.correctOptionId;
    expect(runtime.ingest({ source: 'MOCK', userId: 'recover-scored-player', displayName: 'Recovered', text: correctOption })).toEqual({ accepted: true });
    const acceptedDeadline = runtime.engine.timer!.deadlineMs!;
    scheduler.advance(Math.max(0, acceptedDeadline - scheduler.now()));
    expect(runtime.engine.round!.closed).toContain(questionId);
    const scoreBeforeRestart = internals(runtime).roundScores.get(playerId)?.score;
    expect(scoreBeforeRestart).toBeGreaterThan(0);
    expect(store.raw.prepare(
      'SELECT score_reason AS reason, points FROM score_events WHERE round_id = ? AND question_instance_id = ? AND player_id = ?',
    ).all(roundId, questionId, playerId)).toEqual([{ reason: 'CORRECT_TOTAL', points: scoreBeforeRestart }]);
    expect(store.rankedStandings(roundId).find((entry) => entry.playerId === playerId)?.score).toBe(0);

    advanceUntil('ACCEPTING');
    expect(runtime.engine.round!.questionIndex).toBe(1);
    runtime.dispose();
    await store.closeAsync();

    const recoveredStore = new Store(join(harness.root, 'quiz.db'));
    const recoveredAdapter = new MockAdapter();
    harness.store = recoveredStore;
    harness.adapter = recoveredAdapter;
    harness.runtime = await SessionRuntime.recover(
      { store: recoveredStore, scheduler, adapter: recoveredAdapter },
      recoveredStore.getSession(runtime.id)!,
    );
    expect(internals(harness.runtime).roundScores.get(playerId)?.score).toBe(scoreBeforeRestart);
    expect(recoveredStore.rankedStandings(roundId).find((entry) => entry.playerId === playerId)?.score).toBe(0);
  });

  it('không chặn chuyển trạng thái cuối vòng khi worker bị treo và DB đang khóa', async () => {
    const harness = await makeRuntime({ worker: true, fastTimers: true, singleComments: true });
    const { runtime, scheduler, store, adapter } = harness;
    const writer = (store as unknown as { commentBatchWriter: {
      waitUntilReady(): Promise<void>;
      pauseDispatchForTest(): void;
      resumeDispatchForTest(): void;
    } }).commentBatchWriter;
    const fallback = vi.spyOn(store, 'fallbackCommentPersistenceToSync');
    await writer.waitUntilReady();
    await openLobby(harness);
    expect(await store.flushCommentPersistence(4_000)).toBe(true);
    reserve(runtime, 35);
    expect(await store.flushCommentPersistence(4_000)).toBe(true);
    expect(command(runtime, scheduler, { type: 'START_ROUND' }).result.ok).toBe(true);
    const roundId = runtime.engine.round!.roundId;
    expect(await store.flushCommentPersistence(4_000)).toBe(true);
    const correctOption = store.roundQuestions(roundId)[0]!.snapshot.correctOptionId;
    const lockStore = new Store(store.path);
    try {
      writer.pauseDispatchForTest();
      lockStore.raw.exec('BEGIN IMMEDIATE');
      const startedAt = performance.now();
      for (let step = 0; step < 300 && runtime.engine.state !== 'VICTORY'; step += 1) {
        scheduler.advance(1_000);
        if (runtime.engine.state === 'ACCEPTING' && runtime.metrics.accepted === 0)
          adapter.emit({ userId: 'stall-answer', displayName: 'Viewer', text: correctOption });
        await new Promise<void>((resolve) => setImmediate(resolve));
      }
      expect(runtime.engine.state).toBe('VICTORY');
      expect(runtime.engine.round?.questionIndex).toBe(9);
      expect(performance.now() - startedAt).toBeLessThan(500);
      scheduler.advance(1_000);
      expect(runtime.engine.state).not.toBe('VICTORY');
      expect(store.hasPendingCommentPersistence).toBe(true);
      expect(fallback).not.toHaveBeenCalled();
      lockStore.raw.exec('ROLLBACK');

      // Round-end persistence stays asynchronous; only the explicit shutdown path may fall back.
      await new Promise((resolve) => setTimeout(resolve, 5_300));
      expect(store.hasPendingCommentPersistence).toBe(true);
      expect(fallback).not.toHaveBeenCalled();
      writer.resumeDispatchForTest();
      // The worker drains every locked-round write as one durable backlog after
      // the test releases SQLite; allow slow CI disks to finish that backlog.
      expect(await store.flushCommentPersistence(30_000)).toBe(true);
      expect(store.answersForRound(roundId)).toHaveLength(1);
      expect(store.roundQuestions(roundId)).toHaveLength(10);
      expect(store.roundQuestions(roundId).every((question) => question.status === 'CLOSED')).toBe(true);
      expect(store.latestGameSnapshot(runtime.id)?.state).toBe(runtime.engine.state);
    } finally {
      if (lockStore.raw.inTransaction) lockStore.raw.exec('ROLLBACK');
      lockStore.close();
    }
  }, 60_000);

  it('fallback đồng bộ được bật rõ ràng cho nhánh tắt server', async () => {
    const harness = await makeRuntime({ worker: true });
    const { runtime, scheduler, store } = harness;
    const writer = (store as unknown as { commentBatchWriter: {
      waitUntilReady(): Promise<void>;
      pauseDispatchForTest(): void;
    } }).commentBatchWriter;
    const fallback = vi.spyOn(store, 'fallbackCommentPersistenceToSync');
    await writer.waitUntilReady();
    await openLobby(harness);
    reserve(runtime, 1);
    expect(command(runtime, scheduler, { type: 'START_ROUND' }).result.ok).toBe(true);
    const roundId = runtime.engine.round!.roundId;
    writer.pauseDispatchForTest();
    store.saveAudienceState(roundId, 1, { queue: ['pending'] }, scheduler.now());

    expect(await runtime.flushCommentPersistence(0, 'server-shutdown', true)).toBe(true);
    expect(fallback).toHaveBeenCalledTimes(1);
    expect(store.hasPendingCommentPersistence).toBe(false);
    expect(store.loadAudienceState(roundId)).toEqual({ queue: ['pending'] });
  });

  it('chỉ nhận cụm từ cấu hình, một ghế mỗi người, hàng chờ tràn và giữ ghế khi bắt đầu vòng', async () => {
    const harness = await makeRuntime();
    await openLobby(harness);
    const { runtime, scheduler, store } = harness;
    expect(runtime.ingest({ source: 'MOCK', userId: 'solo', displayName: 'Solo', text: 'free' })).toMatchObject({ accepted: false, reason: 'NOT_AN_ANSWER' });
    expect(runtime.ingest({ source: 'MOCK', userId: 'solo', displayName: 'Solo', text: 'FreeFire' })).toEqual({ accepted: true });
    runtime.ingest({ source: 'MOCK', userId: 'solo', displayName: 'Solo', text: 'free fire' });
    reserve(runtime, 35);

    const lobby = runtime.publicSnapshot().audience!;
    expect(lobby.seats.filter((seat) => seat.occupant !== null)).toHaveLength(30);
    expect(lobby.total).toBe(36);
    expect(lobby.queued).toBe(6);
    expect(runtime.metrics.accepted).toBe(0);

    expect(command(runtime, scheduler, { type: 'START_ROUND' }).result.ok).toBe(true);
    const roundId = runtime.engine.round!.roundId;
    const started = runtime.publicSnapshot().audience!;
    expect(started.seats.filter((seat) => seat.occupant !== null)).toHaveLength(30);
    expect(started.total).toBe(36);
    expect(started.queued).toBe(6);
    expect(started.seats[0]?.occupant?.safeDisplayName).toBe(lobby.seats[0]?.occupant?.safeDisplayName);
    // Mỗi người có nhân vật riêng ngay ở sảnh (không cùng một hình), và giữ nguyên khi vào vòng.
    const lobbyChars = lobby.seats.map((seat) => seat.occupant?.characterId);
    expect(new Set(lobbyChars).size).toBeGreaterThan(5);
    expect(started.seats.map((seat) => seat.occupant?.characterId)).toEqual(lobbyChars);
    expect(runtime.engine.round?.roundId).toBe(roundId);
    expect(runtime.publicSnapshot().participantCount).toBe(0);
    expect(store.answersForRound(roundId)).toEqual([]);
  });

  it('xếp batch lớn vào hàng đợi, cắt theo budget thời gian, vẫn chấm theo thời điểm nhận ban đầu', async () => {
    const harness = await makeRuntime();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await openLobby(harness);
    const { runtime, scheduler, store } = harness;
    expect(command(runtime, scheduler, { type: 'START_ROUND' }).result.ok).toBe(true);
    while (runtime.engine.state !== 'ACCEPTING') {
      const deadline = runtime.engine.timer?.deadlineMs;
      expect(deadline).not.toBeNull();
      scheduler.advance(Math.max(0, deadline! - scheduler.now()));
    }

    const roundId = runtime.engine.round!.roundId;
    const correctOption = store.roundQuestions(roundId)[0]!.snapshot.correctOptionId;
    const acceptDeadline = runtime.engine.timer!.deadlineMs!;
    const comments = Array.from({ length: 1_201 }, (_, index) => ({
      userId: `chunk-${index}`,
      displayName: `Chunk ${index}`,
      text: correctOption,
      eventId: `chunk-event-${index}`,
    }));
    expect(runtime.mockCommentBatch(comments).ok).toBe(true);
    expect(runtime.metrics.received).toBe(0);
    expect(runtime.engine.state).toBe('ACCEPTING');

    // The source deadline can elapse while pre-deadline chunks yield; their original receipt time still counts.
    scheduler.advance(acceptDeadline - scheduler.now() + 1);
    expect(runtime.engine.state).toBe('ACCEPTING');
    const lateComments = Array.from({ length: 1_201 }, (_, index) => ({
      userId: `late-${index}`,
      displayName: `Late ${index}`,
      text: correctOption,
      eventId: `late-event-${index}`,
    }));
    expect(runtime.mockCommentBatch(lateComments).ok).toBe(true);
    const totalReceived = comments.length + lateComments.length;
    let timerFiredBeforeLateQueueDrained = false;
    for (let turn = 0; turn < 100 && runtime.metrics.received < totalReceived; turn += 1) {
      await new Promise<void>((resolve) => setImmediate(resolve));
      if ((runtime.engine.state as string) === 'REVEAL' && runtime.metrics.received < totalReceived)
        timerFiredBeforeLateQueueDrained = true;
    }

    expect(runtime.metrics.received).toBe(totalReceived);
    expect(runtime.metrics.accepted).toBe(comments.length);
    expect(runtime.engine.state).toBe('REVEAL');
    expect(store.answersForRound(roundId)).toHaveLength(comments.length);
    expect(timerFiredBeforeLateQueueDrained).toBe(true);
    const characterRepairWarnings = warn.mock.calls.filter(([message]) =>
      String(message).includes('Missing character assignment repaired before public snapshot'));
    expect(characterRepairWarnings).toHaveLength(0);
  });

  it('chỉ qua cổng auto-start khi đủ ghế, sảnh đủ 30 giây, voice câu 1 sẵn sàng và preflight không FAIL', async () => {
    const harness = await makeRuntime();
    await openLobby(harness);
    const { runtime, scheduler, setPreflightStatus } = harness;
    reserve(runtime, 29);
    expect(command(runtime, scheduler, { type: 'SET_LOBBY_AUTO_START', enabled: true }).result.ok).toBe(true);
    const state = internals(runtime);
    state.lobbyOpenedAtMs = scheduler.now() - 30_000;
    const first = state.preparedLobbyRound!.selection.snapshots[0]!;
    state.readyQuestionVoiceKeys.add(state.questionVoiceKey(first));
    expect(state.lobbyAutoStartGatesPass(scheduler.now())).toBe(false);

    reserve(runtime, 1, 29);
    state.lobbyOpenedAtMs = scheduler.now() - 29_999;
    expect(state.lobbyAutoStartGatesPass(scheduler.now())).toBe(false);
    state.lobbyOpenedAtMs = scheduler.now() - 30_000;
    state.readyQuestionVoiceKeys.clear();
    expect(state.lobbyAutoStartGatesPass(scheduler.now())).toBe(false);
    state.readyQuestionVoiceKeys.add(state.questionVoiceKey(first));
    setPreflightStatus('FAIL');
    expect(state.lobbyAutoStartGatesPass(scheduler.now())).toBe(false);
    setPreflightStatus('WARN');
    expect(state.lobbyAutoStartGatesPass(scheduler.now())).toBe(true);
    setPreflightStatus('PASS');
    expect(state.lobbyAutoStartGatesPass(scheduler.now())).toBe(true);
  });

  it('hiện countdown, cho huỷ không đếm lại, và kết thúc bằng START_ROUND có audit system', async () => {
    const cancelled = await makeRuntime();
    await openLobby(cancelled);
    reserve(cancelled.runtime, 35);
    const cancelState = internals(cancelled.runtime);
    cancelState.lobbyOpenedAtMs = cancelled.scheduler.now() - 30_000;
    const cancelFirst = cancelState.preparedLobbyRound!.selection.snapshots[0]!;
    cancelState.readyQuestionVoiceKeys.add(cancelState.questionVoiceKey(cancelFirst));
    command(cancelled.runtime, cancelled.scheduler, { type: 'SET_LOBBY_AUTO_START', enabled: true });
    cancelled.scheduler.advance(1_000);
    expect(cancelled.runtime.publicSnapshot().lobbyCountdown).toEqual({ durationMs: 10_000, remainingMs: 10_000 });
    command(cancelled.runtime, cancelled.scheduler, { type: 'SET_LOBBY_AUTO_START', enabled: false });
    expect(cancelled.runtime.publicSnapshot().lobbyCountdown).toBeNull();
    cancelled.scheduler.advance(12_000);
    expect(cancelled.runtime.engine.state).toBe('LOBBY');

    const automatic = await makeRuntime();
    await openLobby(automatic);
    reserve(automatic.runtime, 35);
    const autoState = internals(automatic.runtime);
    autoState.lobbyOpenedAtMs = automatic.scheduler.now() - 30_000;
    const autoFirst = autoState.preparedLobbyRound!.selection.snapshots[0]!;
    autoState.readyQuestionVoiceKeys.add(autoState.questionVoiceKey(autoFirst));
    command(automatic.runtime, automatic.scheduler, { type: 'SET_LOBBY_AUTO_START', enabled: true });
    automatic.scheduler.advance(1_000);
    expect(automatic.runtime.publicSnapshot().lobbyCountdown?.remainingMs).toBe(10_000);
    automatic.scheduler.advance(10_000);
    expect(automatic.runtime.engine.state).toBe('PREPARE');
    const actions = automatic.store.history(automatic.runtime.id).actions;
    expect(actions).toContainEqual(expect.objectContaining({ commandType: 'START_ROUND', operatorId: 'system', accepted: true }));
    expect(automatic.store.answersForRound(automatic.runtime.engine.round!.roundId)).toEqual([]);
  });
});
