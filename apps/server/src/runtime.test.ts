import { mkdtemp, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CreateSessionRequestSchema, type CommandBody } from '@quiz/contracts';
import { ManualScheduler, MockAdapter, type LiveAdapter } from '@quiz/live-adapters';
import { Store } from '@quiz/persistence';
import { evaluateRoundAchievementSummary, type EngineInput } from '@quiz/quiz-core';
import { DEMO_PACK, DEMO_QUESTIONS } from '../../../fixtures/questions';
import { NameFilterStore } from './name-filter-store';
import { SessionRuntime } from './runtime';

type CapturedPublicSnapshot = { state: string; achievementSnapshots?: { scope: string; achievementId: string; entries: { metricValue: number }[]; aggregateCount?: number }[] };

type RuntimeFixture = {
  dataDir: string;
  scheduler: ManualScheduler;
  store: Store;
  adapter: MockAdapter;
  runtime: SessionRuntime;
};

async function createFinalReveal(options: {
  stopAtFirstAccepting?: boolean;
  commentPersistenceMode?: 'sync' | 'worker';
  initialPlayers?: number;
  questionsPerRound?: number;
  scoringMode?: 'KAHOOT' | 'CLASSIC';
  speedBonusMax?: number;
  withNameFilter?: boolean;
  withoutCommentBatch?: boolean;
} = {}): Promise<RuntimeFixture> {
  vi.stubEnv('QUIZ_BENCH_LOAD_ENDPOINT', '1');
  vi.stubEnv('QUIZ_BENCH_PROFILE_STEPS', '1');
  const dataDir = await mkdtemp(join(tmpdir(), 'quiz-runtime-round-end-'));
  const scheduler = new ManualScheduler();
  const store = new Store(join(dataDir, 'quiz.db'), { commentPersistenceMode: options.commentPersistenceMode });
  const adapter = new MockAdapter();
  const runtimeAdapter: LiveAdapter = options.withoutCommentBatch ? {
    source: adapter.source,
    connect: () => adapter.connect(),
    disconnect: () => adapter.disconnect(),
    status: () => adapter.status(),
    onComment: (callback) => adapter.onComment(callback),
    onStatus: (callback) => adapter.onStatus(callback),
    healthCheck: () => adapter.healthCheck(),
  } : adapter;
  const nameFilter = options.withNameFilter ? new NameFilterStore(dataDir, { now: () => scheduler.now() }) : undefined;
  store.seedQuestions(DEMO_PACK, DEMO_QUESTIONS, scheduler.now());
  const runtime = await SessionRuntime.create({
    store,
    scheduler,
    adapter: runtimeAdapter,
    preflight: () => ({ checks: [{ id: 'runtime-test', status: 'PASS', reason: 'mock' }] }),
    ...(nameFilter ? { nameFilter } : {}),
  }, CreateSessionRequestSchema.parse({
    name: 'Runtime ROUND_END test',
    config: {
      mode: 'MOCK',
      packId: DEMO_PACK.id,
      questionsPerRound: options.questionsPerRound ?? 10,
      allowDemoQuestions: true,
      seed: 7,
      leaderboardInterval: 5,
      ...(options.scoringMode ? { scoringMode: options.scoringMode } : {}),
      ...(options.speedBonusMax === undefined ? {} : { speedBonusMax: options.speedBonusMax }),
      timings: {
        prepareMs: 500,
        answerMs: 3_000,
        revealMs: 500,
        leaderboardMs: 500,
        bigLeaderboardMs: 500,
        roundEndMs: 500,
        victoryMs: 1_000,
        intermissionMs: 1_000,
      },
    },
  }));

  const sendCommand = (command: CommandBody) => runtime.dispatch({
    commandId: `runtime-test-${randomUUID()}`,
    expectedStateVersion: runtime.engine.stateVersion,
    operatorId: 'runtime-test',
    requestedAtMs: scheduler.now(),
    command,
  });
  expect(sendCommand({ type: 'OPEN_LOBBY' }).result.ok).toBe(true);
  await Promise.resolve();
  for (let index = 0; index < (options.initialPlayers ?? 10); index += 1) {
    runtime.ingest({ source: 'MOCK', userId: `viewer-${index}`, displayName: `Viewer ${index}`, text: 'FF FREE FIRE!!!' });
  }
  expect(sendCommand({ type: 'START_ROUND' }).result.ok).toBe(true);

  const answeredQuestions = new Set<string>();
  let advancedMs = 0;
  const questionsPerRound = options.questionsPerRound ?? 10;
  const finalReveal = () => runtime.engine.state === 'REVEAL' && runtime.engine.round?.closed.length === questionsPerRound;
  while (!finalReveal()) {
    if (options.stopAtFirstAccepting && runtime.engine.state === 'ACCEPTING')
      return { dataDir, scheduler, store, adapter, runtime };
    if (advancedMs >= 60_000) throw new Error(`Timeout waiting for final REVEAL (state=${runtime.engine.state})`);
    if (runtime.engine.state === 'ACCEPTING' && runtime.engine.round) {
      const questionId = runtime.engine.round.questionInstanceIds[runtime.engine.round.questionIndex];
      if (questionId && !answeredQuestions.has(questionId)) {
        answeredQuestions.add(questionId);
        const question = store.roundQuestions(runtime.engine.round.roundId).find((row) => row.id === questionId);
        if (!question) throw new Error(`Missing round question ${questionId}`);
        expect(runtime.ingest({
          source: 'MOCK', userId: 'viewer-0', displayName: 'Viewer 0', text: question.snapshot.correctOptionId,
        })).toEqual({ accepted: true });
      }
    }
    scheduler.advance(1_000);
    advancedMs += 1_000;
    if (runtime.engine.state === 'ERROR') throw new Error(`Runtime entered ERROR: ${JSON.stringify(runtime.engine.error)}`);
    if (!finalReveal()) await new Promise<void>((resolve) => setImmediate(resolve));
  }
  return { dataDir, scheduler, store, adapter, runtime };
}

async function advanceToRoundEnd(fixture: RuntimeFixture) {
  for (let step = 0; step < 20 && fixture.runtime.engine.state !== 'ROUND_END'; step += 1) {
    fixture.scheduler.advance(500);
    await new Promise<void>((resolve) => setImmediate(resolve));
  }
  expect(fixture.runtime.engine.state).toBe('ROUND_END');
}

async function advanceToAcceptingQuestion(fixture: RuntimeFixture, questionIndex: number) {
  for (let step = 0; step < 30; step += 1) {
    if (fixture.runtime.engine.state === 'ACCEPTING' && fixture.runtime.engine.round?.questionIndex === questionIndex) return;
    fixture.scheduler.advance(1_000);
    await new Promise<void>((resolve) => setImmediate(resolve));
    if (fixture.runtime.engine.state === 'ERROR') throw new Error(`Runtime entered ERROR: ${JSON.stringify(fixture.runtime.engine.error)}`);
  }
  throw new Error(`Timeout waiting for question ${questionIndex} (state=${fixture.runtime.engine.state}, index=${fixture.runtime.engine.round?.questionIndex})`);
}

