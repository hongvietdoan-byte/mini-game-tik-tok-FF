import { describe, expect, it, vi } from 'vitest';
import { ManualScheduler } from '@quiz/live-adapters';
import { LoadBoardHistory, LoadBoardPublisher } from './load-board-publisher';

const metrics = {
  viewers: null,
  commentsPerSec: 0,
  likesPerSec: 0,
  eventLoopP99Ms: null,
  commentQueueLagMs: null,
  rssMb: 128,
};

describe('admin load board publisher', () => {
  it('records a point every five seconds, keeps five minutes, and caps history at 60', () => {
    const history = new LoadBoardHistory();
    expect(history.snapshot(0, metrics).history).toHaveLength(1);
    expect(history.snapshot(4_999, metrics).history).toHaveLength(1);
    expect(history.snapshot(5_000, metrics).history).toHaveLength(2);
    for (let i = 2; i <= 65; i++) history.snapshot(i * 5_000, metrics);
    const latest = history.snapshot(65 * 5_000, metrics);
    expect(latest.history).toHaveLength(60);
    expect(latest.history[0]?.atMs).toBe(6 * 5_000);
    expect(latest.level).toBe('L0');
    expect(latest.forcedLevel).toBeNull();
  });

  it('includes the effective and forced level in the snapshot and each history point', () => {
    const history = new LoadBoardHistory();
    const forced = history.snapshot(0, metrics, { level: 'L2', forcedLevel: 'L2', levelTransition: null });
    expect(forced).toMatchObject({ level: 'L2', forcedLevel: 'L2', levelTransition: null, history: [{ level: 'L2' }] });
    expect(history.snapshot(5_000, metrics, { level: 'L1', forcedLevel: null, levelTransition: null }).history.at(-1)?.level).toBe('L1');
  });

  it('ticks at one second only while an admin subscriber exists and stops cleanly', () => {
    const scheduler = new ManualScheduler(0);
    let subscribers = false;
    const publish = vi.fn();
    const board = new LoadBoardPublisher({ scheduler, hasSubscribers: () => subscribers, publish });
    board.start();
    scheduler.advance(5_000);
    expect(publish).not.toHaveBeenCalled();

    subscribers = true;
    board.start();
    scheduler.advance(5_000);
    expect(publish).toHaveBeenCalledTimes(5);

    board.stop();
    scheduler.advance(5_000);
    expect(publish).toHaveBeenCalledTimes(5);
    board.dispose();
  });

  it('keeps the sampler alive without admins when load control is enabled', () => {
    const scheduler = new ManualScheduler(0);
    const tick = vi.fn();
    const publish = vi.fn();
    const board = new LoadBoardPublisher({ scheduler, hasSubscribers: () => false, publish, tick, runWithoutSubscribers: true });
    board.start();
    scheduler.advance(3_000);
    expect(tick).toHaveBeenCalledTimes(3);
    expect(publish).not.toHaveBeenCalled();
    board.dispose();
    scheduler.advance(3_000);
    expect(tick).toHaveBeenCalledTimes(3);
  });
});
