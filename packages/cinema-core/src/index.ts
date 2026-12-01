export const MEDIA_STATES = ['EMPTY', 'LOADING', 'READY', 'PLAYING', 'PAUSED', 'ENDED', 'ERROR'] as const;
export type MediaStateName = (typeof MEDIA_STATES)[number];

export type MediaState = {
  status: MediaStateName;
  mediaId: string | null;
  positionMs: number;
  durationMs: number | null;
  startsAtServerMs: number | null;
  paused: boolean;
  error: string | null;
  revision: number;
};

export type MediaEvent =
  | { type: 'LOAD'; mediaId: string }
  | { type: 'READY'; durationMs: number }
  | { type: 'PLAY'; startsAtServerMs: number }
  | { type: 'PAUSE'; positionMs?: number }
  | { type: 'SEEK'; positionMs: number; startsAtServerMs?: number }
  | { type: 'ENDED' }
  | { type: 'ERROR'; message: string }
  | { type: 'CLEAR' };

export function emptyMediaState(): MediaState {
  return {
    status: 'EMPTY', mediaId: null, positionMs: 0, durationMs: null,
    startsAtServerMs: null, paused: false, error: null, revision: 0,
  };
}

function changed(state: MediaState, update: Partial<MediaState>): MediaState {
  return { ...state, ...update, revision: state.revision + 1 };
}

function clampPosition(positionMs: number, durationMs: number): number {
  return Math.min(durationMs, Math.max(0, Math.floor(positionMs)));
}

/** Pure playback state machine. Invalid events are no-ops; errors are accepted from every state. */
export function transitionMedia(state: MediaState, event: MediaEvent): MediaState {
  if (event.type === 'ERROR') {
    return changed(state, {
      status: 'ERROR', paused: false, startsAtServerMs: null,
      error: event.message.trim().slice(0, 500) || 'Không thể phát video.',
    });
  }
  if (event.type === 'CLEAR') return { ...emptyMediaState(), revision: state.revision + 1 };

  switch (event.type) {
    case 'LOAD': {
      const mediaId = event.mediaId.trim();
      if (!mediaId) return state;
      return changed(state, {
        status: 'LOADING', mediaId, positionMs: 0, durationMs: null,
        startsAtServerMs: null, paused: false, error: null,
      });
    }
    case 'READY':
      if (state.status !== 'LOADING' || !Number.isFinite(event.durationMs) || event.durationMs <= 0) return state;
      return changed(state, { status: 'READY', durationMs: Math.floor(event.durationMs), positionMs: 0, error: null });
    case 'PLAY':
      if (!['READY', 'PAUSED', 'PLAYING'].includes(state.status) || state.durationMs === null) return state;
      return changed(state, {
        status: 'PLAYING', paused: false,
        startsAtServerMs: Number.isFinite(event.startsAtServerMs) ? Math.floor(event.startsAtServerMs) : null,
        error: null,
      });
    case 'PAUSE':
      if (state.status !== 'PLAYING' || state.durationMs === null) return state;
      return changed(state, {
        status: 'PAUSED', paused: true,
        positionMs: event.positionMs === undefined ? state.positionMs : clampPosition(event.positionMs, state.durationMs),
        startsAtServerMs: null,
      });
    case 'SEEK':
      if (!['READY', 'PLAYING', 'PAUSED', 'ENDED'].includes(state.status) || state.durationMs === null || !Number.isFinite(event.positionMs)) return state;
      return changed(state, {
        status: state.status === 'ENDED' ? 'READY' : state.status,
        positionMs: clampPosition(event.positionMs, state.durationMs),
        paused: state.status === 'PAUSED',
        startsAtServerMs: state.status === 'PLAYING' && event.startsAtServerMs !== undefined
          ? Math.floor(event.startsAtServerMs) : null,
      });
    case 'ENDED':
      if (!['PLAYING', 'PAUSED', 'READY'].includes(state.status) || state.durationMs === null) return state;
      return changed(state, { status: 'ENDED', paused: false, positionMs: state.durationMs, startsAtServerMs: null });
  }
}

export function mediaPositionAt(state: MediaState, nowServerMs: number): number {
  if (state.durationMs === null) return 0;
  if (state.status !== 'PLAYING') return clampPosition(state.positionMs, state.durationMs);
  const startsAt = state.startsAtServerMs ?? nowServerMs;
  return clampPosition(state.positionMs + Math.max(0, nowServerMs - startsAt), state.durationMs);
}

