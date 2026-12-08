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
  });

  it('uses the rolling 30-second p99 window for L1 and enters L2/L3 immediately at their thresholds', () => {
    const controller = new LoadLevelController(1_024);
    expect(controller.sample({ ...quiet, eventLoopP99Ms: 51, eventLoopWindowMs: 29_999 }, 0).level).toBe('L0');
    expect(controller.sample({ ...quiet, eventLoopP99Ms: 51 }, 1_000).level).toBe('L1');
    expect(controller.sample({ ...quiet, eventLoopP99Ms: 81 }, 31_000).level).toBe('L2');
    expect(controller.sample({ ...quiet, rssMb: 1_024 }, 32_000).level).toBe('L3');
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