function holdZeroDelayTimers(scheduler: ManualScheduler) {
  type Held = { handle: number; fn: () => void; cancelled: boolean };
  const held: Held[] = [];
  let holding = false;
  let nextHeldHandle = 0;
  const setTimeout = scheduler.setTimeout.bind(scheduler);
  const clearTimeout = scheduler.clearTimeout.bind(scheduler);
  const setSpy = vi.spyOn(scheduler, 'setTimeout').mockImplementation((fn, delayMs) => {
    if (holding && delayMs === 0) {
      const timer = { handle: ++nextHeldHandle, fn, cancelled: false };
      held.push(timer);
      return timer.handle;
    }
    return setTimeout(fn, delayMs);
  });
  const clearSpy = vi.spyOn(scheduler, 'clearTimeout').mockImplementation((handle) => {
    const timer = held.find((candidate) => candidate.handle === handle);
    if (timer) timer.cancelled = true;
    else clearTimeout(handle);
  });
  return {
    setHolding(value: boolean) { holding = value; },
    get pending() { return held.length; },
    runNext() {
      const timer = held.shift();
      if (!timer) throw new Error('No staged zero-delay timer');
      if (!timer.cancelled) timer.fn();
      return !timer.cancelled;
    },
    restore() { setSpy.mockRestore(); clearSpy.mockRestore(); },
  };
}

function roundStateForComparison(fixture: RuntimeFixture) {
  const internal = fixture.runtime as unknown as {
    ranked: unknown[];
    roundScores: Map<string, { playerId: string; score: number; correctCount: number; streak: number }>;
    roundPlayersWithStreak: Set<string>;
    roundLedgerRows: { playerId: string; reason: string; points: number }[];
    roundLeaderboardHistory: { entries: unknown[] }[];
  };
  return {
    ranked: internal.ranked,
    roundScores: [...internal.roundScores.values()].sort((a, b) => a.playerId.localeCompare(b.playerId)),
    roundPlayersWithStreak: [...internal.roundPlayersWithStreak].sort(),
    ledger: internal.roundLedgerRows.map(({ playerId, reason, points }) => ({ playerId, reason, points }))
      .sort((a, b) => a.playerId.localeCompare(b.playerId) || a.reason.localeCompare(b.reason) || a.points - b.points),
    history: internal.roundLeaderboardHistory.map((snapshot) => snapshot.entries),
    throne: (() => {
      const throne = fixture.runtime.publicSnapshot().throne;
      const holder = 'holder' in throne ? throne.holder : undefined;
      return {
        state: throne.state,
        holder: holder && {
          safeDisplayName: holder.safeDisplayName,
          score: holder.score,
          streak: holder.streak,
        },
      };
    })(),
  };
}

async function playRandomizedRound(fixture: RuntimeFixture, seed: number, forceSynchronousReveal: boolean) {
  const { runtime, scheduler, store } = fixture;
  if (store.usesCommentPersistenceWorker) expect(await store.flushCommentPersistence(30_000)).toBe(true);
  if (forceSynchronousReveal) {
    const internal = runtime as unknown as {
      prepareRevealThenApply(input: EngineInput, version: number): void;
      apply(input: EngineInput): unknown;
    };
    vi.spyOn(internal, 'prepareRevealThenApply').mockImplementation((input) => { internal.apply(input); });
  }
  let random = seed >>> 0;
  const next = () => {
    random = (Math.imul(random, 1_664_525) + 1_013_904_223) >>> 0;
    return random / 0x1_0000_0000;
  };
  const questionCount = runtime.engine.round!.questionInstanceIds.length;
  const questionRows = (runtime as unknown as {
    questionRows: Map<string, { snapshot: { correctOptionId: string; options: { id: string }[] } }>;
  }).questionRows;
  for (let questionIndex = 0; questionIndex < questionCount; questionIndex += 1) {
    await advanceToAcceptingQuestion(fixture, questionIndex);
    const questionId = runtime.engine.round!.questionInstanceIds[questionIndex]!;
    const question = questionRows.get(questionId);
    if (!question) throw new Error(`Missing round question ${questionId}`);
    const correct = question.snapshot.correctOptionId;
    const wrong = question.snapshot.options.find((option) => option.id !== correct)?.id;
    if (!wrong) throw new Error(`Missing wrong option for ${questionId}`);
    for (let player = 0; player < 300; player += 1) {
      if (player >= 240 && questionIndex < 3) continue;
      const roll = next();
      const optionId = questionIndex === 3 && player >= 240 ? correct
        : roll < 0.58 ? correct
          : roll < 0.84 ? wrong
            : null;
      if (optionId) runtime.ingest({
        source: 'MOCK',
        userId: `viewer-${player}`,
        displayName: `Viewer ${player}`,
        text: optionId,
        eventId: `parity-${seed}-${questionIndex}-${player}`,
      });
      if (player > 0 && player % 75 === 0) scheduler.advance(25);
    }
    const deadline = runtime.engine.timer?.deadlineMs;
    if (deadline === null || deadline === undefined) throw new Error(`Missing deadline for ${questionId}`);
    scheduler.advance(Math.max(0, deadline - scheduler.now()));
    if (runtime.engine.state !== 'REVEAL' || !runtime.engine.round?.closed.includes(questionId))
      throw new Error(`Question ${questionIndex} did not close (state=${runtime.engine.state})`);
  }
  expect(await store.flushCommentPersistence(30_000)).toBe(true);
  return roundStateForComparison(fixture);
}

function dispatchRuntimeCommand(fixture: RuntimeFixture, command: CommandBody) {
  return fixture.runtime.dispatch({
    commandId: `runtime-test-reveal-${randomUUID()}`,
    expectedStateVersion: fixture.runtime.engine.stateVersion,
    operatorId: 'runtime-test',
    requestedAtMs: fixture.scheduler.now(),
    command,
  });
}

async function stageWorkerRevealAtSecondSlice(fixture: RuntimeFixture, timers: ReturnType<typeof holdZeroDelayTimers>) {
  const { runtime, scheduler, store } = fixture;
  expect(runtime.engine.state).toBe('ACCEPTING');
  const questionId = runtime.engine.round!.questionInstanceIds[runtime.engine.round!.questionIndex]!;
  const question = (runtime as unknown as {
    questionRows: Map<string, { snapshot: { correctOptionId: string } }>;
  }).questionRows.get(questionId);
  expect(question).toBeDefined();
  if (store.usesCommentPersistenceWorker) expect(await store.flushCommentPersistence(30_000)).toBe(true);
  expect(runtime.ingest({
    source: 'MOCK', userId: 'viewer-0', displayName: 'Viewer 0',
    text: question!.snapshot.correctOptionId, eventId: `reveal-${randomUUID()}`,
  })).toEqual({ accepted: true });
  const deadline = runtime.engine.timer!.deadlineMs!;
  timers.setHolding(true);
  scheduler.advance(Math.max(0, deadline - scheduler.now()));
  expect(runtime.engine.state).toBe('ACCEPTING');
  expect(timers.pending).toBe(1);
  expect(timers.runNext()).toBe(true);
  expect(timers.pending).toBe(1);
  return questionId;
}

