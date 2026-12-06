import { describe, expect, it, vi } from 'vitest';
import type { RawComment } from '@quiz/contracts';
import { MockAdapter } from '@quiz/live-adapters';
import { LiveSession, type LiveLikeEvent, type LiveSessionBatchEnvelope, type LiveSessionEnvelope } from './live-session';

function comment(eventId: string, text = 'A'): Omit<RawComment, 'source'> {
  return { eventId, userId: `user-${eventId}`, displayName: `Viewer ${eventId}`, text };
}

describe('LiveSession shared adapter boundary', () => {
  it('does not allocate comment envelopes or dispatch channels without listeners', async () => {
    const adapter = new MockAdapter();
    const session = new LiveSession(adapter);
    const envelope = vi.spyOn(session as unknown as { envelope: (value: unknown, duplicate?: boolean) => unknown }, 'envelope');
    await session.connect();
    try {
      adapter.emitBatch([comment('unobserved')]);
      expect(envelope).not.toHaveBeenCalled();

      const batches: Array<LiveSessionBatchEnvelope<RawComment>> = [];
      session.onCommentBatch((event) => batches.push(event.value));
      adapter.emitBatch([comment('batch-1'), comment('batch-2')]);
      expect(envelope).toHaveBeenCalledTimes(2);
      expect(batches[0]?.items.map((item) => item.sequence)).toEqual([3, 4]);
      expect(session.metricsSnapshot().sequence).toBe(4);
    } finally {
      await session.dispose();
    }
  });

  it('connects one adapter once and serializes ordered batch and individual publications', async () => {
    const adapter = new MockAdapter();
    const connect = vi.spyOn(adapter, 'connect');
    const session = new LiveSession(adapter);
    const batchEvents: Array<LiveSessionEnvelope<LiveSessionBatchEnvelope<RawComment>>> = [];
    const commentEvents: Array<LiveSessionEnvelope<RawComment>> = [];
    const statusEvents: Array<{ sequence: number; value: string }> = [];
    session.onCommentBatch((event) => batchEvents.push(event));
    session.onComment((event) => commentEvents.push(event));
    session.onStatus((event) => statusEvents.push(event));

    try {
      await Promise.all([session.connect(), session.connect()]);
      adapter.emitBatch([comment('c-1'), comment('c-2')]);

      expect(connect).toHaveBeenCalledTimes(1);
      expect(statusEvents.map((event) => event.value)).toEqual(['CONNECTED']);
      expect(batchEvents).toHaveLength(1);
      expect(batchEvents[0]?.value.items.map((entry) => entry.value.eventId)).toEqual(['c-1', 'c-2']);
      expect(commentEvents.map((event) => event.value.eventId)).toEqual(['c-1', 'c-2']);
      const sequences = [statusEvents[0]?.sequence, batchEvents[0]?.sequence, ...commentEvents.map((event) => event.sequence)];
      expect(sequences).toEqual([1, 2, 2, 3]);

      await session.disconnect();
      await session.connect();
      adapter.emit(comment('after-reconnect'));
      expect(connect).toHaveBeenCalledTimes(2);
      expect(commentEvents.map((event) => event.value.eventId)).toEqual(['c-1', 'c-2', 'after-reconnect']);
      expect(statusEvents.map((event) => event.value)).toEqual(['CONNECTED', 'DISCONNECTED', 'CONNECTED']);
    } finally {
      await session.dispose();
    }
  });

  it('preserves duplicate comments for Quiz while deduplicating like IDs centrally', async () => {
    const adapter = new MockAdapter();
    const session = new LiveSession(adapter);
    const comments: LiveSessionEnvelope<RawComment>[] = [];
    const likes: LiveSessionEnvelope<LiveLikeEvent>[] = [];
    session.onComment((event) => comments.push(event));
    session.onLike((event) => likes.push(event));
    await session.connect();

    try {
      adapter.emit(comment('comment-1'));
      adapter.emit(comment('comment-1', 'duplicate'));
      const likeWithId = { playerId: 'p1', displayName: 'P1', likeCount: 1, eventId: 'like-1' };
      adapter.emitLikeBatch([likeWithId]);
      adapter.emitLikeBatch([{ ...likeWithId, likeCount: 2 }]);
      adapter.emitLike({ playerId: 'p2', displayName: 'P2', likeCount: 1 });
      adapter.emitLike({ playerId: 'p2', displayName: 'P2', likeCount: 1 });

      expect(comments.map((entry) => entry.value.text)).toEqual(['A', 'duplicate']);
      expect(comments.map((entry) => entry.duplicate)).toEqual([false, false]);
      expect(likes.map((entry) => entry.value.playerId)).toEqual(['p1', 'p1', 'p2', 'p2']);
      expect(likes.map((entry) => entry.duplicate)).toEqual([false, true, false, false]);
      expect(session.metricsSnapshot()).toMatchObject({ duplicateEvents: 1, dedupeEntries: 1 });
    } finally {
      await session.dispose();
    }
  });

  it('bounds the in-memory like LRU and refreshes a duplicate before evicting', async () => {
    const adapter = new MockAdapter();
    const session = new LiveSession(adapter, { dedupeCapacity: 2 });
    const received: Array<{ id: string; duplicate: boolean }> = [];
    session.onLike((event) => received.push({ id: event.value.eventId ?? 'missing', duplicate: event.duplicate }));
    await session.connect();

    try {
      const emitLike = (eventId: string) => adapter.emitLike({
        playerId: 'p1', displayName: 'P1', likeCount: 1, eventId,
      });
      emitLike('a');
      emitLike('b');
      emitLike('a');
      emitLike('c');
      emitLike('b');

      expect(received).toEqual([
        { id: 'a', duplicate: false },
        { id: 'b', duplicate: false },
        { id: 'a', duplicate: true },
        { id: 'c', duplicate: false },
        { id: 'b', duplicate: false },
      ]);
      expect(session.metricsSnapshot()).toMatchObject({ dedupeEntries: 2, duplicateEvents: 1 });
    } finally {
      await session.dispose();
    }
  });

  it('supports optional viewer-count adapters, exposes read-only metrics, and ignores invalid counts', async () => {
    let onViewerCount: ((count: number | null) => void) | undefined;
    const adapter = Object.assign(new MockAdapter(), {
      onViewerCount(callback: (count: number | null) => void) {
        onViewerCount = callback;
        return () => { onViewerCount = undefined; };
      },
    });
    let now = 10_000;
    const session = new LiveSession(adapter, { now: () => now });
    const counts: Array<number | null> = [];
    session.onViewerCount((event) => counts.push(event.value));
    await session.connect();

    try {
      onViewerCount?.(12);
      onViewerCount?.(-1);
      onViewerCount?.(12.5);
      adapter.emitBatch([comment('metric-1'), comment('metric-2')]);
      adapter.emitLike({ playerId: 'p1', displayName: 'P1', likeCount: 1 });
      session.recordWriteQueueLatency(7.25);

      expect(counts).toEqual([12]);
      expect(session.currentViewerCount).toBe(12);
      expect(session.metricsSnapshot()).toMatchObject({
        commentsPerSecond: 0.2,
        likesPerSecond: 0.1,
        lastWriteQueueLatencyMs: 7.25,
        viewerCount: 12,
      });

      now += 10_000;
      expect(session.metricsSnapshot()).toMatchObject({ commentsPerSecond: 0, likesPerSecond: 0 });
      onViewerCount?.(null);
      expect(session.currentViewerCount).toBeNull();
    } finally {
      await session.dispose();
    }
  });

  it('isolates throwing consumers, removes adapter listeners on dispose, and rejects reconnect after close', async () => {
    const adapter = new MockAdapter();
    const listenerError = vi.fn();
    const session = new LiveSession(adapter, { onListenerError: listenerError });
    const accepted: string[] = [];
    session.onComment(() => { throw new Error('consumer failure'); });
    session.onComment((event) => accepted.push(event.value.eventId ?? 'missing'));
    await session.connect();
    adapter.emit(comment('before-close'));
    expect(accepted).toEqual(['before-close']);
    expect(listenerError).toHaveBeenCalledOnce();

    await session.dispose();
    adapter.emit(comment('after-close'));
    expect(accepted).toEqual(['before-close']);
    expect(adapter.status()).toBe('DISCONNECTED');
    await expect(session.connect()).rejects.toThrow('LiveSession đã đóng');
  });
});
