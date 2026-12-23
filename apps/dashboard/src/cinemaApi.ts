import { CinemaMediaBeatsResponseSchema, DEFAULT_CINEMA_FX, DEFAULT_CINEMA_HYPE_LED, SessionConfigSchema, type AppMode, type CinemaAudioCommand, type CinemaBackgroundCommand, type CinemaCrowdVariant, type CinemaFxSettings, type CinemaHypeLedSettings, type CinemaHypeState, type CinemaLiveConnection, type CinemaLoopCommand, type CinemaMediaBeatsResponse, type CinemaMediaDeleteResponse, type CinemaMediaJob, type CinemaMediaRecord, type CinemaMediaUsage, type CinemaPollOpenRequest, type CinemaSeatPaceCommand, type CinemaSeatPaceSettings, type CinemaSnapshot, type ConnectionStatus, type LiveSource, type McDirectorState } from '@quiz/contracts';
import { ApiError } from './api/client';
import { p3CinemaFixture, type P3CinemaFixture, type P3CinemaJobView } from './mock/p3Fixtures';

export type CinemaStateResponse = {
  appMode: AppMode;
  modeEpoch: number;
  revision: number;
  modeSwitchDisabledReason: string | null;
  cinema: Omit<CinemaSnapshot, 'hype'> & { hype?: CinemaHypeState };
  seatPace?: CinemaSeatPaceSettings;
  liveConnection?: CinemaLiveConnection;
  serverTimeMs: number;
};
export type CinemaMediaListResponse = { media: CinemaMediaRecord[]; jobs?: P3CinemaJobView[] };
export type CinemaPollOpenInput = CinemaPollOpenRequest;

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
export type CinemaLiveConnectionResponse = { ok: boolean; source: LiveSource; status: ConnectionStatus };
export type CinemaMediaCommandInput =
  | { type: 'SELECT'; mediaId: string }
  | { type: 'PLAY'; startsAtServerMs?: number }
  | { type: 'PAUSE'; positionMs?: number }
  | { type: 'SEEK'; positionMs: number }
  | { type: 'NEXT' };

const p3Params = new URLSearchParams(typeof location === 'undefined' ? '' : location.search);
const p3ScenarioNumber = Number(p3Params.get('p3'));
const p3Mock = p3Params.get('mock') === '1' && Number.isInteger(p3ScenarioNumber) && p3ScenarioNumber >= 1 && p3ScenarioNumber <= 7;
const p3HypeEnergyValue = p3Params.get('p3HypeEnergy');
const p3HypeEnergy = p3HypeEnergyValue !== null && /^\d+$/u.test(p3HypeEnergyValue)
  && Number(p3HypeEnergyValue) >= 0 && Number(p3HypeEnergyValue) <= 100 ? Number(p3HypeEnergyValue) : 45;
const p3NetworkFx = p3Params.get('p3FxNetwork') === '1';
const p3DurationMs = Number(p3Params.get('p3DurationMs'));
let p3Fixture: P3CinemaFixture | null = p3Mock ? p3CinemaFixture(p3ScenarioNumber as 1 | 2 | 3 | 4 | 5 | 6 | 7) : null;
let p3Revision = 1;
let p3SelectedMediaId: string | null = 'p3-file-awards';
let p3BackgroundMediaId: string | null = null;
let p3Playback: CinemaSnapshot['media'] | null = null;
let p3PlaybackStartedAtServerMs: number | null = null;
let p3CrowdVariant: CinemaCrowdVariant = 'A';
let p3Loop = false;
let p3Fx = { ...DEFAULT_CINEMA_FX };
let p3HypeEnabled = false;
let p3HypePartyUntilMs: number | null = null;
let p3HypeRestUntilMs: number | null = null;
let p3HypeLed: CinemaHypeLedSettings = { ...DEFAULT_CINEMA_HYPE_LED };
let p3LiveUsername: string | null = p3Mock ? p3Params.get('p3LiveSource')?.trim() || null : null;

function p3Ack(): CinemaAck {
  return { ok: true, commandId: `p3-${crypto.randomUUID()}`, duplicate: false, appMode: 'CINEMA', modeEpoch: 1, revision: p3Revision };
}