function capturePublicSnapshots(runtime: SessionRuntime) {
  const snapshots: CapturedPublicSnapshot[] = [];
  runtime.subscribe((batch) => {
    for (const item of batch) {
      if (item.audience === 'public' && item.message.type === 'STATE_SNAPSHOT')
        snapshots.push(item.message.payload as CapturedPublicSnapshot);
    }
  });
  return snapshots;
}

describe('Quiz ingest via LiveSession', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('uses ingest(c) for a sync runtime when the adapter has no native batch callback', async () => {
    const fixture = await createFinalReveal({
      stopAtFirstAccepting: true,
      commentPersistenceMode: 'sync',
      withoutCommentBatch: true,
    });
    const internal = fixture.runtime as unknown as {
      ingestBatch(comments: unknown[]): void;
      liveSession: { hasNativeCommentBatch: boolean };
    };
    const ingest = vi.spyOn(fixture.runtime, 'ingest');
    const ingestBatch = vi.spyOn(internal, 'ingestBatch');
    const receivedBefore = fixture.runtime.metrics.received;

    try {
      expect(fixture.runtime.engine.state).toBe('ACCEPTING');
      expect(internal.liveSession.hasNativeCommentBatch).toBe(false);
      fixture.adapter.emit({
        eventId: 'sync-single-ingest',
        userId: 'sync-single-ingest-player',
        displayName: 'Viewer sync',
        text: 'not an answer',
      });

      expect(ingest).toHaveBeenCalledOnce();
      expect(ingestBatch).not.toHaveBeenCalled();
      expect(fixture.runtime.metrics.received).toBe(receivedBefore + 1);
    } finally {
      fixture.runtime.dispose();
      await fixture.store.closeAsync().catch(() => {});
      await rm(fixture.dataDir, { recursive: true, force: true });
    }
  });

  it('leaves duplicate comment accounting to Quiz so DUPLICATE_EVENT telemetry is preserved', async () => {
    const fixture = await createFinalReveal({ stopAtFirstAccepting: true, commentPersistenceMode: 'sync' });
    const internal = fixture.runtime as unknown as {
      questionRows: Map<string, { snapshot: { correctOptionId: string } }>;
      liveSession: { metricsSnapshot(): { duplicateEvents: number; dedupeEntries: number } };
    };
    const questionId = fixture.runtime.engine.round!.questionInstanceIds[fixture.runtime.engine.round!.questionIndex]!;
    const question = internal.questionRows.get(questionId)!;
    const comment = {
      eventId: 'quiz-duplicate-event',
      userId: 'quiz-duplicate-player',
      displayName: 'Viewer duplicate',
      text: question.snapshot.correctOptionId,
    };
    const rejectedBefore = fixture.runtime.metrics.rejected.DUPLICATE_EVENT;

    try {
      fixture.adapter.emit(comment);
      fixture.adapter.emit(comment);

      expect(fixture.runtime.metrics.rejected.DUPLICATE_EVENT).toBe(rejectedBefore + 1);
      expect(internal.liveSession.metricsSnapshot()).toMatchObject({ duplicateEvents: 0, dedupeEntries: 0 });
    } finally {
      fixture.runtime.dispose();
      await fixture.store.closeAsync().catch(() => {});
      await rm(fixture.dataDir, { recursive: true, force: true });
    }
  });
});

