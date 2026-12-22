import { deepStrictEqual } from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { performance } from 'node:perf_hooks';
import { describe, expect, it } from 'vitest';
import { applyCinemaLikeEvent, cinemaLikeScore, CINEMA_COMMENT_REGION, CINEMA_CROWD_VARIANTS, CINEMA_LAYOUT, CINEMA_LIKE_RULES, CINEMA_MIN_SEAT_LIKES, DEFAULT_CINEMA_SEAT_PACE, CINEMA_NAMEPLATE_FONT_SIZES, CINEMA_NAMEPLATE_HEIGHTS, CINEMA_ROW_COUNTS, CINEMA_ROW_GEOMETRY, CINEMA_SLOT_PRIORITY, emptyCinemaLikeSeatState, emptyMediaState, isMediaEpochCurrent, mediaPositionAt, topCinemaLikePlayers, transitionMedia, updateCinemaLikeSeats, validateCinemaLayout, type CinemaCrowdVariant, type CinemaLikeEvent, type CinemaLikePlayer, type CinemaLikeSeat, type CinemaLikeSeatState, type CinemaLikeSeatUpdate, type CinemaSeatPace, type ScoredCinemaLikePlayer } from './index';

function localGoldenLayoutPath() {
  let folder = dirname(fileURLToPath(import.meta.url));
  for (let depth = 0; depth < 6; depth += 1) {
    const candidate = resolve(folder, 'assets-local/cinema-ffa/v2-seated50/layout/layout-v2.json');
    if (existsSync(candidate)) return candidate;
    folder = dirname(folder);
  }
  return null;
}
const GOLDEN_LAYOUT_PATH = localGoldenLayoutPath();

function ready() {
  return transitionMedia(transitionMedia(emptyMediaState(), { type: 'LOAD', mediaId: 'm-1' }), { type: 'READY', durationMs: 10_000 });
}

