import type {
  AdminSnapshot,
  CommandEnvelope,
  CommandResult,
  CreateSessionRequest,
  HudConfig,
  HudConfigUpdate,
  HudImageSlot,
  LoadBoardSnapshot,
  LiveSourceHealth,
  McChatPreset,
  McChatQueueItem,
  OverlayAudioState,
  Question,
  QuestionReview,
  PriorityTopicSettings,
  PriorityTopicSettingsResponse,
  ResolvedTheme,
  SimulatorRequest,
  SystemCheck,
  ThemeManifest,
  ThemeAchievements,
} from '@quiz/contracts';
import {
  CinemaAdminPushPayloadSchema,
  CinemaStatePushPayloadSchema,
  LoadBoardSnapshotSchema,
  type CinemaAdminPushPayload,
  type CinemaStatePushPayload,
} from '@quiz/contracts';
import { shouldAcceptSnapshotSeq } from '../logic';

export type CommandResponse = { status: number; result: CommandResult };
export type SocketStatus = 'connecting' | 'connected' | 'reconnecting' | 'disconnected';
export type CinemaWsUpdate =
  | { kind: 'state'; payload: CinemaStatePushPayload; receivedAtMs: number }
  | { kind: 'admin'; payload: CinemaAdminPushPayload; receivedAtMs: number }
  | { kind: 'status'; status: SocketStatus };
export type LoadBoardWsUpdate = { payload: LoadBoardSnapshot; receivedAtMs: number };

export function shouldAcceptCinemaWsRevision(currentRevision: number, incomingRevision: number): boolean {
  return Number.isSafeInteger(incomingRevision) && incomingRevision >= currentRevision;
}

export function shouldMarkCinemaPushSeen(update: { kind: CinemaWsUpdate['kind']; revision?: number }, currentStateRevision: number): boolean {
  return update.kind === 'state' && update.revision !== undefined
    && shouldAcceptCinemaWsRevision(currentStateRevision, update.revision);
}

export function shouldAcceptLoadBoardWsSeq(currentSeq: number, incomingSeq: number): boolean {
  return Number.isSafeInteger(incomingSeq) && incomingSeq >= 0 && incomingSeq >= currentSeq;
}
export type SourceControlAction = 'CONNECT' | 'DISCONNECT' | 'RECONNECT';
export type SystemChecksResponse = {
  checks: SystemCheck[];
  live: LiveSourceHealth | null;
  overlay: { clients: number; lastAck: { stateVersion: number; atMs: number } | null; audioState?: OverlayAudioState | null };
};
export type McVoiceStatusCode = 'READY' | 'MISSING_CONFIG' | 'AUTH_ERROR' | 'UNREACHABLE' | 'CHECKING';
export type PreflightResponse = {
  checks: Array<{ id: string; label: string; status: 'PASS' | 'FAIL' | 'WARN'; reason: string }>;
  mcVoiceStatus?: McVoiceStatusCode;
};
export type SelfTestResponse = { ok: boolean; mockComment: boolean; engineRecorded: boolean; detail: string; durationMs: number };
export type HealthResponse = { ok: boolean; contractVersion: number; sessionId: string | null };
export type HudImageUploadResponse = {
  image: { id: string; width: number; height: number; mimeType: string };
  config: HudConfig;
};
export type AdminThemeItem = { id: string; name: string; valid: boolean; error?: string; active: boolean };
export type AdminThemesResponse = { themes: AdminThemeItem[]; activeThemeId: string | null; themeVersion: number };
export type SetActiveThemeResponse = { theme: ResolvedTheme; activeThemeId: string | null; themeVersion: number };
export type StreamDelayMode = 'AUTO' | 'MANUAL';
export type StreamDelaySnapshot = {
  mode: StreamDelayMode;
  nextQuestionDelayMs: number;
  activeQuestionDelayMs: number | null;
  manualDelayMs: number;
};
export type UpdateStreamDelaySettings = { mode: StreamDelayMode; manualDelayMs?: number };
export type UpdateStreamDelayResponse = { ok: true; streamDelay: StreamDelaySnapshot };
export type ThemeAchievementsResponse = { themeId: string; achievements: ThemeAchievements; themeVersion: number };
export type SaveThemeAchievementsResponse = ThemeAchievementsResponse & { theme: ResolvedTheme; backup: string };
export type AdminRoundWinner = {
  sessionId: string;
  sessionName: string;
  roundId: string;
  roundNumber: number;
  roundStatus: string;
  endedAtMs: number | null;
  rank: number;
  source: string;
  displayName: string;
  uniqueId: string | null;
  sourceUserId: string;
  score: number;
  correctCount: number;
};
export type AdminWinnersResponse = { winners: AdminRoundWinner[] };
export type QuestionSheetImportIssue = { rowNumber: number; questionId: string; message: string };
export type QuestionSheetImportChange = { field: string; before: string; after: string };
export type QuestionSheetImportOperation =
  | { kind: 'add'; rowNumber: number; after: Question; topicName: string }
  | { kind: 'edit'; rowNumber: number; before: Question; after: Question; changes: QuestionSheetImportChange[] }
  | { kind: 'delete'; rowNumber: number; before: Question };
