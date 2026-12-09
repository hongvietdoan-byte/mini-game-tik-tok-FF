import type { LoadBoardHistoryPoint, LoadBoardSnapshot } from '@quiz/contracts';
import type { Scheduler } from '@quiz/live-adapters';

export type LoadBoardMetrics = Omit<LoadBoardHistoryPoint, 'atMs' | 'level'>;

export type LoadBoardLevel = Pick<LoadBoardSnapshot, 'level' | 'forcedLevel' | 'levelTransition'>;

const HISTORY_MS = 5 * 60_000;
const SAMPLE_MS = 5_000;
const HISTORY_LIMIT = 60;

/** Builds the contract snapshot and keeps only real, timestamped 5-second measurements. */
export class LoadBoardHistory {
  private history: LoadBoardHistoryPoint[] = [];
  private lastSampleAtMs: number | null = null;

  snapshot(nowMs: number, metrics: LoadBoardMetrics, loadLevel: LoadBoardLevel = { level: 'L0', forcedLevel: null, levelTransition: null }): LoadBoardSnapshot {
    const { level, forcedLevel, levelTransition } = loadLevel;
    if (this.lastSampleAtMs === null || nowMs - this.lastSampleAtMs >= SAMPLE_MS) {
      this.history.push({ ...metrics, atMs: nowMs, level });
      this.lastSampleAtMs = nowMs;
      this.history = this.history.filter((point) => point.atMs >= nowMs - HISTORY_MS).slice(-HISTORY_LIMIT);
    }
    return { ...metrics, level, forcedLevel, levelTransition, history: [...this.history] };
  }
}

type LoadBoardPublisherOptions = {
  scheduler: Scheduler;
  hasSubscribers: () => boolean;
  publish: () => void;
  /** Lấy mẫu và cập nhật điều khiển tải, kể cả khi không có dashboard admin. */
  tick?: () => void;
  runWithoutSubscribers?: boolean;
  intervalMs?: number;
};

/** A single 1 Hz timer publishes to admins and may keep sampling while the feature is enabled. */
export class LoadBoardPublisher {
  private readonly intervalMs: number;
  private timer: unknown = null;
  private active = false;
  private disposed = false;

  constructor(private readonly options: LoadBoardPublisherOptions) {
    this.intervalMs = options.intervalMs ?? 1_000;
  }

  start(): void {
    if (this.disposed) return;
    this.active = true;
    this.schedule();
  }

  stop(): void {
    this.active = false;
    if (this.timer !== null) this.options.scheduler.clearTimeout(this.timer);
    this.timer = null;
  }

  dispose(): void {
    this.disposed = true;
    this.stop();
  }

  private schedule(): void {
    if (!this.active || this.disposed || this.timer !== null
      || (!this.options.runWithoutSubscribers && !this.options.hasSubscribers())) return;
    this.timer = this.options.scheduler.setTimeout(() => {
      this.timer = null;
      if (!this.active || this.disposed) return;
      this.options.tick?.();
      if (this.options.hasSubscribers()) this.options.publish();
      this.schedule();
    }, this.intervalMs);
  }
}
