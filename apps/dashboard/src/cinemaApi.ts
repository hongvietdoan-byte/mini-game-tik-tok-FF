import type { AppMode, CinemaAudioCommand, CinemaCrowdVariant, CinemaFxSettings, CinemaMediaRecord, CinemaSeatPaceCommand, CinemaSeatPaceSettings, CinemaSnapshot } from '@quiz/contracts';
import { ApiError } from './api/client';

export type CinemaStateResponse = {
  appMode: AppMode;
  modeEpoch: number;
  revision: number;
  modeSwitchDisabledReason: string | null;
  cinema: CinemaSnapshot;
  seatPace?: CinemaSeatPaceSettings;
  serverTimeMs: number;
};

export type CinemaLikeLeader = {
  rank: number;
  safeDisplayName: string;
  likeCount: number;
  score: number;
  countedLikes: number;
  seatLabel: 'VIP' | 'Khán giả' | 'Chờ';
};
export type CinemaAck = {
  ok: boolean;
  commandId: string;
  duplicate: boolean;
  appMode: AppMode;
  modeEpoch: number;
  revision: number;
  code?: string;
  message?: string;
};
export type CinemaMediaCommandInput =
  | { type: 'SELECT'; mediaId: string }
  | { type: 'PLAY'; startsAtServerMs?: number }
  | { type: 'PAUSE'; positionMs?: number }
  | { type: 'SEEK'; positionMs: number }
  | { type: 'NEXT' };

async function request<T>(path: string, token: string | null, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (init.body && typeof init.body === 'string' && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  const response = await fetch(path, { ...init, headers });
  const body = await response.json().catch(() => ({})) as Record<string, unknown>;
  if (!response.ok) throw new ApiError(typeof body.message === 'string' ? body.message : `Yêu cầu thất bại (${response.status}).`, response.status, typeof body.code === 'string' ? body.code : undefined, body);
  return body as T;
}

export const cinemaApi = {
  getState() {
    return request<CinemaStateResponse>('/api/cinema/state', null);
  },
  listMedia(token: string) {
    return request<{ media: CinemaMediaRecord[] }>('/api/cinema/media', token);
  },
  changeMode(token: string, appMode: AppMode, modeEpoch: number) {
    return request<CinemaAck>('/api/cinema/mode', token, {
      method: 'PATCH', body: JSON.stringify({ commandId: crypto.randomUUID(), expectedRevision: modeEpoch, appMode }),
    });
  },
  command(token: string, command: CinemaMediaCommandInput, revision: number) {
    return request<CinemaAck>('/api/cinema/commands', token, {
      method: 'POST', body: JSON.stringify({ ...command, commandId: crypto.randomUUID(), expectedRevision: revision }),
    });
  },
  setAudience(token: string, count: number, revision: number) {
    return request<CinemaAck>('/api/cinema/audience', token, {
      method: 'PUT', body: JSON.stringify({ commandId: crypto.randomUUID(), expectedRevision: revision, count }),
    });
  },
  setCrowdVariant(token: string, variant: CinemaCrowdVariant, revision: number) {
    return request<CinemaAck>('/api/cinema/crowd', token, {
      method: 'PATCH', body: JSON.stringify({ commandId: crypto.randomUUID(), expectedRevision: revision, variant }),
    });
  },
  setFx(token: string, patch: Partial<CinemaFxSettings>, revision: number) {
    return request<CinemaAck>('/api/cinema/fx', token, {
      method: 'PATCH', body: JSON.stringify({ ...patch, commandId: crypto.randomUUID(), expectedRevision: revision }),
    });
  },
  commandAudio(token: string, command: CinemaAudioCommand, revision: number) {
    return request<CinemaAck>('/api/cinema/audio/command', token, {
      method: 'POST', body: JSON.stringify({ ...command, commandId: crypto.randomUUID(), expectedRevision: revision }),
    });
  },
  setSeatPace(token: string, patch: CinemaSeatPaceSettings, revision: number) {
    return request<CinemaAck>('/api/cinema/seat-pace', token, {
      method: 'PATCH', body: JSON.stringify({ ...patch, commandId: crypto.randomUUID(), expectedRevision: revision } satisfies Omit<CinemaSeatPaceCommand, 'commandId' | 'expectedRevision'> & Pick<CinemaSeatPaceCommand, 'commandId' | 'expectedRevision'>),
    });
  },
  getTopLikes() {
    return request<{ leaders: CinemaLikeLeader[]; approximate: boolean; refreshedEveryMs: number }>('/api/cinema/likes/top', null);
  },
  resetLikes(token: string, revision: number) {
    return request<CinemaAck>('/api/cinema/likes/reset', token, {
      method: 'POST', body: JSON.stringify({ commandId: crypto.randomUUID(), expectedRevision: revision }),
    });
  },
  async importMedia(token: string, file: File) {
    const headers = new Headers({ 'Content-Type': 'application/x-cinema-video', 'X-File-Name': encodeURIComponent(file.name), 'X-Media-Label': encodeURIComponent(file.name) });
    if (token) headers.set('Authorization', `Bearer ${token}`);
    const response = await fetch('/api/cinema/media/import', { method: 'POST', headers, body: file });
    const body = await response.json().catch(() => ({})) as { ok?: boolean; media?: CinemaMediaRecord; code?: string; message?: string };
    if (!response.ok || !body.media) throw new ApiError(body.message ?? `Không nhập được video (${response.status}).`, response.status, body.code, body);
    return body.media;
  },
};

export function cinemaCommandId(prefix = 'cinema') {
  return `${prefix}-${crypto.randomUUID()}`;
}
