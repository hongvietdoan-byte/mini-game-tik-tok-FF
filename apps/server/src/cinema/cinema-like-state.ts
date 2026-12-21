import { deflateRawSync, inflateRawSync, constants as zlibConstants } from 'node:zlib';
import { performance } from 'node:perf_hooks';
import type { CinemaCrowdVariant } from '@quiz/contracts';
import { CINEMA_LIKE_RULES, emptyCinemaLikeSeatState } from '@quiz/cinema-core';
import type { CinemaLikePlayer, CinemaLikeSeat, CinemaLikeSeatState } from '@quiz/cinema-core';

const VERSION = 1;
const ENCODING = 'deflate-json-base64';
const ALLOWED_THRESHOLDS = new Set<number>([...CINEMA_LIKE_RULES.seatedThresholds, ...CINEMA_LIKE_RULES.audienceThresholds].map(([, value]) => value));

export type CinemaLikePersistentState = {
  players: CinemaLikePlayer[];
  seats: Record<CinemaCrowdVariant, CinemaLikeSeat[]>;
  state: CinemaLikeSeatState;
};

type PackedPlayer = [string, string, number, number, number, number, number, number, number, number, number, number, number | null, number | null, number, boolean, number | null, boolean, number | null];
type PackedSeat = [number, string, number, number | null];
type PackedState = { t: number; p: number | null; d: number | null; c: number[]; v: number[]; b: string[]; z: Record<string, number> };
type StoredState = { version: number; savedAtMs: number; encoding: string; data: string };

function finite(value: unknown): value is number { return typeof value === 'number' && Number.isFinite(value); }
function integer(value: unknown): value is number { return finite(value) && Number.isSafeInteger(value); }
function quantize(value: number) { return Math.round(value * 1000); }
function unquantize(value: number) { return value / 1000; }

function packPlayer(player: CinemaLikePlayer): PackedPlayer {
  return [player.playerId, player.safeDisplayName, quantize(player.bucketTokens), Math.floor(player.bucketAtMs),
    quantize(player.heat), Math.floor(player.heatAtMs), quantize(player.persist), Math.floor(player.persistAtMs),
    player.countedLikes, Math.floor(player.firstLikeAtMs), player.persistMinuteIndex, player.persistMinuteLikes,
    player.lastPersistMinuteAwarded, player.firstReachedAtMs, Math.floor(player.lastLikeAtMs), player.everQualified,
    player.qualifiedAtMs, player.everSeated, player.lastSeatEndAtMs];
}

function unpackPlayer(row: unknown): CinemaLikePlayer | null {
  if (!Array.isArray(row) || row.length !== 19) return null;
  const [playerId, safeDisplayName, bucketTokens, bucketAtMs, heat, heatAtMs, persist, persistAtMs, countedLikes,
    firstLikeAtMs, persistMinuteIndex, persistMinuteLikes, lastPersistMinuteAwarded, firstReachedAtMs, lastLikeAtMs,
    everQualified, qualifiedAtMs, everSeated, lastSeatEndAtMs] = row;
  if (typeof playerId !== 'string' || !playerId || playerId.length > 128 || typeof safeDisplayName !== 'string' || safeDisplayName.length > 80
    || !integer(bucketTokens) || bucketTokens < 0 || !integer(bucketAtMs) || !integer(heat) || heat < 0
    || !integer(heatAtMs) || !integer(persist) || persist < 0 || !integer(persistAtMs) || !integer(countedLikes) || countedLikes < 0
    || !integer(firstLikeAtMs) || !integer(persistMinuteIndex) || !integer(persistMinuteLikes) || persistMinuteLikes < 0
    || !(lastPersistMinuteAwarded === null || integer(lastPersistMinuteAwarded))
    || !(firstReachedAtMs === null || integer(firstReachedAtMs)) || !integer(lastLikeAtMs)
    || typeof everQualified !== 'boolean' || !(qualifiedAtMs === null || integer(qualifiedAtMs))
    || typeof everSeated !== 'boolean' || !(lastSeatEndAtMs === null || integer(lastSeatEndAtMs))) return null;
  return {
    playerId, safeDisplayName, bucketTokens: unquantize(bucketTokens), bucketAtMs,
    heat: unquantize(heat), heatAtMs, persist: unquantize(persist), persistAtMs, countedLikes,
    firstLikeAtMs, persistMinuteIndex, persistMinuteLikes, lastPersistMinuteAwarded,
    firstReachedAtMs, lastLikeAtMs, everQualified, qualifiedAtMs, everSeated, lastSeatEndAtMs,
  };
}

function packSeats(seats: CinemaLikeSeat[]): PackedSeat[] {
  return seats.map((seat) => [seat.seatIndex, seat.playerId, Math.floor(seat.assignedAtMs), seat.vipSinceMs === undefined ? null : Math.floor(seat.vipSinceMs)]);
}

function unpackSeats(rows: unknown): CinemaLikeSeat[] | null {
  if (!Array.isArray(rows) || rows.length > 50) return null;
  const result: CinemaLikeSeat[] = [];
  const indices = new Set<number>();
  const players = new Set<string>();
  for (const row of rows) {
    if (!Array.isArray(row) || row.length !== 4) return null;
    const [seatIndex, playerId, assignedAtMs, vipSinceMs] = row;
    if (!integer(seatIndex) || seatIndex < 0 || seatIndex >= 50 || indices.has(seatIndex)
      || typeof playerId !== 'string' || !playerId || players.has(playerId) || !integer(assignedAtMs)
      || !(vipSinceMs === null || integer(vipSinceMs))) return null;
    indices.add(seatIndex);
    players.add(playerId);
    result.push({ seatIndex, playerId, assignedAtMs, ...(vipSinceMs === null ? {} : { vipSinceMs }) });
  }
  return result;
}