export function isMediaEpochCurrent(messageEpoch: number, currentEpoch: number): boolean {
  return Number.isSafeInteger(messageEpoch) && messageEpoch === currentEpoch;
}

export type CinemaState = 'IDLE' | 'PLAYING' | 'POLL' | 'RESULT';
export type CinemaNameplateTier = 'far' | 'mid' | 'near';
export type SeatSlot = {
  seatId: string;
  row: number;
  column: number;
  x: number;
  footY: number;
  scale: number;
  horizontalStep: number;
  stepEdgeY: number;
  nameAnchorY: number;
  labelTier: CinemaNameplateTier;
  labelHeight: number;
  labelFontSize: number;
  referenceSprite: string;
  labelBox: [left: number, top: number, right: number, bottom: number];
};
export type SeatOccupant = {
  seatId: string;
  playerId: string;
  safeDisplayName: string;
  characterId: string;
  displayPriority: number;
  joinedAt: number;
};
export type CinemaLayout = {
  canvas: { width: 1080; height: 1920 };
  video: { x: 28; y: 352; width: 1024; height: 576 };
  seats: SeatSlot[];
};

export const CINEMA_VIDEO_RECT = { x: 28, y: 352, width: 1024, height: 576 } as const;
/** Crop ratio from the alpha bounds of A02 (`chair-back.png`). */
export const CINEMA_CHAIR_ASPECT = 0.8061403508771929;
export const CINEMA_ROW_COUNTS = [10, 10, 9, 8, 7, 6] as const;
export const CINEMA_NAMEPLATE_HEIGHTS = [18, 18, 22, 24, 30, 34] as const;
export const CINEMA_NAMEPLATE_FONT_SIZES = [11, 11, 13, 14, 18, 20] as const;
export const CINEMA_ROW_DEPTH = [0.62, 0.70, 0.78, 0.86, 0.94, 1] as const;
export const CINEMA_ROW_GEOMETRY = [
  { row: 1, count: 10, footY: 1100, scale: 0.48, horizontalStep: 94, stepEdgeY: 1110, labelTier: 'far', labelHeight: 18, labelFontSize: 11, depth: 0.62 },
  { row: 2, count: 10, footY: 1192, scale: 0.57, horizontalStep: 97, stepEdgeY: 1203, labelTier: 'far', labelHeight: 18, labelFontSize: 11, depth: 0.70 },
  { row: 3, count: 9, footY: 1294, scale: 0.68, horizontalStep: 104.4, stepEdgeY: 1308, labelTier: 'mid', labelHeight: 22, labelFontSize: 13, depth: 0.78 },
  { row: 4, count: 8, footY: 1410, scale: 0.82, horizontalStep: 120, stepEdgeY: 1426, labelTier: 'mid', labelHeight: 24, labelFontSize: 14, depth: 0.86 },
  { row: 5, count: 7, footY: 1544, scale: 1.02, horizontalStep: 138.6, stepEdgeY: 1564, labelTier: 'near', labelHeight: 30, labelFontSize: 18, depth: 0.94 },
  { row: 6, count: 6, footY: 1712, scale: 1.30, horizontalStep: 163.3, stepEdgeY: 1738, labelTier: 'near', labelHeight: 34, labelFontSize: 20, depth: 1 },
] as const;
export const CINEMA_COMMENT_REGION = { left: 29, top: 1407, right: 657, bottom: 1806 } as const;

