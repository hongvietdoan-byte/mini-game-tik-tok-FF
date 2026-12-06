import { mkdtemp, rm } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, expect, it, vi } from 'vitest';
import { CreateSessionRequestSchema, type RawComment } from '@quiz/contracts';
import { ManualScheduler, MockAdapter, MockSimulator } from '@quiz/live-adapters';
import { Store } from '@quiz/persistence';
import { DEMO_PACK, DEMO_QUESTIONS } from '../../../fixtures/questions';
import { SessionRuntime } from './runtime';

type GoldenEvent = { eventId: string; outcome: string; score: number };
const MAIN_GOLDEN_SHA256 = 'dfe45354f6a4c8fecb17a9fc2e95801f6b17c8d842417358e381ad693ea30666';

async function playGoldenScenario(commentPersistenceMode: 'sync' | 'worker') {
  const dataDir = await mkdtemp(join(tmpdir(), 'quiz-live-session-golden-'));
  const scheduler = new ManualScheduler();
  const store = new Store(join(dataDir, 'quiz.db'), { commentPersistenceMode });
  const adapter = new MockAdapter();
  store.seedQuestions(DEMO_PACK, DEMO_QUESTIONS, scheduler.now());
  const runtime = await SessionRuntime.create({
    store,
    scheduler,
    adapter,
    preflight: () => ({ checks: [{ id: 'runtime-golden-test', status: 'PASS', reason: 'mock' }] }),
  }, CreateSessionRequestSchema.parse({
    name: 'LiveSession golden test',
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

  const events: GoldenEvent[] = [];
  const internal = runtime as unknown as {
    ingestInternal(
      comment: RawComment,
      insideBatchTransaction: boolean,
      receivedAtMs?: number,
    ): { accepted: true } | { accepted: false; reason: string };
    roundScores: Map<string, { score: number }>;
  };
  const originalIngest = internal.ingestInternal.bind(runtime);
  vi.spyOn(internal, 'ingestInternal').mockImplementation((comment, insideBatchTransaction, receivedAtMs) => {
    const result = originalIngest(comment, insideBatchTransaction, receivedAtMs);
    if (comment.eventId) events.push({
      eventId: comment.eventId,
      outcome: result.accepted ? 'ACCEPT' : `REJECT:${result.reason}`,
      score: internal.roundScores.get(`MOCK:${comment.userId}`)?.score ?? 0,
    });
    return result;
  });

  const sendCommand = (command: 'OPEN_LOBBY' | 'START_ROUND') => runtime.dispatch({
    commandId: `runtime-golden-${command}`,
    expectedStateVersion: runtime.engine.stateVersion,
    operatorId: 'runtime-golden-test',
    requestedAtMs: scheduler.now(),
    command: { type: command },
  });

  try {
    expect(sendCommand('OPEN_LOBBY').result.ok).toBe(true);
    runtime.ingest({ source: 'MOCK', userId: 'golden-lobby', displayName: 'Lobby', text: 'FF FREE FIRE!!!' });
    expect(sendCommand('START_ROUND').result.ok).toBe(true);
    for (let step = 0; step < 10 && runtime.engine.state !== 'ACCEPTING'; step += 1) {
      scheduler.advance(100);
      await new Promise<void>((resolve) => setImmediate(resolve));
    }
    expect(runtime.engine.state).toBe('ACCEPTING');

    const questionId = runtime.engine.round!.questionInstanceIds[runtime.engine.round!.questionIndex]!;
    const question = (runtime as unknown as {
      questionRows: Map<string, { snapshot: { correctOptionId: 'A' | 'B' | 'C' | 'D' } }>;
    }).questionRows.get(questionId);
    expect(question).toBeDefined();
    const simulator = new MockSimulator(adapter, scheduler, {
      players: Array.from({ length: 24 }, (_, index) => ({
        userId: `golden-player-${index}`,
        displayName: `Golden player ${index}`,
      })),
      accuracy: 0.65,
      participation: 1,
      spamRate: 0.2,
      noiseRate: 0.1,
      lateRate: 0,
      seed: 0x0596,
    });
    // MockSimulator normally uses a random run ID; stabilize it for cross-checking
    // identical event IDs from the main baseline and the task branch.
    (simulator as unknown as { runId: string }).runId = 'C-0596-golden';
    let injectedDuplicate = false;
    const emitBatch = adapter.emitBatch.bind(adapter);
    vi.spyOn(adapter, 'emitBatch').mockImplementation((comments) => {
      const delivered = emitBatch(comments);
      if (!injectedDuplicate && comments.length > 0) {
        injectedDuplicate = true;
        emitBatch([comments[0]!]);
      }
      return delivered;
    });

    simulator.onQuestionOpened({
      questionInstanceId: 'C-0596-question',
      correctOptionId: question!.snapshot.correctOptionId,
      windowMs: 3_000,
    });
    const deadline = runtime.engine.timer!.deadlineMs!;
    while (scheduler.now() < deadline) {
      scheduler.advance(Math.min(25, deadline - scheduler.now()));
      await new Promise<void>((resolve) => setImmediate(resolve));
    }
    simulator.stop();
    if (commentPersistenceMode === 'worker') expect(await store.flushCommentPersistence(30_000)).toBe(true);
    for (let step = 0; step < 10 && runtime.engine.state !== 'REVEAL'; step += 1)
      await new Promise<void>((resolve) => setImmediate(resolve));
    expect(runtime.engine.state).toBe('REVEAL');

    return events.map(({ eventId, outcome, score }) => [
      eventId,
      outcome,
      score,
    ]);
  } finally {
    runtime.dispose();
    await store.closeAsync().catch(() => {});
    await rm(dataDir, { recursive: true, force: true });
  }
}

afterEach(() => vi.unstubAllEnvs());

it('keeps the seeded simulator event/result/score order in sync and worker modes', async () => {
  const sync = await playGoldenScenario('sync');
  const worker = await playGoldenScenario('worker');
  expect(sync).toEqual(worker);
  const hash = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
  expect(hash(sync)).toBe(MAIN_GOLDEN_SHA256);
  expect(hash(worker)).toBe(MAIN_GOLDEN_SHA256);
  console.log(`C-0596_GOLDEN sync=${hash(sync)} worker=${hash(worker)} events=${sync.length}`);
});