export function serializeCinemaLikeState(input: CinemaLikePersistentState, savedAtMs: number) {
  const started = performance.now();
  const occupied = new Set(Object.values(input.seats).flatMap((seats) => seats.map((seat) => seat.playerId)));
  const cutoff = savedAtMs - CINEMA_LIKE_RULES.restoreLikeWindowMs;
  const seated = input.players.filter((player) => occupied.has(player.playerId));
  const recent = [
    ...seated,
    ...input.players.filter((player) => !occupied.has(player.playerId) && player.lastLikeAtMs >= cutoff)
      .sort((a, b) => b.lastLikeAtMs - a.lastLikeAtMs)
      .slice(0, CINEMA_LIKE_RULES.maxPersistedPlayers),
  ];
  const payload = {
    p: recent.map(packPlayer),
    s: {
      A: packSeats(input.seats.A), B: packSeats(input.seats.B), C: packSeats(input.seats.C),
    },
    r: {
      t: input.state.audienceThreshold,
      p: input.state.pendingAudienceThreshold,
      d: input.state.pendingThresholdSinceMs,
      c: input.state.audienceChangeTimesMs.map(Math.floor).slice(-10),
      v: input.state.vipChangeTimesMs.map(Math.floor).slice(-10),
      b: input.state.vipBumpedPlayerIds.slice(0, 50),
      z: input.state.topTierSinceMs,
    } satisfies PackedState,
  };
  const json = JSON.stringify(payload);
  const data = deflateRawSync(Buffer.from(json), { level: zlibConstants.Z_BEST_SPEED }).toString('base64');
  const value: StoredState = { version: VERSION, savedAtMs: Math.floor(savedAtMs), encoding: ENCODING, data };
  const byteLength = Buffer.byteLength(JSON.stringify(value));
  return { value, byteLength, durationMs: performance.now() - started, serializedPlayerCount: recent.length };
}

export type CinemaLikeRestoreResult = { state: CinemaLikePersistentState; reason: null } | { state: null; reason: 'missing' | 'malformed' | 'expired' };

export function deserializeCinemaLikeState(value: unknown, nowMs: number): CinemaLikeRestoreResult {
  if (value === undefined || value === null) return { state: null, reason: 'missing' };
  if (typeof value !== 'object' || value === null) return { state: null, reason: 'malformed' };
  const stored = value as Partial<StoredState>;
  if (stored.version !== VERSION || stored.encoding !== ENCODING || !integer(stored.savedAtMs) || typeof stored.data !== 'string')
    return { state: null, reason: 'malformed' };
  if (stored.savedAtMs > nowMs || nowMs - stored.savedAtMs > CINEMA_LIKE_RULES.restoreMaxAgeMs) return { state: null, reason: 'expired' };
  try {
    const data = JSON.parse(inflateRawSync(Buffer.from(stored.data, 'base64')).toString('utf8')) as Record<string, unknown>;
    if (!Array.isArray(data.p) || data.p.length > CINEMA_LIKE_RULES.maxPersistedPlayers + 50 || typeof data.s !== 'object' || data.s === null
      || typeof data.r !== 'object' || data.r === null) return { state: null, reason: 'malformed' };
    const players = data.p.map(unpackPlayer);
    if (players.some((player) => player === null)) return { state: null, reason: 'malformed' };
    const seats = data.s as Record<string, unknown>;
    const A = unpackSeats(seats.A); const B = unpackSeats(seats.B); const C = unpackSeats(seats.C);
    if (!A || !B || !C) return { state: null, reason: 'malformed' };
    const playerIds = new Set((players as CinemaLikePlayer[]).map((player) => player.playerId));
    if ([...A, ...B, ...C].some((seat) => !playerIds.has(seat.playerId))) return { state: null, reason: 'malformed' };
    const rawState = data.r as Partial<PackedState>;
    if (!ALLOWED_THRESHOLDS.has(rawState.t ?? 0) || !(rawState.p === null || ALLOWED_THRESHOLDS.has(rawState.p ?? 0))
      || !(rawState.d === null || integer(rawState.d)) || !Array.isArray(rawState.c) || rawState.c.some((at) => !integer(at))
      || !Array.isArray(rawState.v) || rawState.v.some((at) => !integer(at)) || !Array.isArray(rawState.b) || rawState.b.some((id) => typeof id !== 'string')
      || typeof rawState.z !== 'object' || rawState.z === null || Object.entries(rawState.z).some(([id, at]) => !id || !integer(at)))
      return { state: null, reason: 'malformed' };
    const state: CinemaLikeSeatState = {
      audienceThreshold: rawState.t!, pendingAudienceThreshold: rawState.p ?? null, pendingThresholdSinceMs: rawState.d ?? null,
      audienceChangeTimesMs: rawState.c, vipChangeTimesMs: rawState.v, vipBumpedPlayerIds: rawState.b,
      topTierSinceMs: rawState.z,
    };
    return { state: { players: players as CinemaLikePlayer[], seats: { A, B, C }, state }, reason: null };
  } catch {
    return { state: null, reason: 'malformed' };
  }
}
