import { describe, expect, it } from 'vitest';
import { LoadBoardSnapshotSchema } from '@quiz/contracts';
import { mapLoadBoardSnapshot, shouldShowPollSoftBlock } from './loadBoardMapper';

function snapshot(overrides: Record<string, unknown> = {}) {
  return LoadBoardSnapshotSchema.parse({
    viewers: 12,
    commentsPerSec: 2.4,
    likesPerSec: 3.2,
    eventLoopP99Ms: 35,
    commentQueueLagMs: 1_400,
    rssMb: 60.3,
    level: 'L0',
    forcedLevel: null,
    levelTransition: null,
    history: [
      { atMs: 1_796_788_571_000, viewers: null, commentsPerSec: 1, likesPerSec: 2, eventLoopP99Ms: null, commentQueueLagMs: null, rssMb: 58, level: 'L0' },
      { atMs: 1_796_788_576_000, viewers: 12, commentsPerSec: 2.4, likesPerSec: 3.2, eventLoopP99Ms: 35, commentQueueLagMs: 1_400, rssMb: 60.3, level: 'L0' },
    ],
    ...overrides,
  });
}

describe('mapLoadBoardSnapshot', () => {
  it('maps all live measurements and the five-minute history into the shared board view', () => {
    const view = mapLoadBoardSnapshot(snapshot());
    expect(view).toMatchObject({ level: 'warn', activeLevel: 'AUTO', appliedLevel: 'L0', source: 'live' });
    expect(view.metrics).toMatchObject([
      { id: 'viewers', value: 12, points: [12] },
      { id: 'commentsPerSec', value: 2.4, points: [1, 2.4] },
      { id: 'likesPerSec', value: 3.2, points: [2, 3.2] },
      { id: 'eventLoopP99Ms', value: 35, points: [35] },
      { id: 'commentQueueLagMs', value: 1_400, points: [1_400] },
      { id: 'rssMb', value: 60.3, points: [58, 60.3] },
    ]);
    expect(view.advice).toContain('Hạn chế mở câu hỏi khảo sát');
  });

  it('keeps nullable values visible as unknown and warns at 70% of either L1 threshold', () => {
    const queueWarning = mapLoadBoardSnapshot(snapshot({ eventLoopP99Ms: null, commentQueueLagMs: 1_400, viewers: null }));
    expect(queueWarning.level).toBe('warn');
    const viewers = queueWarning.metrics.find((metric) => metric.id === 'viewers');
    expect(viewers?.value).toBeNull();
    expect(viewers?.points).toEqual([12]);
    expect(mapLoadBoardSnapshot(snapshot({ eventLoopP99Ms: 34.9, commentQueueLagMs: 1_399.9 })).level).toBe('ok');
  });

  it('only opens the poll soft-block for bad load or a warning with comment/like traffic', () => {
    const idleWarning = mapLoadBoardSnapshot(snapshot({
      commentsPerSec: 0, likesPerSec: 0, eventLoopP99Ms: 77, commentQueueLagMs: 0,
    }));
    expect(idleWarning.level).toBe('warn');
    expect(shouldShowPollSoftBlock(idleWarning)).toBe(false);

    const commentsBelowThreshold = mapLoadBoardSnapshot(snapshot({
      commentsPerSec: 19, likesPerSec: 0, eventLoopP99Ms: 77, commentQueueLagMs: 0,
    }));
    expect(shouldShowPollSoftBlock(commentsBelowThreshold)).toBe(false);

    const commentsAtThreshold = mapLoadBoardSnapshot(snapshot({
      commentsPerSec: 20, likesPerSec: 0, eventLoopP99Ms: 77, commentQueueLagMs: 0,
    }));
    expect(shouldShowPollSoftBlock(commentsAtThreshold)).toBe(true);

    const likesBelowThreshold = mapLoadBoardSnapshot(snapshot({
      commentsPerSec: 0, likesPerSec: 199, eventLoopP99Ms: 77, commentQueueLagMs: 0,
    }));
    expect(shouldShowPollSoftBlock(likesBelowThreshold)).toBe(false);

    const likesAtThreshold = mapLoadBoardSnapshot(snapshot({
      commentsPerSec: 0, likesPerSec: 200, eventLoopP99Ms: 77, commentQueueLagMs: 0,
    }));
    expect(shouldShowPollSoftBlock(likesAtThreshold)).toBe(true);

    const hardLimit = mapLoadBoardSnapshot(snapshot({
      commentsPerSec: 0, likesPerSec: 0, level: 'L2', commentQueueLagMs: 0,
    }));
    expect(shouldShowPollSoftBlock(hardLimit)).toBe(true);
    expect(shouldShowPollSoftBlock(null)).toBe(false);
  });

  it('recognizes PerSecond metric aliases while preserving each traffic threshold', () => {
    const warning = mapLoadBoardSnapshot(snapshot({
      commentsPerSec: 0, likesPerSec: 0, eventLoopP99Ms: 77, commentQueueLagMs: 0,
    }));
    const commentsPerSecond = {
      ...warning,
      metrics: warning.metrics.map((metric) => metric.id === 'commentsPerSec'
        ? { ...metric, id: 'commentsPerSecond', value: 19 }
        : metric),
    };
    const likesPerSecond = {
      ...warning,
      metrics: warning.metrics.map((metric) => metric.id === 'likesPerSec'
        ? { ...metric, id: 'likesPerSecond', value: 200 }
        : metric),
    };
    expect(shouldShowPollSoftBlock(commentsPerSecond)).toBe(false);
    expect(shouldShowPollSoftBlock({
      ...commentsPerSecond,
      metrics: commentsPerSecond.metrics.map((metric) => metric.id === 'commentsPerSecond'
        ? { ...metric, value: 20 }
        : metric),
    })).toBe(true);
    expect(shouldShowPollSoftBlock(likesPerSecond)).toBe(true);
  });

  it('shows the active L1-L3 level and explains the corresponding reduction on red', () => {
    const l2 = mapLoadBoardSnapshot(snapshot({ level: 'L2', forcedLevel: 'L1' }));
    expect(l2).toMatchObject({ level: 'bad', activeLevel: 'L1', appliedLevel: 'L2' });
    expect(l2.advice).toContain('đóng băng ghế');

    const l3 = mapLoadBoardSnapshot(snapshot({ level: 'L3' }));
    expect(l3.advice).toContain('bỏ qua');
  });
});
