import { randomUUID } from 'node:crypto';
import { MAX_MC_CHAT_TEXT_CHARS, MAX_MC_CHAT_VOICE_ASSET_MS, McChatRequestSchema,
  type McChatQueueItem, type McDirectorState, type McMode, type McVoiceEvent } from '@quiz/contracts';
import type { Scheduler } from '@quiz/live-adapters';

export type McVoiceAsset = { assetId: string; durationMs: number };
export type McVoicePriority = 'SYSTEM' | 'OPERATOR' | 'AMBIENT';
export type McVoiceWindow = { priority: McVoicePriority; interruptible: boolean };
export type McChatEntry = McChatQueueItem & {
  asset: McVoiceAsset | null;
  generationTimeout: unknown | null;
  startTimeout: unknown | null;
  finishTimeout: unknown | null;
  scheduled: boolean;
  previousVoiceTailAtMs: number | null;
  scheduledVoiceTailAtMs: number | null;
};

type McSafetyFailure = { code: string; message: string };
type PendingCue = {
  priority: McVoicePriority;
  handle: unknown;
  onSkipped?: () => void;
  previousVoiceTailAtMs: number;
  scheduledVoiceTailAtMs: number;
};
export type McDirectorDeps = {
  scheduler: Scheduler;
  isDisposed: () => boolean;
  guard: (work: () => void) => void;
  sessionIsOpen: () => boolean;
  voiceEnabled: () => boolean;
  canSpeak: (priority: McVoicePriority, now: number) => boolean;
  safetyFailure: (text: string) => McSafetyFailure | null;
  voiceAsset: (event: McVoiceEvent, text: string) => Promise<McVoiceAsset | null>;
  recordAction: (operatorId: string, commandType: string, accepted: boolean, result: Record<string, unknown>, now: number) => void;
  emitAdmin: () => void;
  emitVoiceCue: (eventType: McVoiceEvent['type'], assetId: string, durationMs: number,
    startsAtServerMs: number, bubbleText?: string) => void;
  emitPublicSnapshot: () => void;
  telemetry: (reason: string, eventType: McVoiceEvent['type']) => void;
};

const MC_CHAT_QUEUE_LIMIT = 5;
const MC_CHAT_GENERATION_TIMEOUT_MS = 40_000;
const MC_CHAT_TEXT_DURATION_MS = 5_000;
export const DEFAULT_MC_AUTOMATIC_COOLDOWN_MS = 20_000;
const MC_VOICE_PRIORITY: Record<McVoicePriority, number> = { AMBIENT: 0, OPERATOR: 1, SYSTEM: 2 };

/** A running voice is preempted only by a strictly higher priority when it opted in. */
export function shouldInterruptMcVoice(active: McVoiceWindow, incoming: McVoicePriority): boolean {
  return active.interruptible && MC_VOICE_PRIORITY[incoming] > MC_VOICE_PRIORITY[active.priority];
}

/** Owns the shared MC voice queue, playback clock, and session-independent priority policy. */
export class McDirector {
  private queue: McChatEntry[] = [];
  private bubble: NonNullable<import('@quiz/contracts').PublicSnapshot['mcChatBubble']> | null = null;
  private handles = new Set<unknown>();
  private pumpHandle: unknown = null;
  private voiceTailAt = 0;
  private countdownVoiceTailAt = 0;
  private systemVoicePending = 0;
  private activeVoice: (McVoiceWindow & { endsAtServerMs: number }) | null = null;
  private visibilityMode: McMode = 'AUTO';
  private publicCue: { cueId: string; text: string; startsAtServerMs: number; endsAtServerMs: number } | null = null;
  private pendingCues = new Map<unknown, PendingCue>();
  private automaticLastAt = new Map<string, number>();
  private sessionGeneration = 0;
  private disposed = false;

  constructor(private readonly deps: McDirectorDeps) {}

