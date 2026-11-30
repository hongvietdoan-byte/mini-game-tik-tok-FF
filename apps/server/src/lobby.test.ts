import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CreateSessionRequestSchema, type CommandBody, type QuestionSnapshot } from '@quiz/contracts';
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
  preflightFails: (fail: boolean) => void;
};
type RuntimeInternals = {
  preparedLobbyRound: { selection: { snapshots: QuestionSnapshot[] } } | null;
  readyQuestionVoiceKeys: Set<string>;
  questionVoiceKey(snapshot: QuestionSnapshot): string;
  lobbyOpenedAtMs: number | null;
  lobbyAutoStartGatesPass(now: number): boolean;
};

const opened: Harness[] = [];

afterEach(async () => {
  for (const item of opened.splice(0)) {
    item.runtime.dispose();
    await item.store.closeAsync();
    await rm(item.root, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  }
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
  let preflightFail = false;
  const runtime = await SessionRuntime.create({
    store,
    scheduler,
    adapter: runtimeAdapter,
    preflight: () => ({ checks: [{ id: 'test', status: preflightFail ? 'FAIL' : 'PASS', reason: 'mock' }] }),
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
  const harness = { root, runtime, scheduler, store, adapter, preflightFails: (fail: boolean) => { preflightFail = fail; } };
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

async function openLobby(harness: Harness) {
  const { runtime, scheduler } = harness;
  expect(command(runtime, scheduler, { type: 'OPEN_LOBBY' }).result.ok).toBe(true);
  await Promise.resolve();
}

describe('ghế giành được ở LOBBY', () => {
  it('hoàn tất đủ vòng theo timer khi worker bị treo và DB đang khóa; chỉ drain sau Victory', async () => {
    const harness = await makeRuntime({ worker: true, fastTimers: true, singleComments: true });
    const { runtime, scheduler, store, adapter } = harness;
    const writer = (store as unknown as { commentBatchWriter: {
      waitUntilReady(): Promise<void>;
      pauseDispatchForTest(): void;
    } }).commentBatchWriter;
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
      lockStore.raw.exec('ROLLBACK');

      // Victory is the first point where the runtime waits for disk and falls back to a sync drain.
      await new Promise((resolve) => setTimeout(resolve, 5_300));
      expect(await store.fallbackCommentPersistenceToSync()).toBe(true);
      expect(store.answersForRound(roundId)).toHaveLength(1);
      expect(store.roundQuestions(roundId)).toHaveLength(10);
      expect(store.roundQuestions(roundId).every((question) => question.status === 'CLOSED')).toBe(true);
      expect(store.latestGameSnapshot(runtime.id)?.state).toBe(runtime.engine.state);
    } finally {
      if (lockStore.raw.inTransaction) lockStore.raw.exec('ROLLBACK');
      lockStore.close();
    }
  }, 20_000);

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
    const { runtime, scheduler, adapter, store } = harness;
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
    expect(adapter.emitBatch(comments)).toBe(true);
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
    expect(adapter.emitBatch(lateComments)).toBe(true);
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
    const { runtime, scheduler, preflightFails } = harness;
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
    preflightFails(true);
    expect(state.lobbyAutoStartGatesPass(scheduler.now())).toBe(false);
    preflightFails(false);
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
