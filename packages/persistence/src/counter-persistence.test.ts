import { afterEach, describe, expect, it } from 'vitest';
import { join } from 'node:path';
import { rmSync } from 'node:fs';
import { testTempRoot } from '../../../tests/support/tempRoot';
import { Store } from './index';

const roots: string[] = [];
afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
});

describe('CommentCounter persistence', () => {
  it('round-trips an open poll, ballots, and durable event receipts through the comment worker', async () => {
    const root = testTempRoot('counter-worker-');
    roots.push(root);
    const store = new Store(join(root, 'counter.sqlite'), { commentPersistenceMode: 'worker', warn: () => undefined });
    try {
      store.createCounterQuestion({
        id: 'poll-1', title: 'Chọn', allowChange: true, openedAtMs: 100, closesAtMs: 200,
        options: [{ index: 0, label: 'A' }, { index: 1, label: 'B' }],
      });
      store.recordCounterEvents([
        { source: 'MOCK', eventId: 'event-1', questionId: 'poll-1', userId: 'user-1', optionIndex: 0, eventSeq: 1, receivedAtMs: 110, applyVote: true },
        { source: 'MOCK', eventId: 'event-1', questionId: 'poll-1', userId: 'user-2', optionIndex: 1, eventSeq: 2, receivedAtMs: 111, applyVote: true },
        { source: 'MOCK', questionId: 'poll-1', userId: 'user-1', optionIndex: 1, eventSeq: 3, receivedAtMs: 112, applyVote: true },
        { source: 'MOCK', eventId: 'event-other', questionId: 'poll-1', userId: 'user-3', optionIndex: null, eventSeq: 4, receivedAtMs: 113, applyVote: true },
      ]);
      expect(await store.flushCommentPersistence(10_000, false, 'counter-test')).toBe(true);
      expect(store.listOpenCounterQuestions()).toEqual([{
        id: 'poll-1', mode: 'CINEMA', title: 'Chọn', allowChange: true, openedAtMs: 100, closesAtMs: 200,
        options: [{ index: 0, label: 'A' }, { index: 1, label: 'B' }],
      }]);
      expect(store.loadCounterBallots('poll-1')).toEqual([
        { userId: 'user-1', optionIndex: 1, eventSeq: 3, receivedAtMs: 112 },
        { userId: 'user-3', optionIndex: null, eventSeq: 4, receivedAtMs: 113 },
      ]);
      expect(store.loadCounterEventIds('poll-1')).toEqual(['MOCK\u0000event-1', 'MOCK\u0000event-other']);
      expect(store.hasCounterEventReceipt('MOCK', 'event-1')).toBe(true);
      store.closeCounterQuestion('poll-1', 150, {
        questionId: 'poll-1', title: 'Chọn', closedAtMs: 150, validVotes: 1, otherCount: 1, otherPercent: 50,
        options: [{ index: 0, label: 'A', votes: 0, percent: 0 }, { index: 1, label: 'B', votes: 1, percent: 50 }],
      });
      expect(await store.flushCommentPersistence(10_000, false, 'counter-close-test')).toBe(true);
      expect(store.listOpenCounterQuestions()).toEqual([]);
      expect(JSON.parse((store.raw.prepare('SELECT result_json AS value FROM counter_questions WHERE id = ?').get('poll-1') as { value: string }).value).closedAtMs).toBe(150);
    } finally {
      await store.closeAsync();
    }
  });
});