  get voiceTailAtMs() { return this.voiceTailAt; }
  set voiceTailAtMs(value: number) { this.voiceTailAt = value; }
  get countdownVoiceTailAtMs() { return this.countdownVoiceTailAt; }
  set countdownVoiceTailAtMs(value: number) { this.countdownVoiceTailAt = value; }
  get voiceHandles() { return this.handles; }
  get mcChatBubble() { return this.bubble; }

  setVisibilityMode(mode: McMode): McDirectorState {
    this.visibilityMode = mode;
    const state = this.snapshotState();
    this.deps.emitAdmin();
    this.deps.emitPublicSnapshot();
    return state;
  }

  snapshotState(now = this.deps.scheduler.now()): McDirectorState {
    const cue = this.publicCue && this.publicCue.endsAtServerMs + 4_000 > now ? this.publicCue : null;
    const chat = this.bubble && this.bubble.endsAtServerMs > now ? this.bubble : null;
    const activeChat = chat ? {
      cueId: chat.chatId, text: chat.text, startsAtServerMs: chat.startsAtServerMs, endsAtServerMs: chat.endsAtServerMs,
    } : null;
    const active = cue && activeChat
      ? (cue.startsAtServerMs >= activeChat.startsAtServerMs ? cue : activeChat)
      : cue ?? activeChat;
    const visible = this.visibilityMode === 'MANUAL_SHOW' || (this.visibilityMode === 'AUTO' && active !== null);
    return {
      visible,
      mode: this.visibilityMode,
      text: active?.text ?? null,
      pose: active ? 'TALKING' : 'IDLE',
      cueId: active?.cueId ?? null,
      autoHideAfterMs: 4_000,
    };
  }

  private isDisposed() { return this.disposed || this.deps.isDisposed(); }

  snapshotQueue(): McChatQueueItem[] {
    return this.queue.slice(-20).map((item) => this.publicItem(item));
  }

  private publicItem(item: McChatEntry): McChatQueueItem {
    const { id, text, speak, status, createdAtMs, updatedAtMs, errorMessage } = item;
    return { id, text, speak, status, createdAtMs, updatedAtMs, ...(errorMessage ? { errorMessage } : {}) };
  }

  private update(item: McChatEntry, status: McChatQueueItem['status'], errorMessage?: string) {
    if (['DONE', 'CANCELLED'].includes(item.status)) return;
    item.status = status;
    item.updatedAtMs = this.deps.scheduler.now();
    if (errorMessage) item.errorMessage = errorMessage;
    else delete item.errorMessage;
  }

