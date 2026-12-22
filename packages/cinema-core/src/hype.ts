import type { CinemaHypeState } from '@quiz/contracts';

export type CinemaHypeMemory = {
  /** Event IDs are kept in insertion order and capped so a reconnect cannot grow RAM forever. */
  seenEventIds: Map<string, true>;
  /** Last accepted Hype comment per person, shared by both action kinds. */
  lastAcceptedAtMs: Map<string, number>;
  /** Last accepted comment per person inside the rolling 60-second energy window. */
  recentPeople: Map<string, number>;
  /** Most recent movement time, used to choose which of 24 visible people to keep. */
  lastActionAtMs: Map<string, number>;
  /** Unseated commenters temporarily animating a seated character. */
  substituteActorByCommenter: Map<string, string>;
  /** Active substitute links keyed by the seated character being animated. */
  substituteCommenterByActor: Map<string, string>;
  /** Last chosen seat, used to rotate substitute characters fairly. */
  lastSubstituteActorId: string | null;
  partyCooldownUntilMs: number;
  /** The bar filled during the rest: keep it full and start the party when the rest ends. */
  partyQueued: boolean;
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
  activeWindowMs: 60_000,
  actionDurationMs: 10_000,
  substituteActionDurationMs: 6_000,
  idleSeatMs: 120_000,
  maxSubstituteActingPeople: 12,
  partyDurationMs: 10_000,
  partyRestMs: 30_000,
  /** Người gõ cần có để đầy thanh: 5 % người xem, trong khoảng 5–30 người. */
  targetViewerRatio: 0.05,
  minTargetPeople: 5,
  maxTargetPeople: 30,
  maxActingPeople: 24,
  maxActions: 48,
  maxRememberedPeople: 5_000,
  maxRememberedEventIds: 5_000,
});

export const EMPTY_CINEMA_HYPE_STATE: CinemaHypeState = {
  enabled: false,
  energy: 0,
  partyUntilMs: null,
  restUntilMs: null,
  actions: [],
};

export function emptyCinemaHypeMemory(): CinemaHypeMemory {
  return {
    seenEventIds: new Map(),
    lastAcceptedAtMs: new Map(),
    recentPeople: new Map(),
    lastActionAtMs: new Map(),
    substituteActorByCommenter: new Map(),
    substituteCommenterByActor: new Map(),
    lastSubstituteActorId: null,
    partyCooldownUntilMs: 0,
    partyQueued: false,
    lastPrunedAtMs: null,
  };
}

/**
 * Hype accepts one to six normalized keywords and ignores punctuation/symbols.
 */
export function cinemaHypeCommentKind(text: unknown): 'QUAY' | 'DEN' | null {
  if (typeof text !== 'string' || text.length > 120) return null;
  const withoutTikTokStickers = text
    // TikTok's built-in stickers arrive as plain-text bracket tags. Remove
    // only the documented ASCII tags before applying the user-text limit.
    .replace(/\[[a-z0-9_ ]{1,24}\]/giu, '');
  if (Array.from(withoutTikTokStickers).length > 60) return null;
  const normalizedText = withoutTikTokStickers
    // Other bracketed text must not become a keyword when punctuation is
    // stripped (for example, `[quẩy]` is not a valid comment).
    .replace(/\[[^\]]*\]/gu, ' ');
  const words = normalizedText.normalize('NFC').toLocaleLowerCase('vi')
    .replace(/[\p{P}\p{S}\u200D\uFE0E\uFE0F\u{E0020}-\u{E007F}]/gu, ' ')
    .trim().split(/\s+/u)
    .filter(Boolean)
    .map((word) => word.replace(/(.)\1+/gu, '$1'));
  if (words.length < 1 || words.length > 6 || words.some((word) => !['quẩy', 'quẫy', 'quay', 'đèn'].includes(word))) return null;
  return words[0] === 'đèn' ? 'DEN' : 'QUAY';
}

function targetPeople(viewerCount: number | null): number {
  const validCount = viewerCount !== null && Number.isSafeInteger(viewerCount) && viewerCount >= 0;
  return Math.max(CINEMA_HYPE_RULES.minTargetPeople, Math.min(CINEMA_HYPE_RULES.maxTargetPeople,
    Math.round((validCount ? viewerCount : 100) * CINEMA_HYPE_RULES.targetViewerRatio)));
}

