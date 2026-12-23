import { randomBytes, timingSafeEqual } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { monitorEventLoopDelay } from 'node:perf_hooks';
import type { CinemaLiveConnection, LoadBoardLevelTransition, LoadBoardSnapshot } from '@quiz/contracts';
import { LoadBoardHistory, LoadBoardPublisher } from './load/load-board-publisher';
import { LoadLevelController, loadL3RssThresholdFromEnv } from './load/load-level-controller';
import Fastify, { type FastifyInstance, type FastifyReply, type FastifyRequest } from 'fastify';
import websocket from '@fastify/websocket';
import type { WebSocket } from 'ws';
import { z } from 'zod';
import {
  CONTRACT_VERSION,
  LoadLevelOverrideRequestSchema,
  ClientAckSchema,
  ClientHelloSchema,
  CommandEnvelopeSchema,
  CreateSessionRequestSchema,
  HudConfigUpdateSchema,
  HudImageSlotSchema,
  AchievementDisplayUpdateSchema,
  McVoicePreGenerateRequestSchema,
  McChatPresetRequestSchema,
  McVoiceEventSchema,
  McVoiceSettingsUpdateSchema,
  McVoiceTestRequestSchema,
  MC_VOICE_POLICY_VERSION,
  ThemeAchievementsSchema,
  QuestionReviewSchema,
  DEFAULT_DIFFICULTY_TARGETS,
  DEFAULT_PRIORITY_SHARE,
  DEFAULT_PRIORITY_TOPIC_NAMES,
  PRIORITY_TOPIC_SETTINGS_KEY,
  PriorityTopicSettingsSchema,
  questionLengthWarnings,
  QUESTION_DISPLAY_LIMITS,
  SimulatorRequestSchema,
  UpdateStreamDelaySettingsSchema,
  type AppMode,
  type CinemaSnapshot,
  type OverlayAudioState,
  type PublicSnapshot,
  type WsMessage,
  type WsPayloads,
} from '@quiz/contracts';
import { formatDifficultyCounts, isEligible, planPreferredDifficultyCounts } from '@quiz/quiz-core';
import { MockAdapter, TikTokLiveAdapter, TikTokRawCommentRecorder, type LiveAdapter, type Scheduler } from '@quiz/live-adapters';
import type { Store } from '@quiz/persistence';
import {
  NameFilterStore,
  NameFilterAllowReviewSchema,
  NameFilterCustomRuleSchema,
  NameFilterExceptionSchema,
  NameFilterOfficialAccountSchema,
  NameFilterUpdateSchema,
  NameFilterVisibilitySchema,
} from './name-filter-store';
import type { SessionConfig, SystemCheck } from '@quiz/contracts';
import { ModeError, SessionRuntime, type Outgoing } from './runtime';
import { runPipelineSelfTest, type SelfTestResult } from './selftest';
import { serveAssets, serveSpa } from './static';
import { ThemeStore, ThemeStoreError } from './theme-store';
import { McVoiceCache } from './voice/cache';
import { McVoicePreGenerateManager } from './voice/pre-generate';
import { EnvironmentMcVoiceCredentialStore, mcVoiceSettingsForEvent, McVoiceProviderError, type McVoiceAuthCheckResult, type McVoiceCredentialStore, type McVoiceProfile } from './voice/types';
import { McVoiceService } from './voice/service';
import { McChatPresetStore } from './mc-chat-presets';
import { McDirector } from './mc/mc-director';
import { questionVoiceScripts } from './voice/question-script';
import { containsPlayerIdentity } from './voice/safety';
import { traceBenchOperation } from './bench-profiler';
import { preflightAssets } from './preflight-assets';
import { commentSourcePreflight, overlayAckPreflight, overlayAudioPreflight } from './preflight-health';
import { HudConfigError, HudConfigStore, MAX_HUD_IMAGE_BYTES } from './hud-config';
import { AchievementDisplayStore } from './achievement-display';
import {
  recordOverlayAck,
  registerOverlaySession,
  removeOverlaySession,
  summarizeOverlaySessions,
  type OverlaySession,
} from './overlay-sessions';
import { CinemaRuntime } from './cinema/cinema-runtime';
import { CinemaMockLikeLoad } from './cinema/mock-like-load';
import { CinemaCharacterEnricher, loadCinemaBackSpriteIds } from './cinema/character-enrichment';
import { CinemaMediaLibrary } from './cinema/media-library';
import { CinemaMediaLinkJobs } from './cinema/media-link-jobs';
import { CinemaBeatAnalysis } from './cinema/beat-analysis';
import { DriveMediaProxy } from './cinema/drive-media-proxy';
import { shouldAllowPrivateMediaLinks } from './cinema/private-media-link-opt-in';
import { registerCinemaRoutes } from './cinema/routes';
import { Audience } from './audience';
import { LiveSession } from './live/live-session';
import { CinemaWsPublisher, type CinemaWsChange } from './cinema/cinema-ws-publisher';
import { ProgramWindowMetricsStore } from './program-window-metrics';

export const DEFAULT_ALLOWED_ORIGINS = [
  'http://127.0.0.1:5173',
  'http://127.0.0.1:5174',
  'http://localhost:5173',
  'http://localhost:5174',
];

export type AppOptions = {
  store: Store;
  scheduler: Scheduler;
  adminToken: string;
  allowedOrigins?: string[];
  /** Mặc định: MOCK → MockAdapter, TIKTOK → TikTokAdapterBlocked. Test có thể thay. */
  adapterFactory?: (mode: 'MOCK' | 'TIKTOK', config: SessionConfig) => LiveAdapter;
  logger?: boolean;
  startedAtMs?: number;
  /** Gốc checkout để đối chiếu hash source với các bản build web. */
  repositoryRoot?: string;
  /** Thư mục bản build (vite build) để phục vụ cùng origin: /dashboard/ và /overlay/ (bộ cài Windows, OBS). */
  webRoots?: { dashboard?: string; overlay?: string; assets?: string };
  /** Kho nhân vật mặc định cho mọi phiên (từ manifest asset cục bộ). */
  characterPool?: readonly string[];
  /** Thư mục chứa hud.json và hud-assets; mặc định cùng thư mục với DB. */
  hudDataDir?: string;
  /** Kho theme; mặc định là themes cạnh DB (build đóng gói truyền data/themes rõ ràng). */
  themesDir?: string;
  /** Cấu hình voice runtime được cấp ngoài repo; khi bỏ trống không gọi provider. */
  mcVoice?: {
    credentials?: McVoiceCredentialStore;
    service?: McVoiceService;
    profile?: McVoiceProfile;
    cache?: McVoiceCache;
    preGenerate?: McVoicePreGenerateManager;
  };
  /** Override thư mục video Cinema khi chạy test; mặc định data/cinema/media cạnh database. */
  cinemaMediaDir?: string;
  /** Cinema is absent from the app surface unless explicitly enabled. */
  cinemaEnabled?: boolean;
};

export type QuizApp = {
  app: FastifyInstance;
  runtime(): SessionRuntime | null;
  /** Khôi phục phiên OPEN mới nhất sau khi khởi động lại tiến trình. */
  recover(): Promise<SessionRuntime | null>;
  close(): Promise<void>;
};

/** Đọc hoặc sinh token admin lần đầu. KHÔNG in token ra log. */
export function loadOrCreateAdminToken(path: string): string {
  if (existsSync(path)) {
    const t = readFileSync(path, 'utf8').trim();
    if (t.length >= 16) return t;
  }
  mkdirSync(dirname(path), { recursive: true });
  const token = randomBytes(24).toString('base64url');
  writeFileSync(path, token + '\n', { encoding: 'utf8', mode: 0o600 });
  return token;
}

