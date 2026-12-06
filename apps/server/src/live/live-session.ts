import type { ConnectionStatus, RawComment } from '@quiz/contracts';
import { MockAdapter, type LiveAdapter, type LiveLike } from '@quiz/live-adapters';

/** An event payload tagged with its order at the shared live-session boundary. */
export type LiveSessionEnvelope<T> = Readonly<{ sequence: number; value: T; duplicate: boolean }>;
export type LiveSessionBatchEnvelope<T> = Readonly<{
  sequence: number;
  items: readonly LiveSessionEnvelope<T>[];
}>;

/** `eventId` is optional until a source adapter can provide its provider ID. */
export type LiveLikeEvent = LiveLike & { eventId?: string };

type Listener<T> = (event: LiveSessionEnvelope<T>) => void;

class Channel<T> {
  private readonly listeners = new Set<Listener<T>>();

  get hasListeners(): boolean { return this.listeners.size > 0; }

  subscribe(listener: Listener<T>): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  emit(event: LiveSessionEnvelope<T>, onError: (error: unknown) => void): void {
    for (const listener of [...this.listeners]) {
      if (!this.listeners.has(listener)) continue;
      try {
        listener(event);
      } catch (error) {
        onError(error);
      }
    }
  }

  clear(): void {
    this.listeners.clear();
  }
}

type ViewerCountAdapter = LiveAdapter & {
  onViewerCount?: (callback: (count: number | null) => void) => () => void;
};

export type LiveSessionMetrics = Readonly<{
  commentsPerSecond: number;
  likesPerSecond: number;
  lastWriteQueueLatencyMs: number | null;
  viewerCount: number | null;
  status: ConnectionStatus;
  sequence: number;
  /** Comment IDs are excluded; this is the RAM LRU retained for Cinema like events. */
  dedupeEntries: number;
  /** Repeated Cinema like IDs observed; Quiz comment rejects are counted by Quiz telemetry. */
  duplicateEvents: number;
}>;

export type LiveSessionOptions = {
  /** Maximum Cinema like IDs retained in the in-process replay LRU. Defaults to 200,000. */
  dedupeCapacity?: number;
  /** Keep the Quiz-only runtime behavior when Cinema is disabled. */
  listenLikes?: boolean;
  now?: () => number;
  onListenerError?: (error: unknown) => void;
};

const RATE_WINDOW_SECONDS = 10;
const DEFAULT_DEDUPE_CAPACITY = 200_000;

/**
 * Owns one adapter's event listeners and connection lifecycle, independently of any game.
 * Consumers should subscribe to either an individual channel or its batch channel, not
 * both, because both channels intentionally describe the same accepted source items.
 * Quiz comments stay unfiltered here so Quiz can preserve its durable DUPLICATE_EVENT
 * accounting; the bounded RAM LRU marks repeated likes for Cinema to ignore.
 */
export class LiveSession {
  private readonly adapter: ViewerCountAdapter;
  private readonly now: () => number;
  private readonly dedupeCapacity: number;
  private readonly onListenerError: (error: unknown) => void;
  private readonly dedupe = new Map<string, true>();
  private readonly commentRate = new Map<number, number>();
  private readonly likeRate = new Map<number, number>();
  private readonly unsubs: Array<() => void> = [];
  private readonly comments = new Channel<RawComment>();
  private readonly commentBatches = new Channel<LiveSessionBatchEnvelope<RawComment>>();
  private readonly likes = new Channel<LiveLikeEvent>();
  private readonly likeBatches = new Channel<LiveSessionBatchEnvelope<LiveLikeEvent>>();
  private readonly viewerCounts = new Channel<number | null>();
  private readonly statuses = new Channel<ConnectionStatus>();
  private readonly pending: Array<() => void> = [];
  private lifecycle = Promise.resolve();
  private dispatching = false;
  private disposed = false;
  private sequence = 0;
  private duplicateEvents = 0;
  private viewerCount: number | null = null;
  private lastWriteQueueLatencyMs: number | null = null;

  constructor(adapter: LiveAdapter, options: LiveSessionOptions = {}) {
    this.adapter = adapter as ViewerCountAdapter;
    this.now = options.now ?? Date.now;
    this.dedupeCapacity = options.dedupeCapacity ?? DEFAULT_DEDUPE_CAPACITY;
    this.onListenerError = options.onListenerError ?? ((error) => console.error('LiveSession consumer failed', error));
    if (!Number.isSafeInteger(this.dedupeCapacity) || this.dedupeCapacity < 1) {
      throw new RangeError('dedupeCapacity phải là số nguyên dương.');
    }

    if (this.adapter.onCommentBatch) {
      this.unsubs.push(this.adapter.onCommentBatch((batch) => this.receiveComments(batch)));
    } else {
      this.unsubs.push(this.adapter.onComment((comment) => this.receiveComments([comment])));
    }
    if (options.listenLikes !== false) {
      if (this.adapter.onLikeBatch) {
        this.unsubs.push(this.adapter.onLikeBatch((batch) => this.receiveLikes(batch)));
      } else if (this.adapter.onLike) {
        this.unsubs.push(this.adapter.onLike((like) => this.receiveLikes([like])));
      }
    }
    if (this.adapter.onViewerCount) {
      this.unsubs.push(this.adapter.onViewerCount((count) => this.receiveViewerCount(count)));
    }
    this.unsubs.push(this.adapter.onStatus((status) => this.publish(this.statuses, status)));
  }

