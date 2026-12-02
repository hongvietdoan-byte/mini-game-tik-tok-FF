import { mkdtemp, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CreateSessionRequestSchema, type CommandBody } from '@quiz/contracts';
import { ManualScheduler, MockAdapter } from '@quiz/live-adapters';
import { Store } from '@quiz/persistence';
import { evaluateRoundAchievementSummary } from '@quiz/quiz-core';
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

async function createFinalReveal(options: { stopAtFirstAccepting?: boolean } = {}): Promise<RuntimeFixture> {
  vi.stubEnv('QUIZ_BENCH_LOAD_ENDPOINT', '1');
  vi.stubEnv('QUIZ_BENCH_PROFILE_STEPS', '1');
  const dataDir = await mkdtemp(join(tmpdir(), 'quiz-runtime-round-end-'));
  const scheduler = new ManualScheduler();
  const store = new Store(join(dataDir, 'quiz.db'));
  const adapter = new MockAdapter();
  store.seedQuestions(DEMO_PACK, DEMO_QUESTIONS, scheduler.now());
  const runtime = await SessionRuntime.create({
    store,
    scheduler,
    adapter,
    preflight: () => ({ checks: [{ id: 'runtime-test', status: 'PASS', reason: 'mock' }] }),
  }, CreateSessionRequestSchema.parse({
    name: 'Runtime ROUND_END test',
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

  const sendCommand = (command: CommandBody) => runtime.dispatch({
    commandId: `runtime-test-${randomUUID()}`,
    expectedStateVersion: runtime.engine.stateVersion,
    operatorId: 'runtime-test',
    requestedAtMs: scheduler.now(),
    command,
  });
  expect(sendCommand({ type: 'OPEN_LOBBY' }).result.ok).toBe(true);
  await Promise.resolve();
  for (let index = 0; index < 10; index += 1) {
    runtime.ingest({ source: 'MOCK', userId: `viewer-${index}`, displayName: `Viewer ${index}`, text: 'FF FREE FIRE!!!' });
  }
  expect(sendCommand({ type: 'START_ROUND' }).result.ok).toBe(true);

  const answeredQuestions = new Set<string>();
  let advancedMs = 0;
  const finalReveal = () => runtime.engine.state === 'REVEAL' && runtime.engine.round?.closed.length === 10;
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
      const currentRoundSnapshots = () => store.rankingSnapshotsForRound(roundId, 'ROUND', 'MOST_CORRECT');
      expect(currentRoundSnapshots()).toHaveLength(0);
      expect((runtime.publicSnapshot().achievementSnapshots ?? []).filter((snapshot) => snapshot.scope === 'ROUND')).toHaveLength(0);

      await vi.waitFor(() => {
        expect(currentRoundSnapshots()[0]?.revision).toBe(1);
      }, { timeout: 2000, interval: 5 });
      expect(currentRoundSnapshots()).toHaveLength(1);
      expect(saveSpy.mock.calls.filter(([input]) => input.scope === 'ROUND')).toHaveLength(4);
      expect((runtime.publicSnapshot().achievementSnapshots ?? []).filter((snapshot) => snapshot.scope === 'ROUND')).toHaveLength(0);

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
    } finally {
      runtime.dispose();
      await store.closeAsync().catch(() => {});
      await rm(fixture.dataDir, { recursive: true, force: true });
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
      if (source.includes('ra-build-evaluate') || source.includes('ra-persist')) {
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
