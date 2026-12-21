import type { CinemaHypeState } from '@quiz/contracts';

export type CinemaHypeMemory = {
  /** Event IDs are kept in insertion order and capped so a reconnect cannot grow RAM forever. */
  seenEventIds: Map<string, true>;
  /** Last accepted hype comment per opaque player ID, for the five-second limit. */
  lastAcceptedAtMs: Map<string, number>;
  /** Last accepted comment per person inside the rolling 30-second energy window. */
  recentPeople: Map<string, number>;
  /** Most recent movement time, used to choose which of 24 visible actions to keep. */
  lastActionAtMs: Map<string, number>;
  partyCooldownUntilMs: number;
  /** Last event time at which time-based maps/actions were pruned. */
  lastPrunedAtMs: number | null;
};

export type CinemaHypeComment = Readonly<{
  playerId: string;
  text: string;
  /** A caller that already classified the comment can avoid repeating Unicode normalization. */
  kind?: 'QUAY' | 'DEN';
  eventId?: string;
}>;

export const CINEMA_HYPE_RULES = Object.freeze({
  commentCooldownMs: 5_000,
  activeWindowMs: 30_000,
  actionDurationMs: 4_000,
  partyDurationMs: 10_000,
  partyRestMs: 60_000,
  maxActions: 24,
  maxRememberedPeople: 5_000,
  maxRememberedEventIds: 5_000,
});

export const EMPTY_CINEMA_HYPE_STATE: CinemaHypeState = {
  enabled: false,
  energy: 0,
  partyUntilMs: null,
  actions: [],
};

export function emptyCinemaHypeMemory(): CinemaHypeMemory {
  return {
    seenEventIds: new Map(),
    lastAcceptedAtMs: new Map(),
    recentPeople: new Map(),
    lastActionAtMs: new Map(),
    partyCooldownUntilMs: 0,
    lastPrunedAtMs: null,
  };
}

function normalizeHypeToken(token: string): string {
  return token.normalize('NFD').replace(/[\u0300-\u036f]/gu, '').replace(/[đĐ]/gu, (letter) => letter === 'Đ' ? 'D' : 'd').toLocaleLowerCase('vi');
}

/**
 * Hype words are recognized as whole words in a short sentence. Accentless aliases are
 * intentionally accepted only as the complete comment, which avoids stealing poll text.
 */
export function cinemaHypeCommentKind(text: string): 'QUAY' | 'DEN' | null {
  if (typeof text !== 'string' || text.length > 500) return null;
  // These are the most common exact comments and can be accepted without allocating
  // normalized strings or running Unicode regular expressions for every live event.
  if (text === 'quẩy') return 'QUAY';
  if (text === 'đèn') return 'DEN';
  const normalized = text.normalize('NFKC').toLocaleLowerCase('vi')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ').trim().replace(/\s+/gu, ' ');
  if (!normalized) return null;
  const words = normalized.split(' ');
  if (words.length > 5) return null;
  const compact = words.map(normalizeHypeToken);
  if (words.length === 1 && compact[0] === 'quay') return 'QUAY';
  if (words.length === 1 && compact[0] === 'den') return 'DEN';

  for (let index = 0; index < words.length; index += 1) {
    const original = words[index]!;
    const token = compact[index]!;
    const hasVietnameseMark = normalizeHypeToken(original) !== original.toLocaleLowerCase('vi');
    if (!hasVietnameseMark) continue;
    if (/^quay+$/u.test(token)) return 'QUAY';
    if (/^den+$/u.test(token)) return 'DEN';
  }
  return null;
}

function targetPeople(viewerCount: number | null): number {
  const validCount = viewerCount !== null && Number.isSafeInteger(viewerCount) && viewerCount >= 0;
  return Math.max(8, Math.min(60, Math.round((validCount ? viewerCount : 100) * 0.1)));
}

function trimOldest<K, V>(map: Map<K, V>, max: number): void {
  while (map.size > max) {
    const first = map.keys().next();
    if (first.done) return;
    map.delete(first.value);
  }
}

function prune(state: CinemaHypeState, memory: CinemaHypeMemory, nowMs: number): CinemaHypeState {
  if (memory.lastPrunedAtMs === nowMs) return state;
  memory.lastPrunedAtMs = nowMs;
  const cutoff = nowMs - CINEMA_HYPE_RULES.activeWindowMs;
  // RealScheduler is monotonic and these maps are reinserted on every accepted
  // comment, so insertion order is also timestamp order. Only walk the expired
  // prefix; scanning all 5,000 users for every incoming comment is quadratic.
  for (const [playerId, atMs] of memory.recentPeople) {
    if (atMs > cutoff) break;
    memory.recentPeople.delete(playerId);
  }
  for (const [playerId, atMs] of memory.lastAcceptedAtMs) {
    if (atMs > cutoff) break;
    memory.lastAcceptedAtMs.delete(playerId);
  }
  const actions = state.actions.length === 0 ? state.actions : state.actions.filter((action) => action.untilMs > nowMs);
  if (actions.length !== state.actions.length) {
    const activePlayerIds = new Set(actions.map((action) => action.playerId));
    for (const playerId of memory.lastActionAtMs.keys()) {
      if (!activePlayerIds.has(playerId)) memory.lastActionAtMs.delete(playerId);
    }
  }
  const partyUntilMs = state.partyUntilMs !== null && nowMs >= state.partyUntilMs ? null : state.partyUntilMs;
  return actions.length === state.actions.length && partyUntilMs === state.partyUntilMs
    ? state : { ...state, actions, partyUntilMs };
}