function p3State(): CinemaStateResponse {
  if (!p3Fixture) throw new Error('P3 mock chưa được bật.');
  const initialPlayback: CinemaSnapshot['media'] = {
    state: p3Fixture.scene === 2 || p3Fixture.scene === 4 ? 'PLAYING' : 'READY',
    mediaId: p3Fixture.scene === 1 ? null : p3SelectedMediaId,
    kind: 'LOCAL',
    remoteId: null,
    isLive: false,
    positionMs: p3Fixture.scene === 2 ? 12_000 : 0,
    durationMs: p3Fixture.scene === 1 ? null : Number.isFinite(p3DurationMs) && p3DurationMs > 0 ? p3DurationMs : 192_000,
    paused: p3Fixture.scene !== 2 && p3Fixture.scene !== 4,
    startsAtServerMs: p3Fixture.scene === 2 ? (p3PlaybackStartedAtServerMs ??= Date.now())
      : p3Fixture.scene === 4 ? Date.now() + 5 * 60_000 : null,
    error: null,
  };
  const cinema: CinemaSnapshot = {
    revision: p3Revision,
    loop: p3Loop,
    media: p3Playback ?? initialPlayback,
    poll: p3Fixture.poll,
    audience: { variant: p3CrowdVariant, slots: [] },
    likeRules: { audienceThreshold: 100 },
    hype: { enabled: p3HypeEnabled, energy: p3HypeEnergy, partyUntilMs: p3HypePartyUntilMs, restUntilMs: p3HypeRestUntilMs, actions: [] },
    hypeLed: { ...p3HypeLed },
    mc: p3Fixture.mc,
    lighting: 'WAITING',
    fx: p3Fx,
    audio: { seq: 0, command: null, playback: null },
    background: { mediaId: p3BackgroundMediaId },
  };
  return { appMode: 'CINEMA', modeEpoch: 1, revision: p3Revision, modeSwitchDisabledReason: null, cinema,
    seatPace: { vipMaxSwaps: 3, vipSwapWindowMs: 20_000, audienceMaxChanges: 5, audienceChangeWindowMs: 10_000 }, serverTimeMs: Date.now() };
}

