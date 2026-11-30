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
