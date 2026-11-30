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

export const CINEMA_CROWD_VARIANTS = {
  A: { people: 30, rows: [5, 7, 8, 10], heights: [400, 290, 220, 170], feet: [1920, 1640, 1430, 1260] },
  B: { people: 40, rows: [6, 7, 8, 9, 10], heights: [360, 270, 210, 170, 140], feet: [1920, 1660, 1470, 1320, 1190] },
  C: { people: 46, rows: [8, 8, 9, 10, 11], heights: [300, 240, 190, 160, 135], feet: [1920, 1700, 1520, 1370, 1240] },
} as const;
export type CinemaCrowdVariant = keyof typeof CINEMA_CROWD_VARIANTS;
export type CinemaCrowdSeat = { row: number; column: number; index: number; x: number; top: number; height: number; plateLeft: number; plateTop: number; plateWidth: number; plateHeight: number };
export const CINEMA_COMMENT_REGION = { left: 29, top: 1407, right: 657, bottom: 1806 } as const;

function variantSeats(variant: CinemaCrowdVariant): CinemaCrowdSeat[] {
  const config = CINEMA_CROWD_VARIANTS[variant];
  const seats: CinemaCrowdSeat[] = [];
  let index = 0;
  config.rows.forEach((count, row) => {
    const height = config.heights[row]!;
    const bodyWidth = height * (row === 0 ? 0.52 : 0.39);
    const leftCenter = 24 + bodyWidth / 2;
    const centerSpan = 1080 - 48 - bodyWidth;
    const step = centerSpan / (row % 2 ? count : Math.max(1, count - 1));
    const font = row === 0 ? 18 : row === 1 ? 16 : 14;
    const plateHeight = font + 12;
    // Keep the approved A1/A2 plates outside the lower-left comment box.
    const plateGap = variant === 'A' && row === 0 ? 30 : 24;
    const plateWidth = Math.max(0, step - plateGap);
    for (let column = 0; column < count; column += 1) {
      // Even rows fill the safe center span. Odd rows shift exactly half a step,
      // while using a slightly smaller step so their bodies still keep 24px margins.
      const x = row % 2 ? leftCenter + (column + 1) * step : leftCenter + column * step;
      const top = config.feet[row]! - height;
      const headTop = top + height * 0.08;
      const plateLeft = x - plateWidth / 2;
      const plateTop = headTop - plateHeight - 16;
      seats.push({ row, column, index: index++, x, top, height, plateLeft, plateTop, plateWidth, plateHeight });
    }
  });
  return seats;
}

function overlapsComment(seat: CinemaCrowdSeat) {
  return seat.plateLeft < CINEMA_COMMENT_REGION.right && seat.plateLeft + seat.plateWidth > CINEMA_COMMENT_REGION.left
    && seat.plateTop < CINEMA_COMMENT_REGION.bottom && seat.plateTop + seat.plateHeight + 6 > CINEMA_COMMENT_REGION.top;
}

/** Formula mandated by the approved comment-safe ranking map, applied to all B/C seats. */
export function scoreCinemaSeatPriority(variant: CinemaCrowdVariant): number[] {
  const seats = variantSeats(variant);
  const maxHeight = Math.max(...seats.map((seat) => seat.height));
  return [...seats].sort((left, right) => {
    const score = (seat: CinemaCrowdSeat) => 0.5 * (overlapsComment(seat) ? 0 : 1)
      + 0.3 * seat.height / maxHeight + 0.2 * (1 - Math.abs(seat.x - 540) / 540);
    return score(right) - score(left) || left.index - right.index;
  }).map((seat) => seat.index);
}

const seatIndex = (variant: CinemaCrowdVariant, row: number, column: number) =>
  CINEMA_CROWD_VARIANTS[variant].rows.slice(0, row).reduce((sum, value) => sum + value, 0) + column;

/** Approved user map is configuration data so the ranking engine never encodes special seat rules. */
export const CINEMA_SLOT_PRIORITY: Record<CinemaCrowdVariant, number[]> = {
  A: [
    [0, 3], [0, 4], [1, 3], [1, 2], [1, 4], [1, 1], [1, 5], [0, 2], [0, 1], [0, 0],
    [2, 3], [2, 4], [2, 2], [2, 5], [1, 0], [1, 6], [2, 1], [2, 6],
    [3, 4], [3, 5], [3, 3], [3, 6], [2, 0], [2, 7], [3, 2], [3, 7], [3, 1], [3, 8], [3, 0], [3, 9],
  ].map(([row, column]) => seatIndex('A', row!, column!)),
  B: scoreCinemaSeatPriority('B'),
  C: scoreCinemaSeatPriority('C'),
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