export { GLINT_ANCHORS, GLINT_DELAY_MS, LIGHT_TRANSITION_MS, nextGlint, nextSweep, resolveHouseLights, SWEEP_DELAY_MS } from './fx';
export type { SweepTarget } from './fx';

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function validateCinemaLayout(value: unknown): value is CinemaLayout {
  if (!isRecord(value) || !isRecord(value.canvas) || !isRecord(value.video) || !Array.isArray(value.seats)) return false;
  if (value.canvas.width !== 1080 || value.canvas.height !== 1920) return false;
  if (value.video.x !== CINEMA_VIDEO_RECT.x || value.video.y !== CINEMA_VIDEO_RECT.y
    || value.video.width !== CINEMA_VIDEO_RECT.width || value.video.height !== CINEMA_VIDEO_RECT.height) return false;
  if (value.seats.length !== CINEMA_ROW_COUNTS.reduce((sum, count) => sum + count, 0)) return false;

  const seatIds = new Set<string>();
  const rowCounts = Array.from({ length: CINEMA_ROW_COUNTS.length }, () => 0);
  const rowColumns = new Set<string>();
  for (const candidate of value.seats) {
    if (!isRecord(candidate) || typeof candidate.seatId !== 'string' || !candidate.seatId.trim()
      || typeof candidate.row !== 'number' || !Number.isInteger(candidate.row)
      || typeof candidate.column !== 'number' || !Number.isInteger(candidate.column)
      || typeof candidate.x !== 'number' || !Number.isFinite(candidate.x)
      || typeof candidate.footY !== 'number' || !Number.isFinite(candidate.footY)
      || typeof candidate.scale !== 'number' || !Number.isFinite(candidate.scale)
      || typeof candidate.horizontalStep !== 'number' || !Number.isFinite(candidate.horizontalStep)
      || typeof candidate.stepEdgeY !== 'number' || !Number.isFinite(candidate.stepEdgeY)
      || typeof candidate.nameAnchorY !== 'number' || !Number.isFinite(candidate.nameAnchorY)
      || !['far', 'mid', 'near'].includes(String(candidate.labelTier))
      || typeof candidate.labelHeight !== 'number' || !Number.isFinite(candidate.labelHeight)
      || typeof candidate.labelFontSize !== 'number' || !Number.isFinite(candidate.labelFontSize)
      || typeof candidate.referenceSprite !== 'string' || !/^[a-zA-Z0-9_-]{1,80}$/u.test(candidate.referenceSprite)
      || !Array.isArray(candidate.labelBox) || candidate.labelBox.length !== 4
      || !candidate.labelBox.every((part) => typeof part === 'number' && Number.isFinite(part))) return false;
    const row = candidate.row as number;
    const column = candidate.column as number;
    if (row < 1 || row > CINEMA_ROW_COUNTS.length || column < 1 || column > CINEMA_ROW_COUNTS[row - 1]!) return false;
    const geometry = CINEMA_ROW_GEOMETRY[row - 1]!;
    if (candidate.footY !== geometry.footY || candidate.scale !== geometry.scale
      || candidate.horizontalStep !== geometry.horizontalStep || candidate.stepEdgeY !== geometry.stepEdgeY
      || candidate.labelTier !== geometry.labelTier || candidate.labelHeight !== geometry.labelHeight
      || candidate.labelFontSize !== geometry.labelFontSize) return false;
    if (seatIds.has(candidate.seatId)) return false;
    const rowColumn = `${row}:${column}`;
    if (rowColumns.has(rowColumn)) return false;
    seatIds.add(candidate.seatId);
    rowColumns.add(rowColumn);
    rowCounts[row - 1]! += 1;
    const [left, top, right, bottom] = candidate.labelBox as [number, number, number, number];
    if (left < 0 || top < 0 || right > 1080 || bottom > 1920 || right <= left || bottom <= top) return false;
  }
  return rowCounts.every((count, row) => count === CINEMA_ROW_COUNTS[row]);
}

import rawCinemaLayout from './seat-map.json' with { type: 'json' };
export const CINEMA_LAYOUT = rawCinemaLayout as CinemaLayout;
if (!validateCinemaLayout(CINEMA_LAYOUT)) throw new Error('Cinema seat-map.json không hợp lệ.');

// P1 server still accepts its existing variant command. All aliases resolve to
// the same approved 50-seat layout; the overlay no longer renders variants.
export const CINEMA_CROWD_VARIANTS = {
  A: { people: 50, rows: [...CINEMA_ROW_COUNTS] },
  B: { people: 50, rows: [...CINEMA_ROW_COUNTS] },
  C: { people: 50, rows: [...CINEMA_ROW_COUNTS] },
} as const;
export type CinemaCrowdVariant = keyof typeof CINEMA_CROWD_VARIANTS;
function overlapsComment(seat: SeatSlot) {
  const [left, top, right, bottom] = seat.labelBox;
  return left < CINEMA_COMMENT_REGION.right && right > CINEMA_COMMENT_REGION.left
    && top < CINEMA_COMMENT_REGION.bottom && bottom > CINEMA_COMMENT_REGION.top;
}

const safeSeats = CINEMA_LAYOUT.seats.filter((seat) => !overlapsComment(seat))
  .sort((left, right) => right.row - left.row || right.x - left.x || left.column - right.column);
const commentSeats = CINEMA_LAYOUT.seats.filter(overlapsComment)
  .sort((left, right) => right.row - left.row || right.x - left.x || left.column - right.column);