describe('worker-backed REVEAL preparation', () => {
  afterEach(() => vi.unstubAllEnvs());

  it.each([
    { mode: 'KAHOOT' as const, speedBonusMax: 100 },
    { mode: 'CLASSIC' as const, speedBonusMax: 50 },
  ])('matches the synchronous path for 300 players and 15 questions with $mode scoring', async ({ mode, speedBonusMax }) => {
    let prepared: RuntimeFixture | undefined;
    let synchronous: RuntimeFixture | undefined;
    try {
      prepared = await createFinalReveal({
        stopAtFirstAccepting: true,
        commentPersistenceMode: 'worker',
        initialPlayers: 240,
        questionsPerRound: 15,
        scoringMode: mode,
        speedBonusMax,
      });
      synchronous = await createFinalReveal({
        stopAtFirstAccepting: true,
        commentPersistenceMode: 'worker',
        initialPlayers: 240,
        questionsPerRound: 15,
        scoringMode: mode,
        speedBonusMax,
      });
      const preparedState = await playRandomizedRound(prepared, 0x0515, false);
      const synchronousState = await playRandomizedRound(synchronous, 0x0515, true);
      expect(preparedState).toEqual(synchronousState);
    } finally {
      for (const fixture of [prepared, synchronous]) {
        if (!fixture) continue;
        fixture.runtime.dispose();
        await fixture.store.closeAsync().catch(() => {});
        await rm(fixture.dataDir, { recursive: true, force: true });
      }
    }
  }, 120_000);

  it('cancels the prepared timer on PAUSE and reveals exactly once after RESUME', async () => {
    const fixture = await createFinalReveal({ stopAtFirstAccepting: true, commentPersistenceMode: 'worker' });
    const timers = holdZeroDelayTimers(fixture.scheduler);
    try {
      const questionId = await stageWorkerRevealAtSecondSlice(fixture, timers);
      expect(dispatchRuntimeCommand(fixture, { type: 'PAUSE', reason: 'test between reveal slices' }).result.ok).toBe(true);
      expect(fixture.runtime.engine.state).toBe('PAUSED');
      expect(timers.runNext()).toBe(false);

      timers.setHolding(false);
      expect(dispatchRuntimeCommand(fixture, { type: 'RESUME', reason: 'test resume' }).result.ok).toBe(true);
      for (let step = 0; step < 10 && fixture.runtime.engine.state !== 'REVEAL'; step += 1) {
        const deadline = fixture.runtime.engine.timer?.deadlineMs;
        fixture.scheduler.advance(deadline === null || deadline === undefined ? 1_000 : Math.max(0, deadline - fixture.scheduler.now()));
        await new Promise<void>((resolve) => setImmediate(resolve));
      }
      expect(fixture.runtime.engine.state).toBe('REVEAL');
      const internal = fixture.runtime as unknown as {
        roundLeaderboardHistory: { questionInstanceId: string | null }[];
        roundLedgerRowsByQuestion: Map<string, { playerId: string; reason: string }[]>;
      };
      expect(internal.roundLeaderboardHistory.filter((entry) => entry.questionInstanceId === questionId)).toHaveLength(1);
      const ledger = internal.roundLedgerRowsByQuestion.get(questionId) ?? [];
      expect(ledger.length).toBeGreaterThan(0);
      expect(new Set(ledger.map((row) => `${row.playerId}:${row.reason}`)).size).toBe(ledger.length);
    } finally {
      timers.restore();
      fixture.runtime.dispose();
      await fixture.store.closeAsync().catch(() => {});
      await rm(fixture.dataDir, { recursive: true, force: true });
    }
  });

  it('does not score a question voided between the two worker-preparation slices', async () => {
    const fixture = await createFinalReveal({ stopAtFirstAccepting: true, commentPersistenceMode: 'worker' });
    const timers = holdZeroDelayTimers(fixture.scheduler);
    try {
      const questionId = await stageWorkerRevealAtSecondSlice(fixture, timers);
      expect(dispatchRuntimeCommand(fixture, { type: 'VOID_QUESTION', reason: 'test void between reveal slices' }).result.ok).toBe(true);
      expect(fixture.runtime.engine.round?.voided).toContain(questionId);
      expect(timers.runNext()).toBe(false);
      const internal = fixture.runtime as unknown as {
        roundScores: Map<string, { score: number }>;
        roundLedgerRowsByQuestion: Map<string, { points: number }[]>;
      };
      const playerId = (fixture.runtime as unknown as { roundAnswers: { playerId: string }[] }).roundAnswers[0]?.playerId;
      expect(playerId).toBeTruthy();
      expect(internal.roundScores.get(playerId!)?.score ?? 0).toBe(0);
      expect((internal.roundLedgerRowsByQuestion.get(questionId) ?? []).some((row) => row.points > 0)).toBe(false);
    } finally {
      timers.restore();
      fixture.runtime.dispose();
      await fixture.store.closeAsync().catch(() => {});
      await rm(fixture.dataDir, { recursive: true, force: true });
    }
  });

  it('freezes without REVEAL when the source connection is lost between slices', async () => {
    const fixture = await createFinalReveal({ stopAtFirstAccepting: true, commentPersistenceMode: 'worker' });
    const timers = holdZeroDelayTimers(fixture.scheduler);
    try {
      const questionId = await stageWorkerRevealAtSecondSlice(fixture, timers);
      fixture.adapter.simulateConnectionLoss();
      expect(fixture.runtime.engine.state).toBe('CONNECTION_INTERRUPTED');
      expect(timers.runNext()).toBe(false);
      expect(fixture.runtime.engine.round?.closed).not.toContain(questionId);
      expect((fixture.runtime as unknown as { roundLeaderboardHistory: { questionInstanceId: string | null }[] })
        .roundLeaderboardHistory.filter((entry) => entry.questionInstanceId === questionId)).toHaveLength(0);
    } finally {
      timers.restore();
      fixture.runtime.dispose();
      await fixture.store.closeAsync().catch(() => {});
      await rm(fixture.dataDir, { recursive: true, force: true });
    }
  });

  it('queues a comment received at the deadline until prep ends, then rejects it as NOT_ACCEPTING', async () => {
    const fixture = await createFinalReveal({ stopAtFirstAccepting: true, commentPersistenceMode: 'worker' });
    const timers = holdZeroDelayTimers(fixture.scheduler);
    try {
      await fixture.adapter.connect();
      const questionId = await stageWorkerRevealAtSecondSlice(fixture, timers);
      const before = fixture.runtime.metrics.accepted;
      const question = (fixture.runtime as unknown as {
        questionRows: Map<string, { snapshot: { correctOptionId: string } }>;
      }).questionRows.get(questionId)!;
      const late = {
        userId: 'late-at-deadline', displayName: 'Late viewer', text: question.snapshot.correctOptionId,
        eventId: `late-${randomUUID()}`,
      };
      expect(fixture.adapter.emit(late)).toBe(true);
      const internal = fixture.runtime as unknown as {
        revealPrep: unknown;
        pendingCommentIngest: { comment: { userId: string } }[];
        roundAnswersByQuestion: Map<string, { playerId: string }[]>;
      };
      expect(internal.revealPrep).toBeTruthy();
      expect(internal.pendingCommentIngest.some((item) => item.comment.userId === late.userId)).toBe(true);
      expect(timers.runNext()).toBe(true);
      await new Promise<void>((resolve) => setImmediate(resolve));
      expect(fixture.runtime.engine.state).toBe('REVEAL');
      expect(fixture.runtime.metrics.accepted).toBe(before);
      expect((internal.roundAnswersByQuestion.get(questionId) ?? []).some((answer) => answer.playerId.includes(late.userId))).toBe(false);
      expect(fixture.runtime.ingest({ source: 'MOCK', ...late })).toEqual({ accepted: false, reason: 'NOT_ACCEPTING' });
    } finally {
      timers.restore();
      fixture.runtime.dispose();
      await fixture.store.closeAsync().catch(() => {});
      await rm(fixture.dataDir, { recursive: true, force: true });
    }
  });

  it('falls back to the filtered rank when name rules change between slices', async () => {
    const fixture = await createFinalReveal({ stopAtFirstAccepting: true, commentPersistenceMode: 'worker', withNameFilter: true });
    const timers = holdZeroDelayTimers(fixture.scheduler);
    try {
      const questionId = await stageWorkerRevealAtSecondSlice(fixture, timers);
      const internal = fixture.runtime as unknown as {
        deps: { nameFilter?: NameFilterStore };
        roundAnswers: { playerId: string }[];
        roundPlayerNames: Map<string, string>;
        ranked: { playerId: string; displayName: string }[];
      };
      const filter = internal.deps.nameFilter;
      expect(filter).toBeDefined();
      filter!.addRule({ term: 'Viewer', match: 'word', group: 'PROFANITY', severity: 'HIGH' });
      fixture.runtime.refreshNameFilter(false);
      expect(timers.runNext()).toBe(true);
      expect(fixture.runtime.engine.state).toBe('REVEAL');
      const playerId = internal.roundAnswers[0]!.playerId;
      const safeName = internal.roundPlayerNames.get(playerId);
      expect(safeName).toBeTruthy();
      expect(safeName).not.toBe('Viewer 0');
      expect(internal.ranked.find((entry) => entry.playerId === playerId)?.displayName).toBe(safeName);
      expect(fixture.runtime.engine.round?.closed).toContain(questionId);
    } finally {
      timers.restore();
      fixture.runtime.dispose();
      await fixture.store.closeAsync().catch(() => {});
      await rm(fixture.dataDir, { recursive: true, force: true });
    }
  });

  it('does not apply either preparation slice after runtime disposal', async () => {
    const fixture = await createFinalReveal({ stopAtFirstAccepting: true, commentPersistenceMode: 'worker' });
    const timers = holdZeroDelayTimers(fixture.scheduler);
    try {
      const questionId = await stageWorkerRevealAtSecondSlice(fixture, timers);
      fixture.runtime.dispose();
      expect(timers.runNext()).toBe(false);
      expect(fixture.runtime.engine.state).toBe('ACCEPTING');
      expect(fixture.runtime.engine.round?.closed).not.toContain(questionId);
    } finally {
      timers.restore();
      fixture.runtime.dispose();
      await fixture.store.closeAsync().catch(() => {});
      await rm(fixture.dataDir, { recursive: true, force: true });
    }
  });

  it('recovers an ACCEPTING question from the database and scores the persisted answer once', async () => {
    let fixture = await createFinalReveal({ stopAtFirstAccepting: true, commentPersistenceMode: 'worker' });
    try {
      const { runtime, scheduler } = fixture;
      const liveSession = (runtime as unknown as { liveSession: { recordWriteQueueLatency: (latencyMs: number) => void } }).liveSession;
      const recordQueueLatency = vi.spyOn(liveSession, 'recordWriteQueueLatency');
      expect(await runtime.flushCommentPersistence(30_000)).toBe(true);
      expect(recordQueueLatency).toHaveBeenCalledWith(expect.any(Number));
      const internal = runtime as unknown as { questionRows: Map<string, { snapshot: { correctOptionId: string } }> };
      const questionId = runtime.engine.round!.questionInstanceIds[runtime.engine.round!.questionIndex]!;
      const question = internal.questionRows.get(questionId)!;
      const persistedEventId = `recovery-${randomUUID()}`;
      expect(runtime.ingest({
        source: 'MOCK', userId: 'viewer-0', displayName: 'Viewer 0',
        text: question.snapshot.correctOptionId, eventId: persistedEventId,
      })).toEqual({ accepted: true });
      expect(await runtime.flushCommentPersistence(30_000)).toBe(true);
      const sessionId = runtime.session.id;
      const databasePath = fixture.store.path;
      runtime.dispose();
      await fixture.store.closeAsync();

      const store = new Store(databasePath, { commentPersistenceMode: 'worker' });
      const adapter = new MockAdapter();
      const recoveredRow = store.getSession(sessionId);
      expect(recoveredRow).toBeTruthy();
      const recovered = await SessionRuntime.recover({ store, scheduler, adapter }, recoveredRow!);
      fixture = { ...fixture, runtime: recovered, store, adapter };
      expect(recovered.engine.state).toBe('PAUSED');
      await adapter.connect();
      expect(dispatchRuntimeCommand(fixture, { type: 'RESOLVE_RECOVERY', decision: 'RESUME', reason: 'resume accepting test' }).result.ok).toBe(true);
      const deadline = recovered.engine.timer?.deadlineMs;
      expect(deadline).toBeDefined();
      expect(recovered.ingest({
        source: 'MOCK', userId: 'viewer-0', displayName: 'Viewer 0',
        text: question.snapshot.correctOptionId, eventId: persistedEventId,
      })).toEqual({ accepted: false, reason: 'DUPLICATE_EVENT' });
      scheduler.advance(Math.max(0, deadline! - scheduler.now()));
      expect(recovered.engine.state).toBe('REVEAL');
      const recoveredInternal = recovered as unknown as {
        roundScores: Map<string, { score: number }>;
        roundAnswers: { playerId: string }[];
        roundLedgerRowsByQuestion: Map<string, { playerId: string; reason: string }[]>;
        roundLeaderboardHistory: { questionInstanceId: string | null }[];
      };
      const playerId = recoveredInternal.roundAnswers[0]!.playerId;
      expect(recoveredInternal.roundScores.get(playerId)?.score).toBeGreaterThan(0);
      const ledger = recoveredInternal.roundLedgerRowsByQuestion.get(questionId) ?? [];
      expect(ledger.length).toBeGreaterThan(0);
      expect(new Set(ledger.map((row) => `${row.playerId}:${row.reason}`)).size).toBe(ledger.length);
      expect(recoveredInternal.roundLeaderboardHistory.filter((entry) => entry.questionInstanceId === questionId)).toHaveLength(1);
    } finally {
      fixture.runtime.dispose();
      await fixture.store.closeAsync().catch(() => {});
      await rm(fixture.dataDir, { recursive: true, force: true });
    }
  });
});

