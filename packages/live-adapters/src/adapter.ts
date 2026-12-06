import type { ConnectionStatus, LiveSource, RawComment } from '@quiz/contracts';

export type LiveLike = { playerId: string; displayName: string; likeCount: number; receivedAtMs: number; eventId?: string };
type MockLiveLikeInput = Omit<LiveLike, 'receivedAtMs'> & { receivedAtMs?: number };

/** Hợp đồng adapter nguồn comment LIVE (mục 4 đặc tả). */
export interface LiveAdapter {
  readonly source: LiveSource;
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  status(): ConnectionStatus;
  transport?(): 'WEBSOCKET' | 'POLLING' | 'UNKNOWN';
  rawRecordingEnabled?(): boolean;
  onComment(cb: (comment: RawComment) => void): () => void;
  /** Optional simulator fast path; real connectors may keep delivering one event at a time. */
  onCommentBatch?(cb: (comments: RawComment[]) => void): () => void;
  /** Optional read-only TikTok/mock like feed. playerId is opaque and provider IDs are never exposed. */
  onLike?(cb: (like: LiveLike) => void): () => void;
  onLikeBatch?(cb: (likes: LiveLike[]) => void): () => void;
  /** Optional provider viewer-count updates. `null` means the source has no current value. */
  onViewerCount?(cb: (count: number | null) => void): () => void;
  onStatus(cb: (status: ConnectionStatus) => void): () => void;
  healthCheck(): Promise<{ ok: boolean; detail: string }>;
  /** Lỗi/ghi chú gần nhất của nguồn (tuỳ chọn) — hiển thị ở Connection Manager. */
  describe?(): string | null;
  /** Thời điểm server cho phép thử lại, nếu nguồn áp giới hạn tạm thời. */
  retryAtMs?(): number | null;
}

class Emitter<T> {
  private subs = new Set<(v: T) => void>();
  on(cb: (v: T) => void) {
    this.subs.add(cb);
    return () => {
      this.subs.delete(cb);
    };
  }
  emit(v: T) {
    if (this.subs.size === 0) return;
    for (const cb of [...this.subs]) cb(v);
  }
}

/** Adapter giả lập: nguồn comment nội bộ cho simulator & kiểm thử. */
export class MockAdapter implements LiveAdapter {
  readonly source = 'MOCK' as const;
  private st: ConnectionStatus = 'DISCONNECTED';
  private comments = new Emitter<RawComment>();
  private commentBatches = new Emitter<RawComment[]>();
  private likes = new Emitter<LiveLike>();
  private likeBatches = new Emitter<LiveLike[]>();
  private viewerCounts = new Emitter<number | null>();
  private statuses = new Emitter<ConnectionStatus>();
  /** Số comment bị mất do đang mất kết nối (mô phỏng giới hạn của connector thật). */
  dropped = 0;
  droppedLikes = 0;

  async connect() {
    this.setStatus('CONNECTED');
  }
  async disconnect() {
    this.setStatus('DISCONNECTED');
  }
  status() {
    return this.st;
  }
  onComment(cb: (c: RawComment) => void) {
    return this.comments.on(cb);
  }
  onCommentBatch(cb: (comments: RawComment[]) => void) {
    return this.commentBatches.on(cb);
  }
  onLike(cb: (like: LiveLike) => void) {
    return this.likes.on(cb);
  }
  onLikeBatch(cb: (likes: LiveLike[]) => void) {
    return this.likeBatches.on(cb);
  }
  onViewerCount(cb: (count: number | null) => void) {
    return this.viewerCounts.on(cb);
  }
  onStatus(cb: (s: ConnectionStatus) => void) {
    return this.statuses.on(cb);
  }
  async healthCheck() {
    return { ok: this.st === 'CONNECTED', detail: `mock:${this.st}` };
  }

  /** Bơm một comment (chỉ tới được server khi đang CONNECTED). */
  emit(c: Omit<RawComment, 'source'>) {
    return this.emitBatch([c]);
  }

