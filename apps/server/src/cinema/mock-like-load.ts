import type { CinemaMockLikes } from '@quiz/contracts';
import { MockAdapter, type LiveAdapter } from '@quiz/live-adapters';

export type CinemaMockLikesState = {
  active: boolean;
  totalEmitted: number;
  viewers: number | null;
  likesPerSecond: number | null;
  durationSec: number | null;
  startedAtMs: number | null;
  endsAtMs: number | null;
  stoppedAtMs: number | null;
  stopReason: string | null;
};

export type CinemaMockLikesStartResult =
  | { ok: true; state: CinemaMockLikesState }
  | { ok: false; code: string; message: string; state: CinemaMockLikesState };

const EMPTY_STATE: CinemaMockLikesState = {
  active: false,
  totalEmitted: 0,
  viewers: null,
  likesPerSecond: null,
  durationSec: null,
  startedAtMs: null,
  endsAtMs: null,
  stoppedAtMs: null,
  stopReason: null,
};

/** Feeds generated likes through the same MockAdapter listeners used by real server sessions. */
export class CinemaMockLikeLoad {
  private state: CinemaMockLikesState = { ...EMPTY_STATE };
  private timer: unknown = null;
  private random: () => number = Math.random;

  constructor(private readonly options: {
    now: () => number;
    setTimeout: (fn: () => void, delayMs: number) => unknown;
    clearTimeout: (handle: unknown) => void;
    adapter: () => LiveAdapter | null;
    sessionOpen: () => boolean;
    cinemaMode: () => boolean;
    onChange?: () => void;
  }) {}

  snapshot(): CinemaMockLikesState {
    const contractMilliseconds = (value: number | null) => value === null ? null : Math.max(0, Math.floor(value));
    return {
      ...this.state,
      startedAtMs: contractMilliseconds(this.state.startedAtMs),
      endsAtMs: contractMilliseconds(this.state.endsAtMs),
      stoppedAtMs: contractMilliseconds(this.state.stoppedAtMs),
    };
  }

  start(input: CinemaMockLikes): CinemaMockLikesStartResult {
    if (this.state.active) return this.fail('MOCK_LIKES_ALREADY_RUNNING', 'Đang có lượt bơm tim giả lập chạy.');
    const contextError = this.contextError();
    if (contextError) return this.fail(contextError.code, contextError.message);

    const startedAtMs = this.options.now();
    const durationMs = input.durationSec * 1_000;
    this.state = {
      active: true,
      totalEmitted: 0,
      viewers: input.viewers,
      likesPerSecond: input.likesPerSecond,
      durationSec: input.durationSec,
      startedAtMs,
      endsAtMs: startedAtMs + durationMs,
      stoppedAtMs: null,
      stopReason: null,
    };
    this.options.onChange?.();
    this.random = createSeededRandom(input.seed ?? 1);
    this.scheduleTick();
    return { ok: true, state: this.snapshot() };
  }

  stop(reason = 'manual'): boolean {
    if (!this.state.active) return false;
    if (this.timer !== null) this.options.clearTimeout(this.timer);
    this.timer = null;
    this.state = { ...this.state, active: false, stoppedAtMs: this.options.now(), stopReason: reason };
    this.options.onChange?.();
    return true;
  }

  dispose() {
    this.stop('server-shutdown');
  }

  private fail(code: string, message: string): CinemaMockLikesStartResult {
    return { ok: false, code, message, state: this.snapshot() };
  }

  private contextError(): { code: string; message: string } | null {
    if (!this.options.sessionOpen()) return { code: 'SESSION_NOT_OPEN', message: 'Hãy mở một phiên MOCK trước khi bơm tim.' };
    const adapter = this.options.adapter();
    if (!(adapter instanceof MockAdapter) || adapter.source !== 'MOCK')
      return { code: 'SESSION_NOT_MOCK', message: 'Bơm tim giả lập chỉ dùng được với phiên MOCK.' };
    if (!this.options.cinemaMode()) return { code: 'APP_MODE_NOT_CINEMA', message: 'Chuyển sang Cinema trước khi bơm tim giả lập.' };
    if (adapter.status() !== 'CONNECTED') return { code: 'MOCK_ADAPTER_NOT_CONNECTED', message: 'Nguồn MOCK chưa kết nối.' };
    return null;
  }

  private scheduleTick() {
    if (!this.state.active || this.state.endsAtMs === null) return;
    const remainingMs = this.state.endsAtMs - this.options.now();
    this.timer = this.options.setTimeout(() => this.tick(), Math.min(250, Math.max(0, remainingMs)));
  }

  private tick() {
    this.timer = null;
    if (!this.state.active || this.state.startedAtMs === null || this.state.endsAtMs === null
      || this.state.likesPerSecond === null || this.state.viewers === null) return;

    const contextError = this.contextError();
    if (contextError) {
      this.stop(contextError.code);
      return;
    }

    const nowMs = this.options.now();
    const durationMs = this.state.durationSec! * 1_000;
    const reachedEnd = nowMs >= this.state.endsAtMs;
    const elapsedMs = reachedEnd
      ? durationMs
      : Math.min(durationMs, Math.max(0, nowMs - this.state.startedAtMs));
    const targetTotal = Math.floor(elapsedMs * this.state.likesPerSecond / 1_000);
    const batchSize = Math.max(0, targetTotal - this.state.totalEmitted);
    if (batchSize > 0) {
      const receivedAtMs = this.options.now();
      const likes = Array.from({ length: batchSize }, () => {
        const viewerIndex = Math.floor(this.random() ** 3 * this.state.viewers!);
        return {
          playerId: `mock-viewer-${viewerIndex}`,
          displayName: `Mock Viewer ${viewerIndex + 1}`,
          likeCount: 1,
          receivedAtMs,
        };
      });
      const adapter = this.options.adapter();
      if (!(adapter instanceof MockAdapter) || !adapter.emitLikeBatch(likes)) {
        this.stop('MOCK_ADAPTER_NOT_CONNECTED');
        return;
      }
      this.state = { ...this.state, totalEmitted: this.state.totalEmitted + likes.length };
      this.options.onChange?.();
    }

    if (reachedEnd) this.stop('duration-complete');
    else this.scheduleTick();
  }
}

function createSeededRandom(initialSeed: number): () => number {
  let seed = initialSeed >>> 0;
  return () => {
    seed = (Math.imul(seed ^ (seed >>> 15), seed | 1) + 0x6d2b79f5) >>> 0;
    let value = seed;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 0x1_0000_0000;
  };
}