function safeEqual(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

function normalizePriorityTopicNames(names: readonly string[]): string[] {
  const seen = new Set<string>();
  return names.map((name) => name.trim()).filter((name) => {
    const normalized = name.normalize('NFKC').toLocaleLowerCase('vi-VN').replace(/\s+/gu, '');
    if (!normalized || seen.has(normalized)) return false;
    seen.add(normalized);
    return true;
  });
}

const MockConnectionSchema = z.object({ action: z.enum(['LOSE', 'RESTORE']) });
const MockCommentSchema = z.object({
  userId: z.string().min(1).max(200),
  displayName: z.string().max(400),
  text: z.string().max(2000),
  eventId: z.string().min(1).max(200).optional(),
  sourceTimestampMs: z.number().finite().optional(),
});
const MockCommentBatchSchema = z.array(MockCommentSchema).min(1).max(1_000);

export async function buildApp(opts: AppOptions): Promise<QuizApp> {
  const { store, scheduler } = opts;
  const cinemaEnabled = opts.cinemaEnabled === true;
  const hudStore = new HudConfigStore(opts.hudDataDir ?? dirname(store.path));
  const achievementDisplayStore = new AchievementDisplayStore(dirname(store.path));
  const mcChatPresetStore = new McChatPresetStore(join(dirname(store.path), 'mc-chat-presets.json'));
  const themeStore = new ThemeStore(opts.themesDir ?? join(dirname(store.path), 'themes'), dirname(store.path));
  const allowed = new Set(opts.allowedOrigins ?? DEFAULT_ALLOWED_ORIGINS);
  const programWindowMetrics = new ProgramWindowMetricsStore(() => scheduler.now());
  const rawCommentRecorder = process.env.TIKTOK_RECORD_RAW_COMMENTS === '1'
    ? new TikTokRawCommentRecorder(join(process.cwd(), 'data'), () => scheduler.now())
    : null;
  // TIKTOK: thư viện cộng đồng tiktok-live-connector — KHÔNG CHÍNH THỨC, người dùng chốt dùng tạm (BOARD #17).
  const adapterFactory =
    opts.adapterFactory ??
    ((mode: 'MOCK' | 'TIKTOK', config: SessionConfig): LiveAdapter =>
      mode === 'MOCK'
        ? new MockAdapter()
        : new TikTokLiveAdapter({
            username: config.tiktokUsername ?? '',
            scheduler,
            ...(process.env.EULER_API_KEY ? { signApiKey: process.env.EULER_API_KEY } : {}),
            ...(rawCommentRecorder ? { recordRawComment: (record) => rawCommentRecorder.record(record) } : {}),
          }));
  const startedAtMs = opts.startedAtMs ?? scheduler.now();
  const repositoryRoot = opts.repositoryRoot ?? process.cwd();
  const currentHeadHash = () => {
    try {
      return execFileSync('git', ['-C', repositoryRoot, 'rev-parse', '--verify', 'HEAD'], {
        encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'],
      }).trim() || null;
    } catch {
      return null;
    }
  };
  const voiceCredentials = opts.mcVoice?.credentials ?? new EnvironmentMcVoiceCredentialStore();
  const voiceService = opts.mcVoice?.service ?? null;
  const voiceProfile = opts.mcVoice?.profile ?? null;
  const mcVoiceRuntime = voiceService && voiceProfile ? { service: voiceService, profile: voiceProfile } : undefined;
  const voiceCache = opts.mcVoice?.cache ?? new McVoiceCache(join(dirname(store.path), 'mc-voice-cache'));
  const voicePreGenerate = opts.mcVoice?.preGenerate ?? (voiceService ? new McVoicePreGenerateManager(voiceService, () => scheduler.now()) : null);
  let mcVoiceAuthStatus: McVoiceAuthCheckResult | null = null;
  let mcVoiceAuthCheckedAtMs: number | null = null;
  let mcVoiceAuthProbe: Promise<void> | null = null;
  let mcVoiceCredentialMissing: boolean | null = null;
  function requestMcVoiceAuthCheck() {
    if (!voiceService || !voiceProfile || mcVoiceAuthProbe) return;
    const now = scheduler.now();
    if (mcVoiceAuthStatus !== null && mcVoiceAuthCheckedAtMs !== null && now - mcVoiceAuthCheckedAtMs < 60_000) return;
    mcVoiceAuthProbe = voiceCredentials.get()
      .then(async (token) => {
        mcVoiceCredentialMissing = !token?.trim();
        mcVoiceAuthStatus = mcVoiceCredentialMissing ? 'AUTH' : await voiceService!.checkAuthentication();
        mcVoiceAuthCheckedAtMs = scheduler.now();
      })
      .catch(() => {
        mcVoiceCredentialMissing = false;
        mcVoiceAuthStatus = 'UNREACHABLE';
        mcVoiceAuthCheckedAtMs = scheduler.now();
      })
      .finally(() => { mcVoiceAuthProbe = null; });
    void mcVoiceAuthProbe;
  }
  type CinemaMcVoiceStatusCode = 'READY' | 'MISSING_CONFIG' | 'AUTH_ERROR' | 'UNREACHABLE' | 'CHECKING';
  function cinemaMcVoiceStatusCode(): CinemaMcVoiceStatusCode {
    if (!voiceService || !voiceProfile) return 'MISSING_CONFIG';
    requestMcVoiceAuthCheck();
    if (mcVoiceAuthStatus === null) return 'CHECKING';
    if (mcVoiceCredentialMissing) return 'MISSING_CONFIG';
    if (mcVoiceAuthStatus === 'OK') return 'READY';
    return mcVoiceAuthStatus === 'AUTH' ? 'AUTH_ERROR' : 'UNREACHABLE';
  }
  const nameFilter = new NameFilterStore(dirname(store.path), { now: () => scheduler.now() });
  // Recheck old local databases before any public snapshot is served. A flagged source name is
  // copied to RAM for the guarded operator channel, then immediately removed from name/history JSON.
  for (const player of store.listPlayers()) {
    const moderated = nameFilter.evaluate(player.displayName, player.id, scheduler.now());
    if (moderated.flagged) nameFilter.rememberFlaggedName(player.id, player.displayName);
    else nameFilter.forgetFlaggedName(player.id);
    if (moderated.safeDisplayName !== player.displayName) {
      store.transaction(() => {
        store.scrubPlayerNameHistory(player.id, [player.displayName], moderated.safeDisplayName);
        store.updatePlayerDisplayName(player.id, moderated.safeDisplayName);
      });
    }
  }
  let primaryOverlayInstanceId: string | null = null;

  const app = Fastify({ logger: opts.logger ?? false, bodyLimit: 256 * 1024 });
  app.addHook('onReady', () => { requestMcVoiceAuthCheck(); });
  if (process.env.QUIZ_BENCH_PROFILE_STEPS === '1') {
    app.addHook('onRoute', (routeOptions) => {
      const route = routeOptions as unknown as {
        method: string | string[];
        url: string;
        handler?: unknown;
        wsHandler?: unknown;
      };
      const method = Array.isArray(route.method) ? route.method.join(',') : route.method;
      const label = `http ${method} ${route.url}`;
      for (const key of ['handler', 'wsHandler'] as const) {
        const handler = route[key];
        if (typeof handler !== 'function') continue;
        route[key] = function (this: unknown, ...args: unknown[]) {
          return traceBenchOperation(label, () => Reflect.apply(handler, this, args));
        };
      }
    });
  }
  app.addContentTypeParser(
    ['application/octet-stream', 'image/png', 'image/jpeg', 'image/webp'],
    { parseAs: 'buffer' },
    (_req, body, done) => done(null, body),
  );
  await app.register(websocket, { options: { maxPayload: 16 * 1024 } });

  let rt: SessionRuntime | null = null;
  let mcDirectorRuntime: SessionRuntime | null = null;
  let currentAdapter: LiveAdapter | null = null;
  let liveSession: LiveSession | null = null;
  let liveSessionConfigKey: string | null = null;
  let liveSessionUsername: string | null = null;
  let unsubscribeLiveStatus: (() => void) | null = null;
  let liveSourceLifecycle = Promise.resolve();
  let appDisposed = false;
  let appStateSequence = 0;
  const audience = new Audience(store);
  const cinemaMedia = new CinemaMediaLibrary(store, opts.cinemaMediaDir ?? join(dirname(store.path), 'cinema', 'media'), () => scheduler.now());
  let cinemaBeatAnalysis: CinemaBeatAnalysis | undefined;
  const allowPrivateCinemaMediaLinks = shouldAllowPrivateMediaLinks(process.env);
  if (cinemaEnabled && allowPrivateCinemaMediaLinks)
    console.warn('[security] E2E-only private Cinema media links are enabled for this run.');
  const cinemaMediaJobs = cinemaEnabled
    ? new CinemaMediaLinkJobs(
      cinemaMedia,
      () => scheduler.now(),
      {
        onChange: () => cinemaWsPublisher.publish('admin'),
        onImported: async (media) => {
          await cinema.prepareImportedMedia(media.id, media.durationMs);
          cinemaBeatAnalysis?.request(media.id);
        },
        ...(allowPrivateCinemaMediaLinks ? { allowPrivateAddressesInTests: true } : {}),
      },
    )
    : undefined;
  const cinemaDriveMedia = cinemaEnabled ? new DriveMediaProxy(cinemaMedia) : undefined;
  const cinemaCharacterEnricher = new CinemaCharacterEnricher(
    loadCinemaBackSpriteIds(opts.webRoots?.assets ?? join(opts.repositoryRoot ?? process.cwd(), 'assets-local')),
    (playerIds) => audience.latestCharacters(playerIds),
  );
  const cinema = new CinemaRuntime(store, cinemaMedia, () => scheduler.now(), () => {
    const snapshot = rt?.publicSnapshot();
    if (!snapshot?.round || ['IDLE', 'LOBBY', 'ROUND_END', 'INTERMISSION', 'VICTORY'].includes(snapshot.state)) return null;
    return { state: snapshot.state, roundNumber: snapshot.round.roundNumber };
  }, (name, playerId) => nameFilter.evaluateTransient(name, playerId, scheduler.now()).safeDisplayName,
  (change) => pushCinemaSnapshots(change), (fn, delayMs) => scheduler.setTimeout(fn, delayMs), (handle) => scheduler.clearTimeout(handle), cinemaEnabled);
  cinemaBeatAnalysis = cinemaEnabled ? new CinemaBeatAnalysis(
    cinemaMedia,
    () => cinema.snapshot(undefined, false).media.state === 'PLAYING',
    { analyzerScriptPath: join(opts.repositoryRoot ?? process.cwd(), 'tools', 'analyze-beats.mjs') },
  ) : undefined;
  const mockLikes = new CinemaMockLikeLoad({
    now: () => scheduler.now(),
    setTimeout: (fn, delayMs) => scheduler.setTimeout(fn, delayMs),
    clearTimeout: (handle) => scheduler.clearTimeout(handle),
    adapter: () => currentAdapter,
    sessionOpen: () => rt?.engine.sessionStatus === 'OPEN' || liveSession?.status === 'CONNECTED',
    cinemaMode: () => cinema.mode === 'CINEMA',
    onChange: () => pushCinemaSnapshots('likes'),
  });
  const voicePlayerIdentities = () => {
    const identities = new Set(rt?.voiceIdentityValues() ?? []);
    // Pre-generation may run before a session exists; still reject identities retained by the local player store.
    for (const player of store.listPlayers()) {
      identities.add(player.id);
      identities.add(player.displayName);
    }
    return [...identities];
  };
  const overlayClients = new Set<WebSocket>();
  const overlaySessions = new Map<WebSocket, OverlaySession>();
  const adminClients = new Set<WebSocket>();
  const loadLevelsEnabled = process.env.QUIZ_LOAD_LEVELS_ENABLED === '1';
  const loadBoardHistory = new LoadBoardHistory();
  const loadBoardEventLoopDelay = monitorEventLoopDelay({ resolution: 20 });
  const loadBoardEventLoopSamples: Array<{ atMs: number; value: number }> = [];
  const loadLevelController = new LoadLevelController(loadL3RssThresholdFromEnv(process.env.QUIZ_LOAD_L3_RSS_MB));
  let lastObservedLoadLevel = loadLevelController.state().level;
  let lastLoadLevelTransition: LoadBoardLevelTransition | null = null;
  let lastLoadBoardSnapshot: LoadBoardSnapshot | null = null;
  if (loadLevelsEnabled) loadBoardEventLoopDelay.enable();
  function beginLoadLevelWarmup() {
    loadLevelController.beginWarmup(scheduler.now());
  }
  function loadBoardMetrics(): { publicMetrics: Omit<LoadBoardSnapshot, 'level' | 'forcedLevel' | 'levelTransition' | 'history'>; eventLoopSampleP99Ms: number | null; eventLoopMaxMs: number | null; eventLoopWindowMs: number } {
    const live = liveSession?.metricsSnapshot();
    const nowMs = scheduler.now();
    const delayNs = loadBoardEventLoopDelay.percentile(99);
    const delayMaxNs = loadBoardEventLoopDelay.max;
    loadBoardEventLoopDelay.reset();
    const eventLoopSampleP99Ms = Number.isFinite(delayNs) && delayNs > 0 ? delayNs / 1_000_000 : null;
    if (eventLoopSampleP99Ms !== null) {
      loadBoardEventLoopSamples.push({ atMs: nowMs, value: eventLoopSampleP99Ms });
      while (loadBoardEventLoopSamples[0] && loadBoardEventLoopSamples[0].atMs < nowMs - 30_000)
        loadBoardEventLoopSamples.shift();
    }
    const recent = [...loadBoardEventLoopSamples].sort((a, b) => a.value - b.value);
    const p99Index = Math.max(0, Math.ceil(recent.length * 0.99) - 1);
    return {
      publicMetrics: {
        viewers: live?.viewerCount ?? null,
        commentsPerSec: live?.commentsPerSecond ?? 0,
        likesPerSec: live?.likesPerSecond ?? 0,
        eventLoopP99Ms: recent[p99Index]?.value ?? null,
        commentQueueLagMs: live?.lastWriteQueueLatencyMs ?? null,
        rssMb: Math.round((process.memoryUsage().rss / (1024 * 1024)) * 10) / 10,
      },
      eventLoopSampleP99Ms,
      eventLoopMaxMs: Number.isFinite(delayMaxNs) && delayMaxNs > 0 ? delayMaxNs / 1_000_000 : null,
      eventLoopWindowMs: loadBoardEventLoopSamples.length > 0
        ? Math.max(0, nowMs - loadBoardEventLoopSamples[0]!.atMs) : 0,
    };
  }

  function captureLoadBoardSnapshot(): LoadBoardSnapshot {
    const serverTimeMs = Math.floor(scheduler.now());
    const { publicMetrics, eventLoopSampleP99Ms, eventLoopMaxMs, eventLoopWindowMs } = loadBoardMetrics();
    const state = loadLevelsEnabled
      ? loadLevelController.sample({ ...publicMetrics, eventLoopP99Ms: eventLoopSampleP99Ms, eventLoopMaxMs, eventLoopWindowMs }, serverTimeMs)
      : { level: 'L0' as const, forcedLevel: null };
    if (loadLevelsEnabled) {
      console.info(`[load-window] ${JSON.stringify({
        t: serverTimeMs,
        level: state.level,
        p99: eventLoopSampleP99Ms,
        max: eventLoopMaxMs,
        queueLag: publicMetrics.commentQueueLagMs,
        rss: publicMetrics.rssMb,
      })}`);
    }
    if (state.level !== lastObservedLoadLevel) {
      lastLoadLevelTransition = {
        atMs: serverTimeMs,
        level: state.level,
        p99: publicMetrics.eventLoopP99Ms,
        max: eventLoopMaxMs,
        queueLag: publicMetrics.commentQueueLagMs,
        rss: publicMetrics.rssMb,
        reason: loadLevelController.transitionReason() ?? 'load-level changed',
      };
      console.info(`[load-level] ${JSON.stringify(lastLoadLevelTransition)}`);
      lastObservedLoadLevel = state.level;
    }
    cinema.setLoadLevel(state.level);
    lastLoadBoardSnapshot = loadBoardHistory.snapshot(serverTimeMs, publicMetrics, {
      ...state,
      levelTransition: lastLoadLevelTransition,
    });
    return lastLoadBoardSnapshot;
  }

  function loadBoardMessage(): WsMessage<'LOAD_BOARD'> {
    const payload = loadLevelsEnabled
      ? (lastLoadBoardSnapshot ?? captureLoadBoardSnapshot())
      : captureLoadBoardSnapshot();
    const serverTimeMs = Math.floor(scheduler.now());
    const message: WsMessage<'LOAD_BOARD'> = rt
      ? rt.wrap('LOAD_BOARD', payload)
      : {
          v: CONTRACT_VERSION, type: 'LOAD_BOARD', seq: ++appStateSequence, sessionId: 'app',
          stateVersion: 0, serverTimeMs, payload,
        };
    return { ...message, serverTimeMs };
  }

  function pushLoadBoard() {
    if (adminClients.size === 0) return;
    const data = JSON.stringify(loadBoardMessage());
    for (const ws of adminClients) if (ws.readyState === 1) ws.send(data);
  }

  function sendLoadBoardTo(socket: WebSocket) {
    if (socket.readyState === 1) socket.send(JSON.stringify(loadBoardMessage()));
  }

  const loadBoardPublisher = new LoadBoardPublisher({
    scheduler,
    hasSubscribers: () => adminClients.size > 0,
    publish: pushLoadBoard,
    tick: loadLevelsEnabled ? () => { captureLoadBoardSnapshot(); } : undefined,
    runWithoutSubscribers: loadLevelsEnabled,
  });
  if (loadLevelsEnabled) loadBoardPublisher.start();
  let unsub: (() => void) | null = null;
  let lastAck: { stateVersion: number; atMs: number } | null = null;
  let ackPendingSinceMs = scheduler.now();
  let observedStateVersion = 0;
  let lastSelfTest: SelfTestResult | null = null;
  const withHudVersion = (snapshot: PublicSnapshot): PublicSnapshot => {
    const displayAchievements = achievementDisplayStore.get().enabled;
    const achievementSnapshots = snapshot.achievementSnapshots;
    const result: PublicSnapshot = {
      ...snapshot,
      appMode: cinemaEnabled ? cinema.mode : 'QUIZ',
      modeEpoch: cinemaEnabled ? cinema.modeEpoch : 0,
      cinema: cinemaEnabled && cinema.mode === 'CINEMA' ? cinema.snapshot() : null,
      features: { ...(snapshot.features ?? {}), cinema: cinemaEnabled },
      ...(displayAchievements && achievementSnapshots?.length ? {
        achievementSnapshots: themeStore.decorateAchievementSnapshots(achievementSnapshots, rt?.session.config.eventId),
      } : {}),
      hudVersion: hudStore.get().version,
      themeVersion: themeStore.version,
    };
    if (!displayAchievements) delete result.achievementSnapshots;
    return result;
  };
  const withHudVersionOnMessage = (message: WsMessage): WsMessage => {
    if (message.type === 'STATE_SNAPSHOT') return { ...message, payload: withHudVersion(message.payload) };
    if (message.type === 'ADMIN_SNAPSHOT')
      return { ...message, payload: { ...message.payload, public: withHudVersion(message.payload.public) } };
    return message;
  };
  const pushOverlayInfo = () =>
    rt?.setOverlayInfo({
      clients: overlayClients.size,
      lastAckStateVersion: lastAck?.stateVersion ?? null,
      lastAckAtMs: lastAck?.atMs ?? null,
    });

  function appStatePayload(): WsPayloads['app-state'] {
    const appMode: AppMode = cinemaEnabled ? cinema.mode : 'QUIZ';
    return {
      appMode,
      modeEpoch: cinemaEnabled ? cinema.modeEpoch : 0,
      features: { cinema: cinemaEnabled, liveConnected: liveSession?.status === 'CONNECTED' },
    };
  }

  function appStateMessage(): WsMessage<'app-state'> | null {
    if (!cinemaEnabled) return null;
    const payload = appStatePayload();
    const serverTimeMs = Math.floor(scheduler.now());
    const message: WsMessage<'app-state'> = rt
      ? rt.wrap('app-state', payload)
      : {
          v: CONTRACT_VERSION,
          type: 'app-state',
          seq: ++appStateSequence,
          sessionId: 'app',
          stateVersion: payload.modeEpoch,
          serverTimeMs,
          payload,
        };
    return { ...message, serverTimeMs };
  }

  function pushAppState() {
    const message = appStateMessage();
    if (!message) return;
    const data = JSON.stringify(message);
    for (const ws of overlayClients) if (ws.readyState === 1) ws.send(data);
    for (const ws of adminClients) if (ws.readyState === 1) ws.send(data);
  }

  const cinemaWsPushEnabled = cinemaEnabled && process.env.QUIZ_CINEMA_WS_PUSH === '1';
  let cinemaAdminRevision = 0;
  let lastPublicCinemaLikes: Pick<CinemaSnapshot, 'audience' | 'likeRules'> & {
    mockLikes: WsPayloads['CINEMA_STATE']['state']['mockLikes'];
  } | null = null;
  let lastAdminCinemaLikes: WsPayloads['CINEMA_ADMIN']['likes'] | null = null;

  function wrapCinemaState(payload: WsPayloads['CINEMA_STATE']): WsMessage<'CINEMA_STATE'> {
    const serverTimeMs = Math.floor(scheduler.now());
    const message: WsMessage<'CINEMA_STATE'> = rt
      ? rt.wrap('CINEMA_STATE', payload)
      : {
          v: CONTRACT_VERSION, type: 'CINEMA_STATE', seq: ++appStateSequence, sessionId: 'app',
          stateVersion: cinema.modeEpoch, serverTimeMs, payload,
        };
    return { ...message, serverTimeMs };
  }

  function wrapCinemaAdmin(payload: WsPayloads['CINEMA_ADMIN']): WsMessage<'CINEMA_ADMIN'> {
    const serverTimeMs = Math.floor(scheduler.now());
    const message: WsMessage<'CINEMA_ADMIN'> = rt
      ? rt.wrap('CINEMA_ADMIN', payload)
      : {
          v: CONTRACT_VERSION, type: 'CINEMA_ADMIN', seq: ++appStateSequence, sessionId: 'app',
          stateVersion: cinema.modeEpoch, serverTimeMs, payload,
        };
    return { ...message, serverTimeMs };
  }

  async function cinemaStateMessage(includeLatestLikes: boolean): Promise<WsMessage<'CINEMA_STATE'>> {
    await cinema.reconcileMediaFile();
    const serverTimeMs = Math.floor(scheduler.now());
    let snapshot = cinemaCharacterEnricher.decorate(cinema.snapshot(undefined, false), serverTimeMs);
    const mockLikesSnapshot = mockLikes.snapshot();
    if (includeLatestLikes || lastPublicCinemaLikes === null) {
      lastPublicCinemaLikes = { audience: snapshot.audience, likeRules: snapshot.likeRules, mockLikes: mockLikesSnapshot };
    } else {
      snapshot = {
        ...snapshot,
        audience: lastPublicCinemaLikes.audience,
        likeRules: lastPublicCinemaLikes.likeRules,
      };
    }
    const payload: WsPayloads['CINEMA_STATE'] = {
      revision: cinema.revision,
      serverTimeMs,
      state: {
        appMode: cinema.mode,
        modeEpoch: cinema.modeEpoch,
        modeSwitchDisabledReason: cinema.modeLockReason(cinema.mode === 'QUIZ' ? 'CINEMA' : 'QUIZ'),
        cinema: snapshot,
        seatPace: cinema.getSeatPace(),
        mockLikes: includeLatestLikes || lastPublicCinemaLikes === null ? mockLikesSnapshot : lastPublicCinemaLikes.mockLikes,
        liveConnection: currentLiveConnection(),
      },
    };
    return wrapCinemaState(payload);
  }

  async function cinemaAdminMessage(includeLatestLikes: boolean): Promise<WsMessage<'CINEMA_ADMIN'>> {
    const currentLikes: WsPayloads['CINEMA_ADMIN']['likes'] = {
      leaders: cinema.topLikes(100), approximate: true,
    };
    if (includeLatestLikes || lastAdminCinemaLikes === null) lastAdminCinemaLikes = currentLikes;
    const payload: WsPayloads['CINEMA_ADMIN'] = {
      revision: ++cinemaAdminRevision,
      media: await cinemaMedia.list(),
      jobs: cinemaMediaJobs?.list() ?? [],
      likes: lastAdminCinemaLikes,
    };
    return wrapCinemaAdmin(payload);
  }

  async function sendCinemaStateTo(socket: WebSocket, includeLatestLikes = true): Promise<void> {
    if (!cinemaWsPushEnabled) return;
    const message = await cinemaStateMessage(includeLatestLikes);
    if (socket.readyState !== 1) return;
    socket.send(JSON.stringify(message));
    cinemaWsPublisher.noteFullPublicSnapshot();
  }

  async function sendCinemaAdminTo(socket: WebSocket, includeLatestLikes = true): Promise<void> {
    if (!cinemaWsPushEnabled) return;
    const message = await cinemaAdminMessage(includeLatestLikes);
    if (socket.readyState !== 1) return;
    socket.send(JSON.stringify(message));
    cinemaWsPublisher.noteFullAdminSnapshot();
  }

  async function pushCinemaState(includeLatestLikes: boolean): Promise<void> {
    if (overlayClients.size === 0 && adminClients.size === 0) return;
    const message = await cinemaStateMessage(includeLatestLikes);
    const data = JSON.stringify(message);
    for (const ws of overlayClients) if (ws.readyState === 1) ws.send(data);
    for (const ws of adminClients) if (ws.readyState === 1) ws.send(data);
    if (includeLatestLikes) cinemaWsPublisher.noteFullPublicSnapshot();
  }

  async function pushCinemaAdmin(includeLatestLikes: boolean): Promise<void> {
    if (adminClients.size === 0) return;
    const message = await cinemaAdminMessage(includeLatestLikes);
    const data = JSON.stringify(message);
    for (const ws of adminClients) if (ws.readyState === 1) ws.send(data);
    if (includeLatestLikes) cinemaWsPublisher.noteFullAdminSnapshot();
  }

  const cinemaWsPublisher = new CinemaWsPublisher({
    scheduler,
    enabled: cinemaWsPushEnabled,
    sendState: pushCinemaState,
    sendAdmin: pushCinemaAdmin,
  });

  function pushCinemaSnapshots(change: CinemaWsChange = 'all') {
    pushAppState();
    cinemaWsPublisher.publish(change);
    if (change === 'likes' || change === 'state') return;
    if (!rt) return;
    const publicSnapshot = withHudVersion(rt.publicSnapshot());
    const publicMessage = JSON.stringify(rt.wrap('STATE_SNAPSHOT', publicSnapshot));
    for (const ws of overlayClients) if (ws.readyState === 1) ws.send(publicMessage);
    const adminSnapshot = { ...rt.adminSnapshot(), public: publicSnapshot };
    const adminMessage = JSON.stringify(rt.wrap('ADMIN_SNAPSHOT', adminSnapshot));
    for (const ws of adminClients) if (ws.readyState === 1) ws.send(adminMessage);
  }

  // One queue/clock is owned by the app and survives Quiz session replacement.
  // The active Quiz runtime supplies its mode policy and side-effect adapters.
  const mcDirector = new McDirector({
    scheduler,
    isDisposed: () => appDisposed,
    guard: (work) => {
      if (appDisposed) return;
      const host = mcDirectorRuntime?.getMcDirectorDependencies();
      if (host && cinema.mode !== 'CINEMA') return host.guard(work);
      try { work(); } catch (error) { console.warn('[mc-director] callback failed:', error); }
    },
    sessionIsOpen: () => cinema.mode === 'CINEMA' || (mcDirectorRuntime?.getMcDirectorDependencies().sessionIsOpen() ?? false),
    voiceEnabled: () => cinema.mode === 'CINEMA' ? mcVoiceRuntime !== undefined
      : mcDirectorRuntime?.getMcDirectorDependencies().voiceEnabled() ?? false,
    canSpeak: (priority, now) => cinema.mode === 'CINEMA' && priority !== 'SYSTEM' ? true
      : mcDirectorRuntime?.getMcDirectorDependencies().canSpeak(priority, now) ?? false,
    safetyFailure: (text) => {
      const host = mcDirectorRuntime?.getMcDirectorDependencies();
      if (cinema.mode === 'CINEMA') {
        if (containsPlayerIdentity(text, voicePlayerIdentities()))
          return { code: 'MC_VOICE_UNSAFE_CONTENT', message: 'Câu MC có thể chứa tên hoặc ID người chơi.' };
        if (!host) {
          const spoken = voiceService?.prepareSynthesisText(text) ?? text;
          const matches = [text, spoken].flatMap((value) => nameFilter.findTextMatches(value)).filter((match) => {
            const termHasVietnameseAccent = /\p{M}/u.test(match.term.normalize('NFD'));
            if (!termHasVietnameseAccent) return true;
            const foldPunctuation = (value: string) => value.normalize('NFD').toLocaleLowerCase('vi').replace(/[^\p{L}\p{M}]/gu, '');
            return foldPunctuation(match.term) === foldPunctuation(match.matchedText);
          });
          const blockedTerms = [...new Set(matches.map((match) => match.matchedText))];
          if (blockedTerms.length) return {
            code: 'MC_CHAT_UNSAFE_CONTENT',
            message: `Câu MC có từ bị chặn: ${blockedTerms.map((term) => `“${term}”`).join(', ')}. Hãy sửa câu rồi gửi lại.`,
          };
        }
      }
      return host?.safetyFailure(text) ?? null;
    },
    voiceAsset: async (event, text) => {
      const host = mcDirectorRuntime?.getMcDirectorDependencies();
      if (cinema.mode !== 'CINEMA' || event.type !== 'WELCOME' || !event.scriptId.startsWith('cinema-'))
        return host?.voiceAsset(event, text) ?? null;
      if (!voiceService || !voiceProfile) return null;
      const identities = voicePlayerIdentities();
      const speechText = voiceService.prepareSynthesisText(text);
      if (containsPlayerIdentity(text, identities) || containsPlayerIdentity(speechText, identities)) return null;
      const voiceSettings = mcVoiceSettingsForEvent(voiceProfile, event.type);
      const descriptor = {
        text, voicePolicyVersion: MC_VOICE_POLICY_VERSION, voiceKey: voiceProfile.voiceKey, provider: 'clipai' as const,
        model: voiceProfile.model, voiceSettings, rate: voiceProfile.rate, format: 'mp3' as const,
      };
      try {
        const { asset } = await voiceService.getOrCreate(descriptor,
          { text, voiceKey: voiceProfile.voiceKey, voiceSettings, rate: voiceProfile.rate, format: 'mp3' as const });
        return { assetId: asset.assetId, durationMs: asset.durationMs };
      } catch { return null; }
    },
    recordAction: (operatorId, commandType, accepted, result, now) =>
      mcDirectorRuntime?.getMcDirectorDependencies().recordAction(operatorId, commandType, accepted, result, now),
    emitAdmin: () => { mcDirectorRuntime?.getMcDirectorDependencies().emitAdmin(); pushCinemaSnapshots(); },
    emitVoiceCue: (eventType, assetId, durationMs, startsAtServerMs, bubbleText) =>
      mcDirectorRuntime?.getMcDirectorDependencies().emitVoiceCue(eventType, assetId, durationMs, startsAtServerMs, bubbleText),
    emitPublicSnapshot: () => { mcDirectorRuntime?.getMcDirectorDependencies().emitPublicSnapshot(); pushCinemaSnapshots(); },
    telemetry: (reason, eventType) => mcDirectorRuntime?.getMcDirectorDependencies().telemetry(reason, eventType),
  });
  cinema.setMcDirector(mcDirector);

  function liveSourceKey(config: SessionConfig): string {
    return `${config.mode}:${config.mode === 'TIKTOK' ? (config.tiktokUsername ?? '').trim().toLowerCase() : ''}`;
  }

  function currentLiveConnection(): CinemaLiveConnection {
    const status = liveSession?.status ?? 'DISCONNECTED';
    return { status, username: status === 'DISCONNECTED' ? null : liveSessionUsername };
  }

  function getOrCreateLiveSession(config: SessionConfig): Promise<{ session: LiveSession; adapter: LiveAdapter } | null> {
    const operation = liveSourceLifecycle.then(async () => {
      const key = liveSourceKey(config);
      if (liveSession && liveSessionConfigKey === key) return { session: liveSession, adapter: currentAdapter! };

      if (liveSession && liveSession.status !== 'DISCONNECTED') {
        // Without Cinema, a stopped Quiz no longer owns its source. Dispose it before
        // creating a different configured source; Cinema-enabled apps keep the old 409.
        if (cinemaEnabled || rt?.engine.sessionStatus === 'OPEN') return null;
        const previous = liveSession;
        liveSession = null;
        currentAdapter = null;
        liveSessionConfigKey = null;
        liveSessionUsername = null;
        unsubscribeLiveStatus?.();
        unsubscribeLiveStatus = null;
        cinema.attachLiveSession(null);
        try { await previous.dispose(); } catch { return null; }
      }

      if (liveSession && rt?.engine.sessionStatus === 'OPEN') return null;
      if (liveSession) {
        const previous = liveSession;
        liveSession = null;
        currentAdapter = null;
        liveSessionConfigKey = null;
        liveSessionUsername = null;
        unsubscribeLiveStatus?.();
        unsubscribeLiveStatus = null;
        cinema.attachLiveSession(null);
        try { await previous.dispose(); } catch { return null; }
      }
      const adapter = adapterFactory(config.mode, config);
      const session = new LiveSession(adapter, { now: () => scheduler.now(), listenLikes: cinemaEnabled });
      liveSession = session;
      currentAdapter = adapter;
      liveSessionConfigKey = key;
      liveSessionUsername = config.mode === 'TIKTOK' ? config.tiktokUsername?.trim() || null : null;
      if (cinemaEnabled) cinema.attachLiveSession(session);
      unsubscribeLiveStatus = session.onStatus(() => pushCinemaSnapshots());
      return { session, adapter };
    });
    liveSourceLifecycle = operation.then(() => undefined, () => undefined);
    return operation;
  }

  function attachRuntime(next: SessionRuntime) {
    mockLikes.stop('session-replaced');
    unsub?.();
    rt?.dispose();
    rt = next;
    lastAck = null;
    for (const session of overlaySessions.values()) session.ack = null;
    observedStateVersion = next.engine.stateVersion;
    ackPendingSinceMs = scheduler.now();
    pushOverlayInfo();
    unsub = next.subscribe((batch: Outgoing[]) => {
      if (next.engine.sessionStatus === 'CLOSED') {
        if (!cinemaEnabled || cinema.mode !== 'CINEMA') {
          mockLikes.stop('session-stopped');
          void liveSession?.disconnect();
        }
      }
      const stateVersion = next.engine.stateVersion;
      if (stateVersion > observedStateVersion) {
        observedStateVersion = stateVersion;
        if (lastAck === null || lastAck.stateVersion < stateVersion) ackPendingSinceMs = scheduler.now();
      }
      for (const o of batch) {
        if (cinema.mode === 'CINEMA' && o.audience === 'public' &&
          !(o.message.type === 'STATE_SNAPSHOT' && o.message.payload.mcVoiceCue != null)) continue;
        const data = JSON.stringify(withHudVersionOnMessage(o.message));
        for (const ws of o.audience === 'public' ? overlayClients : adminClients) if (ws.readyState === 1) ws.send(data);
      }
    });

    // Existing WebSocket clients survive a session switch. Give each role the new
    // runtime snapshot immediately instead of leaving the overlay on the old lobby
    // until another command happens to publish a state event.
    const publicSnapshot = JSON.stringify(next.wrap('STATE_SNAPSHOT', withHudVersion(next.publicSnapshot())));
    for (const ws of overlayClients) if (ws.readyState === 1) ws.send(publicSnapshot);
    const adminSnapshot = JSON.stringify(next.wrap('ADMIN_SNAPSHOT', { ...next.adminSnapshot(), public: withHudVersion(next.publicSnapshot()) }));
    for (const ws of adminClients) if (ws.readyState === 1) ws.send(adminSnapshot);
    pushAppState();
  }

  function pushHudSnapshots() {
    if (!rt) return;
    const publicSnapshot = withHudVersion(rt.publicSnapshot());
    const publicMessage = JSON.stringify(rt.wrap('STATE_SNAPSHOT', publicSnapshot));
    for (const ws of overlayClients) if (ws.readyState === 1) ws.send(publicMessage);
    const adminSnapshot = { ...rt.adminSnapshot(), public: publicSnapshot };
    const adminMessage = JSON.stringify(rt.wrap('ADMIN_SNAPSHOT', adminSnapshot));
    for (const ws of adminClients) if (ws.readyState === 1) ws.send(adminMessage);
  }

  const isAdmin = (req: FastifyRequest) => {
    const h = req.headers.authorization;
    return typeof h === 'string' && h.startsWith('Bearer ') && safeEqual(h.slice(7).trim(), opts.adminToken);
  };
  /**
   * Origin hợp lệ: không có Origin, nằm trong danh sách dev, hoặc CÙNG ORIGIN với chính server
   * khi Host là loopback (bản đóng gói phục vụ dashboard/overlay từ server). Kiểm Host chống DNS rebinding.
   */
  const originOk = (req: FastifyRequest) => {
    const o = req.headers.origin;
    if (o === undefined || allowed.has(o)) return true;
    const host = req.headers.host ?? '';
    const hostname = host.replace(/:\d+$/, '');
    const loopback = hostname === '127.0.0.1' || hostname === 'localhost' || hostname === '[::1]';
    return loopback && (o === `http://${host}`);
  };
  const strictLocalSameOrigin = (req: FastifyRequest) => {
    const origin = req.headers.origin;
    const host = req.headers.host;
    if (typeof origin !== 'string' || typeof host !== 'string') return false;
    try {
      const parsedOrigin = new URL(origin);
      const parsedHost = new URL(`http://${host}`);
      return parsedOrigin.protocol === 'http:' && parsedOrigin.origin === parsedHost.origin &&
        ['localhost', '127.0.0.1', '[::1]'].includes(parsedOrigin.hostname);
    } catch {
      return false;
    }
  };

  /** Bảo vệ admin: Origin hợp lệ (chống CSRF từ trang khác) + Bearer token. */
  function guard(req: FastifyRequest, reply: FastifyReply, mutating: boolean): boolean {
    if (mutating && !originOk(req)) {
      void reply.code(403).send({ ok: false, code: 'FORBIDDEN_ORIGIN', message: 'Origin không được phép' });
      return false;
    }
    if (!isAdmin(req)) {
      void reply.code(401).send({ ok: false, code: 'UNAUTHORIZED', message: 'Thiếu hoặc sai mã quản trị' });
      return false;
    }
    return true;
  }

  app.put('/api/admin/load-level', async (req, reply) => {
    if (!guard(req, reply, true)) return reply;
    if (!loadLevelsEnabled)
      return reply.code(503).send({ ok: false, code: 'LOAD_LEVELS_DISABLED', message: 'Bậc giảm tải đang tắt cho tới khi hoàn tất đo kiểm tải.' });
    const parsed = LoadLevelOverrideRequestSchema.safeParse(req.body ?? {});
    if (!parsed.success) return badRequest(reply, parsed.error);
    const state = loadLevelController.setForcedLevel(parsed.data.forcedLevel);
    cinema.setLoadLevel(state.level);
    captureLoadBoardSnapshot();
    pushLoadBoard();
    return { ok: true, ...loadLevelController.state() };
  });

  if (cinemaEnabled) await registerCinemaRoutes({
    app, runtime: cinema, library: cinemaMedia, beatAnalysis: cinemaBeatAnalysis, mediaJobs: cinemaMediaJobs, driveMedia: cinemaDriveMedia, guard, now: () => scheduler.now(),
    broadcast: (change) => change === 'admin' ? cinemaWsPublisher.publish('admin') : pushCinemaSnapshots(change ?? 'all'),
    mockLikes,
    liveConnection: currentLiveConnection,
    sameOrigin: originOk,
    decorateSnapshot: (snapshot, nowMs) => cinemaCharacterEnricher.decorate(snapshot, nowMs),
  });

  function priorityTopicSettingsSnapshot() {
    const stored = PriorityTopicSettingsSchema.safeParse(store.getJsonSetting(PRIORITY_TOPIC_SETTINGS_KEY));
    const settings = stored.success ? stored.data : {
      priorityTopicNames: [...(rt?.config.priorityTopicNames ?? DEFAULT_PRIORITY_TOPIC_NAMES)],
      priorityShare: rt?.config.priorityShare ?? DEFAULT_PRIORITY_SHARE,
    };
    return { ...settings, availableTopics: store.listSubtopicsWithApprovedCounts() };
  }

  function sessionOr404(id: string, reply: FastifyReply): SessionRuntime | null {
    if (!rt || rt.id !== id) {
      void reply.code(404).send({ ok: false, code: 'NOT_FOUND', message: 'Không có phiên đang mở với id này' });
      return null;
    }
    return rt;
  }

  app.get('/api/admin/winners', async (req, reply) => {
    if (!guard(req, reply, false)) return reply;
    return { winners: store.listRoundWinners() };
  });

  app.get('/api/admin/name-filter', async (req, reply) => {
    if (!guard(req, reply, false)) return reply;
    return nameFilter.getAdminSettings();
  });

  app.get('/api/admin/priority-topic-settings', async (req, reply) => {
    if (!guard(req, reply, false)) return reply;
    return priorityTopicSettingsSnapshot();
  });

  app.put('/api/admin/priority-topic-settings', async (req, reply) => {
    if (!guard(req, reply, true)) return reply;
    const parsed = PriorityTopicSettingsSchema.safeParse(req.body ?? {});
    if (!parsed.success) return badRequest(reply, parsed.error);
    const settings = {
      priorityTopicNames: normalizePriorityTopicNames(parsed.data.priorityTopicNames),
      priorityShare: parsed.data.priorityShare,
    };
    store.setJsonSetting(PRIORITY_TOPIC_SETTINGS_KEY, settings, scheduler.now());
    return priorityTopicSettingsSnapshot();
  });

  app.put('/api/admin/name-filter', async (req, reply) => {
    if (!guard(req, reply, true)) return reply;
    const parsed = NameFilterUpdateSchema.safeParse(req.body ?? {});
    if (!parsed.success) return badRequest(reply, parsed.error);
    const actor = typeof req.headers['x-operator-id'] === 'string' ? req.headers['x-operator-id'] : 'operator';
    nameFilter.update(parsed.data, { actor });
    rt?.refreshNameFilter();
    return nameFilter.getAdminSettings();
  });

  app.get('/api/admin/name-filter/players', async (req, reply) => {
    if (!guard(req, reply, false)) return reply;
    const parsed = z.object({
      q: z.string().trim().max(80).optional(),
      risk: z.enum(['NONE', 'REVIEW', 'PARTIAL', 'HIGH', 'MANUAL_HIDE']).optional(),
    }).strict().safeParse(req.query ?? {});
    if (!parsed.success) return badRequest(reply, parsed.error);
    return {
      players: rt?.moderationPlayers(parsed.data.q ?? '', parsed.data.risk) ?? [],
      policyVersion: nameFilter.get().version,
      playerNameSpeech: 'UNSUPPORTED' as const,
    };
  });

  app.post('/api/admin/name-filter/players/visibility', async (req, reply) => {
    if (!guard(req, reply, true)) return reply;
    const parsed = NameFilterVisibilitySchema.safeParse(req.body ?? {});
    if (!parsed.success) return badRequest(reply, parsed.error);
    const playerIds = [...new Set(parsed.data.playerIds)];
    if (playerIds.some((playerId) => !store.hasPlayer(playerId)))
      return reply.code(404).send({ ok: false, code: 'PLAYER_NOT_FOUND', message: 'Có mã người chơi không tồn tại.' });
    const actor = typeof req.headers['x-operator-id'] === 'string' ? req.headers['x-operator-id'] : 'operator';
    const updated = nameFilter.setPlayersHidden(playerIds, parsed.data.hidden, actor);
    rt?.refreshNameFilter();
    return updated;
  });

  app.post('/api/admin/name-filter/players/review', async (req, reply) => {
    if (!guard(req, reply, true)) return reply;
    const parsed = NameFilterAllowReviewSchema.safeParse(req.body ?? {});
    if (!parsed.success) return badRequest(reply, parsed.error);
    const playerIds = [...new Set(parsed.data.playerIds)];
    if (playerIds.some((playerId) => !store.hasPlayer(playerId)))
      return reply.code(404).send({ ok: false, code: 'PLAYER_NOT_FOUND', message: 'Có mã người chơi không tồn tại.' });
    const actor = typeof req.headers['x-operator-id'] === 'string' ? req.headers['x-operator-id'] : 'operator';
    const updated = nameFilter.setReviewAllowed(playerIds, parsed.data.allowed, actor);
    rt?.refreshNameFilter();
    return updated;
  });

  app.post('/api/admin/name-filter/rules', async (req, reply) => {
    if (!guard(req, reply, true)) return reply;
    const parsed = NameFilterCustomRuleSchema.safeParse(req.body ?? {});
    if (!parsed.success) return badRequest(reply, parsed.error);
    const actor = typeof req.headers['x-operator-id'] === 'string' ? req.headers['x-operator-id'] : 'operator';
    const updated = nameFilter.addRule(parsed.data, actor);
    rt?.refreshNameFilter();
    return updated;
  });

  app.post('/api/admin/name-filter/exceptions', async (req, reply) => {
    if (!guard(req, reply, true)) return reply;
    const parsed = NameFilterExceptionSchema.safeParse(req.body ?? {});
    if (!parsed.success) return badRequest(reply, parsed.error);
    const actor = typeof req.headers['x-operator-id'] === 'string' ? req.headers['x-operator-id'] : 'operator';
    const updated = nameFilter.addException(parsed.data, actor);
    rt?.refreshNameFilter();
    return updated;
  });

  app.post('/api/admin/name-filter/official-accounts', async (req, reply) => {
    if (!guard(req, reply, true)) return reply;
    const parsed = NameFilterOfficialAccountSchema.safeParse(req.body ?? {});
    if (!parsed.success) return badRequest(reply, parsed.error);
    const actor = typeof req.headers['x-operator-id'] === 'string' ? req.headers['x-operator-id'] : 'operator';
    const updated = nameFilter.addVerifiedOfficial(parsed.data, actor);
    rt?.refreshNameFilter();
    return updated;
  });

  app.post('/api/admin/name-filter/recheck', async (req, reply) => {
    if (!guard(req, reply, true)) return reply;
    const players = store.listPlayers();
    let changed = 0;
    let flagged = 0;
    for (const player of players) {
      const rawDisplayName = nameFilter.rawFlaggedName(player.id) ?? player.displayName;
      const result = nameFilter.evaluate(rawDisplayName, player.id);
      if (result.flagged) {
        flagged += 1;
        nameFilter.rememberFlaggedName(player.id, rawDisplayName);
      } else nameFilter.forgetFlaggedName(player.id);
      if (player.displayName !== result.safeDisplayName) {
        store.transaction(() => {
          store.scrubPlayerNameHistory(player.id, [rawDisplayName], result.safeDisplayName);
          store.updatePlayerDisplayName(player.id, result.safeDisplayName);
        });
        changed += 1;
      }
    }
    const actor = typeof req.headers['x-operator-id'] === 'string' ? req.headers['x-operator-id'] : 'operator';
    nameFilter.recordAudit('NAMES_RECHECKED', actor, changed);
    rt?.refreshNameFilter();
    return { policyVersion: nameFilter.get().version, checked: players.length, changed, flagged };
  });

  app.get('/api/admin/name-filter/audit', async (req, reply) => {
    if (!guard(req, reply, false)) return reply;
    const parsed = z.object({ limit: z.coerce.number().int().min(1).max(1_000).optional() }).strict().safeParse(req.query ?? {});
    if (!parsed.success) return badRequest(reply, parsed.error);
    const limit = parsed.data.limit ?? 100;
    return { entries: nameFilter.listAudit().slice(-limit).reverse() };
  });

  type PreflightStatus = 'PASS' | 'FAIL' | 'WARN';
  type PreflightCheck = { id: string; label: string; status: PreflightStatus; reason: string; audioState?: OverlayAudioState | null };
  function makePreflight(session: SessionRuntime | null = rt, includeMcVoiceStatus = false) {
    const checkedAtMs = Math.floor(scheduler.now());
    const headHash = currentHeadHash();
    const checks: PreflightCheck[] = [];
    const check = (id: string, label: string, status: PreflightStatus, reason: string, audioState?: OverlayAudioState | null) =>
      checks.push({ id, label, status, reason, ...(audioState === undefined ? {} : { audioState }) });

    const persistenceFallbackReason = store.commentPersistenceFallbackReason;
    check(
      'commentPersistence',
      'Ghi bình luận xuống SQLite',
      persistenceFallbackReason ? 'WARN' : 'PASS',
      persistenceFallbackReason
        ? `Worker SQLite đã lỗi; phiên này đang tiếp tục bằng ghi đồng bộ: ${persistenceFallbackReason}.`
        : store.commentPersistenceMode === 'worker'
          ? 'Worker SQLite đang hoạt động.'
          : 'Đang dùng ghi đồng bộ theo cấu hình QUIZ_PERSIST_MODE=sync.',
    );

    if (!session) {
      check('questions', 'Ngân hàng câu hỏi', 'WARN', 'Chưa có phiên để xác định bộ câu hỏi và số câu mỗi vòng.');
      check('difficultyDistribution', 'Phân bố độ khó và số vòng dự kiến', 'WARN', 'Chưa có phiên để dự báo phân bố độ khó và số vòng còn đủ.');
    } else {
      const config = session.config;
      const allowDemo = config.mode === 'MOCK' && config.allowDemoQuestions;
      const questions = store.listQuestions(config.packId);
      const eligibleCandidates = questions.filter((question) => isEligible(question, { allowDemo, nowMs: checkedAtMs }));
      const tooLong = eligibleCandidates.filter((question) =>
        questionLengthWarnings(question, QUESTION_DISPLAY_LIMITS).length > 0,
      );
      const eligible = eligibleCandidates.filter((question) =>
        questionLengthWarnings(question, QUESTION_DISPLAY_LIMITS).length === 0,
      );
      const used = store.usedQuestionIdsInSession(session.id);
      const unusedQuestions = eligible.filter((question) => !used.has(question.id));
      const unused = unusedQuestions.length;
      const enough = unused >= config.questionsPerRound;
      const difficultyTargets = config.difficultyTargets ?? DEFAULT_DIFFICULTY_TARGETS;
      const difficultyTolerance = config.difficultyTolerance ?? 2;
      check(
        'questions',
        'Câu APPROVED đủ và không lặp trong phiên',
        enough ? 'PASS' : 'FAIL',
        `Bộ ${config.packId}: ${eligible.length} câu hợp lệ (đã loại ${tooLong.length} câu dài khỏi lượt chọn), ${unused} câu chưa dùng / cần ${config.questionsPerRound}; mode ${config.mode}${config.mode === 'TIKTOK' ? ', đã loại DEMO' : ''}.`,
      );
      const preview = planPreferredDifficultyCounts(
        unusedQuestions,
        config.questionsPerRound,
        difficultyTargets,
        difficultyTolerance,
      );
      const roundsAvailable = Math.floor(unused / config.questionsPerRound);
      const modeDetail = config.questionSelectionMode === 'DIFFICULTY'
        ? `Dự kiến vòng tới: ${formatDifficultyCounts(preview.counts)} (mục tiêu ${formatDifficultyCounts(preview.targetCounts)} ±${difficultyTolerance}).`
        : `RANDOM đang bật; kho chưa dùng có ${formatDifficultyCounts(preview.availableCounts)}, chưa áp quota độ khó.`;
      const outsideDifficultyRange = config.questionSelectionMode === 'DIFFICULTY' &&
        (['EASY', 'MEDIUM', 'HARD'] as const).some((difficulty) =>
          Math.abs(preview.counts[difficulty] - preview.targetCounts[difficulty]) > difficultyTolerance,
        );
      const roundsDetail = roundsAvailable >= 6
        ? `Còn đủ ${roundsAvailable} vòng × ${config.questionsPerRound} câu.`
        : `Còn đủ ${roundsAvailable} vòng × ${config.questionsPerRound} câu; 6 vòng cần ${6 * config.questionsPerRound}, hiện còn ${unused}.`;
      check(
        'difficultyDistribution',
        'Phân bố độ khó và số vòng dự kiến',
        enough && roundsAvailable >= 6 && !outsideDifficultyRange ? 'PASS' : 'WARN',
        `${modeDetail} ${outsideDifficultyRange ? 'Kho hiện có buộc phải lệch quá ±2 ở ít nhất một mức.' : ''} ${roundsDetail}`.trim(),
      );
      if (config.mcVoiceEnabled) {
        if (!voiceService || !voiceProfile) {
          check('mcVoice', 'Giọng đọc MC', 'WARN', 'Chưa có profile hoặc thông tin xác thực; phiên vẫn chạy và bỏ qua giọng đọc MC.');
        } else {
          requestMcVoiceAuthCheck();
          const result = mcVoiceAuthStatus;
          check('mcVoice', 'Giọng đọc MC', result === 'OK' ? 'PASS' : 'WARN',
            result === 'OK' ? 'Giọng đọc MC đã sẵn sàng.'
              : mcVoiceCredentialMissing ? 'Chưa có profile hoặc thông tin xác thực; phiên vẫn chạy và bỏ qua giọng đọc MC.'
              : result === 'AUTH' ? 'Dịch vụ giọng từ chối đăng nhập. Thay token rồi khởi động lại game.'
                : result === 'UNREACHABLE' ? 'Không kết nối được dịch vụ giọng.'
                  : 'Đang kiểm tra giọng MC…');
        }
      }
    }

    let dbReason = `Ghi/đọc thử OK — ${store.path}`;
    let dbStatus: PreflightStatus = 'PASS';
    try {
      if (!store.probeWrite(checkedAtMs)) {
        dbStatus = 'FAIL';
        dbReason = `Không đọc lại được bản ghi kiểm tra — ${store.path}`;
      }
    } catch (err) {
      dbStatus = 'FAIL';
      dbReason = `Không ghi được DB ${store.path}: ${err instanceof Error ? err.message : String(err)}`;
    }
    check('database', 'DB ghi được', dbStatus, dbReason);

    const assets = preflightAssets(opts.webRoots?.assets, repositoryRoot);
    check('assets', 'Asset bắt buộc', assets.status, assets.reason);

    const hudIssues = hudStore.preflightIssues();
    check(
      'hudAssets',
      'Ảnh HUD tuỳ chỉnh',
      hudIssues.length > 0 ? 'WARN' : 'PASS',
      hudIssues.length > 0 ? hudIssues.join(' ') : 'Ảnh HUD đã cấu hình đều tồn tại và nền gần đúng tỷ lệ 9:16.',
    );

    if (!session) {
      check('overlayAck', 'Overlay đã ACK', 'WARN', 'Chưa có phiên mở để đối chiếu ACK với stateVersion.');
      check('overlayAudio', 'Âm thanh nguồn trong LIVE Studio', 'WARN', 'Chưa có phiên overlay program để kiểm tra âm thanh.', null);
      check('commentSource', 'Nguồn comment', 'WARN', 'Chưa có phiên để xác định MOCK/TIKTOK.');
    } else {
      const overlaySummary = summarizeOverlaySessions(overlaySessions);
      const ack = overlayAckPreflight({
        clients: overlayClients.size,
        programClients: overlaySummary.programClients,
        ackVersion: overlaySummary.programAckStateVersion,
        expectedVersion: session.engine.stateVersion,
        nowMs: scheduler.now(),
        pendingSinceMs: ackPendingSinceMs,
      });
      check(
        'overlayAck',
        'Overlay đã ACK',
        ack.status,
        ack.reason,
      );
      const audio = overlayAudioPreflight(overlaySummary.programAudioState);
      check('overlayAudio', 'Âm thanh nguồn trong LIVE Studio', audio.status, audio.reason, overlaySummary.programAudioState);
      const live = session.liveHealth();
      const sourceHealth = commentSourcePreflight(session.config.mode, live, scheduler.now());
      check('commentSource', 'Nguồn comment', sourceHealth.status, sourceHealth.reason);
    }

    const buildCheck = (id: string, label: string, directory: string | undefined) => {
      if (!directory) {
        check(id, label, 'WARN', 'Chưa cấu hình thư mục dist để kiểm tra.');
        return;
      }
      if (!existsSync(directory)) {
        check(id, label, 'FAIL', `Không tìm thấy ${directory}; cần build lại web.`);
        return;
      }
      const marker = join(directory, '.build-commit');
      let buildHash = '';
      try {
        buildHash = readFileSync(marker, 'utf8').trim();
      } catch {
        check(id, label, 'FAIL', `Không tìm thấy ${marker}; cần build lại web.`);
        return;
      }
      if (!buildHash) {
        check(id, label, 'FAIL', `Hash build trong ${marker} rỗng; cần build lại.`);
        return;
      }
      if (headHash === null) {
        check(id, label, 'WARN', `Không có Git để đối chiếu ${marker}; launcher phải build lại ở mỗi lần khởi động.`);
        return;
      }
      if (buildHash === headHash) {
        check(id, label, 'PASS', `Bản build khớp HEAD ${headHash}.`);
        return;
      }
      try {
        execFileSync('git', [
          '-C', repositoryRoot, 'diff', '--quiet', buildHash, headHash, '--', 'apps', 'packages', 'pnpm-lock.yaml',
        ], { stdio: 'ignore' });
        check(id, label, 'PASS', `Từ hash build ${buildHash} tới HEAD ${headHash} không đổi apps/packages/pnpm-lock.yaml.`);
      } catch (error) {
        const status = error && typeof error === 'object' && 'status' in error ? error.status : null;
        check(
          id,
          label,
          'FAIL',
          status === 1
            ? `apps/packages/pnpm-lock.yaml đã đổi sau hash build ${buildHash}; cần build lại.`
            : `Không đối chiếu được hash build ${buildHash} với HEAD ${headHash}; cần build lại.`,
        );
      }
    };
    buildCheck('overlayBuild', 'Build overlay không cũ hơn HEAD', opts.webRoots?.overlay);
    buildCheck('dashboardBuild', 'Build dashboard không cũ hơn HEAD', opts.webRoots?.dashboard);

    const warningPackId = session?.config.packId ?? 'demo';
    const allowDemo = session ? session.config.mode === 'MOCK' && session.config.allowDemoQuestions : true;
    const approvedTooLong = store.listQuestions(warningPackId)
      .filter((question) => isEligible(question, { allowDemo, nowMs: checkedAtMs })
        && questionLengthWarnings(question, QUESTION_DISPLAY_LIMITS).length > 0);
    const tooLongQuestionIds = approvedTooLong.map((question) => question.id).sort((left, right) => left.localeCompare(right));
    check(
      'questionLength',
      'Câu dài đã loại khỏi lượt chọn',
      'PASS',
      `Đã loại ${approvedTooLong.length} câu dài khỏi lượt chọn.${tooLongQuestionIds.length ? ` Mã cần rút gọn: ${tooLongQuestionIds.join(', ')}.` : ''}`,
    );

    return {
      checkedAtMs,
      sessionId: session?.id ?? null,
      mode: session?.config.mode ?? null,
      canStartTikTok: !checks.some((item) => item.status === 'FAIL'),
      checks,
      ...(includeMcVoiceStatus ? { mcVoiceStatus: cinemaMcVoiceStatusCode() } : {}),
    };
  }

  async function voiceSettingsSnapshot() {
    const token = await voiceCredentials.get();
    return {
      provider: 'CLIPAI' as const,
      voiceName: 'Kelly' as const,
      hasToken: token !== null,
      ready: token !== null && voiceService !== null && voiceProfile !== null,
      primaryOverlayInstanceId,
      playerNameSpeech: 'UNSUPPORTED' as const,
    };
  }

  function badRequest(reply: FastifyReply, err: z.ZodError) {
    return reply.code(422).send({
      ok: false,
      code: 'VALIDATION_FAILED',
      message: err.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
    });
  }

  function mockOnly<T>(reply: FastifyReply, fn: () => T) {
    try {
      return reply.send(fn());
    } catch (err) {
      if (err instanceof ModeError) return reply.code(422).send({ ok: false, code: 'NOT_ALLOWED_IN_MODE', message: err.message });
      throw err;
    }
  }

  // --- HTTP -------------------------------------------------------------------

  const servedDashboard = opts.webRoots?.dashboard ? serveSpa(app, '/dashboard', opts.webRoots.dashboard) : false;
  const servedOverlay = opts.webRoots?.overlay ? serveSpa(app, '/overlay', opts.webRoots.overlay) : false;
  if (servedDashboard) app.get('/', async (_req, reply) => reply.redirect('/dashboard/'));
  if (opts.webRoots?.assets) serveAssets(app, '/assets', opts.webRoots.assets);
  app.get<{ Params: { themeId: string; '*': string } }>('/themes/:themeId/*', async (req, reply) => {
    const file = themeStore.resolveFile(req.params.themeId, req.params['*'] ?? '');
    if (!file) return reply.code(404).send('Không tìm thấy asset theme.');
    return reply.type(file.mimeType)
      .header('cache-control', 'public, max-age=300')
      .header('x-content-type-options', 'nosniff')
      .send(readFileSync(file.path));
  });

  app.get('/health', async () => ({
    ok: true,
    contractVersion: CONTRACT_VERSION,
    sessionId: rt?.id ?? null,
    web: { dashboard: servedDashboard, overlay: servedOverlay },
  }));

  app.post('/api/program-window/metrics', async (req, reply) => {
    if (!strictLocalSameOrigin(req)) return reply.code(403).send({ ok: false, code: 'FORBIDDEN_ORIGIN' });
    const parsed = z.object({
      windowCode: z.string().uuid(),
      width: z.number().int().min(1).max(16_384),
      height: z.number().int().min(1).max(16_384),
      devicePixelRatio: z.number().finite().gt(0).max(16),
    }).strict().safeParse(req.body ?? {});
    if (!parsed.success) return reply.code(422).send({ ok: false, code: 'VALIDATION_FAILED' });
    programWindowMetrics.record(parsed.data);
    return reply.code(204).send();
  });

  app.get<{ Querystring: { windowCode?: string } }>('/api/program-window/metrics', async (req, reply) => {
    if (!strictLocalSameOrigin(req)) return reply.code(403).send({ ok: false, code: 'FORBIDDEN_ORIGIN' });
    const parsed = z.object({ windowCode: z.string().uuid().optional() }).strict().safeParse(req.query ?? {});
    if (!parsed.success) return reply.code(422).send({ ok: false, code: 'VALIDATION_FAILED' });
    const windows = programWindowMetrics.list();
    return { windows: parsed.data.windowCode ? windows.filter((item) => item.windowCode === parsed.data.windowCode) : windows };
  });

  app.get('/api/hud', async () => hudStore.get());

  app.get('/api/admin/achievements/display', async (req, reply) => {
    if (!guard(req, reply, false)) return reply;
    return achievementDisplayStore.get();
  });

  app.put('/api/admin/achievements/display', async (req, reply) => {
    if (!guard(req, reply, true)) return reply;
    const parsed = AchievementDisplayUpdateSchema.safeParse(req.body ?? {});
    if (!parsed.success) return badRequest(reply, parsed.error);
    const settings = achievementDisplayStore.save(parsed.data);
    pushHudSnapshots();
    return settings;
  });

  app.get('/api/theme', async () => themeStore.resolveActive());

  app.get('/api/admin/themes', async (req, reply) => {
    if (!guard(req, reply, false)) return reply;
    return { themes: themeStore.list(), activeThemeId: themeStore.activeThemeId, themeVersion: themeStore.version };
  });

  app.get<{ Params: { themeId: string } }>('/api/admin/themes/:themeId/resolved', async (req, reply) => {
    if (!guard(req, reply, false)) return reply;
    const theme = themeStore.resolve(req.params.themeId);
    if (theme) return theme;
    const listItem = themeStore.list().find((item) => item.id === req.params.themeId);
    if (!listItem) return reply.code(404).send({ ok: false, code: 'THEME_NOT_FOUND', message: 'Không tìm thấy theme này.' });
    return reply.code(422).send({ ok: false, code: 'THEME_INVALID', message: listItem.error || 'Gói theme không hợp lệ.' });
  });

  app.get<{ Params: { themeId: string } }>('/api/admin/themes/:themeId/achievements', async (req, reply) => {
    if (!guard(req, reply, false)) return reply;
    const achievements = themeStore.getAchievements(req.params.themeId);
    if (achievements === null)
      return reply.code(404).send({ ok: false, code: 'THEME_NOT_FOUND', message: 'Không tìm thấy theme hợp lệ này.' });
    return { themeId: req.params.themeId, achievements, themeVersion: themeStore.version };
  });

  app.get<{ Params: { themeId: string } }>('/api/admin/themes/:themeId/manifest', async (req, reply) => {
    if (!guard(req, reply, false)) return reply;
    const manifest = themeStore.getManifest(req.params.themeId);
    if (manifest) return manifest;
    const theme = themeStore.list().find((item) => item.id === req.params.themeId);
    if (theme?.valid === false)
      return reply.code(422).send({ ok: false, code: 'THEME_INVALID', message: theme.error || 'Gói theme không hợp lệ.' });
    return reply.code(404).send({ ok: false, code: 'THEME_NOT_FOUND', message: 'Không tìm thấy theme hợp lệ này.' });
  });

  app.put<{ Params: { themeId: string } }>('/api/admin/themes/:themeId/achievements', async (req, reply) => {
    if (!guard(req, reply, true)) return reply;
    const parsed = z.object({ achievements: ThemeAchievementsSchema }).strict().safeParse(req.body ?? {});
    if (!parsed.success) return badRequest(reply, parsed.error);
    try {
      const saved = themeStore.saveAchievements(req.params.themeId, parsed.data.achievements);
      pushHudSnapshots();
      return saved;
    } catch (error) {
      if (error instanceof ThemeStoreError)
        return reply.code(error.statusCode).send({ ok: false, code: error.code, message: error.message });
      throw error;
    }
  });

  app.put('/api/admin/themes/active', async (req, reply) => {
    if (!guard(req, reply, true)) return reply;
    const parsed = z.object({ themeId: z.string().regex(/^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/u) }).strict().safeParse(req.body ?? {});
    if (!parsed.success) return badRequest(reply, parsed.error);
    if (!themeStore.setActive(parsed.data.themeId)) {
      return reply.code(422).send({ ok: false, code: 'THEME_INVALID', message: 'Theme không tồn tại hoặc có lỗi; hãy kiểm tra danh sách theme.' });
    }
    pushHudSnapshots();
    return { theme: themeStore.resolveActive(), activeThemeId: themeStore.activeThemeId, themeVersion: themeStore.version };
  });

  app.post('/api/admin/themes/reload', async (req, reply) => {
    if (!guard(req, reply, true)) return reply;
    const themes = themeStore.reload();
    pushHudSnapshots();
    return { themes, activeThemeId: themeStore.activeThemeId, themeVersion: themeStore.version };
  });

  app.put('/api/hud', async (req, reply) => {
    if (!guard(req, reply, true)) return reply;
    const parsed = HudConfigUpdateSchema.safeParse(req.body ?? {});
    if (!parsed.success) return badRequest(reply, parsed.error);
    try {
      const config = hudStore.save(parsed.data);
      pushHudSnapshots();
      return config;
    } catch (error) {
      if (error instanceof HudConfigError)
        return reply.code(error.statusCode).send({ ok: false, code: error.code, message: error.message });
      throw error;
    }
  });

  app.post<{ Querystring: { slot?: string } }>('/api/hud/images', { bodyLimit: MAX_HUD_IMAGE_BYTES }, async (req, reply) => {
    if (!guard(req, reply, true)) return reply;
    const slot = HudImageSlotSchema.safeParse(req.query.slot);
    if (!slot.success) return reply.code(400).send({ ok: false, code: 'HUD_IMAGE_SLOT_INVALID', message: 'Slot ảnh HUD không hợp lệ.' });
    try {
      const result = hudStore.upload(slot.data, req.body, req.headers['content-type']);
      pushHudSnapshots();
      return reply.code(201).send(result);
    } catch (error) {
      if (error instanceof HudConfigError)
        return reply.code(error.statusCode).send({ ok: false, code: error.code, message: error.message });
      throw error;
    }
  });

  app.post('/api/hud/reset', async (req, reply) => {
    if (!guard(req, reply, true)) return reply;
    const config = hudStore.reset();
    pushHudSnapshots();
    return config;
  });

  app.get<{ Params: { id: string } }>('/hud-assets/:id', async (req, reply) => {
    const image = hudStore.getImage(req.params.id);
    if (!image) return reply.code(404).send({ ok: false, code: 'HUD_IMAGE_NOT_FOUND', message: 'Không tìm thấy ảnh HUD.' });
    return reply
      .type(image.mimeType)
      .header('cache-control', 'public, max-age=31536000, immutable')
      .header('x-content-type-options', 'nosniff')
      .send(image.bytes);
  });

  app.get<{ Querystring: { includeMcVoiceStatus?: string } }>('/api/preflight', async (req, reply) => {
    if (!guard(req, reply, false)) return reply;
    return makePreflight(rt, req.query.includeMcVoiceStatus === '1');
  });

  app.get('/api/mc-voice/settings', async (req, reply) => {
    if (!guard(req, reply, false)) return reply;
    try {
      return await voiceSettingsSnapshot();
    } catch {
      return reply.code(503).send({ ok: false, code: 'MC_VOICE_SETTINGS_UNAVAILABLE', message: 'Không đọc được cài đặt MC Voice.' });
    }
  });

  app.put('/api/mc-voice/settings', async (req, reply) => {
    if (!guard(req, reply, true)) return reply;
    const parsed = McVoiceSettingsUpdateSchema.safeParse(req.body ?? {});
    if (!parsed.success) return badRequest(reply, parsed.error);
    const update = parsed.data;
    const hasPrimary = Object.prototype.hasOwnProperty.call(update, 'primaryOverlayInstanceId');
    if (hasPrimary && primaryOverlayInstanceId !== null && update.primaryOverlayInstanceId !== primaryOverlayInstanceId &&
      update.confirmPrimaryOverlayChange !== true) {
      return reply.code(409).send({ ok: false, code: 'MC_VOICE_PRIMARY_CONFIRMATION_REQUIRED', message: 'Xác nhận đổi overlay phát tiếng trước khi tiếp tục.' });
    }
    if (update.token !== undefined || update.clearToken === true) {
      try {
        if (update.clearToken) await voiceCredentials.clear();
        else await voiceCredentials.set(update.token!);
        mcVoiceAuthStatus = null;
        mcVoiceAuthCheckedAtMs = null;
        mcVoiceCredentialMissing = null;
      } catch {
        return reply.code(503).send({ ok: false, code: 'MC_VOICE_CREDENTIAL_STORE_UNAVAILABLE', message: 'Kho bảo mật MC Voice chưa sẵn sàng.' });
      }
    }
    if (hasPrimary) primaryOverlayInstanceId = update.primaryOverlayInstanceId ?? null;
    try {
      return await voiceSettingsSnapshot();
    } catch {
      return reply.code(503).send({ ok: false, code: 'MC_VOICE_SETTINGS_UNAVAILABLE', message: 'Không đọc được cài đặt MC Voice.' });
    }
  });

  app.post('/api/mc-voice/test', async (req, reply) => {
    if (!guard(req, reply, true)) return reply;
    const parsed = McVoiceTestRequestSchema.safeParse(req.body ?? {});
    if (!parsed.success) return badRequest(reply, parsed.error);
    if (!voiceService || !voiceProfile)
      return reply.code(503).send({ ok: false, code: 'MC_VOICE_NOT_READY', message: 'MC Voice chưa được cấu hình ở server.' });
    const text = parsed.data.text;
    if (containsPlayerIdentity(text, voicePlayerIdentities()))
      return reply.code(422).send({ ok: false, code: 'MC_VOICE_UNSAFE_CONTENT', message: 'Câu thử có thể chứa tên hoặc ID người chơi.' });
    try {
      const result = await voiceService.getOrCreate(
        {
          text,
          voicePolicyVersion: MC_VOICE_POLICY_VERSION,
          voiceKey: voiceProfile.voiceKey,
          provider: 'clipai',
          model: voiceProfile.model,
          voiceSettings: voiceProfile.voiceSettings,
          rate: voiceProfile.rate,
          format: 'mp3',
        },
        { text, voiceKey: voiceProfile.voiceKey, voiceSettings: voiceProfile.voiceSettings, rate: voiceProfile.rate, format: 'mp3' },
      );
      return {
        ok: true,
        assetId: result.asset.assetId,
        durationMs: result.asset.durationMs,
        cacheHit: result.cacheHit,
      };
    } catch (error) {
      const safe = error instanceof McVoiceProviderError ? error : new McVoiceProviderError('FAILED', 'MC Voice không hoàn tất.');
      return reply.code(safe.code === 'TOO_LONG' ? 422 : 503).send({
        ok: false,
        code: `MC_VOICE_${safe.code}`,
        message: safe.message,
      });
    }
  });

  app.post('/api/mc-voice/pre-generate', async (req, reply) => {
    if (!guard(req, reply, true)) return reply;
    const parsed = McVoicePreGenerateRequestSchema.safeParse(req.body ?? {});
    if (!parsed.success) return badRequest(reply, parsed.error);
    if (!voiceService || !voiceProfile || !voicePreGenerate)
      return reply.code(503).send({ ok: false, code: 'MC_VOICE_NOT_READY', message: 'MC Voice chưa được cấu hình ở server.' });
    const packId = rt?.config.packId ?? 'demo';
    const requested = new Set(parsed.data.questionIds);
    const questions = store.listQuestions(packId).filter((question) => requested.has(question.id));
    if (questions.length !== requested.size || questions.some((question) => question.approvalStatus !== 'APPROVED'))
      return reply.code(400).send({ ok: false, code: 'MC_VOICE_QUESTION_NOT_APPROVED', message: 'Chỉ có thể tạo audio cho câu đã được duyệt trong bộ câu hiện hành.' });
    const identities = voicePlayerIdentities();
    if (questions.some((question) => [question.prompt, ...question.options.map((option) => option.text)]
      .some((text) => containsPlayerIdentity(text, identities))))
      return reply.code(422).send({ ok: false, code: 'MC_VOICE_UNSAFE_CONTENT', message: 'Câu hỏi có thể chứa tên hoặc ID người chơi.' });

    const makeLine = (gameEvent: z.infer<typeof McVoiceEventSchema>, lineId: string, text: string) => {
      const voiceSettings = mcVoiceSettingsForEvent(voiceProfile, gameEvent.type);
      return {
        gameEvent,
        lineId,
        descriptor: {
          text,
          voicePolicyVersion: MC_VOICE_POLICY_VERSION,
          voiceKey: voiceProfile.voiceKey,
          provider: 'clipai' as const,
          model: voiceProfile.model,
          voiceSettings,
          rate: voiceProfile.rate,
          format: 'mp3' as const,
        },
        request: { text, voiceKey: voiceProfile.voiceKey, voiceSettings, rate: voiceProfile.rate, format: 'mp3' as const },
      };
    };
    const items = questions.map((question) => {
      const gameEvent = McVoiceEventSchema.parse({
        type: 'QUESTION', questionInstanceId: question.id, approvedQuestionVersion: String(question.version),
      });
      return {
        lines: [
          ...questionVoiceScripts(question.prompt, question.options).map((line) => makeLine(gameEvent, line.lineId, line.text)),
        ],
      };
    });
    return reply.code(202).send(voicePreGenerate.start(items));
  });

  app.get<{ Params: { jobId: string } }>('/api/mc-voice/pre-generate/:jobId', async (req, reply) => {
    if (!guard(req, reply, false)) return reply;
    const progress = voicePreGenerate?.get(req.params.jobId);
    if (!progress) return reply.code(404).send({ ok: false, code: 'MC_VOICE_JOB_NOT_FOUND', message: 'Không tìm thấy tiến độ tạo audio.' });
    return progress;
  });

  app.get<{ Params: { assetId: string } }>('/api/mc-voice/assets/:assetId', async (req, reply) => {
    // assetId là SHA-256 cache key không tiết lộ text/profile; endpoint chỉ đọc asset đã chuẩn hoá.
    const asset = await voiceCache.get(req.params.assetId);
    if (!asset) return reply.code(404).send({ ok: false, code: 'MC_VOICE_ASSET_NOT_FOUND', message: 'Không tìm thấy audio MC Voice.' });
    return reply.type('audio/mpeg').header('cache-control', 'public, max-age=31536000, immutable')
      .header('x-content-type-options', 'nosniff').send(asset.bytes);
  });

  app.get('/api/sessions/current', async () => ({
    sessionId: rt && rt.engine.sessionStatus === 'OPEN' ? rt.id : null,
  }));

  app.post('/api/sessions', async (req, reply) => {
    if (!guard(req, reply, true)) return reply;
    const parsed = CreateSessionRequestSchema.safeParse(req.body ?? {});
    if (!parsed.success) return badRequest(reply, parsed.error);
    if (rt && rt.engine.sessionStatus === 'OPEN')
      return reply.code(409).send({
        ok: false,
        code: 'SESSION_ALREADY_OPEN',
        message: 'Đang có phiên mở — dừng phiên đó trước khi tạo phiên mới',
        sessionId: rt.id,
      });
    const sharedSource = await getOrCreateLiveSession(parsed.data.config);
    if (!sharedSource) return reply.code(409).send({
      ok: false,
      code: 'LIVE_SOURCE_IN_USE',
      message: 'Nguồn LIVE đang được dùng với cấu hình khác; hãy ngắt nguồn hiện tại trước khi đổi.',
    });
    beginLoadLevelWarmup();
    const runtime = await SessionRuntime.create(
      {
        store,
        scheduler,
        nameFilter,
        characterPool: opts.characterPool,
        adapter: sharedSource.adapter,
        liveSession: sharedSource.session,
        audience,
        keepLiveSessionWhenQuizStops: () => cinemaEnabled && cinema.mode === 'CINEMA',
        preflight: (session) => makePreflight(session),
        warn: (message) => console.warn(message),
        mcVoice: mcVoiceRuntime,
        mcDirector,
        onMcDirectorRuntimeCreated: (created) => { mcDirectorRuntime = created; },
      },
      parsed.data,
    );
    attachRuntime(runtime);
    const snapshot = runtime.adminSnapshot();
    return reply.code(201).send({ sessionId: runtime.id, snapshot: { ...snapshot, public: withHudVersion(snapshot.public) } });
  });

  if (cinemaEnabled) {
    app.post('/api/live/connect', async (req, reply) => {
      if (!guard(req, reply, true)) return reply;
      const parsed = CreateSessionRequestSchema.safeParse(req.body ?? {});
      if (!parsed.success) return badRequest(reply, parsed.error);
      const sharedSource = await getOrCreateLiveSession(parsed.data.config);
      if (!sharedSource) return reply.code(409).send({
        ok: false,
        code: 'LIVE_SOURCE_IN_USE',
        message: 'Nguồn LIVE đang được dùng với cấu hình khác; không tự ngắt nguồn đang hoạt động.',
      });
      beginLoadLevelWarmup();
      try {
        await sharedSource.session.connect();
      } catch (error) {
        pushCinemaSnapshots();
        return reply.code(503).send({
          ok: false,
          code: 'LIVE_CONNECT_FAILED',
          message: error instanceof Error ? error.message : 'Không kết nối được nguồn LIVE.',
          status: sharedSource.session.status,
        });
      }
      pushCinemaSnapshots();
      return { ok: true, source: sharedSource.session.source, status: sharedSource.session.status };
    });

    app.post('/api/live/disconnect', async (req, reply) => {
      if (!guard(req, reply, true)) return reply;
      if (rt?.engine.sessionStatus === 'OPEN') return reply.code(409).send({
        ok: false,
        code: 'QUIZ_SESSION_OPEN',
        message: 'Hãy dừng phiên Quiz trước khi ngắt nguồn LIVE.',
      });
      if (liveSession) await liveSession.disconnect();
      pushCinemaSnapshots();
      return { ok: true, status: liveSession?.status ?? 'DISCONNECTED' };
    });
  }

  app.get<{ Params: { id: string } }>('/api/sessions/:id/state', async (req, reply) => {
    const s = sessionOr404(req.params.id, reply);
    if (!s) return reply;
    if (req.headers.authorization !== undefined) {
      if (!guard(req, reply, false)) return reply;
      const snapshot = s.adminSnapshot();
      return { ...snapshot, public: withHudVersion(snapshot.public) };
    }
    return withHudVersion(s.publicSnapshot());
  });

  app.patch<{ Params: { id: string } }>('/api/sessions/:id/stream-delay', async (req, reply) => {
    if (!guard(req, reply, true)) return reply;
    const s = sessionOr404(req.params.id, reply);
    if (!s) return reply;
    const parsed = UpdateStreamDelaySettingsSchema.safeParse(req.body ?? {});
    if (!parsed.success) return badRequest(reply, parsed.error);
    if (!s.updateStreamDelaySettings(parsed.data))
      return reply.code(409).send({ ok: false, code: 'SESSION_CLOSED', message: 'Phiên đã đóng.' });
    return { ok: true, streamDelay: s.streamDelayAdminView() };
  });

  app.post<{ Params: { id: string } }>('/api/sessions/:id/commands', async (req, reply) => {
    if (!guard(req, reply, true)) return reply;
    const s = sessionOr404(req.params.id, reply);
    if (!s) return reply;
    const command = CommandEnvelopeSchema.safeParse(req.body);
    if (command.success && (command.data.command.type === 'STOP' ||
      (command.data.command.type === 'RESOLVE_RECOVERY' && command.data.command.decision === 'STOP')))
      await s.flushCommentPersistence(5_000);
    const out = s.dispatch(req.body);
    return reply.code(out.status).send(out.result);
  });

  app.post<{ Params: { id: string } }>('/api/sessions/:id/mc-chat', async (req, reply) => {
    if (!guard(req, reply, true)) return reply;
    const s = sessionOr404(req.params.id, reply);
    if (!s) return reply;
    const out = s.sendMcChat(req.body);
    return reply.code(out.status).send(out.result);
  });

  app.post<{ Params: { id: string; chatId: string } }>('/api/sessions/:id/mc-chat/:chatId/fallback', async (req, reply) => {
    if (!guard(req, reply, true)) return reply;
    const s = sessionOr404(req.params.id, reply);
    if (!s) return reply;
    const out = s.useMcChatTextFallback(req.params.chatId);
    return reply.code(out.status).send(out.result);
  });

  app.post<{ Params: { id: string; chatId: string } }>('/api/sessions/:id/mc-chat/:chatId/cancel', async (req, reply) => {
    if (!guard(req, reply, true)) return reply;
    const s = sessionOr404(req.params.id, reply);
    if (!s) return reply;
    const out = s.cancelMcChat(req.params.chatId);
    return reply.code(out.status).send(out.result);
  });

  app.get('/api/mc-chat-presets', async (req, reply) => {
    if (!guard(req, reply, false)) return reply;
    return { presets: mcChatPresetStore.list() };
  });

  app.post('/api/mc-chat-presets', async (req, reply) => {
    if (!guard(req, reply, true)) return reply;
    const parsed = McChatPresetRequestSchema.safeParse(req.body ?? {});
    if (!parsed.success) return badRequest(reply, parsed.error);
    const preset = mcChatPresetStore.add(parsed.data);
    if (!preset) return reply.code(409).send({ ok: false, code: 'MC_CHAT_PRESETS_FULL', message: 'Danh sách đã đủ 50 câu mẫu.' });
    rt?.recordMcChatPresetAction('MC_CHAT_PRESET_ADD', { ok: true, presetId: preset.id });
    return { ok: true, presets: mcChatPresetStore.list() };
  });

  app.delete<{ Params: { presetId: string } }>('/api/mc-chat-presets/:presetId', async (req, reply) => {
    if (!guard(req, reply, true)) return reply;
    const presetId = z.string().uuid().safeParse(req.params.presetId);
    if (!presetId.success) return reply.code(400).send({ ok: false, code: 'MC_CHAT_PRESET_INVALID', message: 'Mã câu mẫu không hợp lệ.' });
    if (!mcChatPresetStore.remove(presetId.data))
      return reply.code(404).send({ ok: false, code: 'MC_CHAT_PRESET_NOT_FOUND', message: 'Không tìm thấy câu mẫu.' });
    rt?.recordMcChatPresetAction('MC_CHAT_PRESET_REMOVE', { ok: true, presetId: presetId.data });
    return { ok: true, presets: mcChatPresetStore.list() };
  });

  app.post<{ Params: { id: string } }>('/api/sessions/:id/simulator', async (req, reply) => {
    if (!guard(req, reply, true)) return reply;
    const s = sessionOr404(req.params.id, reply);
    if (!s) return reply;
    const parsed = SimulatorRequestSchema.safeParse(req.body ?? {});
    if (!parsed.success) return badRequest(reply, parsed.error);
    return mockOnly(reply, () => s.simulatorControl(parsed.data));
  });

  app.post<{ Params: { id: string } }>('/api/sessions/:id/connection', async (req, reply) => {
    if (!guard(req, reply, true)) return reply;
    const s = sessionOr404(req.params.id, reply);
    if (!s) return reply;
    const parsed = MockConnectionSchema.safeParse(req.body ?? {});
    if (!parsed.success) return badRequest(reply, parsed.error);
    return mockOnly(reply, () => s.mockConnection(parsed.data.action));
  });

  app.post<{ Params: { id: string } }>('/api/sessions/:id/comments', async (req, reply) => {
    if (!guard(req, reply, true)) return reply;
    const s = sessionOr404(req.params.id, reply);
    if (!s) return reply;
    const parsed = MockCommentSchema.safeParse(req.body ?? {});
    if (!parsed.success) return badRequest(reply, parsed.error);
    return mockOnly(reply, () => s.mockComment(parsed.data));
  });

  if (process.env.QUIZ_BENCH_LOAD_ENDPOINT === '1') {
    app.post<{ Params: { id: string } }>('/api/sessions/:id/comments/batch', async (req, reply) => {
      if (!guard(req, reply, true)) return reply;
      const s = sessionOr404(req.params.id, reply);
      if (!s) return reply;
      const parsed = MockCommentBatchSchema.safeParse(req.body ?? []);
      if (!parsed.success) return badRequest(reply, parsed.error);
      return mockOnly(reply, () => s.mockCommentBatch(parsed.data));
    });

    app.get<{ Params: { id: string; batchId: string } }>('/api/sessions/:id/bench/ingest/:batchId', async (req, reply) => {
      if (!guard(req, reply, false)) return reply;
      const s = sessionOr404(req.params.id, reply);
      if (!s) return reply;
      const status = s.mockCommentBatchStatus(req.params.batchId);
      if (!status) return reply.code(404).send({ ok: false, code: 'NOT_FOUND', message: 'Không tìm thấy lô ingest benchmark.' });
      return { ok: true, ...status };
    });

    app.post<{ Params: { id: string } }>('/api/sessions/:id/bench/checkpoint', async (req, reply) => {
      if (!guard(req, reply, true)) return reply;
      const s = sessionOr404(req.params.id, reply);
      if (!s) return reply;
      const acknowledged = await s.flushCommentPersistence(30_000);
      if (!acknowledged)
        return reply.code(503).send({ ok: false, code: 'PERSISTENCE_PENDING', message: 'Worker SQLite chưa xác nhận hết lô ghi.' });
      const checkpoint = await store.checkpointCommentPersistence(30_000);
      if (!checkpoint)
        return reply.code(503).send({ ok: false, code: 'CHECKPOINT_UNAVAILABLE', message: 'SQLite worker chưa thể checkpoint WAL.' });
      const result = {
        ok: true,
        durationMs: checkpoint.durationMs,
        checkpoint: checkpoint.result,
        journalMode: store.raw.pragma('journal_mode', { simple: true }),
        synchronous: store.raw.pragma('synchronous', { simple: true }),
        walAutoCheckpoint: store.raw.pragma('wal_autocheckpoint', { simple: true }),
      };
      console.log(`[wal-checkpoint] ${JSON.stringify(result)}`);
      return result;
    });
  }

  app.get<{ Params: { id: string } }>('/api/sessions/:id/history', async (req, reply) => {
    if (!guard(req, reply, false)) return reply;
    if (!store.getSession(req.params.id))
      return reply.code(404).send({ ok: false, code: 'NOT_FOUND', message: 'Không có phiên' });
    return store.history(req.params.id);
  });

  app.get('/api/questions', async (req, reply) => {
    if (!guard(req, reply, false)) return reply;
    const packId = rt?.config.packId ?? 'demo';
    return store.listQuestions(packId).map((question) => ({
      ...question,
      warnings: questionLengthWarnings(question),
    }));
  });

  /** Người dùng duyệt / từ chối câu hỏi (BOARD #13). Câu đã dùng trong vòng giữ snapshot cũ — không đổi kết quả cũ. */
  app.post<{ Params: { id: string } }>('/api/questions/:id/approve', async (req, reply) => {
    if (!guard(req, reply, true)) return reply;
    const parsed = QuestionReviewSchema.safeParse(req.body ?? {});
    if (!parsed.success) return badRequest(reply, parsed.error);
    const q = store.reviewQuestion(req.params.id, parsed.data.decision, parsed.data.operatorId, Math.floor(scheduler.now()));
    if (!q) return reply.code(404).send({ ok: false, code: 'NOT_FOUND', message: 'Không có câu hỏi' });
    return { ok: true, question: q, warnings: questionLengthWarnings(q) };
  });

  app.get('/api/diagnostics', async (req, reply) => {
    if (!guard(req, reply, false)) return reply;
    const snap = rt?.adminSnapshot() ?? null;
    return {
      metrics: snap?.metrics ?? null,
      recentRejections: snap?.recentRejections ?? [],
      db: { path: store.path, walMode: String(store.raw.pragma('journal_mode', { simple: true })) },
      uptimeMs: Math.round(scheduler.now() - startedAtMs),
    };
  });

  // --- Connection Manager & kiểm tra hệ thống (V3.1 mục C, E) --------------------

  const SourceControlSchema = z.object({ action: z.enum(['CONNECT', 'DISCONNECT', 'RECONNECT']) });
  app.post<{ Params: { id: string } }>('/api/sessions/:id/source', async (req, reply) => {
    if (!guard(req, reply, true)) return reply;
    const s = sessionOr404(req.params.id, reply);
    if (!s) return reply;
    const parsed = SourceControlSchema.safeParse(req.body ?? {});
    if (!parsed.success) return badRequest(reply, parsed.error);
    return s.sourceControl(parsed.data.action);
  });

  /** Tự kiểm pipeline trên DB tạm trong bộ nhớ (không đụng phiên LIVE): mock comment → engine chấm điểm. */
  app.post('/api/system/selftest', async (req, reply) => {
    if (!guard(req, reply, true)) return reply;
    lastSelfTest = await runPipelineSelfTest();
    return lastSelfTest;
  });

  app.get('/api/system/checks', async (req, reply) => {
    if (!guard(req, reply, false)) return reply;
    const now = scheduler.now();
    const check = (id: SystemCheck['id'], label: string, status: SystemCheck['status'], detail: string): SystemCheck => ({
      id,
      label,
      status,
      detail,
      checkedAtMs: now,
    });
    let dbOk = false;
    let dbErr = '';
    try {
      dbOk = store.probeWrite(Math.floor(now));
    } catch (err) {
      dbErr = err instanceof Error ? err.message : String(err);
    }
    const live = rt?.liveHealth() ?? null;
    const st = rt?.engine.stateVersion ?? null;
    const isTiktok = rt?.config.mode === 'TIKTOK';
    const overlaySummary = summarizeOverlaySessions(overlaySessions);
    const programAudio = overlayAudioPreflight(overlaySummary.programAudioState);
    const iso = (ms: number) => new Date(ms).toISOString();
    const checks: SystemCheck[] = [
      check('backend', 'Backend hoạt động', 'PASS', `uptime ${Math.round((now - startedAtMs) / 1000)} s`),
      check(
        'database',
        'Database hoạt động',
        dbOk ? 'PASS' : 'FAIL',
        dbOk ? `ghi/đọc thử OK — ${store.path}` : `ghi/đọc thử lỗi ${dbErr}`,
      ),
      check('theme', 'Theme Pack tải thành công', 'NOT_TESTED', 'Theme Pack chưa triển khai (V3 P3) — đang dùng giao diện mặc định'),
      overlayClients.size > 0
        ? check(
            'overlay',
            'Overlay hiển thị',
            programAudio.status === 'WARN' && overlaySummary.programAudioState !== null ? 'WARN' : 'PASS',
            programAudio.status === 'WARN' && overlaySummary.programAudioState !== null
              ? programAudio.reason
              : `${overlayClients.size} overlay đang kết nối (không khẳng định OBS/LIVE Studio đang phát)${overlaySummary.programAudioState ? `; audioState=${overlaySummary.programAudioState}` : ''}`,
          )
        : check('overlay', 'Overlay hiển thị', 'FAIL', 'Chưa có overlay nào kết nối — mở Overlay URL trong OBS / trình duyệt'),
      lastSelfTest
        ? check('mockComment', 'Mock Comment hoạt động', lastSelfTest.mockComment ? 'PASS' : 'FAIL', lastSelfTest.detail)
        : check('mockComment', 'Mock Comment hoạt động', 'NOT_TESTED', 'Bấm "Chạy tự kiểm"'),
      isTiktok && live?.status === 'CONNECTED'
        ? check('tiktokConnector', 'TikTok Connector kết nối', 'PASS', `kết nối từ ${iso(live.connectedSinceMs ?? now)}`)
        : check(
            'tiktokConnector',
            'TikTok Connector kết nối',
            isTiktok ? 'FAIL' : 'NOT_TESTED',
            isTiktok
              ? (live?.detail ?? `trạng thái ${live?.status ?? '—'}`)
              : 'Phiên hiện tại là MOCK — tạo phiên TIKTOK (username tài khoản đang LIVE) để kiểm tra; kết nối dùng thư viện cộng đồng, KHÔNG CHÍNH THỨC',
          ),
      isTiktok && live?.lastCommentAtMs
        ? check('testComment', 'Nhận được comment thử nghiệm', 'PASS', `comment gần nhất ${iso(live.lastCommentAtMs)}, tổng ${live.commentsReceived}`)
        : check(
            'testComment',
            'Nhận được comment thử nghiệm',
            'NOT_TESTED',
            isTiktok ? 'Chưa nhận comment nào từ TikTok' : 'Chỉ áp dụng khi có kết nối TikTok',
          ),
      lastSelfTest
        ? check('engineRecorded', 'Quiz Engine ghi nhận câu trả lời', lastSelfTest.engineRecorded ? 'PASS' : 'FAIL', lastSelfTest.detail)
        : check('engineRecorded', 'Quiz Engine ghi nhận câu trả lời', 'NOT_TESTED', 'Bấm "Chạy tự kiểm"'),
      st === null || overlayClients.size === 0
        ? check('overlayUpdated', 'Overlay cập nhật đúng', 'NOT_TESTED', st === null ? 'Chưa có phiên' : 'Chưa có overlay kết nối')
        : lastAck && lastAck.stateVersion >= st
          ? check('overlayUpdated', 'Overlay cập nhật đúng', 'PASS', `overlay đã hiển thị v${lastAck.stateVersion} (server v${st})`)
          : check(
              'overlayUpdated',
              'Overlay cập nhật đúng',
              'FAIL',
              `overlay báo v${lastAck?.stateVersion ?? '—'}, server v${st} — overlay cần gửi ACK sau khi render`,
            ),
    ];
    return { checks, live, overlay: { clients: overlayClients.size, lastAck, audioState: overlaySummary.programAudioState } };
  });

  // --- WebSocket ----------------------------------------------------------------

  app.get('/ws', { websocket: true }, (socket, req) => {
    let role: 'overlay' | 'admin' | null = null;
    // Không HELLO trong 5 s → đóng
    const helloTimer = setTimeout(() => {
      if (!role) socket.close(4400, 'HELLO timeout');
    }, 5_000);
    socket.on('message', (data) => traceBenchOperation('websocket.message', () => {
      let msg: unknown;
      try {
        msg = JSON.parse(String(data));
      } catch {
        socket.close(4400, 'JSON không hợp lệ');
        return;
      }
      if (role) {
        // Sau HELLO chỉ nhận ACK từ overlay (Connection Test bước 9); mọi thứ khác bị bỏ qua.
        const ack = role === 'overlay' ? ClientAckSchema.safeParse(msg) : null;
        if (ack?.success) {
          const atMs = scheduler.now();
          const programClientsBefore = summarizeOverlaySessions(overlaySessions).programClients;
          const accepted = recordOverlayAck(overlaySessions, socket, ack.data, atMs);
          const overlaySummary = summarizeOverlaySessions(overlaySessions);
          if (
            accepted
            && programClientsBefore === 0
            && overlaySummary.programClients > 0
            && overlaySummary.programAckStateVersion !== null
            && overlaySummary.programAckStateVersion < (rt?.engine.stateVersion ?? 0)
          ) ackPendingSinceMs = atMs;
          if (accepted && (!lastAck || ack.data.stateVersion >= lastAck.stateVersion)) {
            lastAck = { stateVersion: ack.data.stateVersion, atMs };
            pushOverlayInfo();
          }
        }
        return;
      }
      const hello = ClientHelloSchema.safeParse(msg);
      if (!hello.success) {
        socket.close(4400, 'Cần HELLO');
        return;
      }
      clearTimeout(helloTimer);
      if (hello.data.role === 'admin') {
        if (!originOk(req) || !hello.data.token || !safeEqual(hello.data.token, opts.adminToken)) {
          socket.close(4401, 'Sai mã quản trị');
          return;
        }
        role = 'admin';
        adminClients.add(socket);
        if (adminClients.size === 1 && !loadLevelsEnabled) {
          loadBoardEventLoopDelay.reset();
          loadBoardEventLoopSamples.length = 0;
          loadBoardEventLoopDelay.enable();
        }
        loadBoardPublisher.start();
        const appState = appStateMessage();
        if (appState) socket.send(JSON.stringify(appState));
        if (rt) {
          const publicSnapshot = withHudVersion(rt.publicSnapshot());
          socket.send(JSON.stringify(rt.wrap('ADMIN_SNAPSHOT', { ...rt.adminSnapshot(), public: publicSnapshot })));
        }
        // Keep the established ADMIN_SNAPSHOT as the first admin frame; LOAD_BOARD
        // is still sent immediately during HELLO, after the initial snapshot.
        sendLoadBoardTo(socket);
        if (cinemaWsPushEnabled) {
          void sendCinemaStateTo(socket).catch((error) => console.warn('[cinema-ws] initial admin public snapshot failed:', error));
          void sendCinemaAdminTo(socket).catch((error) => console.warn('[cinema-ws] initial admin snapshot failed:', error));
        }
      } else {
        role = 'overlay';
        if (overlayClients.size === 0) ackPendingSinceMs = scheduler.now();
        overlayClients.add(socket);
        registerOverlaySession(overlaySessions, socket);
        pushOverlayInfo();
        const appState = appStateMessage();
        if (appState) socket.send(JSON.stringify(appState));
        if (rt) socket.send(JSON.stringify(rt.wrap('STATE_SNAPSHOT', withHudVersion(rt.publicSnapshot()))));
        if (cinemaWsPushEnabled)
          void sendCinemaStateTo(socket).catch((error) => console.warn('[cinema-ws] initial public snapshot failed:', error));
      }
    }));
    socket.on('close', () => {
      clearTimeout(helloTimer);
      overlayClients.delete(socket);
      removeOverlaySession(overlaySessions, socket);
      const wasAdmin = adminClients.delete(socket);
      if (wasAdmin && adminClients.size === 0) {
        if (!loadLevelsEnabled) {
          loadBoardPublisher.stop();
          loadBoardEventLoopDelay.disable();
          loadBoardEventLoopSamples.length = 0;
        }
      }
      pushOverlayInfo();
    });
  });

  return {
    app,
    runtime: () => rt,
    async recover() {
      const row = store.latestOpenSession();
      if (!row) return null;
      beginLoadLevelWarmup();
      const sharedSource = await getOrCreateLiveSession(row.config);
      if (!sharedSource) throw new Error('Nguồn LIVE đang hoạt động với cấu hình khác; không tự ngắt khi khôi phục Quiz.');
      const r = await SessionRuntime.recover(
        {
          store,
          scheduler,
          nameFilter,
          characterPool: opts.characterPool,
          adapter: sharedSource.adapter,
          liveSession: sharedSource.session,
          audience,
          keepLiveSessionWhenQuizStops: () => cinemaEnabled && cinema.mode === 'CINEMA',
          preflight: (session) => makePreflight(session),
          warn: (message) => console.warn(message),
          mcVoice: mcVoiceRuntime,
          mcDirector,
          onMcDirectorRuntimeCreated: (created) => { mcDirectorRuntime = created; },
        },
        row,
      );
      attachRuntime(r);
      return r;
    },
    async close() {
      appDisposed = true;
      loadBoardPublisher.dispose();
      loadBoardEventLoopDelay.disable();
      unsubscribeLiveStatus?.();
      unsubscribeLiveStatus = null;
      mockLikes.dispose();
      cinema.dispose();
      cinemaWsPublisher.dispose();
      unsub?.();
      const closingRuntime = rt;
      rt?.dispose();
      rt = null;
      mcDirectorRuntime = null;
      mcDirector.dispose();
      await closingRuntime?.flushCommentPersistence(30_000, 'server-shutdown', true);
      await liveSession?.dispose();
      liveSession = null;
      currentAdapter = null;
      await rawCommentRecorder?.close();
      for (const ws of [...overlayClients, ...adminClients]) ws.terminate();
      await app.close();
    },
  };
}