namespace CinemaLikeReference {
function finiteNonNegative(value: number) { return Number.isFinite(value) && value >= 0 ? value : 0; }

const decayFactorCache = new Map<number, Map<number, number>>();
function decayFactor(halfLifeMs: number, elapsedMs: number) {
  let byElapsed = decayFactorCache.get(halfLifeMs);
  if (!byElapsed) decayFactorCache.set(halfLifeMs, byElapsed = new Map());
  const cached = byElapsed.get(elapsedMs);
  if (cached !== undefined) return cached;
  const factor = 2 ** (-elapsedMs / halfLifeMs);
  if (byElapsed.size >= 1024) byElapsed.clear();
  byElapsed.set(elapsedMs, factor);
  return factor;
}

function decay(value: number, atMs: number, nowMs: number, halfLifeMs: number) {
  if (nowMs <= atMs || value <= 0) return value;
  return value * decayFactor(halfLifeMs, nowMs - atMs);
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
  let threshold = 50;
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
  let queueLength = 0;
  for (let sourceIndex = 0; sourceIndex < sourceArray.length; sourceIndex += 1) {
    const player = sourceArray[sourceIndex]!;
    if (knownPlayerIds.has(player.playerId)) knownPlayerIndexes.set(player.playerId, sourceIndex);
    if (!seatedBefore.has(player.playerId) && priorBumpedIds.has(player.playerId)) continue;
    if ((player.everQualified || player.countedLikes >= previousState.audienceThreshold)
      && !seatedBefore.has(player.playerId) && nowMs - player.lastLikeAtMs <= CINEMA_LIKE_RULES.activeWindowMs) queueLength += 1;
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
  const oldTemporaryAudienceIds = new Set(oldAudienceSeats
    .filter((seat) => !playerById(seat.playerId)?.everQualified)
    .map((seat) => seat.playerId));
  queueLength += currentBumped.length;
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
  let vipCandidateCount = 0;
  let allAudienceCandidatesActive = true;
  let allPreviouslySeatedAreCurrent = true;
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
    if (mayNeedTemporaryAudience && !seatedBefore.has(player.playerId) && !currentBumpedIds.has(player.playerId)
      && !player.everQualified
      && isActive && player.countedLikes > 0) {
      pushScoredPlayer(temporaryAudienceHeap, player, score, temporaryAudienceLimit, 'score', playerIndex);
    }
    const vipEligible = player.everQualified && player.countedLikes >= audienceThreshold && isActive
      && !oldTemporaryAudienceIds.has(player.playerId);
    if (vipEligible) vipCandidateCount += 1;
    else allAudienceCandidatesActive = false;
    if (!(player.everQualified && player.countedLikes >= 50 && (isActive || currentBumpedIds.has(player.playerId))))
      allAudienceCandidatesActive = false;
    if (player.everQualified && player.countedLikes >= 50 && (isActive || currentBumpedIds.has(player.playerId))
      && !oldAudienceIds.has(player.playerId) && !oldVipIds.has(player.playerId) && !currentBumpedIds.has(player.playerId)) {
      pushScoredPlayer(player.everSeated ? satHeap : neverSatHeap, player, score, queueLimit,
        player.everSeated ? 'seated' : 'qualified', playerIndex);
    }
    if (player.everSeated && !seatedBefore.has(player.playerId)) allPreviouslySeatedAreCurrent = false;
    if (oldVipIds.has(player.playerId) || currentBumpedIds.has(player.playerId)) {
      const item = { player, score, sourceIndex: playerIndex };
      if (oldVipIds.has(player.playerId)) incumbentScores.set(player.playerId, item);
      if (currentBumpedIds.has(player.playerId)) bumpedScores.set(player.playerId, item);
    }
  }
  const rankedGlobal = stableRank(globalHeap);
  const globalTop = rankedGlobal.slice(0, 100);
  const fastQueuePath = vipCandidateCount === players.length && allAudienceCandidatesActive && allPreviouslySeatedAreCurrent;
  let vipTop: ScoredCinemaLikePlayer[];
  let neverSat: ScoredCinemaLikePlayer[];
  let sat: ScoredCinemaLikePlayer[];
  if (fastQueuePath) {
    vipTop = rankedGlobal.slice(0, maxVipCandidates);
    neverSat = stableRank(neverSatHeap, (a, b) => betterScoreValues(a.player, a.score, b.player, b.score, 'qualified')
      || (!betterScoreValues(b.player, b.score, a.player, a.score, 'qualified') && betterScoredPlayer(a, b)));
    sat = stableRank(satHeap, betterSeatedCandidate);
  } else {
    const vipHeap: ScoredCinemaLikePlayer[] = [];
    for (let sourceIndex = 0; sourceIndex < players.length; sourceIndex += 1) {
      const player = players[sourceIndex]!;
      const isActive = nowMs - player.lastLikeAtMs <= CINEMA_LIKE_RULES.activeWindowMs;
      const score = cinemaLikeScore(player, nowMs);
      if (player.everQualified && player.countedLikes >= audienceThreshold && isActive
        && !oldTemporaryAudienceIds.has(player.playerId))
        pushScoredPlayer(vipHeap, player, score, maxVipCandidates, 'score', sourceIndex);
    }
    vipTop = stableRank(vipHeap);
    neverSat = stableRank(neverSatHeap, (a, b) => betterScoreValues(a.player, a.score, b.player, b.score, 'qualified')
      || (!betterScoreValues(b.player, b.score, a.player, a.score, 'qualified') && betterScoredPlayer(a, b)));
    sat = stableRank(satHeap, betterSeatedCandidate);
  }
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
}

describe('cinema media state machine', () => {
  it('follows EMPTY → LOADING → READY ⇄ PLAYING ⇄ PAUSED → ENDED', () => {
    expect(emptyMediaState().status).toBe('EMPTY');
    const loading = transitionMedia(emptyMediaState(), { type: 'LOAD', mediaId: 'm-1' });
    expect(loading.status).toBe('LOADING');
    const loaded = transitionMedia(loading, { type: 'READY', durationMs: 10_000 });
    expect(loaded.status).toBe('READY');
    const playing = transitionMedia(loaded, { type: 'PLAY', startsAtServerMs: 1_000 });
    expect(playing.status).toBe('PLAYING');
    expect(mediaPositionAt(playing, 2_500)).toBe(1_500);
    const paused = transitionMedia(playing, { type: 'PAUSE', positionMs: mediaPositionAt(playing, 2_500) });
    expect(paused).toMatchObject({ status: 'PAUSED', paused: true, positionMs: 1_500 });
    expect(transitionMedia(paused, { type: 'PLAY', startsAtServerMs: 2_500 }).status).toBe('PLAYING');
    const ended = transitionMedia(playing, { type: 'ENDED' });
    expect(ended).toMatchObject({ status: 'ENDED', positionMs: 10_000 });
    const replay = transitionMedia(ended, { type: 'PLAY', startsAtServerMs: 12_000 });
    expect(replay).toMatchObject({ status: 'PLAYING', positionMs: 0, startsAtServerMs: 12_000 });
    expect(mediaPositionAt(replay, 12_500)).toBe(500);
  });

  it.each(['EMPTY', 'LOADING', 'READY', 'PLAYING', 'PAUSED', 'ENDED', 'ERROR'] as const)(
    'can enter ERROR from %s', (status) => {
      const source = status === 'EMPTY' ? emptyMediaState()
        : status === 'LOADING' ? transitionMedia(emptyMediaState(), { type: 'LOAD', mediaId: 'm-1' })
          : status === 'READY' ? ready()
            : status === 'PLAYING' ? transitionMedia(ready(), { type: 'PLAY', startsAtServerMs: 0 })
              : status === 'PAUSED' ? transitionMedia(transitionMedia(ready(), { type: 'PLAY', startsAtServerMs: 0 }), { type: 'PAUSE' })
                : status === 'ENDED' ? transitionMedia(ready(), { type: 'ENDED' })
                  : transitionMedia(emptyMediaState(), { type: 'ERROR', message: 'previous' });
      expect(transitionMedia(source, { type: 'ERROR', message: 'bad codec' })).toMatchObject({ status: 'ERROR', error: 'bad codec' });
    },
  );

  it('clamps seeks and ignores invalid transitions', () => {
    const loaded = ready();
    expect(transitionMedia(loaded, { type: 'PAUSE' })).toBe(loaded);
    expect(transitionMedia(loaded, { type: 'SEEK', positionMs: 99_000 }).positionMs).toBe(10_000);
    expect(transitionMedia(loaded, { type: 'SEEK', positionMs: -10 }).positionMs).toBe(0);
  });

  it('accepts only current epoch messages', () => {
    expect(isMediaEpochCurrent(4, 4)).toBe(true);
    expect(isMediaEpochCurrent(3, 4)).toBe(false);
    expect(isMediaEpochCurrent(Number.NaN, 4)).toBe(false);
  });
});

describe('Cinema 50-seat layout and like ranking', () => {
  const player = (playerId: string, score = 10, firstReachedAtMs = 0, options: Partial<CinemaLikePlayer> = {}): CinemaLikePlayer => ({
    playerId, safeDisplayName: playerId, bucketTokens: 0, bucketAtMs: 0, heat: score * score, heatAtMs: 0,
    persist: 0, persistAtMs: 0, countedLikes: 100, firstLikeAtMs: 0, persistMinuteIndex: 0,
    persistMinuteLikes: 100, lastPersistMinuteAwarded: null, firstReachedAtMs, lastLikeAtMs: 0,
    everQualified: true, qualifiedAtMs: firstReachedAtMs, everSeated: false, lastSeatEndAtMs: null, ...options,
  });

  function seededSeats(count: number, nowMs = 0) {
    return Array.from({ length: count }, (_, index) => player(`p${String(index).padStart(3, '0')}`, 20 - index / 100, nowMs - count + index, {
      lastLikeAtMs: nowMs, heatAtMs: nowMs,
    }));
  }

  it('loads the approved geometry and validates exact row counts, unique IDs, and video rectangle', () => {
    expect(validateCinemaLayout(CINEMA_LAYOUT)).toBe(true);
    expect(CINEMA_LAYOUT.seats).toHaveLength(50);
    expect(CINEMA_ROW_COUNTS).toEqual([10, 10, 9, 8, 7, 6]);
    expect(CINEMA_LAYOUT.seats.map((seat) => seat.row).reduce((counts, row) => {
      counts[row - 1] = (counts[row - 1] ?? 0) + 1;
      return counts;
    }, [] as number[])).toEqual([10, 10, 9, 8, 7, 6]);
    expect(CINEMA_LAYOUT.video).toEqual({ x: 28, y: 352, width: 1024, height: 576 });
    expect(CINEMA_SLOT_PRIORITY.A).toHaveLength(50);
    expect(CINEMA_SLOT_PRIORITY.B).toEqual(CINEMA_SLOT_PRIORITY.A);
    expect(CINEMA_SLOT_PRIORITY.C).toEqual(CINEMA_SLOT_PRIORITY.A);
    expect(CINEMA_COMMENT_REGION).toEqual({ left: 29, top: 1407, right: 657, bottom: 1806 });
  });

  it.skipIf(!GOLDEN_LAYOUT_PATH)('matches all approved seat IDs, rows, centers, and footY values from layout-v2.json', () => {
    const golden = JSON.parse(readFileSync(GOLDEN_LAYOUT_PATH!, 'utf8')) as {
      seats: Array<{ seatId: string; row: number; x: number; footY: number }>;
    };
    expect(CINEMA_LAYOUT.seats.map(({ seatId, row, x, footY }) => ({ seatId, row, x, footY })))
      .toEqual(golden.seats.map(({ seatId, row, x, footY }) => ({ seatId, row, x, footY })));
    expect(CINEMA_ROW_GEOMETRY.map(({ count }) => count)).toEqual(CINEMA_ROW_COUNTS);
    expect(CINEMA_ROW_GEOMETRY.map(({ labelHeight }) => labelHeight)).toEqual(CINEMA_NAMEPLATE_HEIGHTS);
    expect(CINEMA_ROW_GEOMETRY.map(({ labelFontSize }) => labelFontSize)).toEqual(CINEMA_NAMEPLATE_FONT_SIZES);
  });

  it('rejects 49 seats and duplicate IDs', () => {
    expect(validateCinemaLayout({ ...CINEMA_LAYOUT, seats: CINEMA_LAYOUT.seats.slice(1) })).toBe(false);
    const duplicate = CINEMA_LAYOUT.seats.map((seat, index) => index === 1 ? { ...seat, seatId: CINEMA_LAYOUT.seats[0]!.seatId } : seat);
    expect(validateCinemaLayout({ ...CINEMA_LAYOUT, seats: duplicate })).toBe(false);
  });

  it('prioritizes labels outside the comment box, then nearer and farther right', () => {
    const seats = CINEMA_SLOT_PRIORITY.A.map((index) => CINEMA_LAYOUT.seats[index]!);
    const overlaps = (seat: (typeof seats)[number]) => seat.labelBox[0] < CINEMA_COMMENT_REGION.right
      && seat.labelBox[2] > CINEMA_COMMENT_REGION.left && seat.labelBox[1] < CINEMA_COMMENT_REGION.bottom
      && seat.labelBox[3] > CINEMA_COMMENT_REGION.top;
    const firstCommentSeat = seats.findIndex(overlaps);
    expect(firstCommentSeat).toBe(46);
    expect(seats.slice(0, firstCommentSeat).every((seat) => !overlaps(seat))).toBe(true);
    expect(seats.slice(firstCommentSeat).every(overlaps)).toBe(true);
    expect(seats.slice(firstCommentSeat).map((seat) => seat.seatId)).toEqual([
      'R6-04', 'R6-03', 'R6-02', 'R6-01',
    ]);
  });

  it('caps the token bucket at 60 and refills 60 after ten seconds', () => {
    const capped = applyCinemaLikeEvent(undefined, { playerId: 'p', safeDisplayName: 'P', likeCount: 500, receivedAtMs: 0 })!;
    expect(capped.countedLikes).toBe(60);
    const refilled = applyCinemaLikeEvent(capped, { playerId: 'p', safeDisplayName: 'P', likeCount: 60, receivedAtMs: 10_000 })!;
    expect(refilled.countedLikes).toBe(120);
  });

  it('computes the 10-minute heat/persistence examples and rate-limits tool likes', () => {
    const simulate = (rate: number, durationMs: number, startMs = 0) => {
      let current: CinemaLikePlayer | undefined;
      const stepMs = rate === 2 ? 500 : 100;
      for (let at = startMs; at < startMs + durationMs; at += stepMs) current = applyCinemaLikeEvent(current, {
        playerId: 'sim', safeDisplayName: 'sim', likeCount: Math.max(1, Math.round(rate * stepMs / 1000)), receivedAtMs: at,
      }) ?? current;
      return current!;
    };
    const fast = simulate(6, 600_000);
    const slow = simulate(2, 600_000);
    const late = simulate(6, 120_000, 480_000);
    const tool = simulate(1000, 600_000);
    expect(cinemaLikeScore(fast, 600_000)).toBeCloseTo(33, 0);
    expect(cinemaLikeScore(slow, 600_000)).toBeCloseTo(23.5, 0);
    expect(cinemaLikeScore(late, 600_000)).toBeCloseTo(23, 0);
    expect(cinemaLikeScore(tool, 600_000)).toBeCloseTo(32.9, 0);
    expect(cinemaLikeScore(fast, 600_000)).toBeGreaterThan(cinemaLikeScore(late, 600_000));
    expect(cinemaLikeScore(slow, 600_000)).toBeGreaterThan(cinemaLikeScore(late, 600_000));
  });

  it('keeps VIP fair when newcomers arrive late or the incumbent stops liking', () => {
    const race = (newRate: number, newcomerAtMs: number, incumbentRate: number, incumbentStopsAtMs: number | null, runForMs: number) => {
      let incumbent: CinemaLikePlayer | undefined;
      let newcomer: CinemaLikePlayer | undefined;
      let seats: CinemaLikeSeat[] = [];
      let state = emptyCinemaLikeSeatState();
      let keepers = Array.from({ length: 14 }, (_, index) => player(`keeper-${index}`, 1_000, index, {
        countedLikes: 1_000, heat: 1_000_000, lastLikeAtMs: 0, heatAtMs: 0,
      }));
      let firstVipAtMs: number | null = null;
      for (let nowMs = 0; nowMs <= runForMs; nowMs += 500) {
        if (incumbentStopsAtMs === null || nowMs < incumbentStopsAtMs) {
          incumbent = applyCinemaLikeEvent(incumbent, {
            playerId: 'incumbent', safeDisplayName: 'incumbent', likeCount: Math.floor(incumbentRate / 2), receivedAtMs: nowMs,
          }) ?? incumbent;
        }
        if (nowMs >= newcomerAtMs) newcomer = applyCinemaLikeEvent(newcomer, {
          playerId: 'newcomer', safeDisplayName: 'newcomer', likeCount: Math.floor(newRate / 2), receivedAtMs: nowMs,
        }) ?? newcomer;
        if (nowMs % CINEMA_LIKE_RULES.tickMs !== 0) continue;
        keepers = keepers.map((keeper) => ({ ...keeper, lastLikeAtMs: nowMs, heatAtMs: nowMs }));
        const players = [...keepers, ...(incumbent ? [incumbent] : []), ...(newcomer ? [newcomer] : [])];
        const result = updateCinemaLikeSeats(players, seats, nowMs, 'A', state);
        seats = result.seats;
        state = result.state;
        incumbent = result.players.find((item) => item.playerId === 'incumbent');
        newcomer = result.players.find((item) => item.playerId === 'newcomer');
        keepers = keepers.map((keeper) => result.players.find((item) => item.playerId === keeper.playerId) ?? keeper);
        if (seats.some((seat) => seat.playerId === 'newcomer' && [4, 5].includes(CINEMA_LAYOUT.seats[seat.seatIndex]!.row))) {
          firstVipAtMs ??= nowMs;
          break;
        }
      }
      return firstVipAtMs;
    };

    const atFiveMinutes = race(6, 300_000, 2, null, 900_000);
    expect(atFiveMinutes).not.toBeNull();
    expect(atFiveMinutes! - 300_000).toBeGreaterThanOrEqual(120_000);
    expect(atFiveMinutes! - 300_000).toBeLessThanOrEqual(210_000);

    const atTenMinutes = race(6, 600_000, 2, null, 1_200_000);
    // C-0539 chooses the longest-serving VIP after ten minutes; these incumbents
    // score far above the newcomer, so the parity challenge must not replace them.
    expect(atTenMinutes).toBeNull();

    expect(race(6, 300_000, 6, null, 3_600_000)).toBeNull();

    const stopped = race(2, 600_000, 2, 600_000, 900_000);
    // A quiet incumbent becomes replaceable after the 120-second idle interval.
    expect(stopped).toBe(720_000);
  });

  it('uses score and first threshold time to sort equal-score candidates', () => {
    const scored = topCinemaLikePlayers([player('later', 10, 200), player('first', 10, 100)], 2, 0);
    expect(scored.map(({ player: item }) => item.playerId)).toEqual(['first', 'later']);
  });

  it('fills idle audience seats with recent one-like viewers without qualifying them', () => {
    const oneLike = player('one-like', 10, 0, {
      countedLikes: 1, everQualified: false, qualifiedAtMs: null, lastLikeAtMs: 0,
    });
    const first = updateCinemaLikeSeats([oneLike], [], 0, 'A');
    expect(first.seats).toHaveLength(1);
    expect(CINEMA_LAYOUT.seats[first.seats[0]!.seatIndex]!.row).not.toBe(4);
    expect(CINEMA_LAYOUT.seats[first.seats[0]!.seatIndex]!.row).not.toBe(5);
    expect(first.players[0]).toMatchObject({ everQualified: false, everSeated: false });

    const fiveLikes = Array.from({ length: 50 }, (_, index) => player(`p${index}`, 10 - index / 100, index, {
      countedLikes: 5, everQualified: false, qualifiedAtMs: null, lastLikeAtMs: 0,
    }));
    const result = updateCinemaLikeSeats(fiveLikes, [], 0, 'A');
    expect(result.seats).toHaveLength(35);
    expect(result.seats.every((seat) => ![4, 5].includes(CINEMA_LAYOUT.seats[seat.seatIndex]!.row))).toBe(true);
    expect(result.state).toMatchObject({ audienceThreshold: 50, pendingAudienceThreshold: null });
    expect(result.players.every((item) => item.everSeated === false)).toBe(true);
    const stillIdle = updateCinemaLikeSeats(result.players, result.seats, 5_000, 'A', result.state);
    expect(stillIdle.state.audienceThreshold).toBe(50);
  });

  it('fills audience vacancies only after the qualified queue, even when the waitlist exceeds the VIP row count', () => {
    const qualified = Array.from({ length: 20 }, (_, index) => player(`qualified-${index}`, 100 - index, index));
    const recentLikers = Array.from({ length: 50 }, (_, index) => player(`recent-${index}`, 10 - index / 100, index, {
      countedLikes: 5, everQualified: false, qualifiedAtMs: null,
    }));

    const result = updateCinemaLikeSeats([...qualified, ...recentLikers], [], 0, 'A');
    const vip = result.seats.filter((seat) => [4, 5].includes(CINEMA_LAYOUT.seats[seat.seatIndex]!.row));
    const audience = result.seats.filter((seat) => ![4, 5].includes(CINEMA_LAYOUT.seats[seat.seatIndex]!.row));

    expect(vip).toHaveLength(15);
    expect(audience).toHaveLength(35);
    expect(vip.every((seat) => seat.playerId.startsWith('qualified-'))).toBe(true);
    expect(audience.filter((seat) => seat.playerId.startsWith('qualified-'))).toHaveLength(5);
    expect(audience.filter((seat) => seat.playerId.startsWith('recent-'))).toHaveLength(30);
    expect(result.state.audienceThreshold).toBe(50);
  });

  it('promotes a temporary audience occupant in place and preserves their never-sat priority', () => {
    const temporary = player('temporary', 10, 0, { countedLikes: 49, everQualified: false, qualifiedAtMs: null });
    const first = updateCinemaLikeSeats([temporary], [], 0, 'A');
    const assignedSeat = first.seats[0]!;
    expect(first.players[0]?.everSeated).toBe(false);

    const qualified = { ...first.players[0]!, countedLikes: 50, lastLikeAtMs: 5_000 };
    const promoted = updateCinemaLikeSeats([qualified], first.seats, 5_000, 'A', first.state);
    expect(promoted.seats).toContainEqual(assignedSeat);
    expect(promoted.players[0]).toMatchObject({ everQualified: true, everSeated: true });
  });

  it('replaces a temporary audience occupant after 60 seconds when a qualified viewer is waiting', () => {
    const vipSeatIndices = CINEMA_SLOT_PRIORITY.A.filter((seatIndex) => [4, 5].includes(CINEMA_LAYOUT.seats[seatIndex]!.row));
    const audienceSeatIndices = CINEMA_SLOT_PRIORITY.A.filter((seatIndex) => ![4, 5].includes(CINEMA_LAYOUT.seats[seatIndex]!.row));
    const incumbents = vipSeatIndices.map((seatIndex, index) => player(`vip-${index}`, 100, index, {
      lastLikeAtMs: 60_000, heatAtMs: 60_000,
    }));
    const temporary = audienceSeatIndices.map((_, index) => player(`temporary-${index}`, 1, index, {
      countedLikes: 1, everQualified: false, qualifiedAtMs: null,
    }));
    const current = [
      ...vipSeatIndices.map((seatIndex, index) => ({ seatIndex, playerId: `vip-${index}`, assignedAtMs: 0, vipSinceMs: 0 })),
      ...audienceSeatIndices.map((seatIndex, index) => ({ seatIndex, playerId: `temporary-${index}`, assignedAtMs: 0 })),
    ];
    const qualified = player('qualified', 1, 60_000, { lastLikeAtMs: 60_000 });
    const replaced = updateCinemaLikeSeats([...incumbents, ...temporary, qualified], current, 60_000, 'A');
    expect(replaced.seats.some((seat) => seat.playerId === 'qualified')).toBe(true);
    expect(replaced.seats.some((seat) => seat.playerId === 'temporary-0')).toBe(false);
    expect(replaced.players.find((item) => item.playerId === 'temporary-0')?.everSeated).toBe(false);
    expect(replaced.players.find((item) => item.playerId === 'qualified')?.everSeated).toBe(true);
  });

  it('keeps a silent audience member seated when nobody is waiting', () => {
    const vipSeatIndices = CINEMA_SLOT_PRIORITY.A.filter((seatIndex) => [4, 5].includes(CINEMA_LAYOUT.seats[seatIndex]!.row));
    const audienceSeatIndices = CINEMA_SLOT_PRIORITY.A.filter((seatIndex) => ![4, 5].includes(CINEMA_LAYOUT.seats[seatIndex]!.row));
    const players = [...vipSeatIndices, ...audienceSeatIndices].map((seatIndex, index) => player(`seated-${index}`, 1, index, {
      lastLikeAtMs: 0,
      heatAtMs: 0,
    }));
    const seats = [...vipSeatIndices, ...audienceSeatIndices].map((seatIndex, index) => ({
      seatIndex, playerId: `seated-${index}`, assignedAtMs: 0,
      ...([4, 5].includes(CINEMA_LAYOUT.seats[seatIndex]!.row) ? { vipSinceMs: 0 } : {}),
    }));

    const result = updateCinemaLikeSeats(players, seats, CINEMA_LIKE_RULES.idleSeatMs, 'A');

    expect(result.seats.map((seat) => `${seat.seatIndex}:${seat.playerId}`).sort())
      .toEqual(seats.map((seat) => `${seat.seatIndex}:${seat.playerId}`).sort());
    expect(result.state.vipBumpedPlayerIds).toEqual([]);
  });

  it('drops an idle person from the VIP-bumped audience queue', () => {
    const bumped = player('idle-bumped', 1, 0, { lastLikeAtMs: 0 });

    const result = updateCinemaLikeSeats([bumped], [], CINEMA_LIKE_RULES.idleSeatMs, 'A', {
      ...emptyCinemaLikeSeatState(), vipBumpedPlayerIds: [bumped.playerId],
    });

    expect(result.state.vipBumpedPlayerIds).not.toContain(bumped.playerId);
    expect(result.seats.some((seat) => seat.playerId === bumped.playerId)).toBe(false);
  });

  it('replaces the oldest silent audience seats first while preserving the audience pace', () => {
    const vipSeatIndices = CINEMA_SLOT_PRIORITY.A.filter((seatIndex) => [4, 5].includes(CINEMA_LAYOUT.seats[seatIndex]!.row));
    const audienceSeatIndices = CINEMA_SLOT_PRIORITY.A.filter((seatIndex) => ![4, 5].includes(CINEMA_LAYOUT.seats[seatIndex]!.row));
    const nowMs = 120_000;
    const seated = [...vipSeatIndices, ...audienceSeatIndices].map((seatIndex, index) => player(`seated-${index}`, 1, index, {
      countedLikes: 100,
      lastLikeAtMs: seatIndex === audienceSeatIndices[0] ? 0 : seatIndex === audienceSeatIndices[1] ? 10 : nowMs,
      heatAtMs: nowMs,
    }));
    const seats = [...vipSeatIndices, ...audienceSeatIndices].map((seatIndex, index) => ({
      seatIndex, playerId: `seated-${index}`, assignedAtMs: 0,
      ...([4, 5].includes(CINEMA_LAYOUT.seats[seatIndex]!.row) ? { vipSinceMs: 0 } : {}),
    }));
    const waiting = [50, 60].map((likes, index) => player(`waiting-${index}`, 1, index, {
      countedLikes: likes, everQualified: true, lastLikeAtMs: nowMs, heatAtMs: nowMs,
    }));

    const result = updateCinemaLikeSeats([...seated, ...waiting], seats, nowMs, 'A', {
      ...emptyCinemaLikeSeatState(), audienceThreshold: 70,
    });

    const seatedIds = new Set(result.seats.map((seat) => seat.playerId));
    expect(seatedIds.has('seated-15')).toBe(false);
    expect(seatedIds.has('seated-16')).toBe(false);
    expect(seatedIds.has('waiting-0')).toBe(true);
    expect(seatedIds.has('waiting-1')).toBe(true);
    expect(result.state.audienceChangeTimesMs).toHaveLength(2);
  });

  it('lets an active temporary viewer replace a silent unqualified audience occupant after their turn', () => {
    const vipSeatIndices = CINEMA_SLOT_PRIORITY.A.filter((seatIndex) => [4, 5].includes(CINEMA_LAYOUT.seats[seatIndex]!.row));
    const audienceSeatIndices = CINEMA_SLOT_PRIORITY.A.filter((seatIndex) => ![4, 5].includes(CINEMA_LAYOUT.seats[seatIndex]!.row));
    const nowMs = 120_000;
    const vip = vipSeatIndices.map((seatIndex, index) => player(`vip-${index}`, 1, index, { lastLikeAtMs: nowMs, heatAtMs: nowMs }));
    const temporary = audienceSeatIndices.map((seatIndex, index) => player(`temporary-${index}`, 1, index, {
      countedLikes: 1, everQualified: false, qualifiedAtMs: null,
      lastLikeAtMs: seatIndex === audienceSeatIndices[0] ? 0 : nowMs, heatAtMs: nowMs,
    }));
    const seats = [
      ...vipSeatIndices.map((seatIndex, index) => ({ seatIndex, playerId: `vip-${index}`, assignedAtMs: 0, vipSinceMs: 0 })),
      ...audienceSeatIndices.map((seatIndex, index) => ({ seatIndex, playerId: `temporary-${index}`, assignedAtMs: 0 })),
    ];
    const activeTemporary = player('active-temporary', 5, 120_000, {
      countedLikes: 5, everQualified: false, qualifiedAtMs: null, lastLikeAtMs: nowMs, heatAtMs: nowMs,
    });

    const result = updateCinemaLikeSeats([...vip, ...temporary, activeTemporary], seats, nowMs, 'A');

    expect(result.seats.some((seat) => seat.playerId === 'active-temporary')).toBe(true);
    expect(result.seats.some((seat) => seat.playerId === 'temporary-0')).toBe(false);
    expect(result.state.audienceChangeTimesMs).toHaveLength(1);
  });

  it('does not let a temporary viewer replace a silent qualified audience member', () => {
    const vipSeatIndices = CINEMA_SLOT_PRIORITY.A.filter((seatIndex) => [4, 5].includes(CINEMA_LAYOUT.seats[seatIndex]!.row));
    const audienceSeatIndices = CINEMA_SLOT_PRIORITY.A.filter((seatIndex) => ![4, 5].includes(CINEMA_LAYOUT.seats[seatIndex]!.row));
    const nowMs = 120_000;
    const vip = vipSeatIndices.map((seatIndex, index) => player(`vip-${index}`, 1, index, { lastLikeAtMs: nowMs, heatAtMs: nowMs }));
    const audience = audienceSeatIndices.map((seatIndex, index) => player(`audience-${index}`, 1, index, {
      lastLikeAtMs: index === 0 ? 0 : nowMs, heatAtMs: nowMs,
    }));
    const seats = [
      ...vipSeatIndices.map((seatIndex, index) => ({ seatIndex, playerId: `vip-${index}`, assignedAtMs: 0, vipSinceMs: 0 })),
      ...audienceSeatIndices.map((seatIndex, index) => ({ seatIndex, playerId: `audience-${index}`, assignedAtMs: 0 })),
    ];
    const temporary = player('new-temporary', 20, nowMs, {
      countedLikes: 5, everQualified: false, qualifiedAtMs: null, lastLikeAtMs: nowMs, heatAtMs: nowMs,
    });

    const result = updateCinemaLikeSeats([...vip, ...audience, temporary], seats, nowMs, 'A');

    expect(result.seats.some((seat) => seat.playerId === 'audience-0')).toBe(true);
    expect(result.seats.some((seat) => seat.playerId === 'new-temporary')).toBe(false);
  });

  it('lowers the threshold after 30 seconds and admits the live-like queue on the existing pace', () => {
    const vipSeatIndices = CINEMA_SLOT_PRIORITY.A.filter((seatIndex) => [4, 5].includes(CINEMA_LAYOUT.seats[seatIndex]!.row));
    const audienceSeatIndices = CINEMA_SLOT_PRIORITY.A.filter((seatIndex) => ![4, 5].includes(CINEMA_LAYOUT.seats[seatIndex]!.row));
    const currentSeatIndices = [...vipSeatIndices, ...audienceSeatIndices];
    const seated = currentSeatIndices.map((seatIndex, index) => player(`live-seated-${index}`, 1, index, {
      countedLikes: 100,
      lastLikeAtMs: index < 11 ? 300_000 : 0,
      heatAtMs: 300_000,
    }));
    const seats = currentSeatIndices.map((seatIndex, index) => ({
      seatIndex, playerId: `live-seated-${index}`, assignedAtMs: 0,
      ...([4, 5].includes(CINEMA_LAYOUT.seats[seatIndex]!.row) ? { vipSinceMs: 0 } : {}),
    }));
    const waiting = [50, 52, 55, 58, 61, 64].map((likes, index) => player(`live-waiting-${index}`, 1, index, {
      countedLikes: likes, everQualified: false, qualifiedAtMs: null, lastLikeAtMs: 300_000, heatAtMs: 300_000,
    }));
    const initialState = { ...emptyCinemaLikeSeatState(), audienceThreshold: 70 };
    const pending = updateCinemaLikeSeats([...seated, ...waiting], seats, 300_000, 'A', initialState);
    expect(pending.state).toMatchObject({ audienceThreshold: 70, pendingAudienceThreshold: 50, pendingThresholdSinceMs: 300_000 });

    let admitted = updateCinemaLikeSeats(pending.players, pending.seats, 330_000, 'A', pending.state);
    expect(admitted.state.vipChangeTimesMs).toHaveLength(1);
    expect(admitted.state.audienceChangeTimesMs).toHaveLength(5);
    for (const item of waiting) expect(admitted.seats.some((seat) => seat.playerId === item.playerId)).toBe(true);
    admitted = updateCinemaLikeSeats(admitted.players, admitted.seats, 335_000, 'A', admitted.state);
    admitted = updateCinemaLikeSeats(admitted.players, admitted.seats, 340_000, 'A', admitted.state);

    expect(admitted.state.audienceThreshold).toBe(50);
    expect(admitted.state.vipChangeTimesMs).toHaveLength(3);
    expect(admitted.state.audienceChangeTimesMs).toHaveLength(0);
    for (const item of waiting) expect(admitted.seats.some((seat) => seat.playerId === item.playerId)).toBe(true);
    expect(admitted.seats).toHaveLength(48);
  });

  it('debounces automatic audience thresholds and keeps people already in queue', () => {
    expect(CINEMA_LIKE_RULES.seatedThresholds).toEqual([[0, 50], [25, 70], [50, 100]]);
    expect(CINEMA_LIKE_RULES.audienceThresholds).toEqual([[300, 200], [600, 500], [1200, 1000]]);
    const players = seededSeats(350);
    const first = updateCinemaLikeSeats(players, [], 0, 'A');
    expect(first.state).toMatchObject({ audienceThreshold: 50, pendingAudienceThreshold: 200, pendingThresholdSinceMs: 0 });
    const early = updateCinemaLikeSeats(first.players, first.seats, 20_000, 'A', first.state);
    expect(early.state.audienceThreshold).toBe(50);
    const changed = updateCinemaLikeSeats(early.players, early.seats, 30_000, 'A', early.state);
    expect(changed.state.audienceThreshold).toBe(200);
    expect(changed.seats.filter((seat) => ![4, 5].includes(CINEMA_LAYOUT.seats[seat.seatIndex]!.row)).length).toBe(35);
  });

  it('keeps VIP rows seated when the entry threshold rises above their like count', () => {
    const players = seededSeats(50).map((item) => ({ ...item, countedLikes: 60 }));
    const vipIds = (seats: CinemaLikeSeat[]) => seats
      .filter((seat) => [4, 5].includes(CINEMA_LAYOUT.seats[seat.seatIndex]!.row)).map((seat) => seat.playerId).sort();
    let view = updateCinemaLikeSeats(players, [], 0, 'A');
    view = updateCinemaLikeSeats(view.players, view.seats, 5_000, 'A', view.state);
    const before = vipIds(view.seats);
    expect(before).toHaveLength(15);
    const raised = updateCinemaLikeSeats(view.players, view.seats, 10_000, 'A', { ...view.state, audienceThreshold: 100 });
    expect(raised.state.audienceThreshold).toBe(100);
    expect(vipIds(raised.seats)).toEqual(before);
  });

  it.each([[24, 50], [25, 70], [49, 70], [50, 100]])('uses the tier for %i seated viewers', (count, expected) => {
    const first = updateCinemaLikeSeats(seededSeats(count), [], 0, 'A');
    const pending = updateCinemaLikeSeats(first.players, first.seats, 5_000, 'A', first.state);
    const later = updateCinemaLikeSeats(pending.players, pending.seats, 35_000, 'A', pending.state);
    expect(later.state.audienceThreshold).toBe(expected);
  });

  it('keeps a never-sat viewer out during inactivity and admits them again on a new like', () => {
    const waiting = Array.from({ length: 52 }, (_, index) => player(`p${index}`, 20 - index / 100, index, { everSeated: index < 50 }));
    const initial = updateCinemaLikeSeats(waiting, [], 0, 'A');
    const target = initial.players.find((item) => item.playerId === 'p50')!;
    const quiet = initial.players.map((item) => item.playerId === 'p50' ? { ...item, lastLikeAtMs: 0 } : { ...item, lastLikeAtMs: 61_000 });
    const absent = updateCinemaLikeSeats(quiet, initial.seats, 61_000, 'A', initial.state);
    expect(absent.seats.some((seat) => seat.playerId === target.playerId)).toBe(false);
    const returned = absent.players.map((item) => item.playerId === 'p50' ? { ...item, lastLikeAtMs: 62_000 } : item);
    const rejoined = updateCinemaLikeSeats(returned, absent.seats, 62_000, 'A', absent.state);
    expect(rejoined.seats.some((seat) => seat.playerId === target.playerId)).toBe(true);
    expect(rejoined.players.find((item) => item.playerId === target.playerId)?.everSeated).toBe(true);
  });

  it('requires a qualified threshold for VIP while allowing immediate vacant VIP fill', () => {
    const below = player('below', 99, 0, { countedLikes: 49, everQualified: false, qualifiedAtMs: null });
    const qualified = player('qualified', 10, 1);
    const result = updateCinemaLikeSeats([below, qualified], [], 0, 'A');
    expect(result.seats.filter((seat) => [4, 5].includes(CINEMA_LAYOUT.seats[seat.seatIndex]!.row)).map((seat) => seat.playerId)).toEqual(['qualified']);
  });

  it('queues never-seated viewers by score, then qualification time, before viewers who already sat', () => {
    const vip = Array.from({ length: 15 }, (_, index) => player(`vip-${index}`, 200 - index, index));
    const alreadySat = player('already-sat', 20, 1, { everSeated: true, lastSeatEndAtMs: -10_000 });
    const higherScoreLater = player('higher-score-later', 10, 2, { qualifiedAtMs: 2_000 });
    const sameScoreEarlier = player('same-score-earlier', 10, 3, { qualifiedAtMs: 1_500 });
    const lowerScoreEarlier = player('lower-score-earlier', 1, 4, { qualifiedAtMs: 1_000 });
    const result = updateCinemaLikeSeats([...vip, alreadySat, higherScoreLater, sameScoreEarlier, lowerScoreEarlier], [], 0, 'A');
    const audienceIds = result.seats
      .filter((seat) => ![4, 5].includes(CINEMA_LAYOUT.seats[seat.seatIndex]!.row))
      .map((seat) => seat.playerId);
    expect(audienceIds.slice(0, 4)).toEqual(['same-score-earlier', 'higher-score-later', 'lower-score-earlier', 'already-sat']);
  });

  it('holds VIP incumbents until 60 seconds and then accepts a challenger only at both thresholds', () => {
    const original = Array.from({ length: 15 }, (_, index) => player(`p${String(index).padStart(2, '0')}`, 10, index, { lastLikeAtMs: 0 }));
    original.push(player('z-new', 10, 15, { lastLikeAtMs: 0 }));
    const first = updateCinemaLikeSeats(original, [], 0, 'A');
    const candidate = original.map((item) => item.playerId === 'z-new' ? { ...item, heat: 144 } : item);
    const at40 = candidate.map((item) => ({ ...item, heatAtMs: 40_000, lastLikeAtMs: 40_000 }));
    const early = updateCinemaLikeSeats(at40, first.seats, 40_000, 'A', first.state);
    expect(early.seats.some((seat) => seat.playerId === 'z-new' && [4, 5].includes(CINEMA_LAYOUT.seats[seat.seatIndex]!.row))).toBe(false);
    const at60 = candidate.map((item) => ({ ...item, heatAtMs: 60_000, lastLikeAtMs: 60_000 }));
    const atHold = updateCinemaLikeSeats(at60, early.seats, 60_000, 'A', early.state);
    expect(atHold.seats.some((seat) => seat.playerId === 'z-new' && [4, 5].includes(CINEMA_LAYOUT.seats[seat.seatIndex]!.row))).toBe(true);
  });

  it('replaces a silent VIP without the challenge or hold and does not bump them into the audience queue', () => {
    const players = Array.from({ length: 16 }, (_, index) => player(`vip-${index}`, index === 15 ? 1 : 10, index, {
      countedLikes: 100, lastLikeAtMs: 0,
    }));
    const first = updateCinemaLikeSeats(players, [], 0, 'A');
    expect(first.seats.filter((seat) => [4, 5].includes(CINEMA_LAYOUT.seats[seat.seatIndex]!.row)).some((seat) => seat.playerId === 'vip-15')).toBe(false);
    const nowMs = CINEMA_LIKE_RULES.idleSeatMs;
    const active = first.players.map((item) => item.playerId === 'vip-0'
      ? { ...item, lastLikeAtMs: 0, heat: 1, heatAtMs: nowMs }
      : { ...item, lastLikeAtMs: nowMs, heatAtMs: nowMs });
    const seats = first.seats.map((seat) => seat.playerId === 'vip-0' ? { ...seat, vipSinceMs: nowMs - 10_000 } : seat);

    const result = updateCinemaLikeSeats(active, seats, nowMs, 'A', first.state);

    expect(result.seats.some((seat) => seat.playerId === 'vip-0' && [4, 5].includes(CINEMA_LAYOUT.seats[seat.seatIndex]!.row))).toBe(false);
    expect(result.seats.some((seat) => seat.playerId === 'vip-15' && [4, 5].includes(CINEMA_LAYOUT.seats[seat.seatIndex]!.row))).toBe(true);
    expect(result.state.vipBumpedPlayerIds).not.toContain('vip-0');
    expect(result.state.vipChangeTimesMs).toEqual([nowMs]);
  });

  it('applies VIP three swaps per rolling twenty seconds while filling vacancies for free', () => {
    let players = [...Array.from({ length: 15 }, (_, index) => player(`p${String(index).padStart(2, '0')}`, 10, index)), ...Array.from({ length: 4 }, (_, index) => player(`z${index}`, 10, 20 + index))];
    let result = updateCinemaLikeSeats(players, [], 0, 'A');
    let lastSeat = result.seats;
    let state = result.state;
    for (let tick = 1; tick <= 3; tick += 1) {
      const now = 60_000 + tick * 5_000;
      players = players.map((item) => item.playerId.startsWith('z') ? { ...item, heat: 400 + tick * 100, heatAtMs: now, lastLikeAtMs: now } : { ...item, heatAtMs: now, lastLikeAtMs: now });
      result = updateCinemaLikeSeats(players, lastSeat, now, 'A', state);
      lastSeat = result.seats;
      state = result.state;
    }
    expect(state.vipChangeTimesMs).toHaveLength(3);
    const fourthTime = 80_000;
    players = players.map((item) => item.playerId === 'z3' ? { ...item, heat: 10_000, heatAtMs: fourthTime, lastLikeAtMs: fourthTime } : { ...item, heatAtMs: fourthTime, lastLikeAtMs: fourthTime });
    const blocked = updateCinemaLikeSeats(players, lastSeat, fourthTime, 'A', state);
    expect(blocked.state.vipChangeTimesMs).toHaveLength(3);
    expect(blocked.seats.filter((seat) => [4, 5].includes(CINEMA_LAYOUT.seats[seat.seatIndex]!.row))).toHaveLength(15);
  });

  it('gives a VIP-bumped player first place in the audience queue and fills the freed seat in one tick', () => {
    const incumbents = Array.from({ length: 16 }, (_, index) => player(`p${String(index).padStart(2, '0')}`, 10, index));
    const first = updateCinemaLikeSeats(incumbents, [], 0, 'A');
    const challenger = incumbents.map((item) => item.playerId === 'p15' ? { ...item, heat: 144, heatAtMs: 60_000, lastLikeAtMs: 60_000 } : { ...item, heatAtMs: 60_000, lastLikeAtMs: 60_000 });
    const next = updateCinemaLikeSeats(challenger, first.seats, 60_000, 'A', first.state);
    const vipIds = new Set(next.seats.filter((seat) => [4, 5].includes(CINEMA_LAYOUT.seats[seat.seatIndex]!.row)).map((seat) => seat.playerId));
    const oldWeakest = [...first.seats].find((seat) => [4, 5].includes(CINEMA_LAYOUT.seats[seat.seatIndex]!.row) && !vipIds.has(seat.playerId));
    expect(oldWeakest).toBeDefined();
    expect(next.seats.some((seat) => seat.playerId === oldWeakest?.playerId && ![4, 5].includes(CINEMA_LAYOUT.seats[seat.seatIndex]!.row))).toBe(true);
  });

  it('limits audience changes to five per rolling ten seconds and sorts waiting candidates by score', () => {
    const players = seededSeats(80);
    const first = updateCinemaLikeSeats(players, [], 0, 'A');
    const active = first.players.map((item) => ({ ...item, lastLikeAtMs: 70_000, heatAtMs: 70_000 }));
    const rotated = updateCinemaLikeSeats(active, first.seats, 70_000, 'A', first.state);
    expect(rotated.state.audienceChangeTimesMs).toHaveLength(5);
    const next = updateCinemaLikeSeats(active.map((item) => item.playerId === 'p79' ? { ...item, heat: 10_000 } : item), rotated.seats, 75_000, 'A', rotated.state);
    expect(next.state.audienceChangeTimesMs).toHaveLength(5);
  });

  it('moves an audience viewer promoted to VIP and fills that audience vacancy immediately', () => {
    const players = Array.from({ length: 51 }, (_, index) => player(`p${String(index).padStart(2, '0')}`, index === 50 ? 8 : 10, index));
    const first = updateCinemaLikeSeats(players, [], 0, 'A');
    const promoted = players.map((item) => item.playerId === 'p50' ? { ...item, heat: 40_000, heatAtMs: 60_000, lastLikeAtMs: 60_000 } : { ...item, heatAtMs: 60_000, lastLikeAtMs: 60_000 });
    const next = updateCinemaLikeSeats(promoted, first.seats, 60_000, 'A', first.state);
    const vipIds = new Set(next.seats.filter((seat) => [4, 5].includes(CINEMA_LAYOUT.seats[seat.seatIndex]!.row)).map((seat) => seat.playerId));
    expect(vipIds.has('p50')).toBe(true);
    expect(next.seats.filter((seat) => ![4, 5].includes(CINEMA_LAYOUT.seats[seat.seatIndex]!.row))).toHaveLength(35);
  });

  it('does not admit sub-threshold users and expires waiting users after 61 seconds', () => {
    const players = seededSeats(70);
    const initial = updateCinemaLikeSeats(players, [], 0, 'A');
    const low = player('low', 20, 1, { countedLikes: 49, everQualified: false, qualifiedAtMs: null });
    const aged = initial.players.map((item) => ({ ...item, lastLikeAtMs: 0 }));
    const next = updateCinemaLikeSeats([...aged, low], initial.seats, 61_000, 'A', initial.state);
    expect(next.seats.some((seat) => seat.playerId === 'low')).toBe(false);
    expect(next.seats.some((seat) => aged.some((item) => item.playerId === seat.playerId && item.everSeated === false))).toBe(false);
  });

  it('replaces the longest-serving VIP first after ten minutes when a challenger ties its score', () => {
    const players = Array.from({ length: 16 }, (_, index) => player(`p${String(index).padStart(2, '0')}`, 10, index));
    const first = updateCinemaLikeSeats(players, [], 0, 'A');
    const now = CINEMA_LIKE_RULES.vipLongTenureMs + 5_000;
    const atTenMinutes = players.map((item) => ({ ...item, heatAtMs: now, lastLikeAtMs: now }));
    const tenureMsById = new Map([['p00', 12 * 60_000], ['p01', 15 * 60_000], ['p02', 20 * 60_000]]);
    const seats = first.seats.map((seat) => {
      const tenureMs = tenureMsById.get(seat.playerId) ?? 2 * 60_000;
      return { ...seat, vipSinceMs: now - tenureMs };
    });
    const rotation = updateCinemaLikeSeats(atTenMinutes, seats, now, 'A', first.state);
    expect(rotation.state.vipChangeTimesMs).toHaveLength(1);
    expect(rotation.seats.filter((seat) => [4, 5].includes(CINEMA_LAYOUT.seats[seat.seatIndex]!.row))).toHaveLength(15);
    const bumpedSeat = rotation.seats.find((seat) => seat.playerId === 'p02');
    expect(bumpedSeat).toBeDefined();
    expect([4, 5]).not.toContain(CINEMA_LAYOUT.seats[bumpedSeat!.seatIndex]!.row);
    expect(rotation.seats.some((seat) => seat.playerId === 'p15'
      && [4, 5].includes(CINEMA_LAYOUT.seats[seat.seatIndex]!.row))).toBe(true);
  });

  it('uses tier-independent seat priorities for A/B/C and never duplicates a player', () => {
    const result = updateCinemaLikeSeats(seededSeats(51), [], 0, 'A');
    expect(result.seats).toHaveLength(50);
    expect(new Set(result.seats.map((seat) => seat.playerId)).size).toBe(result.seats.length);
    expect(new Set(result.seats.map((seat) => seat.seatIndex)).size).toBe(result.seats.length);
    expect(updateCinemaLikeSeats(result.players, result.seats, 5_000, 'B', result.state).seats.length).toBe(50);
  });

  it('matches the seat reference for 2,400 deterministic random ticks with temporary seating', () => {
    let seed = 0x0553;
    const random = () => {
      seed = (Math.imul(seed, 1_103_515_245) + 12_345) & 0x7fffffff;
      return seed / 0x80000000;
    };
    let comparedTicks = 0;
    let sawVipSwap = false;
    let sawReturningViewer = false;
    let sawThresholdChange = false;
    let sawRemoval = false;
    let sawTie = false;

    for (let scenario = 0; scenario < 40; scenario += 1) {
      const size = [5, 40, 60, 120, 400, 1_500][scenario % 6]!;
      const playersById = new Map<string, CinemaLikePlayer>();
      if (scenario === 0 || scenario === 2 || scenario === 3) {
        for (let index = 0; index < 70; index += 1) {
          const id = 'shared-' + scenario + '-' + index;
          playersById.set(id, player(id, 10, 0, { lastLikeAtMs: 0, heatAtMs: 0 }));
        }
      }
      if (scenario === 1) {
        for (let index = 0; index < 1_250; index += 1) {
          const id = 'threshold-' + index;
          playersById.set(id, player(id, 10, 0, { lastLikeAtMs: 0, heatAtMs: 0 }));
        }
      }
      if (scenario === 0) {
        const tiedScores = [...playersById.values()].map((item) => CinemaLikeReference.cinemaLikeScore(item, 0));
        sawTie ||= new Set(tiedScores).size < tiedScores.length;
      }

      let seats: CinemaLikeSeat[] = [];
      let state = emptyCinemaLikeSeatState();
      let removedId: string | null = null;
      let removedPlayer: CinemaLikePlayer | null = null;
      for (let tick = 0; tick < 60; tick += 1) {
        const nowMs = tick * CINEMA_LIKE_RULES.tickMs;
        if (scenario === 2 && tick === 14) {
          playersById.set('forced-vip-challenger', player('forced-vip-challenger', 10, nowMs, {
            heat: 1_000_000, heatAtMs: nowMs, countedLikes: 2_000, lastLikeAtMs: nowMs,
          }));
        }
        if (scenario === 3 && tick === 10) {
          removedId = seats[0]?.playerId ?? null;
          removedPlayer = removedId ? playersById.get(removedId) ?? null : null;
          if (removedId) {
            playersById.delete(removedId);
            sawRemoval = true;
          }
        }
        if (scenario === 3 && tick === 14 && removedId && removedPlayer) {
          playersById.set(removedId, {
            ...removedPlayer, lastLikeAtMs: nowMs, heatAtMs: nowMs, heat: removedPlayer.heat + 10,
          });
          sawReturningViewer = true;
        }
        for (let event = 0; event < size; event += 1) {
          if (random() >= 0.45) continue;
          const id = 'viewer-' + Math.floor(random() * size);
          const updated = applyCinemaLikeEvent(playersById.get(id), {
            playerId: id, safeDisplayName: id, likeCount: Math.floor(random() * 70) + 1,
            receivedAtMs: nowMs + Math.floor(random() * 4_000),
          });
          if (updated) playersById.set(id, updated);
        }
        if (scenario >= 4 && random() < 0.08) {
          const candidates = [...playersById.keys()];
          for (let remove = 0; remove < Math.min(3, candidates.length); remove += 1) {
            playersById.delete(candidates[Math.floor(random() * candidates.length)]!);
          }
        }

        const sourcePlayers = [...playersById.values()];
        const sourceSeats = structuredClone(seats);
        const actual = updateCinemaLikeSeats(sourcePlayers, sourceSeats, nowMs, ['A', 'B', 'C'][scenario % 3] as CinemaCrowdVariant,
          structuredClone(state), DEFAULT_CINEMA_SEAT_PACE);
        const expected = CinemaLikeReference.updateCinemaLikeSeats(sourcePlayers, sourceSeats, nowMs,
          ['A', 'B', 'C'][scenario % 3] as CinemaCrowdVariant, structuredClone(state), DEFAULT_CINEMA_SEAT_PACE);
        deepStrictEqual(actual, expected);
        comparedTicks += 1;
        sawVipSwap ||= actual.state.vipChangeTimesMs.includes(nowMs);
        sawThresholdChange ||= actual.state.audienceThreshold !== state.audienceThreshold;
        for (const updated of actual.players) playersById.set(updated.playerId, updated);
        seats = actual.seats;
        state = actual.state;
      }
    }

    expect(comparedTicks).toBeGreaterThanOrEqual(2_000);
    expect(sawVipSwap).toBe(true);
    expect(sawReturningViewer).toBe(true);
    expect(sawThresholdChange).toBe(true);
    expect(sawRemoval).toBe(true);
    expect(sawTie).toBe(true);
  });

  // Chạy riêng bằng: $env:CINEMA_BENCH='1'; corepack pnpm exec vitest run --project unit packages/cinema-core/src/index.test.ts -t "benchmarks 20,000 players"
  it.skipIf(process.env.CINEMA_BENCH !== '1')('benchmarks 20,000 players for 200 ticks with bench and realistic data plus 50,000 ingest events', () => {
    const runTickScenario = (name: string, realistic: boolean) => {
      let players = Array.from({ length: 20_000 }, (_, index) => player('viewer-' + index, (index % 500) / 10 + 1, index, {
        lastLikeAtMs: realistic && index % 3 === 0 ? 1_000 - 70_000 : 1_000,
        heatAtMs: realistic ? 1_000 - (index * 37 % 60_000) : 1_000,
        persist: realistic ? index % 9 : 0,
      }));
      let seats: CinemaLikeSeat[] = [];
      let state = emptyCinemaLikeSeatState();
      for (let tick = 0; tick < 20; tick += 1) {
        const warmup = updateCinemaLikeSeats(players, seats, 1_000, 'A', state);
        players = warmup.players;
        seats = warmup.seats;
        state = warmup.state;
      }
      const tickTimes: number[] = [];
      for (let tick = 0; tick < 200; tick += 1) {
        const start = performance.now();
        const result = updateCinemaLikeSeats(players, seats, 1_000, 'A', state);
        tickTimes.push(performance.now() - start);
        players = result.players;
        seats = result.seats;
        state = result.state;
      }
      const sortedTickTimes = [...tickTimes].sort((a, b) => a - b);
      const metrics = {
        name,
        p50: sortedTickTimes[Math.floor(tickTimes.length * .5)]!,
        p99: sortedTickTimes[Math.ceil(tickTimes.length * .99) - 1]!,
      };
      console.info(`cinema-likes perf scenario=${name} samples=${tickTimes.length} warmup=20 tickP50=${metrics.p50.toFixed(2)}ms tickP99=${metrics.p99.toFixed(2)}ms`);
      return metrics;
    };
    const bench = runTickScenario('bench', false);
    const realistic = runTickScenario('realistic', true);
    const ingestWarmup = new Map<string, CinemaLikePlayer>();
    for (let index = 0; index < 5_000; index += 1) {
      const id = `warmup-${index % 2_000}`;
      const updated = applyCinemaLikeEvent(ingestWarmup.get(id), { playerId: id, safeDisplayName: id, likeCount: 1, receivedAtMs: index });
      if (updated) ingestWarmup.set(id, updated);
    }
    const ingestPlayers = new Map<string, CinemaLikePlayer>();
    const ingestStart = performance.now();
    for (let index = 0; index < 50_000; index += 1) {
      const id = `ingest-${index % 20_000}`;
      const updated = applyCinemaLikeEvent(ingestPlayers.get(id), { playerId: id, safeDisplayName: id, likeCount: 1, receivedAtMs: index });
      if (updated) ingestPlayers.set(id, updated);
    }
    const ingestMs = performance.now() - ingestStart;
    console.info(`cinema-likes perf ingest50k=${ingestMs.toFixed(2)}ms`);
    expect(bench.p99, 'bench tick p99 must stay below 5 ms').toBeLessThan(5);
    expect(realistic.p99, 'realistic tick p99 must stay below 5 ms').toBeLessThan(5);
    expect(ingestMs).toBeLessThan(50);
  });
});