describe('ROUND_END benchmark achievement persistence', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('resolves names only for selected ROUND entries while preserving the full 20k summary', async () => {
    const fixture = await createFinalReveal();
    const { runtime, scheduler, store } = fixture;
    const roundId = runtime.engine.round!.roundId;
    const evaluateName = vi.fn((_fallback: string, playerId: string | null) => ({
      safeDisplayName: `Safe ${playerId}`,
    }));
    const internal = runtime as unknown as {
      deps: { nameFilter?: NameFilterStore };
      roundPlayerNames: Map<string, string>;
      roundScores: Map<string, { playerId: string; score: number; correctCount: number; streak: number }>;
      roundAchievementAnsweredCounts: Map<string, number>;
      roundAchievementLongestStreak: Map<string, number>;
      roundAchievementClosedQuestions: Set<string>;
      roundAchievementCacheValid: boolean;
      evaluateCachedRoundAchievements(id: string, now: number): ReturnType<typeof evaluateRoundAchievementSummary>;
    };
    internal.deps.nameFilter = { evaluate: evaluateName } as unknown as NameFilterStore;
    internal.roundPlayerNames.clear();
    internal.roundScores.clear();
    internal.roundAchievementAnsweredCounts.clear();
    internal.roundAchievementLongestStreak.clear();
    internal.roundAchievementClosedQuestions = new Set(Array.from({ length: 10 }, (_, index) => `closed-${index}`));
    internal.roundAchievementCacheValid = true;

    const expectedPlayers = Array.from({ length: 20_000 }, (_, index) => {
      const playerId = `synthetic-${String(index).padStart(5, '0')}`;
      const metric = 20_000 - index;
      internal.roundAchievementAnsweredCounts.set(playerId, 10);
      internal.roundAchievementLongestStreak.set(playerId, metric);
      internal.roundScores.set(playerId, { playerId, score: metric, correctCount: metric, streak: metric });
      return {
        playerId,
        safeDisplayName: `Safe ${playerId}`,
        correctCount: metric,
        answeredCount: 10,
        longestStreak: metric,
      };
    });
    const expected = evaluateRoundAchievementSummary(roundId, 10, expectedPlayers);
    const selectedIds = new Set(expected.flatMap((result) =>
      [...result.entries, ...result.awardEntries].map((entry) => entry.playerId)));
    try {
      const actual = internal.evaluateCachedRoundAchievements(roundId, scheduler.now());

      expect(evaluateName).toHaveBeenCalledTimes(selectedIds.size);
      expect(evaluateName.mock.calls.length).toBeLessThan(20_000);
      const snapshotView = (results: typeof expected) => results.map((result) => ({
        achievementId: result.achievementId,
        entries: result.entries.map(({ playerId, safeDisplayName, rank, metricValue, tied }) => ({
          playerId, safeDisplayName, rank, metricValue, tied,
        })),
        totalQualified: result.totalQualified,
        tiedOverflowCount: result.tiedOverflowCount,
      }));
      expect(snapshotView(actual)).toEqual(snapshotView(expected));
    } finally {
      runtime.dispose();
      await store.closeAsync().catch(() => {});
      await rm(fixture.dataDir, { recursive: true, force: true });
    }
  });

  it('precomputes at the final REVEAL without exposing ROUND achievements or writing them again at ROUND_END', async () => {
    const fixture = await createFinalReveal();
    const { runtime, scheduler, store } = fixture;
    const saveSpy = vi.spyOn(store, 'saveAchievementSnapshot');
    const publicSnapshots = capturePublicSnapshots(runtime);
    try {
      const roundId = runtime.engine.round!.roundId;
      const internal = runtime as unknown as {
        evaluateCachedRoundAchievements(id: string, now: number): ReturnType<typeof evaluateRoundAchievementSummary>;
      };
      const expected = internal.evaluateCachedRoundAchievements(roundId, scheduler.now());
      const currentRoundSnapshots = () => store.rankingSnapshotsForRound(roundId, 'ROUND', 'MOST_CORRECT');
      expect(currentRoundSnapshots()).toHaveLength(0);
      expect((runtime.publicSnapshot().achievementSnapshots ?? []).filter((snapshot) => snapshot.scope === 'ROUND')).toHaveLength(0);

      await vi.waitFor(() => {
        expect(currentRoundSnapshots()[0]?.revision).toBe(1);
      }, { timeout: 2000, interval: 5 });
      expect(currentRoundSnapshots()).toHaveLength(1);
      expect(saveSpy.mock.calls.filter(([input]) => input.scope === 'ROUND')).toHaveLength(4);
      expect((runtime.publicSnapshot().achievementSnapshots ?? []).filter((snapshot) => snapshot.scope === 'ROUND')).toHaveLength(0);
      const precomputed = new Map(expected.map((result) => [
        result.achievementId,
        store.rankingSnapshotsForRound(roundId, 'ROUND', result.achievementId)[0]!,
      ]));

      const persistedAtReveal = saveSpy.mock.calls.filter(([input]) => input.scope === 'ROUND').length;
      for (let step = 0; step < 20 && runtime.engine.state !== 'ROUND_END'; step += 1) {
        scheduler.advance(500);
        await new Promise<void>((resolve) => setImmediate(resolve));
      }
      expect(runtime.engine.state).toBe('ROUND_END');
      expect(saveSpy.mock.calls.filter(([input]) => input.scope === 'ROUND')).toHaveLength(persistedAtReveal);

      const roundEndPayload = [...publicSnapshots].reverse().find((snapshot) => snapshot.state === 'ROUND_END');
      expect(roundEndPayload?.achievementSnapshots?.filter((snapshot) => snapshot.scope === 'ROUND')).toHaveLength(4);
      expect(roundEndPayload?.achievementSnapshots).toEqual(runtime.publicSnapshot().achievementSnapshots);
      expect(roundEndPayload?.achievementSnapshots?.find((snapshot) => snapshot.achievementId === 'MOST_CORRECT')?.entries[0]?.metricValue).toBe(10);
      for (const result of expected) {
        const snapshot = store.rankingSnapshotsForRound(roundId, 'ROUND', result.achievementId)[0];
        expect(snapshot).toMatchObject({
          metricKey: result.metricKey,
          entries: result.entries,
          totalQualified: result.totalQualified,
          tiedOverflowCount: result.tiedOverflowCount,
          ...(result.aggregateCount === undefined ? {} : { aggregateCount: result.aggregateCount }),
        });
        expect(snapshot?.revision).toBe(precomputed.get(result.achievementId)?.revision);
        expect(store.currentAchievementAwards(roundId, 'ROUND', roundId, result.achievementId).map(({ playerId, rank, metricValue, tied }) => ({
          playerId, rank, metricValue, tied,
        }))).toEqual(result.awardEntries.map(({ playerId, rank, metricValue, tied }) => ({
          playerId, rank, metricValue, tied: tied ? 1 : 0,
        })).sort((a, b) => a.rank - b.rank || (a.playerId < b.playerId ? -1 : a.playerId > b.playerId ? 1 : 0)));
      }
    } finally {
      runtime.dispose();
      await store.closeAsync().catch(() => {});
      await rm(fixture.dataDir, { recursive: true, force: true });
    }
  });

  it.each([1, 2, 3])('recomputes the full result at ROUND_END when precompute stops after %i timer(s)', async (timerCount) => {
    const stagedTimers: { source: string; run: () => void }[] = [];
    const originalSetTimeout = globalThis.setTimeout;
    const timeoutSpy = vi.spyOn(globalThis, 'setTimeout').mockImplementation(((handler: TimerHandler, timeout?: number, ...args: unknown[]) => {
      const source = typeof handler === 'function' ? String(handler) : '';
      if (['ra-build-evaluate', 'ra-evaluate-rest', 'ra-persist', 'ra-persist-rest'].some((step) => source.includes(step))) {
        stagedTimers.push({ source, run: () => { if (typeof handler === 'function') handler(...args); } });
        return {} as ReturnType<typeof setTimeout>;
      }
      return originalSetTimeout(handler, timeout, ...args);
    }) as typeof setTimeout);
    let fixture: RuntimeFixture | undefined;
    try {
      fixture = await createFinalReveal();
      const { runtime, scheduler, store } = fixture;
      const roundId = runtime.engine.round!.roundId;
      const saveSpy = vi.spyOn(store, 'saveAchievementSnapshot');
      const internal = runtime as unknown as {
        evaluateCachedRoundAchievements(id: string, now: number): ReturnType<typeof evaluateRoundAchievementSummary>;
      };
      const expected = internal.evaluateCachedRoundAchievements(roundId, scheduler.now());

      for (let index = 0; index < timerCount; index += 1) {
        const timer = stagedTimers.shift();
        expect(timer, `missing precompute timer ${index + 1}`).toBeDefined();
        timer!.run();
        await new Promise<void>((resolve) => setImmediate(resolve));
      }

      await advanceToRoundEnd(fixture);
      for (const result of expected) {
        const snapshot = store.rankingSnapshotsForRound(roundId, 'ROUND', result.achievementId)[0];
        expect(snapshot).toMatchObject({
          revision: 1,
          metricKey: result.metricKey,
          entries: result.entries,
          totalQualified: result.totalQualified,
          tiedOverflowCount: result.tiedOverflowCount,
          ...(result.aggregateCount === undefined ? {} : { aggregateCount: result.aggregateCount }),
        });
        expect(store.currentAchievementAwards(roundId, 'ROUND', roundId, result.achievementId).map(({ playerId, rank, metricValue, tied }) => ({
          playerId, rank, metricValue, tied,
        }))).toEqual(result.awardEntries.map(({ playerId, rank, metricValue, tied }) => ({
          playerId, rank, metricValue, tied: tied ? 1 : 0,
        })).sort((a, b) => a.rank - b.rank || (a.playerId < b.playerId ? -1 : a.playerId > b.playerId ? 1 : 0)));
      }

      const writesAtRoundEnd = saveSpy.mock.calls.length;
      for (const timer of stagedTimers.splice(0)) {
        timer.run();
        await new Promise<void>((resolve) => setImmediate(resolve));
      }
      expect(saveSpy.mock.calls).toHaveLength(writesAtRoundEnd);
    } finally {
      timeoutSpy.mockRestore();
      if (fixture) {
        fixture.runtime.dispose();
        await fixture.store.closeAsync().catch(() => {});
        await rm(fixture.dataDir, { recursive: true, force: true });
      }
    }
  });

  it('falls back to synchronous ROUND_END recomputation after the final question is voided', async () => {
    const fixture = await createFinalReveal();
    const { runtime, scheduler, store } = fixture;
    const saveSpy = vi.spyOn(store, 'saveAchievementSnapshot');
    try {
      const roundId = runtime.engine.round!.roundId;
      await vi.waitFor(() => {
        expect(store.rankingSnapshotsForRound(roundId, 'ROUND', 'MOST_CORRECT')[0]?.revision).toBe(1);
      }, { timeout: 2000, interval: 5 });
      expect(store.rankingSnapshotsForRound(roundId, 'ROUND', 'MOST_CORRECT')[0]?.entries[0]?.metricValue).toBe(10);
      const persistedAtReveal = saveSpy.mock.calls.filter(([input]) => input.scope === 'ROUND').length;
      const finalQuestionId = runtime.engine.round!.questionInstanceIds.at(-1)!;
      expect(runtime.dispatch({
        commandId: `runtime-test-void-${randomUUID()}`,
        expectedStateVersion: runtime.engine.stateVersion,
        operatorId: 'runtime-test',
        requestedAtMs: scheduler.now(),
        command: { type: 'VOID_QUESTION', reason: 'Sửa đáp án câu cuối' },
      }).result.ok).toBe(true);
      expect(runtime.engine.round?.voided).toContain(finalQuestionId);

      await advanceToRoundEnd(fixture);
      expect(saveSpy.mock.calls.filter(([input]) => input.scope === 'ROUND').length).toBeGreaterThan(persistedAtReveal);
      expect(store.rankingSnapshotsForRound(roundId, 'ROUND', 'MOST_CORRECT')[0]?.entries[0]?.metricValue).toBe(9);
      expect(store.rankingSnapshotsForRound(roundId, 'ROUND', 'FIRST_CORRECT')[0]?.aggregateCount).toBe(1);
    } finally {
      runtime.dispose();
      await store.closeAsync().catch(() => {});
      await rm(fixture.dataDir, { recursive: true, force: true });
    }
  });

  it('drops a stale second-stage precompute after a void and recomputes synchronously at ROUND_END', async () => {
    const stagedTimers: { source: string; run: () => void }[] = [];
    const originalSetTimeout = globalThis.setTimeout;
    const timeoutSpy = vi.spyOn(globalThis, 'setTimeout').mockImplementation(((handler: TimerHandler, timeout?: number, ...args: unknown[]) => {
      const source = typeof handler === 'function' ? String(handler) : '';
      if (['ra-build-evaluate', 'ra-evaluate-rest', 'ra-persist', 'ra-persist-rest'].some((step) => source.includes(step))) {
        stagedTimers.push({ source, run: () => { if (typeof handler === 'function') handler(...args); } });
        return {} as ReturnType<typeof setTimeout>;
      }
      return originalSetTimeout(handler, timeout, ...args);
    }) as typeof setTimeout);
    let fixture: RuntimeFixture | undefined;
    try {
      fixture = await createFinalReveal();
      const { runtime, scheduler, store } = fixture;
      const roundId = runtime.engine.round!.roundId;
      const saveSpy = vi.spyOn(store, 'saveAchievementSnapshot');
      const buildTimer = stagedTimers.find((timer) => timer.source.includes('ra-build-evaluate'));
      expect(buildTimer).toBeDefined();
      buildTimer!.run();
      const restTimer = stagedTimers.find((timer) => timer.source.includes('ra-evaluate-rest'));
      expect(restTimer).toBeDefined();
      restTimer!.run();
      const persistTimer = stagedTimers.find((timer) => timer.source.includes('ra-persist'));
      expect(persistTimer).toBeDefined();

      expect(runtime.dispatch({
        commandId: `runtime-test-void-between-timers-${randomUUID()}`,
        expectedStateVersion: runtime.engine.stateVersion,
        operatorId: 'runtime-test',
        requestedAtMs: scheduler.now(),
        command: { type: 'VOID_QUESTION', reason: 'Hủy giữa hai timer' },
      }).result.ok).toBe(true);
      const beforePersist = saveSpy.mock.calls.filter(([input]) => input.scope === 'ROUND').length;
      persistTimer!.run();
      expect(saveSpy.mock.calls.filter(([input]) => input.scope === 'ROUND')).toHaveLength(beforePersist);

      await advanceToRoundEnd(fixture);
      expect(saveSpy.mock.calls.filter(([input]) => input.scope === 'ROUND').length).toBeGreaterThan(beforePersist);
      expect(store.rankingSnapshotsForRound(roundId, 'ROUND', 'MOST_CORRECT')[0]?.entries[0]?.metricValue).toBe(9);
    } finally {
      timeoutSpy.mockRestore();
      if (fixture) {
        fixture.runtime.dispose();
        await fixture.store.closeAsync().catch(() => {});
        await rm(fixture.dataDir, { recursive: true, force: true });
      }
    }
  });

  it('recomputes after recovery between precompute and ROUND_END without duplicating the snapshot revision or awards', async () => {
    const fixture = await createFinalReveal();
    let { runtime, scheduler, store } = fixture;
    try {
      const roundId = runtime.engine.round!.roundId;
      const sessionId = runtime.session.id;
      await vi.waitFor(() => {
        expect(store.rankingSnapshotsForRound(roundId, 'ROUND', 'MOST_CORRECT')[0]?.revision).toBe(1);
      }, { timeout: 2000, interval: 5 });
      const before = store.rankingSnapshotsForRound(roundId, 'ROUND', 'MOST_CORRECT')[0];
      expect(before?.revision).toBe(1);
      expect(before?.entries[0]?.metricValue).toBe(10);

      const databasePath = store.path;
      runtime.dispose();
      await store.closeAsync();
      store = new Store(databasePath);
      const recoveredStore = store;
      runtime = await SessionRuntime.recover({ store, scheduler, adapter: new MockAdapter() }, store.getSession(sessionId)!);
      const publicSnapshots = capturePublicSnapshots(runtime);
      expect(store.rankingSnapshotsForRound(roundId, 'ROUND', 'MOST_CORRECT')).toHaveLength(1);
      expect(runtime.dispatch({
        commandId: `runtime-test-resume-${randomUUID()}`,
        expectedStateVersion: runtime.engine.stateVersion,
        operatorId: 'runtime-test',
        requestedAtMs: scheduler.now(),
        command: { type: 'RESOLVE_RECOVERY', decision: 'RESUME', reason: 'Tiếp tục sau khởi động lại' },
      }).result.ok).toBe(true);

      await advanceToRoundEnd({ ...fixture, runtime, scheduler, store });
      const after = store.rankingSnapshotsForRound(roundId, 'ROUND', 'MOST_CORRECT')[0];
      expect(after?.revision).toBe(before?.revision);
      expect(store.currentAchievementAwards(roundId, 'ROUND', roundId, 'MOST_CORRECT')).toHaveLength(1);
      expect(store.rankingSnapshotsForRound(roundId, 'ROUND', 'MOST_CORRECT')).toHaveLength(1);
      const roundEndPayload = [...publicSnapshots].reverse().find((snapshot) => snapshot.state === 'ROUND_END');
      expect(roundEndPayload?.achievementSnapshots?.find((snapshot) => snapshot.achievementId === 'MOST_CORRECT')?.entries[0]?.metricValue).toBe(10);
      expect(recoveredStore.rankingSnapshotsForRound(roundId, 'ROUND', 'FIRST_CORRECT')[0]?.aggregateCount).toBe(1);
    } finally {
      runtime.dispose();
      await store.closeAsync().catch(() => {});
      await rm(fixture.dataDir, { recursive: true, force: true });
    }
  });
});

