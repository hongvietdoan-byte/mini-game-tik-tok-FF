import { describe, expect, it } from 'vitest';
import { LoadLevelController, loadL3RssThresholdFromEnv } from './load-level-controller';

const quiet = { eventLoopP99Ms: 10, eventLoopMaxMs: 20, eventLoopWindowMs: 30_000, commentQueueLagMs: 0, rssMb: 512 };

describe('LoadLevelController', () => {
  it('raises the level on queue thresholds and repeated severe loop samples', () => {
    const controller = new LoadLevelController(1_024);
    expect(controller.sample({ ...quiet, commentQueueLagMs: 2_001 }, 0).level).toBe('L1');
    expect(controller.sample({ ...quiet, commentQueueLagMs: 5_001 }, 1_000).level).toBe('L2');
    expect(controller.sample({ ...quiet, eventLoopMaxMs: 201 }, 2_000).level).toBe('L2');
    expect(controller.sample({ ...quiet, eventLoopMaxMs: 201 }, 3_000).level).toBe('L3');
    expect(controller.transitionReason()).toContain('eventLoopMax > 200 ms');
  });

  it('does not escalate on a single p99 spike; L1 p99 must stay high for 30 seconds', () => {
    const controller = new LoadLevelController(1_024);
    controller.sample(quiet, 0);
    expect(controller.sample({ ...quiet, eventLoopP99Ms: 51 }, 5_000).level).toBe('L0');
    expect(controller.sample(quiet, 6_000).level).toBe('L0');
    expect(controller.sample({ ...quiet, eventLoopP99Ms: 51 }, 7_000).level).toBe('L0');
    expect(controller.sample({ ...quiet, eventLoopP99Ms: 51 }, 36_999).level).toBe('L0');
    expect(controller.sample({ ...quiet, eventLoopP99Ms: 51 }, 37_000).level).toBe('L1');
    expect(controller.transitionReason()).toContain('sustained for 30000 ms');
  });

  it('uses a 5-second p99-only warm-up, but queue lag and RSS still escalate immediately', () => {
    const p99Controller = new LoadLevelController(1_024);
    p99Controller.beginWarmup(10_000);
    expect(p99Controller.sample({ ...quiet, eventLoopP99Ms: 100 }, 10_000).level).toBe('L0');
    expect(p99Controller.sample({ ...quiet, eventLoopP99Ms: 100 }, 14_999).level).toBe('L0');
    expect(p99Controller.sample({ ...quiet, eventLoopP99Ms: 100 }, 15_000).level).toBe('L0');
    expect(p99Controller.sample({ ...quiet, eventLoopP99Ms: 100 }, 16_000).level).toBe('L0');
    expect(p99Controller.sample({ ...quiet, eventLoopP99Ms: 100 }, 17_000).level).toBe('L2');

    const queueController = new LoadLevelController(1_024);
    queueController.beginWarmup(0);
    expect(queueController.sample({ ...quiet, commentQueueLagMs: 5_001 }, 1_000).level).toBe('L2');

    const rssController = new LoadLevelController(1_024);
    rssController.beginWarmup(0);
    expect(rssController.sample({ ...quiet, rssMb: 1_024 }, 1_000).level).toBe('L3');
  });

  it('requires two consecutive event-loop max windows for L3 and ignores p99 above 200 ms', () => {
    const controller = new LoadLevelController(1_024);
    controller.beginWarmup(0);
    expect(controller.sample({ ...quiet, eventLoopP99Ms: 250 }, 5_000).level).toBe('L0');
    expect(controller.sample({ ...quiet, eventLoopMaxMs: 201 }, 6_000).level).toBe('L0');
    expect(controller.sample({ ...quiet, eventLoopMaxMs: 200 }, 7_000).level).toBe('L0');
    expect(controller.sample({ ...quiet, eventLoopMaxMs: 201 }, 8_000).level).toBe('L0');
    expect(controller.sample({ ...quiet, eventLoopMaxMs: 201 }, 9_000).level).toBe('L3');
  });

  it('recovers one level at a time after 60 stable seconds and supports a forced override', () => {
    const controller = new LoadLevelController(1_024);
    controller.sample({ ...quiet, commentQueueLagMs: 5_001 }, 0);
    expect(controller.state().level).toBe('L2');
    expect(controller.sample(quiet, 1_000).level).toBe('L2');
    expect(controller.sample(quiet, 60_999).level).toBe('L2');
    expect(controller.sample(quiet, 61_000).level).toBe('L1');
    expect(controller.sample(quiet, 121_000).level).toBe('L0');

    controller.setForcedLevel('L3');
    expect(controller.sample(quiet, 122_000)).toEqual({ level: 'L3', forcedLevel: 'L3' });
    expect(controller.setForcedLevel(null)).toEqual({ level: 'L0', forcedLevel: null });

    controller.sample({ ...quiet, commentQueueLagMs: 5_001 }, 123_000);
    expect(controller.setForcedLevel('L1')).toEqual({ level: 'L2', forcedLevel: 'L1' });
  });

  it('uses a safe default for missing or invalid RAM thresholds', () => {
    expect(loadL3RssThresholdFromEnv(undefined)).toBe(1_024);
    expect(loadL3RssThresholdFromEnv('not-a-number')).toBe(1_024);
    expect(loadL3RssThresholdFromEnv('2048')).toBe(2_048);
  });
});