  get source(): LiveAdapter['source'] {
    return this.adapter.source;
  }

  /** Whether the source has a native comment batch fast path (as opposed to a synthesized single-item batch). */
  get hasNativeCommentBatch(): boolean {
    return this.adapter.onCommentBatch !== undefined;
  }

  get status(): ConnectionStatus {
    return this.adapter.status();
  }

  get mockAdapter(): MockAdapter | null {
    return this.adapter instanceof MockAdapter ? this.adapter : null;
  }

  transport(): ReturnType<NonNullable<LiveAdapter['transport']>> | 'UNKNOWN' {
    return this.adapter.transport?.() ?? 'UNKNOWN';
  }

  rawRecordingEnabled(): boolean {
    return this.adapter.rawRecordingEnabled?.() ?? false;
  }

  retryAtMs(): number | null {
    return this.adapter.retryAtMs?.() ?? null;
  }

  describe(): string | null {
    return this.adapter.describe?.() ?? null;
  }

  healthCheck(): Promise<{ ok: boolean; detail: string }> {
    return this.adapter.healthCheck();
  }

  get currentViewerCount(): number | null {
    return this.viewerCount;
  }

  onComment(listener: Listener<RawComment>): () => void {
    return this.subscribe(this.comments, listener);
  }

  onCommentBatch(listener: Listener<LiveSessionBatchEnvelope<RawComment>>): () => void {
    return this.subscribe(this.commentBatches, listener);
  }

  onLike(listener: Listener<LiveLikeEvent>): () => void {
    return this.subscribe(this.likes, listener);
  }

  onLikeBatch(listener: Listener<LiveSessionBatchEnvelope<LiveLikeEvent>>): () => void {
    return this.subscribe(this.likeBatches, listener);
  }

  onViewerCount(listener: Listener<number | null>): () => void {
    return this.subscribe(this.viewerCounts, listener);
  }

  onStatus(listener: Listener<ConnectionStatus>): () => void {
    return this.subscribe(this.statuses, listener);
  }

  connect(): Promise<void> {
    if (this.disposed) return Promise.reject(new Error('LiveSession đã đóng.'));
    return this.enqueueLifecycle(async () => {
      if (this.disposed) throw new Error('LiveSession đã đóng.');
      if (this.adapter.status() !== 'CONNECTED') await this.adapter.connect();
    });
  }

  disconnect(): Promise<void> {
    if (this.disposed) return this.lifecycle;
    return this.enqueueLifecycle(async () => {
      if (this.adapter.status() !== 'DISCONNECTED') await this.adapter.disconnect();
    });
  }

  /** Called by the shared comment worker after a write/flush completes. */
  recordWriteQueueLatency(latencyMs: number): void {
    if (Number.isFinite(latencyMs) && latencyMs >= 0) this.lastWriteQueueLatencyMs = latencyMs;
  }

  metricsSnapshot(): LiveSessionMetrics {
    const currentSecond = Math.floor(this.now() / 1000);
    return {
      commentsPerSecond: this.rate(this.commentRate, currentSecond),
      likesPerSecond: this.rate(this.likeRate, currentSecond),
      lastWriteQueueLatencyMs: this.lastWriteQueueLatencyMs,
      viewerCount: this.viewerCount,
      status: this.adapter.status(),
      sequence: this.sequence,
      dedupeEntries: this.dedupe.size,
      duplicateEvents: this.duplicateEvents,
    };
  }

  async dispose(): Promise<void> {
    if (this.disposed) return this.lifecycle;
    this.disposed = true;
    for (const unsubscribe of this.unsubs.splice(0)) unsubscribe();
    this.comments.clear();
    this.commentBatches.clear();
    this.likes.clear();
    this.likeBatches.clear();
    this.viewerCounts.clear();
    this.statuses.clear();
    await this.enqueueLifecycle(async () => {
      if (this.adapter.status() !== 'DISCONNECTED') await this.adapter.disconnect();
    });
  }

  private subscribe<T>(channel: Channel<T>, listener: Listener<T>): () => void {
    if (this.disposed) return () => undefined;
    return channel.subscribe(listener);
  }