function p3Request<T>(path: string, token: string, init?: RequestInit) {
  return request<T>(path, token, init);
}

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
    if (p3Mock) return Promise.resolve(p3State());
    return request<CinemaStateResponse>('/api/cinema/state', null);
  },
  getP3LiveConnection() {
    if (!p3Mock) return null;
    return { username: p3LiveUsername, status: p3LiveUsername ? 'CONNECTED' as const : 'DISCONNECTED' as const };
  },
  connectLive(token: string, username: string) {
    if (p3Mock) {
      const currentUsername = p3LiveUsername?.replace(/^@/u, '').toLowerCase();
      const nextUsername = username.trim().replace(/^@/u, '').toLowerCase();
      if (p3LiveUsername && currentUsername !== nextUsername)
        throw new ApiError('Nguồn LIVE đang được dùng với cấu hình khác; hãy ngắt nguồn hiện tại trước khi đổi.', 409, 'LIVE_SOURCE_IN_USE');
      p3LiveUsername = username.trim();
      return Promise.resolve({ ok: true, source: 'TIKTOK', status: 'CONNECTED' } satisfies CinemaLiveConnectionResponse);
    }
    const config = SessionConfigSchema.parse({ mode: 'TIKTOK', tiktokUsername: username.trim() });
    return request<CinemaLiveConnectionResponse>('/api/live/connect', token, {
      method: 'POST', body: JSON.stringify({ name: 'Cinema LIVE', config }),
    });
  },
  disconnectLive(token: string) {
    if (p3Mock) {
      p3LiveUsername = null;
      return Promise.resolve({ ok: true, status: 'DISCONNECTED' as const });
    }
    return request<{ ok: boolean; status: ConnectionStatus }>('/api/live/disconnect', token, { method: 'POST', body: '{}' });
  },
  listMedia(token: string) {
    if (p3Mock && p3Fixture) return Promise.resolve({ media: p3Fixture.media, jobs: p3Fixture.jobs });
    return request<CinemaMediaListResponse>('/api/cinema/media', token);
  },
  getMediaBeats(token: string, mediaId: string) {
    return p3Request<CinemaMediaBeatsResponse>(`/api/cinema/media/${encodeURIComponent(mediaId)}/beats`, token)
      .then((response) => CinemaMediaBeatsResponseSchema.parse(response));
  },
  deleteMedia(token: string, mediaId: string) {
    if (p3Mock && p3Fixture) {
      const current = p3Playback ?? p3State().cinema.media;
      if (current.mediaId === mediaId && current.state === 'PLAYING') {
        throw new ApiError('Không thể xoá video đang phát.', 409, 'CINEMA_MEDIA_IN_USE');
      }
      p3Fixture.media = p3Fixture.media.filter((item) => item.id !== mediaId);
      if (p3SelectedMediaId === mediaId) {
        p3SelectedMediaId = p3Fixture.media[0]?.id ?? null;
        p3Playback = p3SelectedMediaId
          ? { ...current, state: 'READY', mediaId: p3SelectedMediaId, positionMs: 0, startsAtServerMs: null, paused: true, error: null }
          : { state: 'EMPTY', mediaId: null, kind: null, remoteId: null, isLive: false, positionMs: 0, durationMs: null, paused: true, startsAtServerMs: null, error: null };
      }
      if (p3BackgroundMediaId === mediaId) p3BackgroundMediaId = null;
      p3Revision += 1;
      return Promise.resolve({ ok: true as const, mediaId });
    }
    return request<CinemaMediaDeleteResponse>(`/api/cinema/media/${encodeURIComponent(mediaId)}`, token, { method: 'DELETE' });
  },
  addLink(token: string, url: string) {
    if (p3Mock && p3Fixture) {
      const name = new URL(url).pathname.split('/').filter(Boolean).at(-1) || 'video.mp4';
      const job: CinemaMediaJob = { id: `p3-link-${crypto.randomUUID()}`, source: 'LINK', label: name, fileName: name, state: 'DOWNLOADING', receivedBytes: 0, totalBytes: null, error: null, createdAtMs: Date.now() };
      p3Fixture.jobs = [...p3Fixture.jobs, job];
      return Promise.resolve({ ok: true as const, job });
    }
    return p3Request<{ ok: true; job: CinemaMediaJob }>('/api/cinema/media/link', token, { method: 'POST', body: JSON.stringify({ url }) });
  },
  addRemoteMedia(token: string, url: string, live = false) {
    if (p3Mock && p3Fixture) {
      const parsed = new URL(url);
      const kind = parsed.hostname === 'drive.google.com' ? 'DRIVE' : 'YOUTUBE';
      const segments = parsed.pathname.split('/').filter(Boolean);
      if (kind === 'DRIVE' && segments[0] === 'drive' && segments[1] === 'folders')
        throw new ApiError('Chỉ hỗ trợ liên kết tệp Google Drive; thư mục không được hỗ trợ.', 422, 'CINEMA_REMOTE_SOURCE_UNSUPPORTED');
      const marker = segments.findIndex((segment) => ['d', 'shorts', 'embed', 'live'].includes(segment));
      const remoteId = kind === 'DRIVE'
        ? parsed.searchParams.get('id') ?? (marker >= 0 ? segments[marker + 1] : null)
        : parsed.hostname === 'youtu.be' ? segments[0] ?? null : parsed.searchParams.get('v') ?? (marker >= 0 ? segments[marker + 1] : null);
      if (!remoteId) throw new ApiError('Link từ xa không hợp lệ.', 400, 'CINEMA_REMOTE_MEDIA_INVALID');
      const liveLink = kind === 'YOUTUBE' && (live || segments[0] === 'live');
      const existing = p3Fixture.media.find((item) => item.kind === kind && item.remoteId === remoteId);
      if (existing) {
        if (liveLink && existing.kind === 'YOUTUBE' && !existing.isLive) {
          const upgraded = { ...existing, isLive: true, durationMs: null };
          p3Fixture.media = p3Fixture.media.map((item) => item.id === existing.id ? upgraded : item);
          p3Revision += 1;
          return Promise.resolve({ ok: true as const, media: upgraded });
        }
        return Promise.resolve({ ok: true as const, media: existing });
      }
      const media: CinemaMediaRecord = kind === 'YOUTUBE' ? {
        id: `p3-youtube-${remoteId}`, label: `YouTube · ${remoteId}`,
        kind: 'YOUTUBE', usage: 'PLAYBACK', remoteId, isLive: liveLink,
        fileName: null, mimeType: null, sizeBytes: 0, durationMs: null,
        videoCodec: null, audioCodec: null, warning: null, source: 'LINK',
      } : {
        id: `p3-drive-${remoteId}`, label: `Google Drive · ${remoteId}`,
        kind: 'DRIVE', usage: 'PLAYBACK', remoteId,
        fileName: null, mimeType: null, sizeBytes: 0, durationMs: null,
        videoCodec: null, audioCodec: null, warning: null, source: 'LINK',
      };
      p3Fixture.media = [...p3Fixture.media, media];
      p3Revision += 1;
      return Promise.resolve({ ok: true as const, media });
    }
    return p3Request<{ ok: true; media: CinemaMediaRecord }>('/api/cinema/media/remote', token, {
      method: 'POST', body: JSON.stringify({ url, ...(live ? { live: true } : {}) }),
    });
  },
  reportRemoteMediaReady(mediaId: string, durationMs: number | null) {
    return request<{ ok: true }>(`/api/cinema/media/${encodeURIComponent(mediaId)}/ready`, null, {
      method: 'POST', body: JSON.stringify({ durationMs }),
    });
  },
  reportRemoteMediaError(mediaId: string) {
    return request<{ ok: true }>(`/api/cinema/media/${encodeURIComponent(mediaId)}/player-error`, null, {
      method: 'POST', body: '{}',
    });
  },
  cancelJob(token: string, jobId: string) {
    if (p3Mock && p3Fixture) {
      p3Fixture.jobs = p3Fixture.jobs.filter((job) => job.id !== jobId);
      return Promise.resolve({ ok: true as const });
    }
    return p3Request<{ ok: true }>(`/api/cinema/media/jobs/${encodeURIComponent(jobId)}/cancel`, token, { method: 'POST', body: '{}' });
  },
  retryJob(token: string, jobId: string) {
    if (p3Mock && p3Fixture) {
      p3Fixture.jobs = p3Fixture.jobs.map((job) => job.id === jobId ? { ...job, state: 'QUEUED', error: null, receivedBytes: 0 } : job);
      const job = p3Fixture.jobs.find((candidate) => candidate.id === jobId)!;
      return Promise.resolve({ ok: true as const, job });
    }
    return p3Request<{ ok: true; job: CinemaMediaJob }>(`/api/cinema/media/jobs/${encodeURIComponent(jobId)}/retry`, token, { method: 'POST', body: '{}' });
  },
  setMcVisibility(token: string, mode: McDirectorState['mode']) {
    if (p3Mock && p3Fixture) {
      p3Fixture.mc = { ...p3Fixture.mc, mode, visible: mode === 'MANUAL_SHOW' || (mode === 'AUTO' && p3Fixture.mc.visible) };
      p3Revision += 1;
      return Promise.resolve(p3Ack());
    }
    return p3Request<CinemaAck>('/api/mc/visibility', token, { method: 'POST', body: JSON.stringify({ mode }) });
  },
  openPoll(token: string, input: CinemaPollOpenInput) {
    if (p3Mock && p3Fixture) {
      const now = Date.now();
      const options = input.options.map((label, index) => ({ index: index + 1, label }));
      p3Fixture.poll = { state: 'OPEN', questionId: `p3-poll-${now}`, title: input.title, subtitle: input.subtitle ?? null, options, openedAtMs: now, closesAtMs: now + input.durationSec * 1_000, display: input.display, tally: { options: options.map(({ index }) => ({ index, votes: 0, percent: 0 })), validVotes: 0, otherCount: 0, otherPercent: 0 } };
      p3Revision += 1;
      return Promise.resolve(p3Ack());
    }
    return p3Request<CinemaAck>('/api/cinema/poll/open', token, { method: 'POST', body: JSON.stringify(input) });
  },
  displayPoll(token: string, display: 'FULL' | 'COMPACT') {
    if (p3Mock && p3Fixture && p3Fixture.poll.state !== 'IDLE') {
      if (p3Fixture.poll.state === 'OPEN') p3Fixture.poll = { ...p3Fixture.poll, display };
      else p3Fixture.pollDraft = { ...p3Fixture.pollDraft, display };
      p3Revision += 1;
      return Promise.resolve(p3Ack());
    }
    return p3Request<CinemaAck>('/api/cinema/poll/display', token, { method: 'POST', body: JSON.stringify({ display }) });
  },
  closePoll(token: string) {
    if (p3Mock && p3Fixture && p3Fixture.poll.state === 'OPEN') {
      const poll = p3Fixture.poll;
      const tally = poll.tally;
      p3Fixture.poll = {
        state: 'RESULT', questionId: poll.questionId, title: poll.title,
        options: poll.options.map((option) => {
          const result = tally?.options.find((item) => item.index === option.index);
          return { ...option, votes: result?.votes ?? 0, percent: result?.percent ?? 0 };
        }),
        validVotes: tally?.validVotes ?? 0, otherCount: tally?.otherCount ?? 0, otherPercent: tally?.otherPercent ?? 0, closedAtMs: Date.now(),
      };
      p3Revision += 1;
      return Promise.resolve(p3Ack());
    }
    return p3Request<CinemaAck>('/api/cinema/poll/close', token, { method: 'POST', body: '{}' });
  },
  clearPoll(token: string) {
    if (p3Mock && p3Fixture) {
      p3Fixture.poll = { state: 'IDLE' };
      p3Revision += 1;
      return Promise.resolve(p3Ack());
    }
    return p3Request<CinemaAck>('/api/cinema/poll/clear', token, { method: 'POST', body: '{}' });
  },
  getP3Fixture() {
    return p3Mock ? p3Fixture : null;
  },
  changeMode(token: string, appMode: AppMode, modeEpoch: number) {
    return request<CinemaAck>('/api/cinema/mode', token, {
      method: 'PATCH', body: JSON.stringify({ commandId: crypto.randomUUID(), expectedRevision: modeEpoch, appMode }),
    });
  },
  command(token: string, command: CinemaMediaCommandInput, revision: number) {
    if (p3Mock) {
      const current = p3Playback ?? p3State().cinema.media;
      if (command.type === 'SELECT') {
        p3SelectedMediaId = command.mediaId;
        const selected = p3Fixture?.media.find((item) => item.id === command.mediaId);
        p3Playback = { ...current, state: 'READY', mediaId: command.mediaId, kind: selected?.kind ?? 'LOCAL', remoteId: selected?.remoteId ?? null, durationMs: selected?.durationMs ?? null, positionMs: 0, startsAtServerMs: null, paused: true };
      } else if (command.type === 'PLAY') {
        p3Playback = { ...current, state: 'PLAYING', mediaId: current.mediaId ?? p3SelectedMediaId, startsAtServerMs: command.startsAtServerMs ?? Date.now(), paused: false };
      } else if (command.type === 'PAUSE') {
        p3Playback = { ...current, state: 'PAUSED', positionMs: command.positionMs ?? current.positionMs, startsAtServerMs: null, paused: true };
      } else if (command.type === 'SEEK') {
        p3Playback = { ...current, state: 'PLAYING', positionMs: command.positionMs, startsAtServerMs: Date.now(), paused: false };
      } else {
        p3Playback = { ...current, state: 'READY', positionMs: 0, startsAtServerMs: null, paused: true };
      }
      p3Revision += 1;
      return Promise.resolve(p3Ack());
    }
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
    if (p3Mock && p3Fixture) {
      p3CrowdVariant = variant;
      p3Revision += 1;
      return Promise.resolve(p3Ack());
    }
    return request<CinemaAck>('/api/cinema/crowd', token, {
      method: 'PATCH', body: JSON.stringify({ commandId: crypto.randomUUID(), expectedRevision: revision, variant }),
    });
  },
  setFx(token: string, patch: Partial<CinemaFxSettings>, revision: number) {
    if (p3Mock && p3Fixture && !p3NetworkFx) {
      if (revision !== p3Revision) throw new ApiError('Trạng thái Cinema vừa thay đổi. Hãy thử lại.', 409, 'STALE_REVISION');
      p3Fx = { ...p3Fx, ...patch };
      p3Revision += 1;
      return Promise.resolve(p3Ack());
    }
    return request<CinemaAck>('/api/cinema/fx', token, {
      method: 'PATCH', body: JSON.stringify({ ...patch, commandId: crypto.randomUUID(), expectedRevision: revision }),
    }).then((ack) => {
      if (p3NetworkFx && ack.ok) {
        p3Fx = { ...p3Fx, ...patch };
        p3Revision += 1;
      }
      return p3NetworkFx ? { ...ack, revision: p3Revision } : ack;
    });
  },
  setBackground(token: string, mediaId: string | null, revision: number) {
    if (p3Mock && p3Fixture) {
      if (revision !== p3Revision) throw new ApiError('Trạng thái Cinema vừa thay đổi. Hãy thử lại.', 409, 'STALE_REVISION');
      if (mediaId && !p3Fixture.media.some((item) => item.id === mediaId)) {
        throw new ApiError('Video nền không còn trong thư viện.', 409, 'CINEMA_BACKGROUND_MEDIA_NOT_FOUND');
      }
      const selectedBackground = mediaId ? p3Fixture.media.find((item) => item.id === mediaId) : null;
      if (selectedBackground && selectedBackground.usage !== 'BACKGROUND')
        throw new ApiError('Video này chưa thuộc mục video nền.', 409, 'CINEMA_MEDIA_NOT_BACKGROUND');
      if (selectedBackground && selectedBackground.kind !== 'LOCAL')
        throw new ApiError('Chỉ video local mới dùng làm nền.', 409, 'CINEMA_BACKGROUND_LOCAL_ONLY');
      p3BackgroundMediaId = mediaId;
      p3Revision += 1;
      return Promise.resolve(p3Ack());
    }
    const command: CinemaBackgroundCommand = { commandId: crypto.randomUUID(), expectedRevision: revision, mediaId };
    return request<CinemaAck>('/api/cinema/background', token, { method: 'POST', body: JSON.stringify(command) });
  },
  setLoop(token: string, loop: boolean, revision: number) {
    if (p3Mock) {
      if (revision !== p3Revision) throw new ApiError('Trạng thái Cinema vừa thay đổi. Hãy thử lại.', 409, 'STALE_REVISION');
      p3Loop = loop;
      p3Revision += 1;
      return Promise.resolve(p3Ack());
    }
    const command: CinemaLoopCommand = { commandId: crypto.randomUUID(), expectedRevision: revision, loop };
    return request<CinemaAck>('/api/cinema/loop', token, { method: 'PATCH', body: JSON.stringify(command) });
  },
  setHype(token: string, enabled: boolean, revision: number) {
    if (p3Mock) {
      if (revision !== p3Revision) throw new ApiError('Trạng thái Cinema vừa thay đổi. Hãy thử lại.', 409, 'STALE_REVISION');
      p3HypeEnabled = enabled;
      if (!enabled) {
        p3HypePartyUntilMs = null;
        p3HypeRestUntilMs = null;
      }
      p3Revision += 1;
      return Promise.resolve(p3Ack());
    }
    return p3Request<CinemaAck>('/api/cinema/hype', token, {
      method: 'POST', body: JSON.stringify({ commandId: crypto.randomUUID(), expectedRevision: revision, enabled }),
    });
  },
  setHypeLed(token: string, patch: Partial<CinemaHypeLedSettings>, revision: number) {
    if (p3Mock) {
      if (revision !== p3Revision) throw new ApiError('Trạng thái Cinema vừa thay đổi. Hãy thử lại.', 409, 'STALE_REVISION');
      p3HypeLed = { ...p3HypeLed, ...patch };
      p3Revision += 1;
      return Promise.resolve(p3Ack());
    }
    return p3Request<CinemaAck>('/api/cinema/hype/led', token, {
      method: 'POST', body: JSON.stringify({ commandId: crypto.randomUUID(), expectedRevision: revision, ...patch }),
    });
  },
  startHypeParty(token: string | null, revision: number) {
    const command = { commandId: crypto.randomUUID(), expectedRevision: revision };
    if (p3Mock) {
      if (revision !== p3Revision) throw new ApiError('Trạng thái Cinema vừa thay đổi. Hãy thử lại.', 409, 'STALE_REVISION');
      if (!p3HypeEnabled) throw new ApiError('Bật Quẩy trước.', 409, 'HYPE_DISABLED');
      const now = Date.now();
      if (p3HypePartyUntilMs !== null && p3HypePartyUntilMs > now)
        throw new ApiError(`Đang quẩy · ${Math.ceil((p3HypePartyUntilMs - now) / 1_000)}s`, 409, 'HYPE_PARTY_ACTIVE');
      p3HypePartyUntilMs = now + 10_000;
      p3HypeRestUntilMs = now + 40_000;
      p3Revision += 1;
      return Promise.resolve(p3Ack());
    }
    return p3Request<CinemaAck>('/api/cinema/hype/party', token ?? '', {
      method: 'POST', body: JSON.stringify(command),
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
  getTopLikes(token?: string) {
    if (p3Mock) return Promise.resolve({ leaders: [], approximate: true, refreshedEveryMs: 5_000 });
    if (!token) return Promise.resolve({ leaders: [], approximate: true, refreshedEveryMs: 5_000 });
    return request<{ leaders: CinemaLikeLeader[]; approximate: boolean; refreshedEveryMs: number }>('/api/cinema/likes/top', token);
  },
  resetLikes(token: string, revision: number) {
    return request<CinemaAck>('/api/cinema/likes/reset', token, {
      method: 'POST', body: JSON.stringify({ commandId: crypto.randomUUID(), expectedRevision: revision }),
    });
  },
  importMedia(token: string, file: File, onProgress?: (received: number, total: number) => void, signal?: AbortSignal, usage: CinemaMediaUsage = 'PLAYBACK') {
    return new Promise<CinemaMediaRecord>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      const cleanup = () => signal?.removeEventListener('abort', abort);
      const abort = () => xhr.abort();
      xhr.open('POST', '/api/cinema/media/import');
      xhr.setRequestHeader('Content-Type', 'application/x-cinema-video');
      xhr.setRequestHeader('X-File-Name', encodeURIComponent(file.name));
      xhr.setRequestHeader('X-Media-Label', encodeURIComponent(file.name));
      xhr.setRequestHeader('X-Media-Usage', usage);
      if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) onProgress?.(event.loaded, event.total);
        else onProgress?.(event.loaded, file.size);
      };
      xhr.onerror = () => { cleanup(); reject(new ApiError('Mất kết nối khi tải video.', 0)); };
      xhr.onabort = () => { cleanup(); reject(new DOMException('Đã huỷ tải video.', 'AbortError')); };
      xhr.onload = () => {
        cleanup();
        let body: { media?: CinemaMediaRecord; code?: string; message?: string } = {};
        try { body = JSON.parse(xhr.responseText) as typeof body; } catch { /* keep the normal response error below */ }
        if (xhr.status < 200 || xhr.status >= 300 || !body.media) {
          reject(new ApiError(body.message ?? `Không nhập được video (${xhr.status}).`, xhr.status, body.code, body));
          return;
        }
        if (p3Mock && p3Fixture && !p3Fixture.media.some((item) => item.id === body.media?.id)) {
          p3Fixture.media = [...p3Fixture.media, body.media];
          p3Revision += 1;
        }
        resolve(body.media);
      };
      if (signal?.aborted) { abort(); return; }
      signal?.addEventListener('abort', abort, { once: true });
      xhr.send(file);
    });
  },
};

export function cinemaCommandId(prefix = 'cinema') {
  return `${prefix}-${crypto.randomUUID()}`;
}
