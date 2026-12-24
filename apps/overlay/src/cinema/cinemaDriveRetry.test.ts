import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  CINEMA_DRIVE_STABLE_WINDOW_MS, CINEMA_DRIVE_TOTAL_RETRY_LIMIT, CinemaDriveRetryPolicy,
  isCinemaAbortError, shouldHandleDeferredCinemaDriveError, shouldIgnoreCinemaDriveError,
  shouldMarkCinemaDriveStable, shouldStartCinemaDriveStableWindow,
} from './cinemaDriveRetry';

describe('Cinema Drive retry policy', () => {
  afterEach(() => vi.useRealTimers());

  it('retries the first three consecutive errors after 1, 2 and 4 seconds, then stops on the fourth', async () => {
    vi.useFakeTimers();
    const policy = new CinemaDriveRetryPolicy();
    const retried = vi.fn();

    for (const delayMs of [1_000, 2_000, 4_000]) {
      expect(policy.schedule(retried)).toEqual({ kind: 'scheduled', delayMs });
      await vi.advanceTimersByTimeAsync(delayMs);
      expect(retried).toHaveBeenCalledTimes([1_000, 2_000, 4_000].indexOf(delayMs) + 1);
    }
    expect(policy.schedule(retried)).toEqual({ kind: 'exhausted' });
  });

  it('resets the consecutive backoff after stable playback but keeps the per-video total cap', async () => {
    vi.useFakeTimers();
    const policy = new CinemaDriveRetryPolicy();
    const retried = vi.fn();
    for (const delayMs of [1_000, 2_000]) {
      expect(policy.schedule(retried)).toEqual({ kind: 'scheduled', delayMs });
      await vi.advanceTimersByTimeAsync(delayMs);
    }
    policy.markStablePlayback();
    expect(policy.schedule(retried)).toEqual({ kind: 'scheduled', delayMs: 1_000 });
    await vi.advanceTimersByTimeAsync(1_000);
    expect(policy.schedule(retried)).toEqual({ kind: 'scheduled', delayMs: 2_000 });
    await vi.advanceTimersByTimeAsync(2_000);
    expect(policy.schedule(retried)).toEqual({ kind: 'scheduled', delayMs: 4_000 });
    await vi.advanceTimersByTimeAsync(4_000);
    policy.markStablePlayback();
    expect(policy.schedule(retried)).toEqual({ kind: 'exhausted' });
    expect(CINEMA_DRIVE_TOTAL_RETRY_LIMIT).toBe(5);
  });

  it('cancels a pending retry when the player is reset for another video', async () => {
    vi.useFakeTimers();
    const policy = new CinemaDriveRetryPolicy();
    const retried = vi.fn();
    expect(policy.schedule(retried)).toEqual({ kind: 'scheduled', delayMs: 1_000 });
    policy.cancelPending();
    await vi.advanceTimersByTimeAsync(1_000);
    expect(retried).not.toHaveBeenCalled();
    expect(policy.schedule(retried)).toEqual({ kind: 'scheduled', delayMs: 2_000 });
    policy.resetForMedia();
    await vi.advanceTimersByTimeAsync(1_000);
    expect(retried).not.toHaveBeenCalled();
    expect(policy.schedule(retried)).toEqual({ kind: 'scheduled', delayMs: 1_000 });
  });

  it('recognizes only AbortError rejections from an interrupted play call', () => {
    expect(isCinemaAbortError(new DOMException('Interrupted', 'AbortError'))).toBe(true);
    expect(isCinemaAbortError(new Error('Blocked'))).toBe(false);
  });

  it('does not spend a retry or count hidden pause time as stable playback', () => {
    const policy = new CinemaDriveRetryPolicy();
    const retry = vi.fn();
    const hiddenPause = true;
    const retryAwaitingStable = true;

    if (!shouldIgnoreCinemaDriveError(hiddenPause)) policy.schedule(retry);
    expect(policy.schedule(retry)).toEqual({ kind: 'scheduled', delayMs: 1_000 });
    expect(retry).not.toHaveBeenCalled();
    expect(shouldStartCinemaDriveStableWindow({
      retryAwaitingStable, playbackSuppressed: hiddenPause, stableSinceMs: null,
    })).toBe(false);
    expect(shouldMarkCinemaDriveStable({
      retryAwaitingStable, playbackSuppressed: hiddenPause, paused: true,
      stableSinceMs: 10_000, nowMs: 10_000 + CINEMA_DRIVE_STABLE_WINDOW_MS + 1,
    })).toBe(false);
    expect(shouldStartCinemaDriveStableWindow({
      retryAwaitingStable, playbackSuppressed: false, stableSinceMs: null,
    })).toBe(true);
    expect(shouldMarkCinemaDriveStable({
      retryAwaitingStable, playbackSuppressed: false, paused: false,
      stableSinceMs: 20_000, nowMs: 20_000 + CINEMA_DRIVE_STABLE_WINDOW_MS,
    })).toBe(true);
    policy.cancelPending();
  });

  it('defers a hidden media error and spends one retry when the player is revealed', () => {
    const policy = new CinemaDriveRetryPolicy();
    let hiddenErrorPending = false;
    if (shouldIgnoreCinemaDriveError(true)) hiddenErrorPending = true;
    expect(shouldHandleDeferredCinemaDriveError({
      playbackSuppressed: true, hiddenErrorPending, hasMediaError: true,
    })).toBe(false);
    expect(shouldHandleDeferredCinemaDriveError({
      playbackSuppressed: false, hiddenErrorPending, hasMediaError: true,
    })).toBe(true);
    expect(policy.schedule(() => undefined)).toEqual({ kind: 'scheduled', delayMs: 1_000 });
    expect(policy.schedule(() => undefined)).toEqual({ kind: 'pending' });
    policy.cancelPending();
  });
});