  private receiveComments(batch: readonly RawComment[]): void {
    if (batch.length === 0) return;
    this.addRate(this.commentRate, batch.length);
    // Quiz owns durable comment-event dedupe and exposes DUPLICATE_EVENT telemetry.
    // Keep the comment stream intact; LiveSession's RAM LRU is reserved for likes
    // consumed by Cinema, which has no equivalent durable Quiz ingestion path.
    const hasBatchListeners = this.commentBatches.hasListeners;
    const hasIndividualListeners = this.comments.hasListeners;
    if (!hasBatchListeners && !hasIndividualListeners) {
      this.sequence += batch.length;
      return;
    }
    const items = Object.freeze(batch.map((comment) => this.envelope(comment)));
    if (hasBatchListeners) this.publishEnvelope(this.commentBatches, Object.freeze({
      sequence: items[0]!.sequence,
      value: Object.freeze({ sequence: items[0]!.sequence, items }),
      duplicate: false,
    }));
    if (hasIndividualListeners) for (const item of items) this.publishEnvelope(this.comments, item);
  }

  private receiveLikes(batch: readonly LiveLike[]): void {
    if (batch.length === 0) return;
    this.addRate(this.likeRate, batch.length);
    const hasBatchListeners = this.likeBatches.hasListeners;
    const hasIndividualListeners = this.likes.hasListeners;
    if (!hasBatchListeners && !hasIndividualListeners) {
      for (const like of batch) {
        const event = like as LiveLikeEvent;
        this.isDuplicate(this.adapter.source, 'like', event.eventId);
        this.sequence += 1;
      }
      return;
    }
    const items: LiveSessionEnvelope<LiveLikeEvent>[] = [];
    for (const like of batch) {
      const event = like as LiveLikeEvent;
      items.push(this.envelope(event, this.isDuplicate(this.adapter.source, 'like', event.eventId)));
    }
    const stableItems = Object.freeze(items);
    if (hasBatchListeners) this.publishEnvelope(this.likeBatches, Object.freeze({
      sequence: stableItems[0]!.sequence,
      value: Object.freeze({ sequence: stableItems[0]!.sequence, items: stableItems }),
      duplicate: false,
    }));
    if (hasIndividualListeners) for (const item of stableItems) this.publishEnvelope(this.likes, item);
  }

  private receiveViewerCount(count: number | null): void {
    if (count !== null && (!Number.isSafeInteger(count) || count < 0)) return;
    this.viewerCount = count;
    this.publish(this.viewerCounts, count);
  }

  private isDuplicate(source: string, kind: 'comment' | 'like', eventId: string | undefined): boolean {
    if (typeof eventId !== 'string' || eventId.length === 0) return false;
    const key = `${source}:${kind}:${eventId}`;
    if (this.dedupe.has(key)) {
      // Refresh insertion order to make the bounded Map an LRU rather than FIFO.
      this.dedupe.delete(key);
      this.dedupe.set(key, true);
      this.duplicateEvents += 1;
      return true;
    }
    this.dedupe.set(key, true);
    if (this.dedupe.size > this.dedupeCapacity) {
      const oldest = this.dedupe.keys().next().value;
      if (oldest !== undefined) this.dedupe.delete(oldest);
    }
    return false;
  }

  private addRate(buckets: Map<number, number>, amount: number): void {
    const second = Math.floor(this.now() / 1000);
    buckets.set(second, (buckets.get(second) ?? 0) + amount);
    for (const key of buckets.keys()) {
      if (key < second - RATE_WINDOW_SECONDS + 1) buckets.delete(key);
    }
  }

  private rate(buckets: Map<number, number>, currentSecond: number): number {
    let count = 0;
    for (const [second, amount] of buckets) {
      if (second >= currentSecond - RATE_WINDOW_SECONDS + 1 && second <= currentSecond) count += amount;
    }
    return count / RATE_WINDOW_SECONDS;
  }

  private envelope<T>(value: T, duplicate = false): LiveSessionEnvelope<T> {
    return Object.freeze({ sequence: ++this.sequence, value, duplicate });
  }

  private publish<T>(channel: Channel<T>, value: T, duplicate = false): void {
    if (this.disposed) return;
    if (!channel.hasListeners) {
      this.sequence += 1;
      return;
    }
    this.publishEnvelope(channel, this.envelope(value, duplicate));
  }

  private publishEnvelope<T>(channel: Channel<T>, event: LiveSessionEnvelope<T>): void {
    if (this.disposed || !channel.hasListeners) return;
    this.pending.push(() => channel.emit(event, this.onListenerError));
    if (this.dispatching) return;
    this.dispatching = true;
    try {
      while (this.pending.length > 0) this.pending.shift()?.();
    } finally {
      this.dispatching = false;
    }
  }

  private enqueueLifecycle(operation: () => Promise<void>): Promise<void> {
    const result = this.lifecycle.then(operation, operation);
    this.lifecycle = result.catch(() => undefined);
    return result;
  }
}