function trimOldest<K, V>(map: Map<K, V>, max: number): void {
  while (map.size > max) {
    const first = map.keys().next();
    if (first.done) return;
    map.delete(first.value);
  }
}

function clearSubstitutionForCommenter(memory: CinemaHypeMemory, commenterId: string, retainActorAssociation = false): void {
  const actorId = memory.substituteActorByCommenter.get(commenterId);
  if (actorId === undefined) return;
  memory.substituteActorByCommenter.delete(commenterId);
  if (!retainActorAssociation && memory.substituteCommenterByActor.get(actorId) === commenterId)
    memory.substituteCommenterByActor.delete(actorId);
}

function clearSubstitutionForActor(memory: CinemaHypeMemory, actorId: string): void {
  const commenterId = memory.substituteCommenterByActor.get(actorId);
  if (commenterId === undefined) return;
  memory.substituteCommenterByActor.delete(actorId);
  if (memory.substituteActorByCommenter.get(commenterId) === actorId)
    memory.substituteActorByCommenter.delete(commenterId);
}

function pruneSubstitutions(state: CinemaHypeState, memory: CinemaHypeMemory): void {
  const activeActorIds = new Set(state.actions.map((action) => action.playerId));
  for (const [commenterId, actorId] of memory.substituteActorByCommenter) {
    if (activeActorIds.has(actorId)) continue;
    clearSubstitutionForCommenter(memory, commenterId);
  }
  for (const actorId of memory.substituteCommenterByActor.keys()) {
    if (!activeActorIds.has(actorId)) clearSubstitutionForActor(memory, actorId);
  }
}

function removeUnseatedActions(
  state: CinemaHypeState,
  memory: CinemaHypeMemory,
  seatedPlayerIds: ReadonlySet<string>,
): CinemaHypeState {
  const removedActorIds = new Set(state.actions.filter((action) => !seatedPlayerIds.has(action.playerId)).map((action) => action.playerId));
  if (removedActorIds.size === 0) return state;
  for (const actorId of removedActorIds) {
    memory.lastActionAtMs.delete(actorId);
    clearSubstitutionForActor(memory, actorId);
  }
  return { ...state, actions: state.actions.filter((action) => seatedPlayerIds.has(action.playerId)) };
}

function nextSubstituteActor(
  seatedPlayerIds: ReadonlySet<string>,
  activeActorIds: ReadonlySet<string>,
  seatLastLikeAtMs: ReadonlyMap<string, number>,
  memory: CinemaHypeMemory,
  nowMs: number,
): string | undefined {
  const seats = [...seatedPlayerIds];
  const candidates = seats.filter((playerId) => !activeActorIds.has(playerId));
  if (candidates.length === 0) return undefined;
  const idleCandidates = candidates.filter((playerId) => {
    const lastLikeAtMs = seatLastLikeAtMs.get(playerId);
    return lastLikeAtMs !== undefined && nowMs - lastLikeAtMs >= CINEMA_HYPE_RULES.idleSeatMs;
  });
  const preferred = idleCandidates.length > 0 ? idleCandidates : candidates;
  const previousIndex = memory.lastSubstituteActorId === null ? -1 : seats.indexOf(memory.lastSubstituteActorId);
  const startIndex = previousIndex < 0 ? 0 : (previousIndex + 1) % seats.length;
  return preferred.reduce((bestId, playerId) => {
    const index = seats.indexOf(playerId);
    const bestIndex = seats.indexOf(bestId);
    const distance = (index - startIndex + seats.length) % seats.length;
    const bestDistance = (bestIndex - startIndex + seats.length) % seats.length;
    return distance < bestDistance ? playerId : bestId;
  });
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
  const nextState = actions.length === state.actions.length ? state : { ...state, actions };
  pruneSubstitutions(nextState, memory);
  if (actions.length !== state.actions.length) {
    const activePlayerIds = new Set(actions.map((action) => action.playerId));
    for (const playerId of memory.lastActionAtMs.keys()) {
      if (!activePlayerIds.has(playerId)) memory.lastActionAtMs.delete(playerId);
    }
  }
  const restUntilMs = state.restUntilMs ?? null;
  const restEnded = restUntilMs !== null && nowMs >= restUntilMs;
  const partyUntilMs = restEnded || (restUntilMs === null && state.partyUntilMs !== null && nowMs >= state.partyUntilMs)
    ? null : state.partyUntilMs;
  const nextRestUntilMs = restEnded ? null : restUntilMs;
  return actions.length === state.actions.length && partyUntilMs === state.partyUntilMs && nextRestUntilMs === state.restUntilMs
    ? nextState : { ...nextState, partyUntilMs, restUntilMs: nextRestUntilMs };
}