const baseCinemaSeatPriority = [...safeSeats, ...commentSeats].map((seat) => CINEMA_LAYOUT.seats.indexOf(seat));

/** Non-overlapping comment-safe seats first, near rows and right side first. */
export const CINEMA_SLOT_PRIORITY: Record<CinemaCrowdVariant, number[]> = {
  A: baseCinemaSeatPriority,
  B: [...baseCinemaSeatPriority],
  C: [...baseCinemaSeatPriority],
};

export type CinemaLikePlayer = { playerId: string; safeDisplayName: string; likeCount: number; firstReachedAtMs: number };
export type CinemaLikeSeat = { seatIndex: number; playerId: string; assignedAtMs: number };
export type CinemaLikeEvent = { playerId: string; safeDisplayName: string; likeCount: number; receivedAtMs: number };
export const CINEMA_LIKE_REFRESH_MS = 5_000;
export const CINEMA_LIKE_HOLD_MS = 30_000;
export const CINEMA_LIKE_CHALLENGE_RATIO = 1.1;

/** Pure per-user update; callers keep the map in RAM and never persist individual events. */
export function applyCinemaLikeEvent(current: CinemaLikePlayer | undefined, event: CinemaLikeEvent): CinemaLikePlayer | null {
  const playerId = event.playerId.trim().slice(0, 128);
  const amount = Math.floor(event.likeCount);
  if (!playerId || !Number.isFinite(amount) || amount <= 0 || !Number.isFinite(event.receivedAtMs)) return null;
  return {
    playerId,
    safeDisplayName: (event.safeDisplayName || 'Người xem').normalize('NFC').trim().slice(0, 80) || 'Người xem',
    likeCount: Math.min(Number.MAX_SAFE_INTEGER, (current?.likeCount ?? 0) + amount),
    firstReachedAtMs: current?.firstReachedAtMs ?? event.receivedAtMs,
  };
}

function betterLikePlayer(a: CinemaLikePlayer, b: CinemaLikePlayer) {
  return a.likeCount > b.likeCount || (a.likeCount === b.likeCount && (a.firstReachedAtMs < b.firstReachedAtMs
    || (a.firstReachedAtMs === b.firstReachedAtMs && a.playerId.localeCompare(b.playerId) < 0)));
}

/** Bounded min-heap selection: O(players log seats), never sorts the entire 20k room. */
function topLikeCandidates(players: Iterable<CinemaLikePlayer>, limit: number) {
  const heap: CinemaLikePlayer[] = [];
  const worse = (a: CinemaLikePlayer, b: CinemaLikePlayer) => betterLikePlayer(b, a);
  const siftDown = (start: number) => {
    let index = start;
    for (;;) {
      const left = index * 2 + 1;
      const right = left + 1;
      let worst = index;
      if (left < heap.length && worse(heap[left]!, heap[worst]!)) worst = left;
      if (right < heap.length && worse(heap[right]!, heap[worst]!)) worst = right;
      if (worst === index) break;
      [heap[index], heap[worst]] = [heap[worst]!, heap[index]!];
      index = worst;
    }
  };
  for (const player of players) {
    if (heap.length < limit) {
      heap.push(player);
      let index = heap.length - 1;
      while (index > 0) {
        const parent = Math.floor((index - 1) / 2);
        if (!worse(heap[index]!, heap[parent]!)) break;
        [heap[index], heap[parent]] = [heap[parent]!, heap[index]!];
        index = parent;
      }
    } else if (betterLikePlayer(player, heap[0]!)) {
      heap[0] = player;
      siftDown(0);
    }
  }
  return heap;
}

export function topCinemaLikePlayers(players: Iterable<CinemaLikePlayer>, limit = 100) {
  const boundedLimit = Math.max(0, Math.min(100, Math.floor(limit)));
  return topLikeCandidates(players, boundedLimit).sort((a, b) => betterLikePlayer(a, b) ? -1 : betterLikePlayer(b, a) ? 1 : 0);
}

/** Incremental bounded min-heap for monotonic like totals; avoids scanning 20k users on each refresh. */
export class CinemaLikeTopIndex {
  private readonly heap: CinemaLikePlayer[] = [];
  private readonly indexByPlayer = new Map<string, number>();
  private readonly limit: number;

  constructor(limit = 100) {
    this.limit = Math.max(0, Math.min(100, Math.floor(limit)));
  }

