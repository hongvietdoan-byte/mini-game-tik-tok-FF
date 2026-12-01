import { mkdtemp, rm } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CreateSessionRequestSchema, type CommandBody } from '@quiz/contracts';
import { ManualScheduler, MockAdapter } from '@quiz/live-adapters';
import { Store } from '@quiz/persistence';
import { DEMO_PACK, DEMO_QUESTIONS } from '../../../fixtures/questions';
import { SessionRuntime } from './runtime';

describe('REVEAL benchmark stage persistence', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('persists the final stage ranking after the REVEAL apply returns', async () => {
    vi.stubEnv('QUIZ_BENCH_LOAD_ENDPOINT', '1');
    vi.stubEnv('QUIZ_BENCH_PROFILE_STEPS', '1');
    const dataDir = await mkdtemp(join(tmpdir(), 'quiz-runtime-reveal-'));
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
      name: 'Runtime REVEAL test',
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

    try {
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

      let advancedMs = 0;
      const finalStageReveal = () => runtime.engine.state === 'REVEAL' && runtime.engine.round?.closed.length === 10;
      while (!finalStageReveal()) {
        if (advancedMs >= 60_000) throw new Error(`Timeout waiting for final REVEAL (state=${runtime.engine.state})`);
        scheduler.advance(1_000);
        advancedMs += 1_000;
        if (runtime.engine.state === 'ERROR') throw new Error(`Runtime entered ERROR: ${JSON.stringify(runtime.engine.error)}`);
        if (!finalStageReveal()) await new Promise<void>((resolve) => setImmediate(resolve));
      }

      const roundId = runtime.engine.round!.roundId;
      const finalStageSnapshots = () => store.rankingSnapshotsForRound(roundId, 'STAGE', 'STAGE_CHAMPION')
        .filter((snapshot) => snapshot.scopeId === 'STAGE_2');
      expect(finalStageSnapshots()).toHaveLength(0);
      await new Promise((resolve) => setTimeout(resolve, 5));
      expect(finalStageSnapshots()).toHaveLength(1);
    } finally {
      runtime.dispose();
      await store.closeAsync().catch(() => {});
      await rm(dataDir, { recursive: true, force: true });
    }
  });
});