function updatedEnergy(state: CinemaHypeState, memory: CinemaHypeMemory, viewerCount: number | null): CinemaHypeState {
  const energy = memory.partyQueued ? 100 : Math.min(100, Math.round(memory.recentPeople.size * 100 / targetPeople(viewerCount)));
  return state.energy === energy ? state : { ...state, energy };
}

function maybeStartParty(state: CinemaHypeState, memory: CinemaHypeMemory, nowMs: number): CinemaHypeState {
  if (state.energy < 100) return state;
  if (state.partyUntilMs !== null || nowMs < memory.partyCooldownUntilMs) {
    memory.partyQueued = true;
    return state;
  }
  memory.partyQueued = false;
  memory.recentPeople.clear();
  memory.partyCooldownUntilMs = nowMs + CINEMA_HYPE_RULES.partyDurationMs + CINEMA_HYPE_RULES.partyRestMs;
  return {
    ...state,
    energy: 0,
    partyUntilMs: nowMs + CINEMA_HYPE_RULES.partyDurationMs,
    restUntilMs: memory.partyCooldownUntilMs,
  };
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
  memory.substituteActorByCommenter.clear();
  memory.substituteCommenterByActor.clear();
  memory.lastSubstituteActorId = null;
  memory.partyCooldownUntilMs = 0;
  memory.partyQueued = false;
  memory.lastPrunedAtMs = null;
  return { enabled, energy: 0, partyUntilMs: null, restUntilMs: null, actions: [] };
}

/** Starts a manually-triggered party, including while the automatic bar is resting. */
export function startCinemaHypeParty(
  current: CinemaHypeState,
  memory: CinemaHypeMemory,
  nowMs: number,
): CinemaHypeState {
  if (!Number.isFinite(nowMs)) return current;
  const partyUntilMs = Math.max(0, Math.floor(nowMs)) + CINEMA_HYPE_RULES.partyDurationMs;
  const restUntilMs = partyUntilMs + CINEMA_HYPE_RULES.partyRestMs;
  memory.recentPeople.clear();
  memory.partyQueued = false;
  memory.partyCooldownUntilMs = restUntilMs;
  return { ...current, energy: 0, partyUntilMs, restUntilMs };
}