  sendMcChat(input: unknown, operatorId = 'operator') {
    const parsed = McChatRequestSchema.safeParse(input);
    if (!parsed.success) return { status: 400, result: { ok: false, code: 'MC_CHAT_INVALID', message: `Câu MC phải có từ 1 đến ${MAX_MC_CHAT_TEXT_CHARS} ký tự.` } };
    if (!this.deps.sessionIsOpen())
      return { status: 409, result: { ok: false, code: 'SESSION_CLOSED', message: 'Phiên đã đóng, không thể gửi câu MC.' } };
    const { text } = parsed.data;
    const now = this.deps.scheduler.now();
    const safetyFailure = this.deps.safetyFailure(text);
    if (safetyFailure) {
      this.deps.recordAction(operatorId, 'MC_CHAT_SEND', false, { ok: false, code: safetyFailure.code }, now);
      return { status: 422, result: { ok: false, ...safetyFailure } };
    }
    const active = this.queue.filter((item) => !['DONE', 'CANCELLED'].includes(item.status));
    if (active.length >= MC_CHAT_QUEUE_LIMIT) {
      this.deps.recordAction(operatorId, 'MC_CHAT_SEND', false, { ok: false, code: 'MC_CHAT_QUEUE_FULL' }, now);
      return { status: 429, result: { ok: false, code: 'MC_CHAT_QUEUE_FULL', message: 'Hàng chờ MC đã đủ 5 câu. Hãy chờ hoặc huỷ một câu chưa phát.' } };
    }
    const speak = parsed.data.speak && this.deps.voiceEnabled();
    const item: McChatEntry = {
      id: randomUUID(), text, speak, status: speak ? 'GENERATING' : 'QUEUED',
      createdAtMs: now, updatedAtMs: now, asset: null, generationTimeout: null,
      startTimeout: null, finishTimeout: null, scheduled: false,
      previousVoiceTailAtMs: null, scheduledVoiceTailAtMs: null,
    };
    this.queue.push(item);
    this.deps.recordAction(operatorId, 'MC_CHAT_SEND', true, { ok: true, queueId: item.id, speak }, now);
    if (speak) {
      item.generationTimeout = this.deps.scheduler.setTimeout(() => this.deps.guard(() => {
        if (this.isDisposed() || item.status !== 'GENERATING') return;
        item.generationTimeout = null;
        this.update(item, 'ERROR', 'Tạo giọng quá 40 giây. Chọn “Chỉ hiện chữ” hoặc huỷ câu.');
        this.deps.emitAdmin();
      }), MC_CHAT_GENERATION_TIMEOUT_MS);
      void this.deps.voiceAsset({ type: 'OPERATOR_CHAT', chatId: item.id }, text).then((asset) => {
        if (this.isDisposed() || item.status !== 'GENERATING') return;
        if (item.generationTimeout !== null) this.deps.scheduler.clearTimeout(item.generationTimeout);
        item.generationTimeout = null;
        if (!asset) this.update(item, 'ERROR', 'Không tạo được giọng. Chọn “Chỉ hiện chữ” hoặc huỷ câu.');
        else {
          item.asset = asset;
          this.update(item, 'QUEUED');
        }
        this.deps.emitAdmin();
        this.pump();
      }).catch(() => {
        if (this.isDisposed() || item.status !== 'GENERATING') return;
        if (item.generationTimeout !== null) this.deps.scheduler.clearTimeout(item.generationTimeout);
        item.generationTimeout = null;
        this.update(item, 'ERROR', 'Không tạo được giọng. Chọn “Chỉ hiện chữ” hoặc huỷ câu.');
        this.deps.emitAdmin();
      });
    }
    this.deps.emitAdmin();
    this.pump();
    return { status: 202, result: { ok: true, item: this.publicItem(item) } };
  }

  useMcChatTextFallback(id: string, operatorId = 'operator') {
    const item = this.queue.find((candidate) => candidate.id === id);
    if (!item || item.status !== 'ERROR')
      return { status: 409, result: { ok: false, code: 'MC_CHAT_NOT_FALLBACK_READY', message: 'Câu MC không ở trạng thái lỗi giọng để chuyển sang chữ.' } };
    const now = this.deps.scheduler.now();
    item.speak = false;
    item.asset = null;
    this.update(item, 'QUEUED');
    this.deps.recordAction(operatorId, 'MC_CHAT_TEXT_FALLBACK', true, { ok: true, queueId: id }, now);
    this.deps.emitAdmin();
    this.pump();
    return { status: 202, result: { ok: true, item: this.publicItem(item) } };
  }

  cancelMcChat(id: string, operatorId = 'operator') {
    const item = this.queue.find((candidate) => candidate.id === id);
    if (!item || !['GENERATING', 'QUEUED', 'ERROR'].includes(item.status))
      return { status: 409, result: { ok: false, code: 'MC_CHAT_ALREADY_STARTED', message: 'Chỉ huỷ được câu MC chưa phát.' } };
    const now = this.deps.scheduler.now();
    if (item.generationTimeout !== null) this.deps.scheduler.clearTimeout(item.generationTimeout);
    if (item.startTimeout !== null) {
      this.deps.scheduler.clearTimeout(item.startTimeout);
      this.handles.delete(item.startTimeout);
      this.pendingCues.delete(item.startTimeout);
      if (item.scheduledVoiceTailAtMs !== null && this.voiceTailAt === item.scheduledVoiceTailAtMs)
        this.voiceTailAt = item.previousVoiceTailAtMs ?? now;
    }
    if (item.finishTimeout !== null) this.deps.scheduler.clearTimeout(item.finishTimeout);
    item.generationTimeout = item.startTimeout = item.finishTimeout = null;
    item.scheduled = false;
    this.update(item, 'CANCELLED');
    this.deps.recordAction(operatorId, 'MC_CHAT_CANCEL', true, { ok: true, queueId: id }, now);
    this.deps.emitAdmin();
    this.pump();
    return { status: 200, result: { ok: true, item: this.publicItem(item) } };
  }

