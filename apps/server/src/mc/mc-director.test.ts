import { describe, expect, it, vi } from 'vitest';
import { ManualScheduler } from '@quiz/live-adapters';
import { McDirector, shouldInterruptMcVoice, type McVoicePriority } from './mc-director';

function makeDirector(canSpeak: (priority: McVoicePriority, now: number) => boolean = () => true) {
  const scheduler = new ManualScheduler(1_000);
  const cues: { eventType: string; startsAtServerMs: number }[] = [];
  const director = new McDirector({
    scheduler,
    isDisposed: () => false,
    guard: (work) => work(),
    sessionIsOpen: () => true,
    voiceEnabled: () => true,
    canSpeak,
    safetyFailure: () => null,
    voiceAsset: async () => ({ assetId: 'voice-1', durationMs: 400 }),
    recordAction: () => {},
    emitAdmin: () => {},
    emitVoiceCue: (eventType, _assetId, _durationMs, startsAtServerMs) => cues.push({ eventType, startsAtServerMs }),
    emitPublicSnapshot: () => {},
    telemetry: () => {},
  });
  return { director, scheduler, cues };
}

const schedule = (director: McDirector, priority: McVoicePriority, interruptible = false) =>
  director.scheduleVoiceCue('WELCOME', `asset-${priority}`, 400, () => true, 0, undefined,
    Number.POSITIVE_INFINITY, undefined, undefined, priority, interruptible);