describe('ingest path warmup', () => {
  it('warms only pure helpers once without creating players/comments, mutating audience, or emitting events', async () => {
    const dataDir = await mkdtemp(join(tmpdir(), 'quiz-runtime-ingest-warmup-'));
    const scheduler = new ManualScheduler();
    const store = new Store(join(dataDir, 'quiz.db'));
    const adapter = new MockAdapter();
    const nameFilter = new NameFilterStore(dataDir, { now: () => scheduler.now() });
    store.seedQuestions(DEMO_PACK, DEMO_QUESTIONS, scheduler.now());

    const createPlayerSpy = vi.spyOn(store, 'createPlayerIfAbsent');
    const beginCommentBatchSpy = vi.spyOn(store, 'beginCommentBatch');
    const saveAudienceStateSpy = vi.spyOn(store, 'saveAudienceState');
    const transactionSpy = vi.spyOn(store, 'transaction');
    const evaluateTransientSpy = vi.spyOn(nameFilter, 'evaluateTransient');
    let runtime: SessionRuntime | undefined;
    let unsubscribe: (() => void) | undefined;
    try {
      runtime = await SessionRuntime.create({ store, scheduler, adapter, nameFilter }, CreateSessionRequestSchema.parse({
        name: 'Runtime ingest warmup test',
        config: {
          mode: 'MOCK',
          packId: DEMO_PACK.id,
          questionsPerRound: 10,
          allowDemoQuestions: true,
          seed: 7,
          leaderboardInterval: 5,
          timings: {
            prepareMs: 500,
            answerMs: 3_000,
            revealMs: 500,
            leaderboardMs: 500,
            bigLeaderboardMs: 500,
            roundEndMs: 500,
            victoryMs: 1_000,
            intermissionMs: 1_000,
          },
        },
      }));

      expect(evaluateTransientSpy).toHaveBeenCalledTimes(1);
      expect(runtime.metrics.received).toBe(0);
      const internal = runtime as unknown as {
        warmIngestPath(): void;
        audience: { active: boolean; totalPlayers: number; occupiedSeats: number };
      };
      const emitted: unknown[] = [];
      unsubscribe = runtime.subscribe((batch) => emitted.push(...batch));
      const transactionsBeforeRepeat = transactionSpy.mock.calls.length;

      internal.warmIngestPath();
      internal.warmIngestPath();

      expect(evaluateTransientSpy).toHaveBeenCalledTimes(1);
      expect(transactionSpy).toHaveBeenCalledTimes(transactionsBeforeRepeat);
      expect(createPlayerSpy).not.toHaveBeenCalled();
      expect(beginCommentBatchSpy).not.toHaveBeenCalled();
      expect(saveAudienceStateSpy).not.toHaveBeenCalled();
      expect(internal.audience.active).toBe(false);
      expect(internal.audience.totalPlayers).toBe(0);
      expect(internal.audience.occupiedSeats).toBe(0);
      expect(runtime.metrics.received).toBe(0);
      expect(emitted).toEqual([]);
      expect(existsSync(nameFilter.aliasPath)).toBe(false);
    } finally {
      unsubscribe?.();
      runtime?.dispose();
      await store.closeAsync().catch(() => {});
      await rm(dataDir, { recursive: true, force: true });
    }
  });
});

