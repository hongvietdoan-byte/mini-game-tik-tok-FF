import { createHash, randomUUID } from 'node:crypto';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CreateSessionRequestSchema, MC_VOICE_POLICY_VERSION } from '@quiz/contracts';
import { ManualScheduler, MockAdapter } from '@quiz/live-adapters';
import { Store } from '@quiz/persistence';
import { DEMO_PACK, DEMO_QUESTIONS } from '../../../../fixtures/questions';
import { testTempRootAsync } from '../../../../tests/support/tempRoot';
import { SessionRuntime } from '../runtime';
import { McVoiceCache } from './cache';
import { McVoiceService, type McVoiceReadingBundle } from './service';
import type { McVoiceCredentialStore, McVoiceProvider } from './types';

const opened: Array<{ root: string; runtime: SessionRuntime | null; store: Store }> = [];

afterEach(async () => {
  for (const item of opened.splice(0)) {
    item.runtime?.dispose();
    item.store.close();
    await rm(item.root, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  }
});

describe('golden giọng Quiz trước khi tách McDirector', () => {
  it('giữ thứ tự và thời điểm cue qua một round MOCK có câu hỏi và hai MC chat', async () => {
    const root = await testTempRootAsync('mc-director-golden-');
    const scheduler = new ManualScheduler();
    const store = new Store(join(root, 'quiz.db'));
    const resource = { root, runtime: null as SessionRuntime | null, store };
    opened.push(resource);
    store.seedQuestions(DEMO_PACK, DEMO_QUESTIONS, scheduler.now());
    const credentials: McVoiceCredentialStore = {
      get: async () => 'golden-token', set: async () => {}, clear: async () => {},
    };
    const provider: McVoiceProvider = {
      synthesize: async ({ text }) => ({ bytes: Buffer.from(`golden:${text}`), durationMs: 400, format: 'mp3' }),
    };
    const service = new McVoiceService(provider, new McVoiceCache(join(root, 'cache')), credentials, {
      normalize: async (audio) => audio,
    });
    vi.spyOn(service, 'getOrCreate').mockImplementation(async (descriptor) => ({
      asset: {
        assetId: createHash('sha256').update(JSON.stringify(descriptor)).digest('hex'),
        voicePolicyVersion: MC_VOICE_POLICY_VERSION, durationMs: 400,
        format: 'mp3', checksum: 'golden', sizeBytes: 6, bytes: Buffer.from('golden'),
      },
      cacheHit: true,
    }));
    vi.spyOn(service, 'prepareQuestionReading').mockImplementation(async (lines): Promise<McVoiceReadingBundle> => ({
      ok: true,
      totalDurationMs: lines.length * 400,
      lines: lines.map((line) => ({
        lineId: line.lineId,
        asset: {
          assetId: createHash('sha256').update(line.lineId).digest('hex'), voicePolicyVersion: MC_VOICE_POLICY_VERSION,
          durationMs: 400, format: 'mp3', checksum: 'golden', sizeBytes: 6,
        },
        cacheHit: true,
      })),
    }));
    const runtime = await SessionRuntime.create({
      store, scheduler, adapter: new MockAdapter(),
      mcVoice: { service, profile: { model: 'golden-model', voiceKey: 'golden-voice', rate: 1, voiceSettings: { style: 'neutral' } } },
    }, CreateSessionRequestSchema.parse({
      name: 'McDirector golden baseline',
      config: {
        mode: 'MOCK', packId: DEMO_PACK.id, seed: 7, questionsPerRound: 10,
        allowDemoQuestions: true, mcVoiceEnabled: true,
        timings: {
          prepareMs: 500, answerMs: 3_000, revealMs: 500, leaderboardMs: 500,
          bigLeaderboardMs: 500, roundEndMs: 500, victoryMs: 1_000, intermissionMs: 1_000,
        },
      },
    }));
    resource.runtime = runtime;

    const cues: Array<{ eventType: string; startsAtServerMs: number; durationMs: number; bubbleText?: string }> = [];
    runtime.subscribe((batch) => {
      for (const item of batch) {
        if (item.audience !== 'public' || item.message.type !== 'STATE_SNAPSHOT') continue;
        const cue = item.message.payload.mcVoiceCue;
        if (!cue) continue;
        cues.push({
          eventType: cue.eventType,
          startsAtServerMs: cue.startsAtServerMs,
          durationMs: cue.durationMs,
          ...(cue.bubbleText ? { bubbleText: cue.bubbleText } : {}),
        });
      }
    });

    const waitUntil = async (predicate: () => boolean, label: string) => {
      for (let step = 0; step < 1_000; step += 1) {
        if (predicate()) return;
        scheduler.advance(50);
        await new Promise<void>((resolve) => setImmediate(resolve));
      }
      throw new Error(`Timeout ${label} (state=${runtime.engine.state}, time=${scheduler.now()})`);
    };
    const dispatch = (command: Parameters<SessionRuntime['dispatch']>[0]['command']) => runtime.dispatch({
      commandId: randomUUID(), expectedStateVersion: runtime.engine.stateVersion,
      operatorId: 'golden-test', requestedAtMs: scheduler.now(), command,
    });

    expect(dispatch({ type: 'OPEN_LOBBY' }).result.ok).toBe(true);
    await waitUntil(() => cues.some((cue) => cue.eventType === 'WELCOME'), 'welcome cue');

    expect(runtime.sendMcChat({ text: 'Chào khán giả, bắt đầu vòng mới nhé.', speak: true }).status).toBe(202);
    await waitUntil(() => cues.filter((cue) => cue.eventType === 'OPERATOR_CHAT').length === 1, 'first operator chat');
    expect(runtime.sendMcChat({ text: 'Mọi người đã sẵn sàng chưa?', speak: true }).status).toBe(202);
    await waitUntil(() => cues.filter((cue) => cue.eventType === 'OPERATOR_CHAT').length === 2, 'second operator chat');

    expect(dispatch({ type: 'START_ROUND' }).result.ok).toBe(true);
    await waitUntil(() => runtime.engine.state === 'READING', 'question reading');
    await waitUntil(() => runtime.engine.state === 'ACCEPTING', 'question accepted');

    const goldenCues = cues.filter((cue) => cue.eventType === 'QUESTION' || cue.eventType === 'OPERATOR_CHAT');
    expect(goldenCues.filter((cue) => cue.eventType === 'OPERATOR_CHAT').map((cue) => cue.bubbleText)).toEqual([
      'Chào khán giả, bắt đầu vòng mới nhé.', 'Mọi người đã sẵn sàng chưa?',
    ]);
    const digest = createHash('sha256').update(JSON.stringify(goldenCues)).digest('hex');
    expect(digest).toBe('45eb78bf639248de2138cd7ad7b31f534ec2301b8932debce8bf9e777aaaf49a');
  });
});