export function ingestCinemaHypeComment(
  current: CinemaHypeState,
  memory: CinemaHypeMemory,
  comment: CinemaHypeComment,
  seatedPlayerIds: ReadonlySet<string>,
  viewerCount: number | null,
  nowMs: number,
  seatLastLikeAtMs: ReadonlyMap<string, number> = new Map(),
): CinemaHypeState {
  if (!current.enabled || !comment.playerId || !Number.isFinite(nowMs)) return current;
  let state = removeUnseatedActions(prune(current, memory, nowMs), memory, seatedPlayerIds);
  if (comment.eventId) {
    if (memory.seenEventIds.has(comment.eventId)) return state;
  }
  const kind = comment.kind ?? cinemaHypeCommentKind(comment.text);
  if (!kind) return state;
  if (comment.eventId) {
    memory.seenEventIds.set(comment.eventId, true);
    trimOldest(memory.seenEventIds, CINEMA_HYPE_RULES.maxRememberedEventIds);
  }
  if (seatedPlayerIds.has(comment.playerId)) {
    // The owner of a character takes over immediately without ending its current movement.
    clearSubstitutionForCommenter(memory, comment.playerId, true);
    clearSubstitutionForActor(memory, comment.playerId);
  }
  const cooldownKey = comment.playerId;
  const lastAccepted = memory.lastAcceptedAtMs.get(cooldownKey);
  if (lastAccepted !== undefined && nowMs - lastAccepted < CINEMA_HYPE_RULES.commentCooldownMs) return state;
  memory.lastAcceptedAtMs.delete(cooldownKey);
  memory.lastAcceptedAtMs.set(cooldownKey, nowMs);
  memory.recentPeople.delete(comment.playerId);
  memory.recentPeople.set(comment.playerId, nowMs);
  trimOldest(memory.lastAcceptedAtMs, CINEMA_HYPE_RULES.maxRememberedPeople);
  trimOldest(memory.recentPeople, CINEMA_HYPE_RULES.maxRememberedPeople);

  if (seatedPlayerIds.has(comment.playerId)) {
    const wasActing = state.actions.some((action) => action.playerId === comment.playerId);
    let otherPeopleActions = state.actions.filter((action) => action.playerId !== comment.playerId);
    const activePeople = new Set(state.actions.map((action) => action.playerId));
    if (!wasActing && activePeople.size >= CINEMA_HYPE_RULES.maxActingPeople) {
      const substituteActorIds = [...memory.substituteCommenterByActor.keys()].filter((playerId) => activePeople.has(playerId));
      const bumpCandidates = substituteActorIds.length > 0 ? substituteActorIds : [...activePeople];
      const oldestPlayerId = bumpCandidates.reduce((oldestId, playerId) => {
        const actionAt = (id: string) => memory.lastActionAtMs.get(id) ?? Number.NEGATIVE_INFINITY;
        return actionAt(playerId) < actionAt(oldestId) ? playerId : oldestId;
      });
      clearSubstitutionForActor(memory, oldestPlayerId);
      memory.lastActionAtMs.delete(oldestPlayerId);
      otherPeopleActions = otherPeopleActions.filter((action) => action.playerId !== oldestPlayerId);
    }
    const untilMs = nowMs + CINEMA_HYPE_RULES.actionDurationMs;
    state = {
      ...state,
      actions: [
        ...otherPeopleActions,
        { playerId: comment.playerId, kind: 'QUAY', untilMs },
        { playerId: comment.playerId, kind: 'DEN', untilMs },
      ],
    };
    memory.lastActionAtMs.delete(comment.playerId);
    memory.lastActionAtMs.set(comment.playerId, nowMs);
    trimOldest(memory.lastActionAtMs, CINEMA_HYPE_RULES.maxRememberedPeople);
  } else if (state.partyUntilMs === null || nowMs >= state.partyUntilMs) {
    const existingActorId = memory.substituteActorByCommenter.get(comment.playerId);
    if (existingActorId !== undefined && state.actions.some((action) => action.playerId === existingActorId)) {
      const untilMs = nowMs + CINEMA_HYPE_RULES.substituteActionDurationMs;
      state = {
        ...state,
        actions: state.actions.map((action) => action.playerId === existingActorId
          ? { ...action, untilMs: Math.max(action.untilMs, untilMs) } : action),
      };
      memory.lastActionAtMs.delete(existingActorId);
      memory.lastActionAtMs.set(existingActorId, nowMs);
    } else if (memory.substituteCommenterByActor.size < CINEMA_HYPE_RULES.maxSubstituteActingPeople) {
      const activeActorIds = new Set(state.actions.map((action) => action.playerId));
      const actorId = nextSubstituteActor(seatedPlayerIds, activeActorIds, seatLastLikeAtMs, memory, nowMs);
      if (actorId !== undefined) {
        const untilMs = nowMs + CINEMA_HYPE_RULES.substituteActionDurationMs;
        memory.substituteActorByCommenter.set(comment.playerId, actorId);
        memory.substituteCommenterByActor.set(actorId, comment.playerId);
        memory.lastSubstituteActorId = actorId;
        memory.lastActionAtMs.delete(actorId);
        memory.lastActionAtMs.set(actorId, nowMs);
        state = {
          ...state,
          actions: [
            ...state.actions.filter((action) => action.playerId !== actorId),
            { playerId: actorId, kind: 'QUAY', untilMs },
            { playerId: actorId, kind: 'DEN', untilMs },
          ],
        };
      }
    }
  }
  state = updatedEnergy(state, memory, viewerCount);
  return maybeStartParty(state, memory, nowMs);
}

export function tickCinemaHype(
  current: CinemaHypeState,
  memory: CinemaHypeMemory,
  viewerCount: number | null,
  nowMs: number,
  seatedPlayerIds?: ReadonlySet<string>,
): CinemaHypeState {
  if (!current.enabled || !Number.isFinite(nowMs)) return current;
  let pruned = prune(current, memory, nowMs);
  if (seatedPlayerIds !== undefined) pruned = removeUnseatedActions(pruned, memory, seatedPlayerIds);
  return maybeStartParty(updatedEnergy(pruned, memory, viewerCount), memory, nowMs);
}