  /** Bơm một nhịp mô phỏng thành một transaction DB, nhưng vẫn phát từng comment cho listener thường. */
  emitBatch(comments: readonly Omit<RawComment, 'source'>[]) {
    if (this.st !== 'CONNECTED') {
      this.dropped += comments.length;
      return false;
    }
    if (comments.length === 0) return true;
    const batch = comments.map((comment) => ({ ...comment, source: 'MOCK' as const }));
    this.commentBatches.emit(batch);
    for (const comment of batch) this.comments.emit(comment);
    return true;
  }
  emitLike(like: Omit<LiveLike, 'receivedAtMs'> & { receivedAtMs?: number }) {
    return this.emitLikeBatch([{ ...like, receivedAtMs: like.receivedAtMs ?? Date.now() }]);
  }
  emitLikeBatch(likes: readonly MockLiveLikeInput[]) {
    if (this.st !== 'CONNECTED') { this.droppedLikes += likes.length; return false; }
    if (!likes.length) return true;
    const batch = likes.map((like) => ({ ...like, receivedAtMs: like.receivedAtMs ?? Date.now() }));
    this.likeBatches.emit(batch);
    for (const like of batch) this.likes.emit(like);
    return true;
  }
  emitViewerCount(count: number | null) {
    if (this.st !== 'CONNECTED') return false;
    if (count !== null && (!Number.isSafeInteger(count) || count < 0)) return false;
    this.viewerCounts.emit(count);
    return true;
  }
  /** Stable heavy-tail stream: a small set of hot viewers receives most likes. */
  emitSkewedLikeLoad(viewerCount: number, eventCount = 120_000, seed = 1) {
    if (!Number.isInteger(viewerCount) || viewerCount < 500 || viewerCount > 20_000)
      throw new RangeError('Mock likes cần từ 500 đến 20.000 người xem.');
    const random = () => {
      seed = (Math.imul(seed ^ (seed >>> 15), seed | 1) + 0x6d2b79f5) >>> 0;
      let value = seed;
      value = Math.imul(value ^ (value >>> 15), value | 1);
      value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
      return ((value ^ (value >>> 14)) >>> 0) / 0x1_0000_0000;
    };
    const now = Date.now();
    this.emitViewerCount(viewerCount);
    const batch = Array.from({ length: Math.max(0, Math.floor(eventCount)) }, () => {
      const index = Math.floor(random() ** 3 * viewerCount);
      return { playerId: `mock-viewer-${index}`, displayName: `Mock Viewer ${index + 1}`, likeCount: 1 + Math.floor(random() * 4), receivedAtMs: now };
    });
    return this.emitLikeBatch(batch);
  }
  /** Mô phỏng rớt mạng / có mạng lại. */
  simulateConnectionLoss() {
    this.setStatus('RECONNECTING');
  }
  simulateConnectionRestore() {
    this.setStatus('CONNECTED');
  }
  private setStatus(s: ConnectionStatus) {
    if (this.st === s) return;
    this.st = s;
    this.statuses.emit(s);
  }
}

export const LIVE_CONNECTOR_BLOCKED = 'LIVE_CONNECTOR_BLOCKED';

/**
 * Adapter TikTok — CHƯA TRIỂN KHAI (Phase 4, sau cổng khả thi).
 * Chưa có bằng chứng về một kết nối được phép, định danh người dùng ổn định, việc nhận tin
 * và reconnect trên tài khoản/môi trường mục tiêu → luôn báo BLOCKED, không giả vờ hoạt động.
 */
export class TikTokAdapterBlocked implements LiveAdapter {
  readonly source = 'TIKTOK' as const;
  async connect(): Promise<void> {
    throw new Error(`${LIVE_CONNECTOR_BLOCKED}: chưa qua cổng khả thi TikTok (Phase 4)`);
  }
  async disconnect() {}
  status(): ConnectionStatus {
    return 'BLOCKED';
  }
  onComment() {
    return () => {};
  }
  onStatus() {
    return () => {};
  }
  async healthCheck() {
    return { ok: false, detail: LIVE_CONNECTOR_BLOCKED };
  }
}
