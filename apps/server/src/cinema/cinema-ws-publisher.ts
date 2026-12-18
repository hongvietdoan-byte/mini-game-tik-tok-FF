import type { Scheduler } from '@quiz/live-adapters';

export type CinemaWsChange = 'state' | 'likes' | 'admin' | 'all';

type CinemaWsPublisherOptions = {
  scheduler: Scheduler;
  enabled: boolean;
  sendState: (includeLatestLikes: boolean) => void | Promise<void>;
  sendAdmin: (includeLatestLikes: boolean) => void | Promise<void>;
  batchMs?: number;
  publicLikesMinIntervalMs?: number;
  adminLikesMinIntervalMs?: number;
  keepaliveMs?: number;
};

/**
 * Coalesces Cinema WS snapshots and keeps live-like payload refreshes bounded.
 * The app owns snapshot construction and role-filtered delivery; this class only
 * owns timing so it can be tested with ManualScheduler.
 */
export class CinemaWsPublisher {
  private readonly batchMs: number;
  private readonly publicLikesMinIntervalMs: number;
  private readonly adminLikesMinIntervalMs: number;
  private readonly keepaliveMs: number;
  private flushHandle: unknown = null;
  private flushAt: number | null = null;
  private keepaliveHandle: unknown = null;
  private flushing = false;
  private disposed = false;
  private publicStateAt: number | null = null;
  private publicLikesAt: number | null = null;
  private adminAt: number | null = null;
  private adminLikesAt: number | null = null;
  private lastPublicLikesAt = Number.NEGATIVE_INFINITY;
  private lastAdminLikesAt = Number.NEGATIVE_INFINITY;

  constructor(private readonly options: CinemaWsPublisherOptions) {
    this.batchMs = options.batchMs ?? 50;
    this.publicLikesMinIntervalMs = options.publicLikesMinIntervalMs ?? 250;
    this.adminLikesMinIntervalMs = options.adminLikesMinIntervalMs ?? 1_000;
    this.keepaliveMs = options.keepaliveMs ?? 5_000;
    if (options.enabled) this.scheduleKeepalive();
  }

  publish(change: CinemaWsChange): void {
    if (!this.options.enabled || this.disposed) return;
    const dueAt = this.options.scheduler.now() + this.batchMs;
    if (change === 'state' || change === 'all') this.publicStateAt ??= dueAt;
    if (change === 'admin' || change === 'all') this.adminAt ??= dueAt;
    if (change === 'likes') {
      this.publicLikesAt ??= dueAt;
      this.adminLikesAt ??= dueAt;
    }
    this.scheduleNext();
  }

  /** Record the full snapshots sent synchronously after a client HELLO. */
  noteFullPublicSnapshot(): void {
    this.lastPublicLikesAt = this.options.scheduler.now();
  }

  noteFullAdminSnapshot(): void {
    this.lastAdminLikesAt = this.options.scheduler.now();
  }

  dispose(): void {
    this.disposed = true;
    if (this.flushHandle !== null) this.options.scheduler.clearTimeout(this.flushHandle);
    if (this.keepaliveHandle !== null) this.options.scheduler.clearTimeout(this.keepaliveHandle);
    this.flushHandle = null;
    this.flushAt = null;
    this.keepaliveHandle = null;
  }

  private scheduleKeepalive(): void {
    if (this.disposed || !this.options.enabled) return;
    this.keepaliveHandle = this.options.scheduler.setTimeout(() => {
      this.keepaliveHandle = null;
      if (this.disposed) return;
      this.publicStateAt ??= this.options.scheduler.now();
      this.scheduleNext();
      this.scheduleKeepalive();
    }, this.keepaliveMs);
  }

  private scheduleNext(): void {
    if (this.disposed || this.flushing) return;
    const due: number[] = [];
    if (this.publicStateAt !== null) due.push(this.publicStateAt);
    if (this.publicLikesAt !== null)
      due.push(Math.max(this.publicLikesAt, this.lastPublicLikesAt + this.publicLikesMinIntervalMs));
    if (this.adminAt !== null) due.push(this.adminAt);
    if (this.adminLikesAt !== null)
      due.push(Math.max(this.adminLikesAt, this.lastAdminLikesAt + this.adminLikesMinIntervalMs));
    if (due.length === 0) return;
    const nextAt = Math.min(...due);
    if (this.flushHandle !== null && this.flushAt !== null && this.flushAt <= nextAt) return;
    if (this.flushHandle !== null) this.options.scheduler.clearTimeout(this.flushHandle);
    this.flushAt = nextAt;
    this.flushHandle = this.options.scheduler.setTimeout(() => {
      this.flushHandle = null;
      this.flushAt = null;
      void this.flush();
    }, Math.max(0, nextAt - this.options.scheduler.now()));
  }

  private async flush(): Promise<void> {
    if (this.disposed || this.flushing) return;
    this.flushing = true;
    try {
      const now = this.options.scheduler.now();
      const publicLikesDue = this.publicLikesAt !== null
        && now >= Math.max(this.publicLikesAt, this.lastPublicLikesAt + this.publicLikesMinIntervalMs);
      const publicStateDue = this.publicStateAt !== null && now >= this.publicStateAt;
      if (publicStateDue) this.publicStateAt = null;
      if (publicLikesDue) this.publicLikesAt = null;
      if (publicLikesDue || publicStateDue) {
        try { await this.options.sendState(publicLikesDue); }
        catch (error) { console.warn('[cinema-ws] public snapshot failed:', error); }
        if (publicLikesDue) {
          this.lastPublicLikesAt = now;
        }
      }

      const adminLikesDue = this.adminLikesAt !== null
        && now >= Math.max(this.adminLikesAt, this.lastAdminLikesAt + this.adminLikesMinIntervalMs);
      const adminDue = this.adminAt !== null && now >= this.adminAt;
      if (adminDue) this.adminAt = null;
      if (adminLikesDue) this.adminLikesAt = null;
      if (adminLikesDue || adminDue) {
        try { await this.options.sendAdmin(adminLikesDue); }
        catch (error) { console.warn('[cinema-ws] admin snapshot failed:', error); }
        if (adminLikesDue) {
          this.lastAdminLikesAt = now;
        }
      }
    } finally {
      this.flushing = false;
      this.scheduleNext();
    }
  }
}
