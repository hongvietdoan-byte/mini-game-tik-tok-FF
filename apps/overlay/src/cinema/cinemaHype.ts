import type { CinemaHypeAction, CinemaHypeState } from '@quiz/contracts';

export type { CinemaHypeAction, CinemaHypeState } from '@quiz/contracts';
export type CinemaHypeActionKind = CinemaHypeAction['kind'];

export const DEFAULT_CINEMA_HYPE: CinemaHypeState = {
  enabled: false,
  energy: 0,
  partyUntilMs: null,
  actions: [],
};

export type CinemaHypeMotion = {
  partyActive: boolean;
  byPlayer: ReadonlyMap<string, CinemaHypeActionKind>;
  key: string;
  nextExpiryMs: number | null;
};

export function resolveCinemaHypeMotion(hype: CinemaHypeState | undefined, serverNowMs: number): CinemaHypeMotion {
  if (!hype?.enabled) return { partyActive: false, byPlayer: new Map(), key: 'off', nextExpiryMs: null };

  const partyActive = typeof hype.partyUntilMs === 'number' && Number.isFinite(hype.partyUntilMs) && hype.partyUntilMs > serverNowMs;
  let nextExpiryMs = partyActive ? hype.partyUntilMs : null;
  const byPlayer = new Map<string, CinemaHypeActionKind>();
  for (const action of (Array.isArray(hype.actions) ? hype.actions : []).slice(0, 24)) {
    if (!action || typeof action.playerId !== 'string' || !action.playerId
      || (action.kind !== 'QUAY' && action.kind !== 'DEN')
      || !Number.isFinite(action.untilMs) || action.untilMs <= serverNowMs) continue;
    byPlayer.set(action.playerId, action.kind);
    nextExpiryMs = nextExpiryMs === null ? action.untilMs : Math.min(nextExpiryMs, action.untilMs);
  }
  const actionsKey = [...byPlayer.entries()].sort(([left], [right]) => left.localeCompare(right)).map(([playerId, kind]) => `${playerId}:${kind}`).join('|');
  return { partyActive, byPlayer, key: `${partyActive ? 'party' : 'idle'}:${actionsKey}`, nextExpiryMs };
}
