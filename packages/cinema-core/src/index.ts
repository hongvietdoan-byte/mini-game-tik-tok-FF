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

export * from './hype';

export type MediaEvent =
  | { type: 'LOAD'; mediaId: string }
  | { type: 'READY'; durationMs: number | null; allowUnknownDuration?: boolean }
  | { type: 'PLAY'; startsAtServerMs: number; allowUnknownDuration?: boolean }
  | { type: 'PAUSE'; positionMs?: number; allowUnknownDuration?: boolean }
  | { type: 'SEEK'; positionMs: number; startsAtServerMs?: number }
  | { type: 'ENDED'; allowUnknownDuration?: boolean }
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
      if (state.status !== 'LOADING') return state;
      if (event.durationMs === null) {
        if (!event.allowUnknownDuration) return state;
        return changed(state, { status: 'READY', durationMs: null, positionMs: 0, error: null });
      }
      if (!Number.isFinite(event.durationMs) || event.durationMs <= 0) return state;
      return changed(state, { status: 'READY', durationMs: Math.floor(event.durationMs), positionMs: 0, error: null });
    case 'PLAY':
      if (!['READY', 'PAUSED', 'PLAYING', 'ENDED'].includes(state.status)
        || (state.durationMs === null && !event.allowUnknownDuration)) return state;
      return changed(state, {
        status: 'PLAYING', paused: false,
        positionMs: state.status === 'ENDED' ? 0 : state.positionMs,
        startsAtServerMs: Number.isFinite(event.startsAtServerMs) ? Math.floor(event.startsAtServerMs) : null,
        error: null,
      });
    case 'PAUSE':
      if (state.status !== 'PLAYING' || (state.durationMs === null && !event.allowUnknownDuration)) return state;
      return changed(state, {
        status: 'PAUSED', paused: true,
        positionMs: event.positionMs === undefined ? state.positionMs
          : state.durationMs === null ? Math.max(0, Math.floor(event.positionMs)) : clampPosition(event.positionMs, state.durationMs),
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
      if (!['PLAYING', 'PAUSED', 'READY'].includes(state.status)
        || (state.durationMs === null && !event.allowUnknownDuration)) return state;
      return changed(state, { status: 'ENDED', paused: false, positionMs: state.durationMs ?? state.positionMs, startsAtServerMs: null });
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

export { FLOOR_SWEEP_DELAY_MS, GLINT_ANCHORS, GLINT_DELAY_MS, LIGHT_TRANSITION_MS, nextFloorSweepDelay, nextGlint, nextSweep, resolveHouseLights, SWEEP_DELAY_MS } from './fx';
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

export type CinemaLikePlayer = {
  playerId: string;
  safeDisplayName: string;
  bucketTokens: number;
  bucketAtMs: number;
  heat: number;
  heatAtMs: number;
  persist: number;
  persistAtMs: number;
  countedLikes: number;
  firstLikeAtMs: number;
  persistMinuteIndex: number;
  persistMinuteLikes: number;
  lastPersistMinuteAwarded: number | null;
  firstReachedAtMs: number | null;
  lastLikeAtMs: number;
  everQualified: boolean;
  qualifiedAtMs: number | null;
  everSeated: boolean;
  lastSeatEndAtMs: number | null;
};
export type CinemaLikeSeat = { seatIndex: number; playerId: string; assignedAtMs: number; vipSinceMs?: number };
export type CinemaLikeEvent = { playerId: string; safeDisplayName: string; likeCount: number; receivedAtMs: number };
export type CinemaSeatPace = { vipMaxSwaps: number; vipSwapWindowMs: number; audienceMaxChanges: number; audienceChangeWindowMs: number };
export const DEFAULT_CINEMA_SEAT_PACE: CinemaSeatPace = Object.freeze({
  vipMaxSwaps: 3, vipSwapWindowMs: 20_000, audienceMaxChanges: 5, audienceChangeWindowMs: 10_000,
});
export const CINEMA_LIKE_RULES = Object.freeze({
  capPer10s: 60,
  bucketRefillPerSecond: 6,
  heatHalfLifeMs: 60_000,
  activeMinuteMinLikes: 20,
  persistPerMinute: 2,
  persistHalfLifeMs: 300_000,
  // Rạp vắng 50 tim, từ 25 ghế có người 70, đủ 50 ghế 100; hàng chờ đông thì tăng tiếp.
  seatedThresholds: [[0, 50], [25, 70], [50, 100]] as const,
  audienceThresholds: [[300, 200], [600, 500], [1200, 1000]] as const,
  thresholdDebounceMs: 30_000,
  audienceTurnMs: 60_000,
  idleSeatMs: 120_000,
  audienceMaxChanges: 5,
  audienceChangeWindowMs: 10_000,
  vipHoldMs: 60_000,
  vipChallengeRatio: 1.1,
  vipChallengeMinDelta: 2,
  vipLongTenureMs: 600_000,
  tickMs: 5_000,
  activeWindowMs: 60_000,
  candidatePruneMs: 600_000,
  saveIntervalMs: 30_000,
  restoreMaxAgeMs: 600_000,
  restoreLikeWindowMs: 900_000,
  maxPersistedPlayers: 20_000,
});
export const CINEMA_MIN_SEAT_LIKES: number = CINEMA_LIKE_RULES.seatedThresholds[0][1];
export const CINEMA_LIKE_REFRESH_MS = CINEMA_LIKE_RULES.tickMs;
export const CINEMA_LIKE_HOLD_MS = CINEMA_LIKE_RULES.audienceTurnMs;
export const CINEMA_LIKE_CHALLENGE_RATIO = CINEMA_LIKE_RULES.vipChallengeRatio;

export type CinemaLikeSeatState = {
  audienceThreshold: number;
  pendingAudienceThreshold: number | null;
  pendingThresholdSinceMs: number | null;
  audienceChangeTimesMs: number[];
  vipChangeTimesMs: number[];
  vipBumpedPlayerIds: string[];
  topTierSinceMs: Record<string, number>;
};
export type ScoredCinemaLikePlayer = { player: CinemaLikePlayer; score: number; sourceIndex?: number };
export type CinemaLikeSeatUpdate = {
  players: CinemaLikePlayer[];
  seats: CinemaLikeSeat[];
  state: CinemaLikeSeatState;
  topPlayers: ScoredCinemaLikePlayer[];
};

export function emptyCinemaLikeSeatState(): CinemaLikeSeatState {
  return { audienceThreshold: CINEMA_MIN_SEAT_LIKES, pendingAudienceThreshold: null, pendingThresholdSinceMs: null, audienceChangeTimesMs: [], vipChangeTimesMs: [], vipBumpedPlayerIds: [], topTierSinceMs: {} };
}

function finiteNonNegative(value: number) { return Number.isFinite(value) && value >= 0 ? value : 0; }

function decay(value: number, atMs: number, nowMs: number, halfLifeMs: number) {
  if (nowMs <= atMs || value <= 0) return value;
  return value * 2 ** (-(nowMs - atMs) / halfLifeMs);
}

export function cinemaLikeScore(player: CinemaLikePlayer, nowMs: number) {
  return Math.sqrt(Math.max(0, decay(player.heat, player.heatAtMs, nowMs, CINEMA_LIKE_RULES.heatHalfLifeMs)))
    + Math.max(0, decay(player.persist, player.persistAtMs, nowMs, CINEMA_LIKE_RULES.persistHalfLifeMs));
}

function emptyCinemaLikePlayer(playerId: string, safeDisplayName: string, nowMs: number): CinemaLikePlayer {
  return {
    playerId, safeDisplayName, bucketTokens: CINEMA_LIKE_RULES.capPer10s, bucketAtMs: nowMs,
    heat: 0, heatAtMs: nowMs, persist: 0, persistAtMs: nowMs, countedLikes: 0,
    firstLikeAtMs: nowMs, persistMinuteIndex: 0, persistMinuteLikes: 0, lastPersistMinuteAwarded: null,
    firstReachedAtMs: null, lastLikeAtMs: nowMs, everQualified: false, qualifiedAtMs: null,
    everSeated: false, lastSeatEndAtMs: null,
  };
}

/** O(1) token-bucket + heat/persist update for one incoming TikTok like event. */
export function applyCinemaLikeEvent(current: CinemaLikePlayer | undefined, event: CinemaLikeEvent): CinemaLikePlayer | null {
  const playerId = event.playerId.trim().slice(0, 128);
  const amount = Math.floor(event.likeCount);
  const atMs = event.receivedAtMs;
  if (!playerId || !Number.isFinite(amount) || amount <= 0 || !Number.isFinite(atMs) || atMs < 0) return null;
  const name = current?.safeDisplayName ?? ((event.safeDisplayName || 'Người xem').normalize('NFC').trim().slice(0, 80) || 'Người xem');
  const base = current ?? emptyCinemaLikePlayer(playerId, name, atMs);
  const elapsedMs = Math.max(0, atMs - base.bucketAtMs);
  const tokens = Math.min(CINEMA_LIKE_RULES.capPer10s, base.bucketTokens + elapsedMs * CINEMA_LIKE_RULES.bucketRefillPerSecond / 1000);
  const counted = Math.min(amount, Math.floor(tokens + 1e-9));
  const countedLikes = Math.min(Number.MAX_SAFE_INTEGER, base.countedLikes + counted);
  const heat = decay(base.heat, base.heatAtMs, atMs, CINEMA_LIKE_RULES.heatHalfLifeMs) + counted;
  let persist = decay(base.persist, base.persistAtMs, atMs, CINEMA_LIKE_RULES.persistHalfLifeMs);
  const elapsedMinute = Math.max(0, Math.floor((atMs - base.firstLikeAtMs) / 60_000));
  const minuteIndex = Math.max(base.persistMinuteIndex, elapsedMinute);
  const minuteLikes = minuteIndex === base.persistMinuteIndex ? base.persistMinuteLikes + counted : counted;
  const lastPersistMinuteAwarded = base.lastPersistMinuteAwarded;
  const awardedMinute = minuteLikes >= CINEMA_LIKE_RULES.activeMinuteMinLikes && lastPersistMinuteAwarded !== minuteIndex
    ? minuteIndex : lastPersistMinuteAwarded;
  if (awardedMinute !== lastPersistMinuteAwarded) persist += CINEMA_LIKE_RULES.persistPerMinute;
  const firstReachedAtMs = base.firstReachedAtMs ?? (base.countedLikes < CINEMA_MIN_SEAT_LIKES && countedLikes >= CINEMA_MIN_SEAT_LIKES ? atMs : null);
  return {
    ...base,
    playerId,
    safeDisplayName: current?.safeDisplayName ?? name,
    bucketTokens: tokens - counted,
    bucketAtMs: Math.max(base.bucketAtMs, atMs),
    heat,
    heatAtMs: atMs,
    persist,
    persistAtMs: atMs,
    countedLikes,
    persistMinuteIndex: minuteIndex,
    persistMinuteLikes: minuteLikes,
    lastPersistMinuteAwarded: awardedMinute,
    firstReachedAtMs,
    lastLikeAtMs: Math.max(base.lastLikeAtMs, atMs),
  };
}

function betterScoredPlayer(a: ScoredCinemaLikePlayer, b: ScoredCinemaLikePlayer) {
  if (a.score !== b.score) return a.score > b.score;
  const aReached = a.player.firstReachedAtMs ?? Number.MAX_SAFE_INTEGER;
  const bReached = b.player.firstReachedAtMs ?? Number.MAX_SAFE_INTEGER;
  return aReached !== bReached ? aReached < bReached : a.player.playerId.localeCompare(b.player.playerId) < 0;
}

type BetterScoredPlayer = (a: ScoredCinemaLikePlayer, b: ScoredCinemaLikePlayer) => boolean;

function betterSeatedCandidate(a: ScoredCinemaLikePlayer, b: ScoredCinemaLikePlayer) {
  if (a.score !== b.score) return a.score > b.score;
  const aSeated = a.player.lastSeatEndAtMs ?? Number.NEGATIVE_INFINITY;
  const bSeated = b.player.lastSeatEndAtMs ?? Number.NEGATIVE_INFINITY;
  if (aSeated !== bSeated) return aSeated < bSeated;
  return betterScoredPlayer(a, b);
}

type ScoreOrder = 'score' | 'seated' | 'qualified';
function betterScoreValues(a: CinemaLikePlayer, aScore: number, b: CinemaLikePlayer, bScore: number, order: ScoreOrder = 'score') {
  if (aScore !== bScore) return aScore > bScore;
  if (order === 'qualified') {
    const aQualified = a.qualifiedAtMs ?? a.firstReachedAtMs ?? Number.MAX_SAFE_INTEGER;
    const bQualified = b.qualifiedAtMs ?? b.firstReachedAtMs ?? Number.MAX_SAFE_INTEGER;
    if (aQualified !== bQualified) return aQualified < bQualified;
  }
  if (order === 'seated') {
    const aSeated = a.lastSeatEndAtMs ?? Number.NEGATIVE_INFINITY;
    const bSeated = b.lastSeatEndAtMs ?? Number.NEGATIVE_INFINITY;
    if (aSeated !== bSeated) return aSeated < bSeated;
  }
  const aReached = a.firstReachedAtMs ?? Number.MAX_SAFE_INTEGER;
  const bReached = b.firstReachedAtMs ?? Number.MAX_SAFE_INTEGER;
  return aReached !== bReached ? aReached < bReached : a.playerId < b.playerId;
}

function siftDownScoredPlayer(heap: ScoredCinemaLikePlayer[], start: number, order: ScoreOrder) {
  let index = start;
  for (;;) {
    const left = index * 2 + 1;
    const right = left + 1;
    let worst = index;
    if (left < heap.length && betterScoreValues(heap[worst]!.player, heap[worst]!.score, heap[left]!.player, heap[left]!.score, order)) worst = left;
    if (right < heap.length && betterScoreValues(heap[worst]!.player, heap[worst]!.score, heap[right]!.player, heap[right]!.score, order)) worst = right;
    if (worst === index) break;
    [heap[index], heap[worst]] = [heap[worst]!, heap[index]!];
    index = worst;
  }
}

function pushScoredPlayer(heap: ScoredCinemaLikePlayer[], player: CinemaLikePlayer, score: number, limit: number, order: ScoreOrder = 'score', sourceIndex?: number) {
  if (limit <= 0) return;
  if (heap.length < limit) {
    heap.push({ player, score, ...(sourceIndex === undefined ? {} : { sourceIndex }) });
    let index = heap.length - 1;
    while (index > 0) {
      const parent = Math.floor((index - 1) / 2);
      if (!betterScoreValues(heap[parent]!.player, heap[parent]!.score, player, score, order)) break;
      [heap[index], heap[parent]] = [heap[parent]!, heap[index]!];
      index = parent;
    }
  } else if (betterScoreValues(player, score, heap[0]!.player, heap[0]!.score, order)) {
    heap[0] = { player, score, ...(sourceIndex === undefined ? {} : { sourceIndex }) };
    siftDownScoredPlayer(heap, 0, order);
  }
}

function siftDownTopScored(heap: ScoredCinemaLikePlayer[], start: number, better: BetterScoredPlayer) {
  let index = start;
  for (;;) {
    const left = index * 2 + 1;
    const right = left + 1;
    let worst = index;
    if (left < heap.length && better(heap[worst]!, heap[left]!)) worst = left;
    if (right < heap.length && better(heap[worst]!, heap[right]!)) worst = right;
    if (worst === index) break;
    [heap[index], heap[worst]] = [heap[worst]!, heap[index]!];
    index = worst;
  }
}

function pushTopScoredCandidate(heap: ScoredCinemaLikePlayer[], item: ScoredCinemaLikePlayer, bounded: number, better: BetterScoredPlayer = betterScoredPlayer) {
  if (bounded <= 0) return;
  if (heap.length < bounded) {
    heap.push(item);
    let index = heap.length - 1;
    while (index > 0) {
      const parent = Math.floor((index - 1) / 2);
      if (!better(heap[parent]!, heap[index]!)) break;
      [heap[index], heap[parent]] = [heap[parent]!, heap[index]!];
      index = parent;
    }
  } else if (better(item, heap[0]!)) {
    heap[0] = item;
    siftDownTopScored(heap, 0, better);
  };
}

function topScoredCandidates(players: Iterable<ScoredCinemaLikePlayer>, limit: number, better: BetterScoredPlayer = betterScoredPlayer) {
  const bounded = Math.max(0, Math.floor(limit));
  const heap: ScoredCinemaLikePlayer[] = [];
  for (const item of players) pushTopScoredCandidate(heap, item, bounded, better);
  return heap;
}

export function topCinemaLikePlayers(players: Iterable<CinemaLikePlayer>, limit = 100, nowMs = 0) {
  const boundedLimit = Math.max(0, Math.min(100, Math.floor(limit)));
  const ranked = topScoredCandidates(Array.from(players, (player) => ({ player, score: cinemaLikeScore(player, nowMs) })), boundedLimit);
  return ranked.sort((a, b) => betterScoredPlayer(a, b) ? -1 : betterScoredPlayer(b, a) ? 1 : 0);
}

function audienceThresholdFor(queueLength: number, seatedCount: number) {
  let threshold = CINEMA_MIN_SEAT_LIKES;
  for (const [minimum, value] of CINEMA_LIKE_RULES.seatedThresholds) if (seatedCount >= minimum) threshold = value;
  for (const [minimum, value] of CINEMA_LIKE_RULES.audienceThresholds) if (queueLength >= minimum) threshold = value;
  return threshold;
}

function seatIsVip(seatIndex: number) {
  const row = CINEMA_LAYOUT.seats[seatIndex]?.row;
  return row === 4 || row === 5;
}

function stableRank(items: ScoredCinemaLikePlayer[], better: BetterScoredPlayer = betterScoredPlayer) {
  return items.sort((a, b) => better(a, b) ? -1 : better(b, a) ? 1 : 0);
}

/** Re-ranks 5-second snapshots using decaying scores and bounded heaps; no full sort of the room. */
export function updateCinemaLikeSeats(
  sourcePlayers: Iterable<CinemaLikePlayer>, current: readonly CinemaLikeSeat[], nowMs: number, variant: CinemaCrowdVariant,
  previousState: CinemaLikeSeatState = emptyCinemaLikeSeatState(),
  pace: CinemaSeatPace = DEFAULT_CINEMA_SEAT_PACE,
): CinemaLikeSeatUpdate {
  const sourceArray = Array.isArray(sourcePlayers) ? sourcePlayers as CinemaLikePlayer[] : Array.from(sourcePlayers);
  let players = sourceArray;
  let copiedPlayers = false;
  const ensureWritablePlayers = () => {
    if (!copiedPlayers) {
      players = [...players];
      copiedPlayers = true;
    }
  };
  const oldSeatById = new Map(current.map((seat) => [seat.playerId, seat]));
  const seatedBefore = new Set(oldSeatById.keys());
  const oldAudienceSeats = current.filter((seat) => !seatIsVip(seat.seatIndex));
  const oldVipSeats = current.filter((seat) => seatIsVip(seat.seatIndex));
  const oldAudienceIds = new Set(oldAudienceSeats.map((seat) => seat.playerId));
  const oldVipIds = new Set(oldVipSeats.map((seat) => seat.playerId));
  const priorBumpedIds = new Set(previousState.vipBumpedPlayerIds);
  const knownPlayerIds = new Set([...seatedBefore, ...priorBumpedIds]);
  const knownPlayerIndexes = new Map<string, number>();
  // Một lần tra ID cho mỗi người; các vòng sau chỉ đọc cờ (0 = không ngồi, không chờ bù VIP).
  const isKnown = new Uint8Array(sourceArray.length);
  let queueLength = 0;
  for (let sourceIndex = 0; sourceIndex < sourceArray.length; sourceIndex += 1) {
    const player = sourceArray[sourceIndex]!;
    if (knownPlayerIds.has(player.playerId)) {
      isKnown[sourceIndex] = 1;
      knownPlayerIndexes.set(player.playerId, sourceIndex);
      continue; // Đang ngồi hoặc đã nằm trong danh sách bù VIP: không tính vào hàng chờ ở đây.
    }
    if ((player.everQualified || player.countedLikes >= previousState.audienceThreshold)
      && nowMs - player.lastLikeAtMs <= CINEMA_LIKE_RULES.activeWindowMs) queueLength += 1;
  }
  const playerById = (id: string) => {
    const index = knownPlayerIndexes.get(id);
    return index === undefined ? undefined : players[index];
  };
  const playerIsIdle = (player: CinemaLikePlayer | undefined) => player !== undefined
    && nowMs - player.lastLikeAtMs >= CINEMA_LIKE_RULES.idleSeatMs;
  const currentBumped = previousState.vipBumpedPlayerIds.filter((id) => knownPlayerIndexes.has(id)
    && !seatedBefore.has(id) && !playerIsIdle(playerById(id)));
  const currentBumpedIds = new Set(currentBumped);
  // A temporary occupant that just crosses the audience threshold becomes a
  // qualified audience member in this tick; preserve that seat before it may
  // compete for a VIP seat on a later tick.
  const oldTemporaryAudienceIds = new Set(oldAudienceSeats
    .filter((seat) => !playerById(seat.playerId)?.everQualified)
    .map((seat) => seat.playerId));
  queueLength += currentBumped.length;
  // A temporary seat is only an early-arrival courtesy; it must not advance the
  // auditorium tier. Count seats held by viewers who have actually qualified.
  let qualifiedSeatedCount = 0;
  for (const seat of current) {
    const player = playerById(seat.playerId);
    if (!playerIsIdle(player) && (player?.everQualified || (player && player.countedLikes >= previousState.audienceThreshold))) qualifiedSeatedCount += 1;
  }
  const desiredThreshold = audienceThresholdFor(queueLength, qualifiedSeatedCount);
  let state: CinemaLikeSeatState = {
    ...previousState,
    audienceChangeTimesMs: previousState.audienceChangeTimesMs.filter((atMs) => nowMs - atMs < pace.audienceChangeWindowMs),
    vipChangeTimesMs: previousState.vipChangeTimesMs.filter((atMs) => nowMs - atMs < pace.vipSwapWindowMs),
    vipBumpedPlayerIds: currentBumped,
  };
  if (desiredThreshold === state.audienceThreshold) {
    state.pendingAudienceThreshold = null;
    state.pendingThresholdSinceMs = null;
  } else if (desiredThreshold !== state.pendingAudienceThreshold) {
    state.pendingAudienceThreshold = desiredThreshold;
    state.pendingThresholdSinceMs = nowMs;
  } else if (state.pendingThresholdSinceMs !== null && nowMs - state.pendingThresholdSinceMs >= CINEMA_LIKE_RULES.thresholdDebounceMs) {
    state.audienceThreshold = desiredThreshold;
    state.pendingAudienceThreshold = null;
    state.pendingThresholdSinceMs = null;
  }

  const globalHeap: ScoredCinemaLikePlayer[] = [];
  const vipHeap: ScoredCinemaLikePlayer[] = [];
  const neverSatHeap: ScoredCinemaLikePlayer[] = [];
  const satHeap: ScoredCinemaLikePlayer[] = [];
  const temporaryAudienceHeap: ScoredCinemaLikePlayer[] = [];
  const vipSeatCount = CINEMA_LAYOUT.seats.filter((_, index) => seatIsVip(index)).length;
  const audienceSeatCount = CINEMA_LAYOUT.seats.filter((_, index) => !seatIsVip(index)).length;
  const idleTemporarySeatCount = oldAudienceSeats.reduce((count, seat) => {
    const player = playerById(seat.playerId);
    return count + (player && !player.everQualified && playerIsIdle(player)
      && nowMs - seat.assignedAtMs >= CINEMA_LIKE_RULES.audienceTurnMs ? 1 : 0);
  }, 0);
  const temporaryAudienceLimit = Math.min(audienceSeatCount,
    Math.max(0, CINEMA_LAYOUT.seats.length - queueLength) + idleTemporarySeatCount, players.length);
  const mayNeedTemporaryAudience = temporaryAudienceLimit > 0;
  const incumbentScores = new Map<string, ScoredCinemaLikePlayer>();
  const bumpedScores = new Map<string, ScoredCinemaLikePlayer>();
  const queueLimit = Math.min(55, players.length);
  const maxVipCandidates = Math.min(50, players.length);
  const globalLimit = Math.min(players.length, queueLimit + 65);
  const audienceThreshold = state.audienceThreshold;
  for (let playerIndex = 0; playerIndex < players.length; playerIndex += 1) {
    const currentPlayer = players[playerIndex]!;
    const isActive = nowMs - currentPlayer.lastLikeAtMs <= CINEMA_LIKE_RULES.activeWindowMs;
    let player = currentPlayer;
    if (!currentPlayer.everQualified && currentPlayer.countedLikes >= state.audienceThreshold && isActive) {
      player = { ...currentPlayer, everQualified: true, qualifiedAtMs: nowMs };
      ensureWritablePlayers();
      players[playerIndex] = player;
    }

    const score = cinemaLikeScore(player, nowMs);
    pushScoredPlayer(globalHeap, player, score, globalLimit, 'score', playerIndex);
    const known = isKnown[playerIndex] === 1;
    const isBumped = known && currentBumpedIds.has(player.playerId);
    if (mayNeedTemporaryAudience && !known && !player.everQualified && isActive && player.countedLikes > 0) {
      pushScoredPlayer(temporaryAudienceHeap, player, score, temporaryAudienceLimit, 'score', playerIndex);
    }
    const vipEligible = player.everQualified && player.countedLikes >= audienceThreshold && isActive
      && !oldTemporaryAudienceIds.has(player.playerId);
    if (vipEligible) {
      pushScoredPlayer(vipHeap, player, score, maxVipCandidates, 'score', playerIndex);
    }
    const audienceEligible = player.everQualified && player.countedLikes >= CINEMA_MIN_SEAT_LIKES && (isActive || isBumped);
    if (audienceEligible && !known) {
      pushScoredPlayer(player.everSeated ? satHeap : neverSatHeap, player, score, queueLimit,
        player.everSeated ? 'seated' : 'qualified', playerIndex);
    }
    if (known) {
      const item = { player, score, sourceIndex: playerIndex };
      if (oldVipIds.has(player.playerId)) incumbentScores.set(player.playerId, item);
      if (isBumped) bumpedScores.set(player.playerId, item);
    }
  }
  const rankedGlobal = stableRank(globalHeap);
  const globalTop = rankedGlobal.slice(0, 100);
  const vipTop = stableRank(vipHeap);
  let neverSat = stableRank(neverSatHeap, (a, b) => betterScoreValues(a.player, a.score, b.player, b.score, 'qualified')
    || (!betterScoreValues(b.player, b.score, a.player, a.score, 'qualified') && betterScoredPlayer(a, b)));
  let sat = stableRank(satHeap, betterSeatedCandidate);
  const vipIndices = CINEMA_SLOT_PRIORITY[variant].filter(seatIsVip);
  const audienceIndices = CINEMA_SLOT_PRIORITY[variant].filter((seatIndex) => !seatIsVip(seatIndex));
  const selectedIndexById = new Map(knownPlayerIndexes);
  const vipOccupants = new Map<string, CinemaLikeSeat>();
  for (const seat of oldVipSeats) {
    const player = playerById(seat.playerId);
    if (player?.everQualified && !vipOccupants.has(seat.playerId)) vipOccupants.set(seat.playerId, seat);
  }
  const occupiedVipIndices = new Set([...vipOccupants.values()].map((seat) => seat.seatIndex));
  for (const player of vipTop) {
    if (vipOccupants.size >= vipIndices.length) break;
    if (vipOccupants.has(player.player.playerId)) continue;
    const freeSeat = vipIndices.find((seatIndex) => !occupiedVipIndices.has(seatIndex));
    if (freeSeat === undefined) break;
    vipOccupants.set(player.player.playerId, { seatIndex: freeSeat, playerId: player.player.playerId, assignedAtMs: nowMs, vipSinceMs: nowMs });
    if (player.sourceIndex !== undefined) selectedIndexById.set(player.player.playerId, player.sourceIndex);
    occupiedVipIndices.add(freeSeat);
  }

  if (vipOccupants.size === vipIndices.length && state.vipChangeTimesMs.length < pace.vipMaxSwaps) {
    const incumbents = [...vipOccupants.values()].map((seat) => ({ seat, ranked: incumbentScores.get(seat.playerId) }))
      .filter((item): item is { seat: CinemaLikeSeat; ranked: ScoredCinemaLikePlayer } => item.ranked !== undefined)
      .filter(({ seat }) => nowMs - (seat.vipSinceMs ?? seat.assignedAtMs) >= CINEMA_LIKE_RULES.vipHoldMs);
    const idleIncumbents = [...vipOccupants.values()].map((seat) => ({ seat, player: playerById(seat.playerId), ranked: incumbentScores.get(seat.playerId) }))
      .filter((item): item is { seat: CinemaLikeSeat; player: CinemaLikePlayer; ranked: ScoredCinemaLikePlayer } =>
        item.player !== undefined && item.ranked !== undefined && playerIsIdle(item.player))
      .sort((a, b) => a.player.lastLikeAtMs - b.player.lastLikeAtMs || a.seat.seatIndex - b.seat.seatIndex);
    const longTenure = incumbents.filter(({ seat }) => nowMs - (seat.vipSinceMs ?? seat.assignedAtMs) > CINEMA_LIKE_RULES.vipLongTenureMs)
      .sort((a, b) => (a.seat.vipSinceMs ?? a.seat.assignedAtMs) - (b.seat.vipSinceMs ?? b.seat.assignedAtMs));
    const weakest = idleIncumbents[0] ?? longTenure[0] ?? incumbents.sort((a, b) => a.ranked.score - b.ranked.score
      || (b.ranked.player.firstReachedAtMs ?? Number.MAX_SAFE_INTEGER) - (a.ranked.player.firstReachedAtMs ?? Number.MAX_SAFE_INTEGER))[0];
    const challenger = vipTop.find(({ player }) => !vipOccupants.has(player.playerId));
    if (weakest && challenger) {
      const long = longTenure.length > 0;
      const idle = idleIncumbents[0]?.seat.playerId === weakest.seat.playerId;
      const qualifies = idle || (long
        ? challenger.score >= weakest.ranked.score
        : challenger.score >= weakest.ranked.score * CINEMA_LIKE_RULES.vipChallengeRatio
          && challenger.score >= weakest.ranked.score + CINEMA_LIKE_RULES.vipChallengeMinDelta);
      if (qualifies) {
        vipOccupants.delete(weakest.seat.playerId);
        const freeSeat = weakest.seat.seatIndex;
        vipOccupants.set(challenger.player.playerId, { seatIndex: freeSeat, playerId: challenger.player.playerId, assignedAtMs: nowMs, vipSinceMs: nowMs });
        if (challenger.sourceIndex !== undefined) selectedIndexById.set(challenger.player.playerId, challenger.sourceIndex);
        state.vipChangeTimesMs.push(nowMs);
        state.vipBumpedPlayerIds = idle
          ? state.vipBumpedPlayerIds.filter((id) => id !== weakest.seat.playerId)
          : [weakest.seat.playerId, ...state.vipBumpedPlayerIds.filter((id) => id !== weakest.seat.playerId)];
      }
    }
  }
  const vipSeats = [...vipOccupants.values()].sort((a, b) => vipIndices.indexOf(a.seatIndex) - vipIndices.indexOf(b.seatIndex));
  const vipNow = new Set(vipSeats.map((seat) => seat.playerId));
  neverSat = neverSat.filter(({ player }) => !vipNow.has(player.playerId));
  sat = sat.filter(({ player }) => !vipNow.has(player.playerId));
  const bumped = state.vipBumpedPlayerIds.map((id) => incumbentScores.get(id) ?? bumpedScores.get(id))
    .filter((item): item is ScoredCinemaLikePlayer => item !== undefined && !vipNow.has(item.player.playerId) && !oldAudienceIds.has(item.player.playerId));
  const queueOrder: ScoredCinemaLikePlayer[] = [];
  const orderedQueueIds = new Set<string>();
  for (const candidates of [bumped, neverSat, sat]) for (const item of candidates) {
    if (!orderedQueueIds.has(item.player.playerId)) {
      orderedQueueIds.add(item.player.playerId);
      queueOrder.push(item);
    }
  }
  const audienceBySeat = new Map<number, CinemaLikeSeat>();
  const seatedNow = new Set(vipNow);
  for (const seat of oldAudienceSeats) {
    if (seatedNow.has(seat.playerId) || !knownPlayerIndexes.has(seat.playerId)) continue;
    audienceBySeat.set(seat.seatIndex, seat);
    seatedNow.add(seat.playerId);
  }
  const recordSeatEnd = new Set<string>();
  for (const seat of oldAudienceSeats) if (!seatedNow.has(seat.playerId) || vipNow.has(seat.playerId)) recordSeatEnd.add(seat.playerId);
  const takeFromQueue = () => queueOrder.find(({ player }) => !seatedNow.has(player.playerId));
  for (const seatIndex of audienceIndices) {
    if (audienceBySeat.has(seatIndex)) continue;
    const next = takeFromQueue();
    if (!next) break;
    audienceBySeat.set(seatIndex, { seatIndex, playerId: next.player.playerId, assignedAtMs: nowMs });
    if (next.sourceIndex !== undefined) selectedIndexById.set(next.player.playerId, next.sourceIndex);
    seatedNow.add(next.player.playerId);
    state.vipBumpedPlayerIds = state.vipBumpedPlayerIds.filter((id) => id !== next.player.playerId);
  }
  // Do not mix temporary occupants into the qualified queue. They only fill
  // audience seats left after every qualified viewer is assigned, and remain
  // replaceable by qualified viewers after their normal 60-second turn.
  const temporaryAudience = stableRank(temporaryAudienceHeap);
  if (takeFromQueue() === undefined) {
    for (const seatIndex of audienceIndices) {
      if (audienceBySeat.has(seatIndex)) continue;
      const next = temporaryAudience.find(({ player }) => !seatedNow.has(player.playerId));
      if (!next) break;
      audienceBySeat.set(seatIndex, { seatIndex, playerId: next.player.playerId, assignedAtMs: nowMs });
      if (next.sourceIndex !== undefined) selectedIndexById.set(next.player.playerId, next.sourceIndex);
      seatedNow.add(next.player.playerId);
    }
  }
  state.audienceChangeTimesMs = state.audienceChangeTimesMs.filter((atMs) => nowMs - atMs < pace.audienceChangeWindowMs);
  let audienceChanges = 0;
  const maxChanges = Math.max(0, pace.audienceMaxChanges - state.audienceChangeTimesMs.length);
  const oldestReplaceableAudience = (idleOnly: boolean, unqualifiedOnly = false): CinemaLikeSeat | undefined => {
    let replaceable: CinemaLikeSeat | undefined;
    let replaceablePlayer: CinemaLikePlayer | undefined;
    for (const seat of audienceBySeat.values()) {
      if (nowMs - seat.assignedAtMs < CINEMA_LIKE_RULES.audienceTurnMs) continue;
      const player = playerById(seat.playerId);
      if (!player || unqualifiedOnly && player.everQualified || idleOnly && !playerIsIdle(player)) continue;
      const olderIdle = idleOnly && replaceablePlayer !== undefined && player.lastLikeAtMs < replaceablePlayer.lastLikeAtMs;
      const sameIdleAge = !idleOnly || replaceablePlayer === undefined || player.lastLikeAtMs === replaceablePlayer.lastLikeAtMs;
      if (!replaceable || olderIdle || sameIdleAge && (seat.assignedAtMs < replaceable.assignedAtMs
        || seat.assignedAtMs === replaceable.assignedAtMs && audienceIndices.indexOf(seat.seatIndex) < audienceIndices.indexOf(replaceable.seatIndex))) {
        replaceable = seat;
        replaceablePlayer = player;
      }
    }
    return replaceable;
  };
  while (audienceChanges < maxChanges) {
    const queued = takeFromQueue();
    const next = queued ?? temporaryAudience.find(({ player }) => !seatedNow.has(player.playerId));
    if (!next) break;
    const replaceable = queued
      ? oldestReplaceableAudience(true) ?? oldestReplaceableAudience(false)
      : oldestReplaceableAudience(true, true);
    if (!replaceable) break;
    seatedNow.delete(replaceable.playerId);
    recordSeatEnd.add(replaceable.playerId);
    audienceBySeat.set(replaceable.seatIndex, { seatIndex: replaceable.seatIndex, playerId: next.player.playerId, assignedAtMs: nowMs });
    if (next.sourceIndex !== undefined) selectedIndexById.set(next.player.playerId, next.sourceIndex);
    seatedNow.add(next.player.playerId);
    state.vipBumpedPlayerIds = state.vipBumpedPlayerIds.filter((id) => id !== next.player.playerId);
    state.audienceChangeTimesMs.push(nowMs);
    audienceChanges += 1;
  }
  const finalSeats = [...vipSeats, ...audienceBySeat.values()].sort((a, b) => CINEMA_SLOT_PRIORITY[variant].indexOf(a.seatIndex) - CINEMA_SLOT_PRIORITY[variant].indexOf(b.seatIndex));
  const finalAssigned = new Map(finalSeats.map((seat) => [seat.playerId, seat]));
  for (const seat of finalSeats) {
    const index = selectedIndexById.get(seat.playerId);
    const player = index === undefined ? undefined : players[index];
    // `everSeated` tracks a qualified turn only. Temporary occupants keep
    // never-sat priority if they later reach the audience threshold.
    if (player?.everQualified && !player.everSeated) {
      ensureWritablePlayers();
      players[index!] = { ...player, everSeated: true };
    }
  }
  for (const oldSeat of current) {
    const nextSeat = finalAssigned.get(oldSeat.playerId);
    const changedZone = nextSeat && seatIsVip(nextSeat.seatIndex) !== seatIsVip(oldSeat.seatIndex);
    const index = selectedIndexById.get(oldSeat.playerId);
    if ((!nextSeat || recordSeatEnd.has(oldSeat.playerId) || changedZone) && index !== undefined) {
      ensureWritablePlayers();
      players[index] = { ...players[index]!, lastSeatEndAtMs: nowMs };
    }
  }
  return { players, seats: finalSeats, state, topPlayers: globalTop };
}