  trackSystemVoice<T>(work: () => Promise<T>): Promise<T | null> {
    const generation = this.sessionGeneration;
    this.systemVoicePending += 1;
    try {
      return work().catch(() => null).finally(() => {
        if (generation !== this.sessionGeneration) return;
        this.systemVoicePending = Math.max(0, this.systemVoicePending - 1);
        this.pump();
      });
    } catch {
      this.systemVoicePending = Math.max(0, this.systemVoicePending - 1);
      this.pump();
      return Promise.resolve(null);
    }
  }

  scheduleVoiceCue(
    eventType: McVoiceEvent['type'], assetId: string, durationMs: number,
    isCurrent: () => boolean, delayMs = 0, bubbleText?: string,
    mustFinishByMs = Number.POSITIVE_INFINITY,
    onStarted?: (startsAtServerMs: number) => void, onSkipped?: () => void,
    priority: McVoicePriority = 'SYSTEM', interruptible = false,
  ): { handle: unknown; previousVoiceTailAtMs: number; scheduledVoiceTailAtMs: number } {
    const now = this.deps.scheduler.now();
    const active = this.activeVoice && this.activeVoice.endsAtServerMs > now ? this.activeVoice : null;
    const mayInterruptActive = active !== null && shouldInterruptMcVoice(active, priority);
    let interruptedPendingCue = false;
    const interruptedCallbacks: (() => void)[] = [];
    for (const pending of [...this.pendingCues.values()]) {
      if (MC_VOICE_PRIORITY[priority] <= MC_VOICE_PRIORITY[pending.priority]) continue;
      this.deps.scheduler.clearTimeout(pending.handle);
      this.pendingCues.delete(pending.handle);
      if (this.voiceTailAt === pending.scheduledVoiceTailAtMs)
        this.voiceTailAt = pending.previousVoiceTailAtMs;
      if (pending.onSkipped) interruptedCallbacks.push(pending.onSkipped);
      interruptedPendingCue = true;
    }
    const pendingBlocker = [...this.pendingCues.values()]
      .some((pending) => MC_VOICE_PRIORITY[pending.priority] >= MC_VOICE_PRIORITY[priority]);
    const canStartNow = !pendingBlocker && (mayInterruptActive || (!active && interruptedPendingCue));
    const startsAtServerMs = Math.max(now + 80 + Math.max(0, delayMs), canStartNow ? now : this.voiceTailAt);
    const previousVoiceTailAtMs = this.voiceTailAt;
    const scheduledTailAtMs = startsAtServerMs + durationMs;
    this.voiceTailAt = scheduledTailAtMs;
    const handle = this.deps.scheduler.setTimeout(() => this.deps.guard(() => {
      this.handles.delete(handle);
      this.pendingCues.delete(handle);
      const actualStartAtMs = Math.max(startsAtServerMs, this.deps.scheduler.now());
      const current = !this.isDisposed() && isCurrent();
      if (!current || actualStartAtMs + durationMs > mustFinishByMs) {
        if (this.voiceTailAt === scheduledTailAtMs) this.voiceTailAt = previousVoiceTailAtMs;
        if (current && actualStartAtMs + durationMs > mustFinishByMs) this.deps.telemetry('LATE_AUDIO', eventType);
        onSkipped?.();
        return;
      }
      if (this.voiceTailAt === scheduledTailAtMs) this.voiceTailAt = actualStartAtMs + durationMs;
      this.activeVoice = { priority, interruptible, endsAtServerMs: actualStartAtMs + durationMs };
      if (bubbleText) {
        const cueId = randomUUID();
        this.publicCue = { cueId, text: bubbleText, startsAtServerMs: actualStartAtMs, endsAtServerMs: actualStartAtMs + durationMs };
        const hideHandle = this.deps.scheduler.setTimeout(() => this.deps.guard(() => {
          this.handles.delete(hideHandle);
          if (this.publicCue?.cueId !== cueId) return;
          this.publicCue = null;
          this.deps.emitPublicSnapshot();
        }), Math.max(0, actualStartAtMs + durationMs + 4_000 - this.deps.scheduler.now()));
        this.handles.add(hideHandle);
        this.deps.emitPublicSnapshot();
      }
      onStarted?.(actualStartAtMs);
      this.deps.emitVoiceCue(eventType, assetId, durationMs, actualStartAtMs, bubbleText);
    }), startsAtServerMs - now);
    this.handles.add(handle);
    this.pendingCues.set(handle, {
      priority, handle, onSkipped, previousVoiceTailAtMs, scheduledVoiceTailAtMs: scheduledTailAtMs,
    });
    for (const callback of interruptedCallbacks) callback();
    return { handle, previousVoiceTailAtMs, scheduledVoiceTailAtMs: scheduledTailAtMs };
  }