export type QuestionSheetImportPlan = {
  workbookName: string;
  packId: string | null;
  topicsToCreate: Array<{ id: string; packId: string; name: string }>;
  correctAnswerChanges: number;
  tooLongWarnings: QuestionSheetImportIssue[];
  counts: { keep: number; edit: number; delete: number; add: number; unknown: number };
  errors: QuestionSheetImportIssue[];
  warnings: QuestionSheetImportIssue[];
  operations: QuestionSheetImportOperation[];
};
export type QuestionSheetImportPreview = { token: string; expiresAtMs: number; plan: QuestionSheetImportPlan };
export type QuestionSheetImportResult = { added: number; edited: number; archived: number; backupPath: string | null };

export interface DashboardClient {
  getHealth(): Promise<HealthResponse>;
  currentSession(): Promise<string | null>;
  createSession(token: string, request: CreateSessionRequest): Promise<{ sessionId: string; snapshot: AdminSnapshot }>;
  getState(token: string, sessionId: string): Promise<AdminSnapshot>;
  sendCommand(token: string, sessionId: string, envelope: CommandEnvelope): Promise<CommandResponse>;
  controlSimulator(token: string, sessionId: string, request: SimulatorRequest): Promise<{ ok: boolean; running: boolean; players: number }>;
  controlConnection(token: string, sessionId: string, action: 'LOSE' | 'RESTORE'): Promise<{ ok: boolean; status: string }>;
  controlSource(token: string, sessionId: string, action: SourceControlAction): Promise<{ ok: boolean; health: LiveSourceHealth }>;
  sendComment(token: string, sessionId: string, comment: { userId: string; displayName: string; text: string }): Promise<{ ok: boolean }>;
  sendMcChat(token: string, sessionId: string, request: { text: string; speak: boolean }): Promise<{ ok: boolean; item: McChatQueueItem }>;
  cancelMcChat(token: string, sessionId: string, chatId: string): Promise<{ ok: boolean; item: McChatQueueItem }>;
  useMcChatTextFallback(token: string, sessionId: string, chatId: string): Promise<{ ok: boolean; item: McChatQueueItem }>;
  getMcChatPresets(token: string): Promise<{ presets: McChatPreset[] }>;
  addMcChatPreset(token: string, text: string): Promise<{ ok: boolean; presets: McChatPreset[] }>;
  deleteMcChatPreset(token: string, presetId: string): Promise<{ ok: boolean; presets: McChatPreset[] }>;
  getQuestions(token: string): Promise<Question[]>;
  getQuestionSheetImportEnabled(token: string): Promise<boolean>;
  previewQuestionSheetImport(token: string, url: string): Promise<QuestionSheetImportPreview>;
  applyQuestionSheetImport(token: string, previewToken: string): Promise<QuestionSheetImportResult>;
  downloadQuestionSheetImportTemplate(token: string): Promise<Blob>;
  getPriorityTopicSettings(token: string): Promise<PriorityTopicSettingsResponse>;
  savePriorityTopicSettings(token: string, settings: PriorityTopicSettings): Promise<PriorityTopicSettingsResponse>;
  reviewQuestion(token: string, questionId: string, decision: QuestionReview['decision'], reason?: string): Promise<{ ok: boolean; question: Question }>;
  getSystemChecks(token: string): Promise<SystemChecksResponse>;
  getPreflight(token: string, options?: { includeMcVoiceStatus?: boolean }): Promise<PreflightResponse>;
  runSystemSelfTest(token: string): Promise<SelfTestResponse>;
  getHud(): Promise<HudConfig>;
  saveHud(token: string, update: HudConfigUpdate): Promise<HudConfig>;
  uploadHudImage(token: string, slot: HudImageSlot, file: File): Promise<HudImageUploadResponse>;
  resetHud(token: string): Promise<HudConfig>;
  getThemes(token: string): Promise<AdminThemesResponse>;
  getResolvedTheme(token: string, themeId: string): Promise<ResolvedTheme>;
  getActiveTheme(): Promise<ResolvedTheme>;
  reloadThemes(token: string): Promise<AdminThemesResponse>;
  setActiveTheme(token: string, themeId: string): Promise<SetActiveThemeResponse>;
  getThemeManifest(token: string, themeId: string): Promise<ThemeManifest>;
  updateStreamDelaySettings(token: string, sessionId: string, update: UpdateStreamDelaySettings): Promise<UpdateStreamDelayResponse>;
  getThemeAchievements(token: string, themeId: string): Promise<ThemeAchievementsResponse>;
  saveThemeAchievements(token: string, themeId: string, achievements: ThemeAchievements): Promise<SaveThemeAchievementsResponse>;
  getRoundWinners(token: string): Promise<AdminWinnersResponse>;
  subscribe(token: string, onSnapshot: (snapshot: AdminSnapshot, serverTimeMs: number) => void, onStatus: (status: SocketStatus) => void): () => void;
  /** Local observer of Cinema messages from the same /ws subscription; does not open another socket. */
  subscribeCinema?(onUpdate: (update: CinemaWsUpdate) => void): () => void;
  /** Local observer of load-board messages from the same authenticated /ws subscription. */
  subscribeLoadBoard?(onUpdate: (update: LoadBoardWsUpdate) => void): () => void;
}

