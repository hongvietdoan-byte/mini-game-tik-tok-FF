import { describe, expect, it, vi } from 'vitest';
import { startProgramWindowMetricsReporting, type ProgramWindowMetricsTarget } from './programWindowMetrics';

function fakeWindow(): ProgramWindowMetricsTarget & { resize(): void; listener: EventListener | null; interval: TimerHandler | null } {
  const target = {
    innerWidth: 1_080,
    innerHeight: 1_920,
    devicePixelRatio: 1.25,
    listener: null as EventListener | null,
    interval: null as TimerHandler | null,
    addEventListener(_type: 'resize', listener: EventListener) { this.listener = listener; },
    removeEventListener(_type: 'resize', listener: EventListener) { if (this.listener === listener) this.listener = null; },
    setInterval(handler: TimerHandler, timeout: number) { expect(timeout).toBe(2_000); this.interval = handler; return 1; },
    clearInterval(id: number) { if (id === 1) this.interval = null; },
    resize() { this.listener?.(new Event('resize')); },
  };
  return target;
}

describe('program window metrics', () => {
  it('sends a random window code at load and every resize for program only', () => {
    const target = fakeWindow();
    const post = vi.fn();
    const cleanup = startProgramWindowMetricsReporting('program', target, post, () => 'window-random-id');
    expect(post).toHaveBeenCalledTimes(1);
    target.innerWidth = 1_440;
    target.innerHeight = 2_560;
    target.resize();
    expect(post.mock.calls.map(([body]) => body)).toEqual([
      { windowCode: 'window-random-id', width: 1_080, height: 1_920, devicePixelRatio: 1.25 },
      { windowCode: 'window-random-id', width: 1_440, height: 2_560, devicePixelRatio: 1.25 },
    ]);
    cleanup();
    expect(target.listener).toBeNull();
    expect(target.interval).toBeNull();
  });

  it('does not post or subscribe for preview role', () => {
    const target = fakeWindow();
    const post = vi.fn();
    startProgramWindowMetricsReporting('preview', target, post, () => 'unused');
    target.resize();
    expect(post).not.toHaveBeenCalled();
    expect(target.listener).toBeNull();
    expect(target.interval).toBeNull();
  });
});