function updatedEnergy(state: CinemaHypeState, memory: CinemaHypeMemory, viewerCount: number | null): CinemaHypeState {
  const energy = Math.min(100, Math.round(memory.recentPeople.size * 100 / targetPeople(viewerCount)));
  return state.energy === energy ? state : { ...state, energy };
}

function maybeStartParty(state: CinemaHypeState, memory: CinemaHypeMemory, nowMs: number): CinemaHypeState {
  if (state.partyUntilMs !== null || nowMs < memory.partyCooldownUntilMs || state.energy < 100) return state;
  memory.recentPeople.clear();
  memory.partyCooldownUntilMs = nowMs + CINEMA_HYPE_RULES.partyDurationMs + CINEMA_HYPE_RULES.partyRestMs;
  return { ...state, energy: 0, partyUntilMs: nowMs + CINEMA_HYPE_RULES.partyDurationMs };
}

export function setCinemaHypeEnabled(
  current: CinemaHypeState,
  memory: CinemaHypeMemory,
  enabled: boolean,
): CinemaHypeState {
  if (current.enabled === enabled) return current;
  memory.seenEventIds.clear();
  memory.lastAcceptedAtMs.clear();
  memory.recentPeople.clear();
  memory.lastActionAtMs.clear();
  memory.partyCooldownUntilMs = 0;
  memory.lastPrunedAtMs = null;
  return { enabled, energy: 0, partyUntilMs: null, actions: [] };
}

export function ingestCinemaHypeComment(
  current: CinemaHypeState,
  memory: CinemaHypeMemory,
  comment: CinemaHypeComment,
  seatedPlayerIds: ReadonlySet<string>,
  viewerCount: number | null,
  nowMs: number,
): CinemaHypeState {
  if (!current.enabled || !comment.playerId || !Number.isFinite(nowMs)) return current;
  let state = prune(current, memory, nowMs);
  if (comment.eventId) {
    if (memory.seenEventIds.has(comment.eventId)) return state;
  }
  const lastAccepted = memory.lastAcceptedAtMs.get(comment.playerId);
  if (lastAccepted !== undefined && nowMs - lastAccepted < CINEMA_HYPE_RULES.commentCooldownMs) {
    // Remember cooldowned IDs too, so a reconnect replay cannot become a new action later.
    if (comment.eventId) {
      memory.seenEventIds.set(comment.eventId, true);
      trimOldest(memory.seenEventIds, CINEMA_HYPE_RULES.maxRememberedEventIds);
    }
    return state;
  }
  const kind = comment.kind ?? cinemaHypeCommentKind(comment.text);
  if (!kind) return state;
  if (comment.eventId) {
    memory.seenEventIds.set(comment.eventId, true);
    trimOldest(memory.seenEventIds, CINEMA_HYPE_RULES.maxRememberedEventIds);
  }
  memory.lastAcceptedAtMs.delete(comment.playerId);
  memory.lastAcceptedAtMs.set(comment.playerId, nowMs);
  memory.recentPeople.delete(comment.playerId);
  memory.recentPeople.set(comment.playerId, nowMs);
  trimOldest(memory.lastAcceptedAtMs, CINEMA_HYPE_RULES.maxRememberedPeople);
  trimOldest(memory.recentPeople, CINEMA_HYPE_RULES.maxRememberedPeople);

  if (seatedPlayerIds.has(comment.playerId)) {
    const existing = state.actions.findIndex((action) => action.playerId === comment.playerId);
    const action = { playerId: comment.playerId, kind, untilMs: nowMs + CINEMA_HYPE_RULES.actionDurationMs } as const;
    if (existing >= 0) {
      const actions = state.actions.slice();
      actions[existing] = action;
      state = { ...state, actions };
    } else {
      let actions = [...state.actions];
      if (actions.length >= CINEMA_HYPE_RULES.maxActions) {
        const leastRecentIndex = actions.reduce((leastIndex, candidate, index) => {
          const candidateAt = memory.lastActionAtMs.get(candidate.playerId) ?? Number.NEGATIVE_INFINITY;
          const leastAt = memory.lastActionAtMs.get(actions[leastIndex]!.playerId) ?? Number.NEGATIVE_INFINITY;
          return candidateAt < leastAt ? index : leastIndex;
        }, 0);
        memory.lastActionAtMs.delete(actions[leastRecentIndex]!.playerId);
        actions.splice(leastRecentIndex, 1);
      }
      actions.push(action);
      state = { ...state, actions };
    }
    memory.lastActionAtMs.delete(comment.playerId);
    memory.lastActionAtMs.set(comment.playerId, nowMs);
    trimOldest(memory.lastActionAtMs, CINEMA_HYPE_RULES.maxRememberedPeople);
  }
  state = updatedEnergy(state, memory, viewerCount);
  return maybeStartParty(state, memory, nowMs);
}

export function tickCinemaHype(
  current: CinemaHypeState,
  memory: CinemaHypeMemory,
  viewerCount: number | null,
  nowMs: number,
): CinemaHypeState {
  if (!current.enabled || !Number.isFinite(nowMs)) return current;
  const pruned = prune(current, memory, nowMs);
  const withoutExpiredParty = pruned.partyUntilMs !== null && nowMs >= pruned.partyUntilMs
    ? { ...pruned, partyUntilMs: null } : pruned;
  return maybeStartParty(updatedEnergy(withoutExpiredParty, memory, viewerCount), memory, nowMs);
}