  /** Cinema automatic lines use an event-key cooldown shared across every caller. */
  speakAutomatic(eventKey: string, event: McVoiceEvent, text: string, cooldownMs = DEFAULT_MC_AUTOMATIC_COOLDOWN_MS) {
    const generation = this.sessionGeneration;
    const now = this.deps.scheduler.now();
    if (!eventKey.startsWith('cinema.') || !this.deps.voiceEnabled() ||
      !this.deps.canSpeak('AMBIENT', now) || this.isDisposed()) return false;
    const lastAtMs = this.automaticLastAt.get(eventKey);
    if (lastAtMs !== undefined && now - lastAtMs < Math.max(0, cooldownMs)) return false;
    if (this.deps.safetyFailure(text)) return false;
    this.automaticLastAt.set(eventKey, now);
    void this.deps.voiceAsset(event, text).then((asset) => {
      if (!asset || generation !== this.sessionGeneration || this.isDisposed()) return;
      this.scheduleVoiceCue(event.type, asset.assetId, asset.durationMs, () => this.deps.canSpeak('AMBIENT', this.deps.scheduler.now()),
        0, text, Number.POSITIVE_INFINITY, undefined, undefined, 'AMBIENT', true);
    }).catch(() => {});
    return true;
  }

  cancelNonQuestionVoiceForReading() {
    for (const [handle, pending] of this.pendingCues) {
      this.deps.scheduler.clearTimeout(handle);
      pending.onSkipped?.();
    }
    this.pendingCues.clear();
    for (const handle of this.handles) this.deps.scheduler.clearTimeout(handle);
    this.handles.clear();
    for (const item of this.queue) {
      if (item.startTimeout === null) continue;
      item.scheduled = false;
      item.startTimeout = null;
      item.previousVoiceTailAtMs = item.scheduledVoiceTailAtMs = null;
    }
    this.countdownVoiceTailAt = this.deps.scheduler.now();
    this.voiceTailAt = this.deps.scheduler.now();
    this.activeVoice = null;
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    for (const handle of this.handles) this.deps.scheduler.clearTimeout(handle);
    this.handles.clear();
    this.pendingCues.clear();
    this.activeVoice = null;
    this.publicCue = null;
    for (const item of this.queue) {
      for (const handle of [item.generationTimeout, item.startTimeout, item.finishTimeout])
        if (handle !== null) this.deps.scheduler.clearTimeout(handle);
    }
    if (this.pumpHandle !== null) this.deps.scheduler.clearTimeout(this.pumpHandle);
    this.pumpHandle = null;
  }