describe('McDirector voice priority policy', () => {
  it('only a strictly higher priority interrupts an interruptible item; SYSTEM is never cut', () => {
    expect(shouldInterruptMcVoice({ priority: 'AMBIENT', interruptible: true }, 'OPERATOR')).toBe(true);
    expect(shouldInterruptMcVoice({ priority: 'OPERATOR', interruptible: true }, 'SYSTEM')).toBe(true);
    expect(shouldInterruptMcVoice({ priority: 'OPERATOR', interruptible: false }, 'SYSTEM')).toBe(false);
    expect(shouldInterruptMcVoice({ priority: 'SYSTEM', interruptible: true }, 'OPERATOR')).toBe(false);
    expect(shouldInterruptMcVoice({ priority: 'SYSTEM', interruptible: true }, 'SYSTEM')).toBe(false);
  });

  it('lets SYSTEM replace a pending lower-priority cue and starts it on the shared clock', () => {
    const { director, scheduler, cues } = makeDirector();
    const skipped = vi.fn();
    const low = director.scheduleVoiceCue('WELCOME', 'operator', 400, () => true, 0, undefined,
      Number.POSITIVE_INFINITY, undefined, skipped, 'OPERATOR', true);
    expect(low.handle).toBeDefined();
    schedule(director, 'SYSTEM');

    scheduler.advance(80);
    expect(skipped).toHaveBeenCalledTimes(1);
    expect(cues).toEqual([{ eventType: 'WELCOME', startsAtServerMs: 1_080 }]);
    director.dispose();
  });

  it('SYSTEM interrupts a playing interruptible ambient cue, but a SYSTEM cue reserves the clock from OPERATOR', () => {
    const { director, scheduler, cues } = makeDirector();
    schedule(director, 'AMBIENT', true);
    scheduler.advance(80);
    schedule(director, 'SYSTEM');
    scheduler.advance(80);
    expect(cues.map((cue) => cue.startsAtServerMs)).toEqual([1_080, 1_160]);

    schedule(director, 'OPERATOR', true);
    scheduler.advance(399);
    expect(cues).toHaveLength(2);
    scheduler.advance(1);
    expect(cues).toHaveLength(3);
    expect(cues[2]?.startsAtServerMs).toBe(1_560);
    director.dispose();
  });

  it('applies the default twenty-second cooldown per Cinema event key', async () => {
    const { director, scheduler } = makeDirector();
    const event = { type: 'WELCOME', scriptId: 'cinema-poll-opened' } as const;
    expect(director.speakAutomatic('cinema.poll.opened', event, 'Bình chọn đã mở.')).toBe(true);
    expect(director.speakAutomatic('cinema.poll.opened', event, 'Bình chọn đã mở.')).toBe(false);
    expect(director.speakAutomatic('cinema.video.changed', event, 'Video đã đổi.')).toBe(true);
    expect(director.speakAutomatic('quiz.poll.opened', event, 'Bình chọn đã mở.')).toBe(false);
    await Promise.resolve();
    scheduler.advance(20_000);
    expect(director.speakAutomatic('cinema.poll.opened', event, 'Bình chọn đã mở.')).toBe(true);
    director.dispose();
  });

  it('publishes Cinema visibility and automatically hides event text after its cue', async () => {
    const { director, scheduler } = makeDirector();
    expect(director.snapshotState()).toMatchObject({ visible: false, mode: 'AUTO', text: null, pose: 'IDLE' });
    expect(director.setVisibilityMode('MANUAL_SHOW')).toMatchObject({ visible: true, mode: 'MANUAL_SHOW' });
    director.setVisibilityMode('AUTO');

    const event = { type: 'WELCOME', scriptId: 'cinema-poll-opened' } as const;
    expect(director.speakAutomatic('cinema.poll.opened', event, 'Bình chọn đã mở.')).toBe(true);
    await Promise.resolve();
    scheduler.advance(80);
    expect(director.snapshotState()).toMatchObject({ visible: true, mode: 'AUTO', text: 'Bình chọn đã mở.', pose: 'TALKING' });

    director.sendMcChat({ text: 'Câu MC mới', speak: false });
    scheduler.advance(480);
    expect(director.snapshotState()).toMatchObject({ visible: true, mode: 'AUTO', text: 'Câu MC mới', pose: 'TALKING' });

    scheduler.advance(3_920);
    expect(director.snapshotState()).toMatchObject({ visible: true, mode: 'AUTO', text: 'Câu MC mới', pose: 'TALKING' });
    scheduler.advance(1_080);
    expect(director.snapshotState()).toMatchObject({ visible: false, mode: 'AUTO', text: null, pose: 'IDLE' });
    expect(director.setVisibilityMode('MANUAL_HIDE')).toMatchObject({ visible: false, mode: 'MANUAL_HIDE' });
    director.dispose();
  });

  it('holds OPERATOR until tracked Quiz SYSTEM speech finishes, then resumes it', async () => {
    const { director, scheduler } = makeDirector();
    let finishSystem!: () => void;
    const system = director.trackSystemVoice(() => new Promise<void>((resolve) => { finishSystem = resolve; }));
    const accepted = director.sendMcChat({ text: 'Chào khán giả', speak: false });
    expect(accepted.status).toBe(202);
    scheduler.advance(1_000);
    expect(director.mcChatBubble).toBeNull();

    finishSystem();
    await system;
    scheduler.advance(80);
    expect(director.mcChatBubble?.text).toBe('Chào khán giả');
    director.dispose();
  });

  it('delegates Quiz state availability to the selected mode policy', () => {
    let allowed = false;
    const { director, scheduler } = makeDirector(() => allowed);
    director.sendMcChat({ text: 'Chờ vòng chơi', speak: false });
    scheduler.advance(500);
    expect(director.mcChatBubble).toBeNull();
    allowed = true;
    director.pump();
    scheduler.advance(80);
    expect(director.mcChatBubble?.text).toBe('Chờ vòng chơi');
    director.dispose();
  });

  it('resets session state without disposing the app-owned director or reviving old asset work', async () => {
    const scheduler = new ManualScheduler(1_000);
    const cues: string[] = [];
    let resolveAsset!: (asset: { assetId: string; durationMs: number }) => void;
    const director = new McDirector({
      scheduler,
      isDisposed: () => false,
      guard: (work) => work(),
      sessionIsOpen: () => true,
      voiceEnabled: () => true,
      canSpeak: () => true,
      safetyFailure: () => null,
      voiceAsset: async () => new Promise((resolve) => { resolveAsset = resolve; }),
      recordAction: () => {},
      emitAdmin: () => {},
      emitVoiceCue: (eventType) => cues.push(eventType),
      emitPublicSnapshot: () => {},
      telemetry: () => {},
    });
    const event = { type: 'WELCOME', scriptId: 'cinema-poll-opened' } as const;
    director.speakAutomatic('cinema.poll.opened', event, 'Bình chọn đã mở.');
    director.sendMcChat({ text: 'Câu cũ', speak: false });
    expect(director.snapshotQueue()).toHaveLength(1);

    director.resetSession();
    resolveAsset({ assetId: 'stale-asset', durationMs: 400 });
    await Promise.resolve();
    scheduler.advance(1_000);
    expect(director.snapshotQueue()).toEqual([]);
    expect(cues).toEqual([]);

    expect(director.sendMcChat({ text: 'Câu mới', speak: false }).status).toBe(202);
    scheduler.advance(80);
    expect(director.mcChatBubble?.text).toBe('Câu mới');
    director.dispose();
  });
});
