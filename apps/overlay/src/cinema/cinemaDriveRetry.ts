export const CINEMA_DRIVE_RETRY_DELAYS_MS = [1_000, 2_000, 4_000] as const;
export const CINEMA_DRIVE_TOTAL_RETRY_LIMIT = 5;
export const CINEMA_DRIVE_STABLE_WINDOW_MS = 15_000;

export type CinemaDriveRetrySchedule =
  | { kind: 'scheduled'; delayMs: number }
  | { kind: 'pending' }
  | { kind: 'exhausted' };

export class CinemaDriveRetryPolicy {
  private consecutiveRetries = 0;
  private totalRetries = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;

  schedule(onRetry: () => void): CinemaDriveRetrySchedule {
    if (this.timer !== null) return { kind: 'pending' };
    const delayMs = CINEMA_DRIVE_RETRY_DELAYS_MS[this.consecutiveRetries];
    if (delayMs === undefined || this.totalRetries >= CINEMA_DRIVE_TOTAL_RETRY_LIMIT) return { kind: 'exhausted' };
    this.consecutiveRetries += 1;
    this.totalRetries += 1;
    this.timer = setTimeout(() => {
      this.timer = null;
      onRetry();
    }, delayMs);
    return { kind: 'scheduled', delayMs };
  }

  markStablePlayback(): void {
    this.consecutiveRetries = 0;
  }

  cancelPending(): void {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
  }

  resetForMedia(): void {
    this.cancelPending();
    this.consecutiveRetries = 0;
    this.totalRetries = 0;
  }
}

export function isCinemaAbortError(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'name' in error
    && (error as { name?: unknown }).name === 'AbortError';
}