describe('eventId bounded cache', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('keeps the newest 100k event ids in FIFO order and rejects a duplicate of the newest id', async () => {
    const fixture = await createFinalReveal({ stopAtFirstAccepting: true });
    const { runtime, store } = fixture;
    const internal = runtime as unknown as {
      rememberEventId(key: string): boolean;
      seenEvents: Set<string>;
    };
    const eventKeys = Array.from({ length: 160_000 }, (_, index) => `MOCK:event-${index}`);

    try {
      expect(runtime.engine.state).toBe('ACCEPTING');
      for (const key of eventKeys) {
        if (!internal.rememberEventId(key)) throw new Error(`Unexpected duplicate while seeding ${key}`);
      }
      expect(Array.from(internal.seenEvents)).toEqual(eventKeys.slice(-100_000));

      const questionId = runtime.engine.round!.questionInstanceIds[runtime.engine.round!.questionIndex];
      const question = store.roundQuestions(runtime.engine.round!.roundId).find((row) => row.id === questionId);
      expect(question).toBeTruthy();
      expect(runtime.ingest({
        source: 'MOCK',
        userId: 'duplicate-latest',
        displayName: 'Người xem trùng',
        text: question!.snapshot.correctOptionId,
        eventId: 'event-159999',
      })).toEqual({ accepted: false, reason: 'DUPLICATE_EVENT' });
    } finally {
      runtime.dispose();
      await store.closeAsync().catch(() => {});
      await rm(fixture.dataDir, { recursive: true, force: true });
    }
  });
});
