import type { CinemaHypeAction, CinemaHypeState } from '@quiz/contracts';

export type { CinemaHypeAction, CinemaHypeState } from '@quiz/contracts';
export type CinemaHypeActionKind = CinemaHypeAction['kind'];

export const DEFAULT_CINEMA_HYPE: CinemaHypeState = {
  enabled: false,
  energy: 0,
  partyUntilMs: null,
  restUntilMs: null,
  actions: [],
};

export type CinemaHypeBarPhase = 'PARTY' | 'REST' | 'NORMAL';
export type CinemaHypeBarView = {
  phase: CinemaHypeBarPhase;
  energy: number;
  secondsRemaining: number | null;
};

export function cinemaHypeHintText(audienceThreshold: number) {
  const threshold = Number.isFinite(audienceThreshold) ? Math.max(0, Math.floor(audienceThreshold)) : 100;
  return {
    command: 'Gõ "QUẨY"',
    threshold: `Đủ ${threshold} tim là có ghế`,
    promptOnly: `Thả tim để có ghế · Đủ ${threshold} tim là vào rạp`,
  };
}

/** Resolve the bar from the server-adjusted clock so it can tick without rerendering the audience. */
export function resolveCinemaHypeBarView(
  hype: Pick<CinemaHypeState, 'energy' | 'partyUntilMs' | 'restUntilMs'>,
  serverNowMs: number,
): CinemaHypeBarView {
  const energy = Number.isFinite(hype.energy) ? Math.max(0, Math.min(100, hype.energy)) : 0;
  const partyUntilMs = typeof hype.partyUntilMs === 'number' && Number.isFinite(hype.partyUntilMs)
    ? hype.partyUntilMs : null;
  const restUntilMs = typeof hype.restUntilMs === 'number' && Number.isFinite(hype.restUntilMs)
    ? hype.restUntilMs : null;
  if (partyUntilMs !== null && partyUntilMs > serverNowMs) {
    return {
      phase: 'PARTY',
      energy: Math.ceil(Math.max(0, Math.min(100, (partyUntilMs - serverNowMs) / 100))),
      secondsRemaining: Math.max(1, Math.ceil((partyUntilMs - serverNowMs) / 1_000)),
    };
  }
  if (partyUntilMs !== null && restUntilMs !== null && serverNowMs >= partyUntilMs && serverNowMs < restUntilMs) {
    const restDurationMs = restUntilMs - partyUntilMs;
    return {
      phase: 'REST',
      energy: restDurationMs > 0 ? Math.max(0, Math.min(100, Math.floor((serverNowMs - partyUntilMs) * 100 / restDurationMs))) : 0,
      secondsRemaining: Math.max(1, Math.ceil((restUntilMs - serverNowMs) / 1_000)),
    };
  }
  return { phase: 'NORMAL', energy, secondsRemaining: null };
}

export type CinemaHypeMotion = {
  partyActive: boolean;
  byPlayer: ReadonlyMap<string, readonly CinemaHypeAction[]>;
  key: string;
  nextExpiryMs: number | null;
};

export type CinemaPersonHype = { dance: boolean; light: boolean; enterDelayMs?: number };
export type CinemaPersonSeat = { row: number; column: number };

/** Resolves both independent actions for one occupied seat at server time. */
export function resolvePersonHype(
  actions: readonly CinemaHypeAction[],
  party: boolean,
  seat: CinemaPersonSeat,
  nowMs: number,
): CinemaPersonHype {
  const active = new Set(actions
    .filter((action) => Number.isFinite(action.untilMs) && action.untilMs > nowMs)
    .map((action) => action.kind));
  return {
    dance: active.has('QUAY') || (party && seat.column % 2 === 0),
    light: active.has('DEN') || party,
  };
}

export function resolveCinemaHypeMotion(hype: CinemaHypeState | undefined, serverNowMs: number): CinemaHypeMotion {
  if (!hype?.enabled) return { partyActive: false, byPlayer: new Map(), key: 'off', nextExpiryMs: null };

  const partyActive = typeof hype.partyUntilMs === 'number' && Number.isFinite(hype.partyUntilMs) && hype.partyUntilMs > serverNowMs;
  let nextExpiryMs = partyActive ? hype.partyUntilMs : null;
  const byPlayer = new Map<string, CinemaHypeAction[]>();
  for (const action of (Array.isArray(hype.actions) ? hype.actions : []).slice(0, 48)) {
    if (!action || typeof action.playerId !== 'string' || !action.playerId
      || (action.kind !== 'QUAY' && action.kind !== 'DEN')
      || !Number.isFinite(action.untilMs) || action.untilMs <= serverNowMs) continue;
    const actions = byPlayer.get(action.playerId) ?? [];
    const sameKind = actions.findIndex((item) => item.kind === action.kind);
    if (sameKind >= 0) actions[sameKind] = action;
    else actions.push(action);
    byPlayer.set(action.playerId, actions);
    nextExpiryMs = nextExpiryMs === null ? action.untilMs : Math.min(nextExpiryMs, action.untilMs);
  }
  const actionsKey = [...byPlayer.entries()].sort(([left], [right]) => left.localeCompare(right))
    .map(([playerId, actions]) => `${playerId}:${actions.map((action) => action.kind).sort().join('+')}`).join('|');
  return { partyActive, byPlayer, key: `${partyActive ? 'party' : 'idle'}:${actionsKey}`, nextExpiryMs };
}