  update(player: CinemaLikePlayer) {
    if (this.limit === 0) return;
    const existing = this.indexByPlayer.get(player.playerId);
    if (existing !== undefined) {
      const previous = this.heap[existing]!;
      this.heap[existing] = player;
      if (betterLikePlayer(player, previous)) this.siftDown(existing);
      else this.siftUp(existing);
      return;
    }
    if (this.heap.length < this.limit) {
      const index = this.heap.length;
      this.heap.push(player);
      this.indexByPlayer.set(player.playerId, index);
      this.siftUp(index);
      return;
    }
    if (betterLikePlayer(player, this.heap[0]!)) {
      this.indexByPlayer.delete(this.heap[0]!.playerId);
      this.heap[0] = player;
      this.indexByPlayer.set(player.playerId, 0);
      this.siftDown(0);
    }
  }

  values() {
    return [...this.heap].sort((a, b) => betterLikePlayer(a, b) ? -1 : betterLikePlayer(b, a) ? 1 : 0);
  }

  clear() {
    this.heap.length = 0;
    this.indexByPlayer.clear();
  }

  private isWorse(a: CinemaLikePlayer, b: CinemaLikePlayer) {
    return betterLikePlayer(b, a);
  }

  private swap(left: number, right: number) {
    [this.heap[left], this.heap[right]] = [this.heap[right]!, this.heap[left]!];
    this.indexByPlayer.set(this.heap[left]!.playerId, left);
    this.indexByPlayer.set(this.heap[right]!.playerId, right);
  }

  private siftUp(start: number) {
    let index = start;
    while (index > 0) {
      const parent = Math.floor((index - 1) / 2);
      if (!this.isWorse(this.heap[index]!, this.heap[parent]!)) break;
      this.swap(index, parent);
      index = parent;
    }
  }

  private siftDown(start: number) {
    let index = start;
    for (;;) {
      const left = index * 2 + 1;
      const right = left + 1;
      let worst = index;
      if (left < this.heap.length && this.isWorse(this.heap[left]!, this.heap[worst]!)) worst = left;
      if (right < this.heap.length && this.isWorse(this.heap[right]!, this.heap[worst]!)) worst = right;
      if (worst === index) break;
      this.swap(index, worst);
      index = worst;
    }
  }
}

/** Ranking is recalculated only on the 5s tick; active occupants keep seats through the lock/challenge rule. */
export function updateCinemaLikeSeats(
  players: Iterable<CinemaLikePlayer>, current: readonly CinemaLikeSeat[], nowMs: number, variant: CinemaCrowdVariant,
) {
  const priority = CINEMA_SLOT_PRIORITY[variant];
  const candidateCount = priority.length;
  const playerMap = new Map<string, CinemaLikePlayer>();
  for (const player of players) playerMap.set(player.playerId, player);
  const oldBySeat = new Map(current.map((seat) => [seat.seatIndex, seat]));
  const top = topLikeCandidates(playerMap.values(), candidateCount);
  const candidates = new Map(top.map((player) => [player.playerId, player]));
  for (const seat of current) {
    const incumbent = playerMap.get(seat.playerId);
    if (incumbent) candidates.set(incumbent.playerId, incumbent);
  }
  const ordered = [...candidates.values()].sort((a, b) => betterLikePlayer(a, b) ? -1 : betterLikePlayer(b, a) ? 1 : 0);
  const seated = new Set<string>();
  const result: CinemaLikeSeat[] = [];
  for (const index of priority) {
    const old = oldBySeat.get(index);
    const incumbent = old && !seated.has(old.playerId) ? playerMap.get(old.playerId) : undefined;
    const challenger = ordered.find((player) => !seated.has(player.playerId));
    let chosen = challenger;
    if (incumbent && old && challenger && challenger.playerId !== incumbent.playerId) {
      const held = nowMs - old.assignedAtMs < CINEMA_LIKE_HOLD_MS;
      const enough = challenger.likeCount >= incumbent.likeCount * CINEMA_LIKE_CHALLENGE_RATIO;
      if (held || !enough) chosen = incumbent;
    } else if (incumbent && old && !challenger) chosen = incumbent;
    if (!chosen || seated.has(chosen.playerId)) continue;
    seated.add(chosen.playerId);
    result.push({ seatIndex: index, playerId: chosen.playerId, assignedAtMs: chosen.playerId === old?.playerId ? old.assignedAtMs : nowMs });
  }
  return result;
}