const cinemaWsListeners = new Set<(update: CinemaWsUpdate) => void>();
let latestCinemaStateUpdate: Extract<CinemaWsUpdate, { kind: 'state' }> | null = null;
let latestCinemaAdminUpdate: Extract<CinemaWsUpdate, { kind: 'admin' }> | null = null;
let latestCinemaSocketStatus: SocketStatus = 'disconnected';
const loadBoardWsListeners = new Set<(update: LoadBoardWsUpdate) => void>();
let latestLoadBoardUpdate: LoadBoardWsUpdate | null = null;

function publishCinemaUpdate(update: CinemaWsUpdate) {
  if (update.kind === 'state') latestCinemaStateUpdate = update;
  else if (update.kind === 'admin') latestCinemaAdminUpdate = update;
  else latestCinemaSocketStatus = update.status;
  for (const listener of cinemaWsListeners) listener(update);
}

function publishLoadBoardUpdate(update: LoadBoardWsUpdate) {
  latestLoadBoardUpdate = update;
  for (const listener of loadBoardWsListeners) listener(update);
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function jsonRequest<T>(path: string, token: string | null, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  const response = await fetch(path, { ...init, headers });
  const body = await response.json().catch(() => ({})) as Record<string, unknown>;
  if (!response.ok) {
    throw new ApiError(
      typeof body.message === 'string' ? body.message : `Yêu cầu thất bại (${response.status}).`,
      response.status,
      typeof body.code === 'string' ? body.code : undefined,
      body,
    );
  }
  return body as T;
}

async function blobRequest(path: string, token: string): Promise<Blob> {
  const response = await fetch(path, { headers: { Authorization: `Bearer ${token}` } });
  if (!response.ok) {
    const body = await response.json().catch(() => ({})) as Record<string, unknown>;
    throw new ApiError(
      typeof body.message === 'string' ? body.message : `Yêu cầu thất bại (${response.status}).`,
      response.status,
      typeof body.code === 'string' ? body.code : undefined,
      body,
    );
  }
  return response.blob();
}

export const apiClient: DashboardClient = {
  getHealth() {
    return jsonRequest('/health', null);
  },

  async currentSession() {
    const result = await jsonRequest<{ sessionId: string | null }>('/api/sessions/current', null);
    return result.sessionId;
  },

  createSession(token, request) {
    return jsonRequest('/api/sessions', token, { method: 'POST', body: JSON.stringify(request) });
  },

  getState(token, sessionId) {
    return jsonRequest(`/api/sessions/${encodeURIComponent(sessionId)}/state`, token);
  },

  async sendCommand(token, sessionId, envelope) {
    const response = await fetch(`/api/sessions/${encodeURIComponent(sessionId)}/commands`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(envelope),
    });
    const result = await response.json().catch(() => null) as CommandResult | null;
    if (!result || typeof result !== 'object' || !('ok' in result)) {
      throw new ApiError('Không đọc được phản hồi từ máy chủ.', response.status);
    }
    return { status: response.status, result };
  },

  controlSimulator(token, sessionId, request) {
    return jsonRequest(`/api/sessions/${encodeURIComponent(sessionId)}/simulator`, token, {
      method: 'POST', body: JSON.stringify(request),
    });
  },

  controlConnection(token, sessionId, action) {
    return jsonRequest(`/api/sessions/${encodeURIComponent(sessionId)}/connection`, token, {
      method: 'POST', body: JSON.stringify({ action }),
    });
  },

  controlSource(token, sessionId, action) {
    return jsonRequest(`/api/sessions/${encodeURIComponent(sessionId)}/source`, token, {
      method: 'POST', body: JSON.stringify({ action }),
    });
  },

  sendComment(token, sessionId, comment) {
    return jsonRequest(`/api/sessions/${encodeURIComponent(sessionId)}/comments`, token, {
      method: 'POST', body: JSON.stringify(comment),
    });
  },

  sendMcChat(token, sessionId, request) {
    return jsonRequest(`/api/sessions/${encodeURIComponent(sessionId)}/mc-chat`, token, {
      method: 'POST', body: JSON.stringify(request),
    });
  },

  cancelMcChat(token, sessionId, chatId) {
    return jsonRequest(`/api/sessions/${encodeURIComponent(sessionId)}/mc-chat/${encodeURIComponent(chatId)}/cancel`, token, {
      method: 'POST', body: '{}',
    });
  },

  useMcChatTextFallback(token, sessionId, chatId) {
    return jsonRequest(`/api/sessions/${encodeURIComponent(sessionId)}/mc-chat/${encodeURIComponent(chatId)}/fallback`, token, {
      method: 'POST', body: '{}',
    });
  },

  getMcChatPresets(token) {
    return jsonRequest('/api/mc-chat-presets', token);
  },

  addMcChatPreset(token, text) {
    return jsonRequest('/api/mc-chat-presets', token, { method: 'POST', body: JSON.stringify({ text }) });
  },

  deleteMcChatPreset(token, presetId) {
    return jsonRequest(`/api/mc-chat-presets/${encodeURIComponent(presetId)}`, token, { method: 'DELETE' });
  },

  getQuestions(token) {
    return jsonRequest('/api/questions', token);
  },

  async getQuestionSheetImportEnabled(token) {
    try {
      const result = await jsonRequest<{ enabled: boolean }>('/api/admin/questions/sheet-import/status', token);
      return result.enabled;
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) return false;
      throw error;
    }
  },

  previewQuestionSheetImport(token, url) {
    return jsonRequest('/api/admin/questions/sheet-import/preview', token, {
      method: 'POST', body: JSON.stringify({ url }),
    });
  },

  async applyQuestionSheetImport(token, previewToken) {
    const response = await jsonRequest<{ result: QuestionSheetImportResult }>('/api/admin/questions/sheet-import/apply', token, {
      method: 'POST', body: JSON.stringify({ token: previewToken }),
    });
    return response.result;
  },

  downloadQuestionSheetImportTemplate(token) {
    return blobRequest('/api/admin/questions/sheet-import/template', token);
  },

  getPriorityTopicSettings(token) {
    return jsonRequest('/api/admin/priority-topic-settings', token);
  },

  savePriorityTopicSettings(token, settings) {
    return jsonRequest('/api/admin/priority-topic-settings', token, { method: 'PUT', body: JSON.stringify(settings) });
  },

  reviewQuestion(token, questionId, decision, reason) {
    return jsonRequest(`/api/questions/${encodeURIComponent(questionId)}/approve`, token, {
      method: 'POST', body: JSON.stringify({ decision, ...(reason ? { reason } : {}) }),
    });
  },

  getSystemChecks(token) {
    return jsonRequest('/api/system/checks', token);
  },

  getPreflight(token, options) {
    const query = options?.includeMcVoiceStatus ? '?includeMcVoiceStatus=1' : '';
    return jsonRequest(`/api/preflight${query}`, token);
  },

  runSystemSelfTest(token) {
    return jsonRequest('/api/system/selftest', token, { method: 'POST', body: '{}' });
  },

  getHud() {
    return jsonRequest('/api/hud', null);
  },

  saveHud(token, update) {
    return jsonRequest('/api/hud', token, { method: 'PUT', body: JSON.stringify(update) });
  },

  async uploadHudImage(token, slot, file) {
    const headers = new Headers({ 'Content-Type': file.type || 'application/octet-stream' });
    if (token) headers.set('Authorization', `Bearer ${token}`);
    const response = await fetch(`/api/hud/images?slot=${encodeURIComponent(slot)}`, {
      method: 'POST',
      headers,
      body: file,
    });
    const body = await response.json().catch(() => null) as HudImageUploadResponse | { code?: string; message?: string } | null;
    if (!response.ok || !body || !('config' in body)) {
      const error = body && 'message' in body && typeof body.message === 'string' ? body.message : `Tải ảnh thất bại (${response.status}).`;
      throw new ApiError(error, response.status, body && 'code' in body ? body.code : undefined, body);
    }
    return body;
  },

  resetHud(token) {
    return jsonRequest('/api/hud/reset', token, { method: 'POST', body: '{}' });
  },

  getThemes(token) {
    return jsonRequest('/api/admin/themes', token);
  },

  getResolvedTheme(token, themeId) {
    return jsonRequest(`/api/admin/themes/${encodeURIComponent(themeId)}/resolved`, token);
  },

  getActiveTheme() {
    return jsonRequest('/api/theme', null);
  },

  reloadThemes(token) {
    return jsonRequest('/api/admin/themes/reload', token, { method: 'POST', body: '{}' });
  },

  setActiveTheme(token, themeId) {
    return jsonRequest('/api/admin/themes/active', token, { method: 'PUT', body: JSON.stringify({ themeId }) });
  },

  getThemeManifest(token, themeId) {
    return jsonRequest(`/api/admin/themes/${encodeURIComponent(themeId)}/manifest`, token);
  },

  updateStreamDelaySettings(token, sessionId, update) {
    return jsonRequest(`/api/sessions/${encodeURIComponent(sessionId)}/stream-delay`, token, {
      method: 'PATCH', body: JSON.stringify(update),
    });
  },

  getThemeAchievements(token, themeId) {
    return jsonRequest(`/api/admin/themes/${encodeURIComponent(themeId)}/achievements`, token);
  },

  getRoundWinners(token) {
    return jsonRequest('/api/admin/winners', token);
  },

  subscribeCinema(onUpdate) {
    cinemaWsListeners.add(onUpdate);
    onUpdate({ kind: 'status', status: latestCinemaSocketStatus });
    if (latestCinemaStateUpdate) onUpdate(latestCinemaStateUpdate);
    if (latestCinemaAdminUpdate) onUpdate(latestCinemaAdminUpdate);
    return () => { cinemaWsListeners.delete(onUpdate); };
  },

  subscribeLoadBoard(onUpdate) {
    loadBoardWsListeners.add(onUpdate);
    if (latestLoadBoardUpdate) onUpdate(latestLoadBoardUpdate);
    return () => { loadBoardWsListeners.delete(onUpdate); };
  },

  saveThemeAchievements(token, themeId, achievements) {
    return jsonRequest(`/api/admin/themes/${encodeURIComponent(themeId)}/achievements`, token, {
      method: 'PUT', body: JSON.stringify({ achievements }),
    });
  },

  subscribe(token, onSnapshot, onStatus) {
    let socket: WebSocket | null = null;
    let timer = 0;
    let delay = 500;
    let closed = false;
    let latestVersion = -1;
    let latestSeq: number | null = null;
    let latestSessionId: string | null = null;
    let awaitingFreshSnapshot = true;
    let latestCinemaRevision = -1;
    let latestCinemaAdminRevision = -1;
    let latestLoadBoardSeq = -1;
    const reportStatus = (status: SocketStatus) => {
      onStatus(status);
      publishCinemaUpdate({ kind: 'status', status });
    };

    const connect = () => {
      if (closed) return;
      reportStatus(delay > 500 ? 'reconnecting' : 'connecting');
      const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
      const currentSocket = new WebSocket(`${protocol}//${location.host}/ws`);
      socket = currentSocket;
      currentSocket.onopen = () => {
        if (socket !== currentSocket) return;
        awaitingFreshSnapshot = true;
        latestCinemaRevision = -1;
        latestCinemaAdminRevision = -1;
        latestLoadBoardSeq = -1;
        reportStatus('connected');
        currentSocket.send(JSON.stringify({ type: 'HELLO', role: 'admin', token, lastStateVersion: latestVersion >= 0 ? latestVersion : undefined }));
      };
      currentSocket.onmessage = (event) => {
        try {
          const message = JSON.parse(String(event.data)) as { type?: string; seq?: number; payload?: unknown; serverTimeMs?: number };
          if (socket !== currentSocket || typeof message.seq !== 'number' || !Number.isSafeInteger(message.seq)) return;
          if (message.type === 'CINEMA_STATE') {
            const parsed = CinemaStatePushPayloadSchema.safeParse(message.payload);
            if (!parsed.success || !shouldAcceptCinemaWsRevision(latestCinemaRevision, parsed.data.revision)) return;
            latestCinemaRevision = parsed.data.revision;
            publishCinemaUpdate({ kind: 'state', payload: parsed.data, receivedAtMs: Date.now() });
            return;
          }
          if (message.type === 'CINEMA_ADMIN') {
            const parsed = CinemaAdminPushPayloadSchema.safeParse(message.payload);
            if (!parsed.success || !shouldAcceptCinemaWsRevision(latestCinemaAdminRevision, parsed.data.revision)) return;
            latestCinemaAdminRevision = parsed.data.revision;
            publishCinemaUpdate({ kind: 'admin', payload: parsed.data, receivedAtMs: Date.now() });
            return;
          }
          if (message.type === 'LOAD_BOARD') {
            const parsed = LoadBoardSnapshotSchema.safeParse(message.payload);
            if (!parsed.success || !shouldAcceptLoadBoardWsSeq(latestLoadBoardSeq, message.seq)) return;
            latestLoadBoardSeq = message.seq;
            publishLoadBoardUpdate({ payload: parsed.data, receivedAtMs: Date.now() });
            return;
          }
          if (message.type !== 'ADMIN_SNAPSHOT' || !message.payload || typeof message.serverTimeMs !== 'number') return;
          const payload = message.payload as AdminSnapshot;
          if (!payload.public || typeof payload.public.sessionId !== 'string') return;
          const sessionId = payload.public.sessionId;
          const sessionChanged = latestSessionId !== null && sessionId !== latestSessionId;
          if (!shouldAcceptSnapshotSeq(latestSeq, message.seq, awaitingFreshSnapshot, sessionChanged)) return;
          const version = payload.public.stateVersion;
          if (!awaitingFreshSnapshot && !sessionChanged && version < latestVersion) return;
          latestSeq = message.seq;
          latestSessionId = sessionId;
          awaitingFreshSnapshot = false;
          latestVersion = version;
          delay = 500;
          onSnapshot(payload, message.serverTimeMs);
        } catch {
          // Ignore malformed or unrelated server messages.
        }
      };
      currentSocket.onerror = () => currentSocket.close();
      currentSocket.onclose = () => {
        if (closed) return;
        if (socket !== currentSocket) return;
        reportStatus('reconnecting');
        timer = window.setTimeout(connect, delay);
        delay = Math.min(5_000, delay * 2);
      };
    };
    connect();
    return () => {
      closed = true;
      window.clearTimeout(timer);
      socket?.close();
      reportStatus('disconnected');
    };
  },
};