  /** Reuse the app-owned director for a newly created/recovered Quiz session. */
  resetSession() {
    this.sessionGeneration += 1;
    for (const handle of this.handles) this.deps.scheduler.clearTimeout(handle);
    this.handles.clear();
    for (const item of this.queue) {
      for (const handle of [item.generationTimeout, item.startTimeout, item.finishTimeout])
        if (handle !== null) this.deps.scheduler.clearTimeout(handle);
      item.status = 'CANCELLED';
      item.generationTimeout = item.startTimeout = item.finishTimeout = null;
      item.scheduled = false;
    }
    if (this.pumpHandle !== null) this.deps.scheduler.clearTimeout(this.pumpHandle);
    this.pumpHandle = null;
    this.queue = [];
    this.pendingCues.clear();
    this.voiceTailAt = this.countdownVoiceTailAt = this.deps.scheduler.now();
    this.systemVoicePending = 0;
    this.activeVoice = null;
    this.bubble = null;
    this.publicCue = null;
    this.automaticLastAt.clear();
  }

  pump() {
    if (this.deps.isDisposed() || this.queue.some((item) => item.status === 'PLAYING' || item.scheduled)) return;
    if (!this.deps.canSpeak('OPERATOR', this.deps.scheduler.now()) || this.systemVoicePending > 0) return;
    if ([...this.pendingCues.values()].some((cue) => MC_VOICE_PRIORITY[cue.priority] > MC_VOICE_PRIORITY.OPERATOR)) return;
    const item = this.queue.find((candidate) => candidate.status === 'QUEUED');
    if (!item) return;
    const now = this.deps.scheduler.now();
    const freeAtMs = Math.max(this.voiceTailAt, this.countdownVoiceTailAt);
    if (freeAtMs > now) {
      if (this.pumpHandle !== null) this.deps.scheduler.clearTimeout(this.pumpHandle);
      this.pumpHandle = this.deps.scheduler.setTimeout(() => this.deps.guard(() => {
        this.pumpHandle = null;
        this.pump();
      }), freeAtMs - now);
      return;
    }
    item.scheduled = true;
    if (item.speak && item.asset) {
      const schedule = this.scheduleVoiceCue('OPERATOR_CHAT', item.asset.assetId, item.asset.durationMs,
        () => item.status === 'QUEUED' && this.deps.canSpeak('OPERATOR', this.deps.scheduler.now()) && this.systemVoicePending === 0,
        0, item.text, Number.POSITIVE_INFINITY,
        (startsAtServerMs) => this.startMcChat(item, startsAtServerMs, item.asset!.durationMs),
        () => {
          item.scheduled = false;
          item.startTimeout = null;
          item.previousVoiceTailAtMs = item.scheduledVoiceTailAtMs = null;
          this.pump();
        }, 'OPERATOR', false);
      item.startTimeout = schedule.handle;
      item.previousVoiceTailAtMs = schedule.previousVoiceTailAtMs;
      item.scheduledVoiceTailAtMs = schedule.scheduledVoiceTailAtMs;
      return;
    }
    const startsAtServerMs = now + 80;
    item.startTimeout = this.deps.scheduler.setTimeout(() => this.deps.guard(() => {
      item.startTimeout = null;
      if (item.status !== 'QUEUED' || !this.deps.canSpeak('OPERATOR', this.deps.scheduler.now())) {
        item.scheduled = false;
        this.pump();
        return;
      }
      this.startMcChat(item, startsAtServerMs, MC_CHAT_TEXT_DURATION_MS);
      this.deps.emitPublicSnapshot();
    }), startsAtServerMs - now);
  }

  private startMcChat(item: McChatEntry, startsAtServerMs: number, durationMs: number) {
    item.scheduled = false;
    item.startTimeout = null;
    item.previousVoiceTailAtMs = item.scheduledVoiceTailAtMs = null;
    this.bubble = { chatId: item.id, text: item.text, startsAtServerMs, endsAtServerMs: startsAtServerMs + durationMs };
    this.update(item, 'PLAYING');
    this.deps.emitAdmin();
    item.finishTimeout = this.deps.scheduler.setTimeout(() => this.deps.guard(() => {
      item.finishTimeout = null;
      this.update(item, 'DONE');
      if (this.bubble?.chatId === item.id) {
        this.bubble = null;
        this.deps.emitPublicSnapshot();
      }
      this.deps.emitAdmin();
      this.pump();
    }), Math.max(0, startsAtServerMs + durationMs - this.deps.scheduler.now()));
  }
}
