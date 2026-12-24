import { randomUUID } from 'node:crypto';
import { CinemaBackgroundSchema, CinemaFxSettingsSchema, CinemaHypeLedSettingsSchema, CinemaSeatPaceSchema, DEFAULT_CINEMA_FX, DEFAULT_CINEMA_HYPE_LED } from '@quiz/contracts';
import type { AppMode, ChangeAppMode, CinemaAudioCommandRequest, CinemaAudioPlayback, CinemaAudioSequencedCommand, CinemaAudioStatus, CinemaBackground, CinemaBackgroundCommand, CinemaCrowdSettings, CinemaCrowdVariant, CinemaFxCommand, CinemaFxSettings, CinemaHypeCommand, CinemaHypeLedCommand, CinemaHypeLedSettings, CinemaHypePartyCommand, CinemaHypeState, CinemaLighting, CinemaLikeLeader, CinemaLikeReset, CinemaLoopCommand, CinemaMediaCommand, CinemaPoll, CinemaPollDisplay, CinemaPollOpenRequest, CinemaPollTally, CinemaSeatPaceCommand, CinemaSeatPaceSettings, CinemaSnapshot, LoadLevel, McDirectorState, McMode } from '@quiz/contracts';
import { applyCinemaLikeEvent, CINEMA_CROWD_VARIANTS, CINEMA_HYPE_RULES, CINEMA_LIKE_RULES, CINEMA_LAYOUT, CINEMA_MIN_SEAT_LIKES, CINEMA_SLOT_PRIORITY, DEFAULT_CINEMA_SEAT_PACE, cinemaHypeCommentKind, cinemaLikeScore, emptyCinemaHypeMemory, emptyCinemaLikeSeatState, emptyMediaState, ingestCinemaHypeComment, isMediaEpochCurrent, mediaPositionAt, setCinemaHypeEnabled, startCinemaHypeParty, tickCinemaHype, transitionMedia, updateCinemaLikeSeats, type CinemaHypeMemory, type CinemaLikePlayer, type CinemaLikeSeat, type CinemaLikeSeatState, type MediaState, type ScoredCinemaLikePlayer } from '@quiz/cinema-core';
import { CommentCounter, type CounterQuestion } from '@quiz/quiz-core';
import { hashTikTokUserId, type LiveLike } from '@quiz/live-adapters';
import type { Store } from '@quiz/persistence';
import type { LiveSession, LiveSessionEnvelope } from '../live/live-session';
import type { McDirector } from '../mc/mc-director';
import type { RawComment } from '@quiz/contracts';
import { CinemaMediaError, CinemaMediaLibrary } from './media-library';
import { deserializeCinemaLikeState, serializeCinemaLikeState } from './cinema-like-state';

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

function appMode(value: unknown): AppMode {
  return value === 'CINEMA' ? 'CINEMA' : 'QUIZ';
}

function storedEpoch(value: unknown): number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : 0;
}

function storedAudioCommandSeq(value: unknown): number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : 0;
}

function cinemaLikeStateSignature(value: unknown): string | null {
  if (typeof value !== 'object' || value === null || !('data' in value)) return null;
  const stored = value as { version?: unknown; encoding?: unknown; data?: unknown };
  if (typeof stored.data !== 'string') return null;
  return JSON.stringify({ version: stored.version, encoding: stored.encoding, data: stored.data });
}

function isPlayingQuizState(state: string): boolean {
  return ['PREPARE', 'READING', 'ACCEPTING', 'REVEAL', 'LEADERBOARD', 'PAUSED', 'CONNECTION_INTERRUPTED', 'ERROR'].includes(state);
}

const TOP_TIER_HOLD_MS = 30_000;
const LIKE_STATE_WRITE_ACK_TIMEOUT_MS = 30_000;
const NO_CINEMA_SEATED_PLAYER_IDS: ReadonlySet<string> = new Set();
const HYPE_COMMENT_BATCH_SIZE = 2_000;
const MAX_PENDING_HYPE_COMMENTS = 5_000;
const HYPE_COMMENT_SUMMARY_INTERVAL_MS = 60_000;
type PendingHypeComment = { comment: RawComment; kind?: 'QUAY' | 'DEN' };
type HypeCommentReason = 'received' | 'wrong_phrase' | 'disabled' | 'duplicate' | 'cooldown' | 'no_seat' | 'substituted' | 'queue_full' | 'expired';
type HypeCommentCounts = Record<HypeCommentReason, number>;
type CinemaLikeStateWrite = { value: unknown; signature: string; atMs: number };

function emptyHypeCommentCounts(): HypeCommentCounts {
  return { received: 0, wrong_phrase: 0, disabled: 0, duplicate: 0, cooldown: 0, no_seat: 0, substituted: 0, queue_full: 0, expired: 0 };
}

export function updateCinemaTopTiers(
  players: readonly CinemaLikePlayer[], seats: readonly CinemaLikeSeat[], previous: Record<string, number>, nowMs: number,
): Record<string, number> {
  const playerById = new Map(players.map((player) => [player.playerId, player]));
  const vipIds = new Set(seats.filter((seat) => {
    const row = CINEMA_LAYOUT.seats[seat.seatIndex]?.row;
    return row === 4 || row === 5;
  }).map((seat) => seat.playerId));
  const ranked = [...vipIds].flatMap((playerId) => {
    const player = playerById.get(playerId);
    return player ? [{ player, score: cinemaLikeScore(player, nowMs) }] : [];
  }).sort((a, b) => b.score - a.score
    || (a.player.firstReachedAtMs ?? Number.MAX_SAFE_INTEGER) - (b.player.firstReachedAtMs ?? Number.MAX_SAFE_INTEGER)
    || a.player.playerId.localeCompare(b.player.playerId));
  const tiers: Record<string, number> = {};
  for (const [playerId, sinceMs] of Object.entries(previous)) if (vipIds.has(playerId) && Number.isFinite(sinceMs)) tiers[playerId] = sinceMs;
  for (const { player } of ranked) {
    if (Object.keys(tiers).length >= 3) break;
    if (tiers[player.playerId] === undefined) tiers[player.playerId] = nowMs;
  }
  if (Object.keys(tiers).length >= 3) {
    const challenger = ranked.find(({ player }) => tiers[player.playerId] === undefined);
    const incumbent = ranked.filter(({ player }) => tiers[player.playerId] !== undefined)
      .sort((a, b) => a.score - b.score
        || (b.player.firstReachedAtMs ?? Number.MAX_SAFE_INTEGER) - (a.player.firstReachedAtMs ?? Number.MAX_SAFE_INTEGER))[0];
    if (challenger && incumbent && nowMs - tiers[incumbent.player.playerId]! >= TOP_TIER_HOLD_MS
      && challenger.score >= incumbent.score * 1.1 && challenger.score >= incumbent.score + 2) {
      delete tiers[incumbent.player.playerId];
      tiers[challenger.player.playerId] = nowMs;
    }
  }
  return tiers;
}

export class CinemaRuntime {
  private currentMode: AppMode;
  private currentEpoch: number;
  private currentRevision = 0;
  private media: MediaState = emptyMediaState();
  private mediaEndHandle: unknown | null = null;
  private background: CinemaBackground = { mediaId: null };
  private loop = false;
  private fx: CinemaFxSettings;
  private seatPace: CinemaSeatPaceSettings = DEFAULT_CINEMA_SEAT_PACE;
  private audienceVariant: CinemaCrowdVariant = 'A';
  private readonly likePlayers = new Map<string, CinemaLikePlayer>();
  /** Raw names stay transient and are filtered only when the user becomes visible. */
  private readonly rawLikeNames = new Map<string, string>();
  private readonly likeCandidateIds = new Set<string>();
  private readonly recentLikeIds = new Set<string>();
  private topLikeCache: ScoredCinemaLikePlayer[] = [];
  private lastPublishedLikeSignature = '';
  private pendingLikeSnapshot = false;
  private likeSeats: Record<CinemaCrowdVariant, CinemaLikeSeat[]> = { A: [], B: [], C: [] };
  private likeSeatState: CinemaLikeSeatState = emptyCinemaLikeSeatState();
  private loadLevel: LoadLevel = 'L0';
  private readonly likeQueueOnlyIds = new Set<string>();
  private likeRefreshHandle: unknown = null;
  private lastLikeStateSaveAtMs = 0;
  private persistedLikeStateSignature: string | null = null;
  private writingLikeStateSignature: string | null = null;
  private writingLikeStateWrite: CinemaLikeStateWrite | null = null;
  private pendingLikeStateWrite: CinemaLikeStateWrite | null = null;
  private likeStateWriteTimeoutHandle: unknown = null;
  private likeStateWriteAttempt = 0;
  private resultLightingUntilMs = 0;
  private readonly acknowledgements = new Map<string, CinemaAck>();
  private audioCommandSeq = 0;
  private audioCommand: CinemaAudioSequencedCommand | null = null;
  private audioPlayback: CinemaAudioPlayback | null = null;
  private unsubscribeLiveLikes: (() => void) | null = null;
  private unsubscribeLiveComments: (() => void) | null = null;
  private mcDirector: McDirector | null = null;
  private poll: CinemaPoll = { state: 'IDLE' };
  private pollCounter: CommentCounter | null = null;
  private pollTimer: unknown | null = null;
  private pollSnapshotTimer: unknown | null = null;
  private lastPollSnapshotAtMs: number | null = null;
  private hype: CinemaHypeState = { enabled: false, energy: 0, partyUntilMs: null, restUntilMs: null, actions: [] };
  private hypeLed: CinemaHypeLedSettings = { ...DEFAULT_CINEMA_HYPE_LED };
  private readonly hypeMemory: CinemaHypeMemory = emptyCinemaHypeMemory();
  /** Last successful ten-like Hype comment credit per user, kept in LRU order. */
  private readonly hypeLikeCreditAtMs = new Map<string, number>();
  private hypeRefreshHandle: unknown | null = null;
  private lastHypeSnapshotAtMs: number | null = null;
  private hypeDirty = false;
  private readonly pendingHypeComments: PendingHypeComment[] = [];
  private pendingHypeCommentStart = 0;
  private hypeCommentDrainHandle: NodeJS.Immediate | null = null;
  private hypeCommentCounts: HypeCommentCounts = emptyHypeCommentCounts();
  private hypeCommentSummaryHandle: unknown | null = null;
  private lastLoggedHypePartyEndUntilMs: number | null = null;
  private liveViewerCount: number | null = null;
  private attachedLiveSession: LiveSession | null = null;
  private unsubscribeLiveViewerCount: (() => void) | null = null;

  constructor(
    private readonly store: Store,
    private readonly library: CinemaMediaLibrary,
    private readonly now: () => number,
    private readonly quizState: () => { state: string; roundNumber: number | null } | null,
    private readonly safeLikeName: (name: string, playerId: string) => string = (name) => name,
    private readonly onLikeSnapshot: (change: 'likes' | 'state') => void = () => undefined,
    private readonly schedule: (fn: () => void, delayMs: number) => unknown = (fn, delayMs) => setTimeout(fn, delayMs),
    private readonly cancelSchedule: (handle: unknown) => void = (handle) => clearTimeout(handle as NodeJS.Timeout),
    enabled = true,
  ) {
    this.currentMode = enabled ? appMode(store.getJsonSetting('app_mode')) : 'QUIZ';
    this.currentEpoch = storedEpoch(store.getJsonSetting('mode_epoch'));
    const storedBackground = CinemaBackgroundSchema.safeParse(store.getJsonSetting('cinema_background'));
    const storedBackgroundMedia = storedBackground.success && storedBackground.data.mediaId
      ? this.library.get(storedBackground.data.mediaId) : null;
    this.background = storedBackground.success && (storedBackground.data.mediaId === null
      || (storedBackgroundMedia?.kind === 'LOCAL' && storedBackgroundMedia.usage === 'BACKGROUND'))
      ? storedBackground.data : { mediaId: null };
    if (!storedBackground.success || storedBackground.data.mediaId !== this.background.mediaId)
      store.setJsonSetting('cinema_background', this.background, now());
    const storedLoop = store.getJsonSetting('cinema_loop');
    this.loop = storedLoop === true;
    if (typeof storedLoop !== 'boolean') store.setJsonSetting('cinema_loop', this.loop, now());
    const storedFx = CinemaFxSettingsSchema.safeParse(store.getJsonSetting('cinema_fx'));
    this.fx = storedFx.success ? storedFx.data : DEFAULT_CINEMA_FX;
    const storedHypeLed = CinemaHypeLedSettingsSchema.safeParse(store.getJsonSetting('cinema_hype_led'));
    this.hypeLed = storedHypeLed.success ? storedHypeLed.data : { ...DEFAULT_CINEMA_HYPE_LED };
    const resetTapOnBoot = this.hypeLed.tap !== null || this.hypeLed.speed === 'TAP';
    if (resetTapOnBoot) this.hypeLed = { ...this.hypeLed, speed: this.hypeLed.speed === 'TAP' ? 'NORMAL' : this.hypeLed.speed, tap: null };
    if (!storedHypeLed.success || resetTapOnBoot)
      store.setJsonSetting('cinema_hype_led', this.hypeLed, now());
    this.audioCommandSeq = storedAudioCommandSeq(store.getJsonSetting('cinema_audio_command_seq'));
    const storedSeatPace = CinemaSeatPaceSchema.safeParse(store.getJsonSetting('cinema_seat_pace'));
    this.seatPace = storedSeatPace.success ? storedSeatPace.data : DEFAULT_CINEMA_SEAT_PACE;
    if (enabled && store.getJsonSetting('app_mode') === undefined) store.setJsonSetting('app_mode', this.currentMode, now());
    if (enabled && store.getJsonSetting('mode_epoch') === undefined) store.setJsonSetting('mode_epoch', this.currentEpoch, now());
    this.persistedLikeStateSignature = cinemaLikeStateSignature(store.getJsonSetting('cinema_like_state'));
    this.restoreLikeState();
    this.restorePoll();
    if (enabled && this.currentMode === 'CINEMA') this.scheduleLikeRefresh();
  }

  get mode(): AppMode { return this.currentMode; }
  get modeEpoch(): number { return this.currentEpoch; }
  get revision(): number { return this.currentRevision; }
  getLoadLevel(): LoadLevel { return this.loadLevel; }
  getSeatPace(): CinemaSeatPaceSettings { return { ...this.seatPace }; }

  setLoadLevel(level: LoadLevel): void {
    if (this.loadLevel === level) return;
    const previousLevel = this.loadLevel;
    this.loadLevel = level;
    if (level === 'L3' && this.hype.actions.length > 0) {
      this.hype = { ...this.hype, actions: [] };
      this.hypeMemory.lastActionAtMs.clear();
      this.hypeMemory.substituteActorByCommenter.clear();
      this.hypeMemory.substituteCommenterByActor.clear();
      this.hypeMemory.lastSubstituteActorId = null;
      this.hypeDirty = true;
      this.scheduleHypeRefresh();
    }
    if (level === 'L1' && previousLevel !== 'L1') {
      const seated = this.seatedPlayerIds();
      for (const [id, player] of this.likePlayers) if (!seated.has(id) && player.countedLikes < CINEMA_MIN_SEAT_LIKES) this.likeQueueOnlyIds.add(id);
    } else if (level === 'L0') this.likeQueueOnlyIds.clear();
    this.stopLikeRefresh();
    if (this.currentMode === 'CINEMA' && level !== 'L3') this.scheduleLikeRefresh();
    if (this.poll.state === 'OPEN') {
      if (this.pollSnapshotTimer !== null) this.cancelSchedule(this.pollSnapshotTimer);
      this.pollSnapshotTimer = null;
      this.schedulePollSnapshotRefresh();
    }
  }

  setMcDirector(director: McDirector): void { this.mcDirector = director; }

  setMcVisibility(mode: McMode): McDirectorState {
    const state = this.mcDirector?.setVisibilityMode(mode) ?? {
      visible: mode === 'MANUAL_SHOW', mode, text: null, pose: 'IDLE', cueId: null, autoHideAfterMs: 4_000,
    };
    this.currentRevision += 1;
    this.onLikeSnapshot('state');
    return state;
  }

  openPoll(request: CinemaPollOpenRequest): { ok: true; poll: CinemaPoll; revision: number } | { ok: false; code: string; message: string; poll: CinemaPoll; revision: number } {
    if (this.currentMode !== 'CINEMA') return this.pollFailure('APP_MODE_NOT_CINEMA', 'Chuyển sang Cinema trước khi mở bình chọn.');
    if (this.poll.state === 'OPEN') return this.pollFailure('CINEMA_POLL_ALREADY_OPEN', 'Đang có bình chọn mở. Hãy đóng trước khi mở câu mới.');
    const now = Math.floor(this.now());
    const question: CounterQuestion = {
      id: randomUUID(), title: request.title, options: request.options.map((label, index) => ({ index, label })),
      allowChange: request.allowChange, openedAtMs: now, closesAtMs: now + request.durationSec * 1_000,
    };
    this.store.createCounterQuestion(question, 'CINEMA');
    this.pollCounter = new CommentCounter(question);
    this.poll = {
      state: 'OPEN', questionId: question.id, title: question.title, subtitle: request.subtitle ?? null,
      options: question.options.map((option) => ({ ...option })), openedAtMs: question.openedAtMs,
      closesAtMs: question.closesAtMs, display: request.display, tally: this.pollTally(now),
    };
    this.pollCounter.snapshot(now);
    this.lastPollSnapshotAtMs = now;
    this.schedulePollClose(question.closesAtMs - now);
    this.currentRevision += 1;
    this.speakCinema('cinema.poll.opened', 'cinema-poll-opened', `Bình chọn “${question.title}” đã mở.`);
    this.onLikeSnapshot('state');
    return { ok: true, poll: this.poll, revision: this.currentRevision };
  }

  closePoll(): { ok: true; poll: CinemaPoll; revision: number } | { ok: false; code: string; message: string; poll: CinemaPoll; revision: number } {
    if (this.poll.state !== 'OPEN' || !this.pollCounter) return this.pollFailure('CINEMA_POLL_NOT_OPEN', 'Không có bình chọn đang mở.');
    const poll = this.poll;
    const closedAtMs = Math.min(Math.floor(this.now()), poll.closesAtMs);
    const result = this.pollCounter.result(closedAtMs);
    this.store.closeCounterQuestion(poll.questionId, closedAtMs, result);
    this.clearPollTimers();
    this.pollCounter = null;
    this.poll = {
      state: 'RESULT', questionId: result.questionId, title: result.title, options: result.options.map((option) => ({ ...option })),
      validVotes: result.validVotes, otherCount: result.otherCount, otherPercent: result.otherPercent, closedAtMs: result.closedAtMs,
    };
    this.currentRevision += 1;
    this.speakCinema('cinema.poll.closed', 'cinema-poll-closed', `Bình chọn đã đóng với ${result.validVotes} phiếu hợp lệ.`);
    this.onLikeSnapshot('state');
    return { ok: true, poll: this.poll, revision: this.currentRevision };
  }

  setPollDisplay(display: CinemaPollDisplay): { ok: true; poll: CinemaPoll; revision: number } | { ok: false; code: string; message: string; poll: CinemaPoll; revision: number } {
    if (this.poll.state !== 'OPEN') return this.pollFailure('CINEMA_POLL_NOT_OPEN', 'Chỉ đổi cách hiển thị khi bình chọn đang mở.');
    this.poll = { ...this.poll, display };
    this.currentRevision += 1;
    this.onLikeSnapshot('state');
    return { ok: true, poll: this.poll, revision: this.currentRevision };
  }

  clearPoll(): { ok: true; poll: CinemaPoll; revision: number } {
    if (this.poll.state === 'OPEN') this.closePoll();
    this.clearPollTimers();
    this.pollCounter = null;
    this.poll = { state: 'IDLE' };
    this.currentRevision += 1;
    this.onLikeSnapshot('state');
    return { ok: true, poll: this.poll, revision: this.currentRevision };
  }

  /** Adapter events are consumed through the app-owned source boundary, never directly. */
  attachLiveSession(session: LiveSession | null): void {
    this.unsubscribeLiveLikes?.();
    this.unsubscribeLiveComments?.();
    this.stopHypeViewerCountTracking();
    this.attachedLiveSession = session;
    this.unsubscribeLiveLikes = session?.onLike((event) => {
      if (!event.duplicate) this.ingestLike(event.value);
    }) ?? null;
    this.unsubscribeLiveComments = session?.onComment((event) => this.ingestPollComment(event)) ?? null;
    if (this.hype.enabled) this.startHypeViewerCountTracking();
  }

  modeLockReason(target: AppMode): string | null {
    if (target === this.currentMode) return null;
    const quiz = this.quizState();
    if (!quiz || !isPlayingQuizState(quiz.state)) return null;
    const round = quiz.roundNumber ? ` vòng ${quiz.roundNumber}` : '';
    return `Đang chạy${round} — kết thúc vòng để chuyển.`;
  }

  changeMode(command: ChangeAppMode): CinemaAck {
    const duplicate = this.acknowledgements.get(command.commandId);
    if (duplicate) return { ...duplicate, duplicate: true };
    if (!isMediaEpochCurrent(command.expectedRevision, this.currentEpoch))
      return this.remember({ ok: false, commandId: command.commandId, duplicate: false, appMode: this.currentMode, modeEpoch: this.currentEpoch, revision: this.currentRevision, code: 'STALE_REVISION', message: 'Trạng thái đã thay đổi. Hãy tải lại trước khi chuyển chế độ.' });
    if (command.appMode === this.currentMode)
      return this.remember({ ok: true, commandId: command.commandId, duplicate: false, appMode: this.currentMode, modeEpoch: this.currentEpoch, revision: this.currentRevision });

    const lockReason = this.modeLockReason(command.appMode);
    if (lockReason) {
      return this.remember({ ok: false, commandId: command.commandId, duplicate: false, appMode: this.currentMode, modeEpoch: this.currentEpoch, revision: this.currentRevision, code: 'QUIZ_ROUND_RUNNING', message: lockReason });
    }

    if (command.appMode === 'QUIZ' && this.poll.state === 'OPEN') this.closePoll();
    this.currentMode = command.appMode;
    this.currentEpoch += 1;
    if (command.appMode === 'QUIZ' && this.hype.enabled) {
      this.hype = setCinemaHypeEnabled(this.hype, this.hypeMemory, false);
      this.hypeLikeCreditAtMs.clear();
      this.stopHypeViewerCountTracking();
      this.hypeDirty = false;
      this.cancelHypeRefresh();
      this.clearPendingHypeComments();
    }
    this.store.setJsonSetting('app_mode', this.currentMode, this.now());
    this.store.setJsonSetting('mode_epoch', this.currentEpoch, this.now());
    if (this.currentMode === 'QUIZ' && this.media.status === 'PLAYING') {
      const positionMs = mediaPositionAt(this.media, this.now());
      this.media = transitionMedia(this.media, { type: 'PAUSE', positionMs });
      this.cancelMediaEndTimer();
      this.currentRevision += 1;
    }
    if (command.appMode === 'CINEMA') this.resetLikeSession(false);
    else this.stopLikeRefresh();
    return this.remember({ ok: true, commandId: command.commandId, duplicate: false, appMode: this.currentMode, modeEpoch: this.currentEpoch, revision: this.currentRevision });
  }

  async changeMedia(command: CinemaMediaCommand): Promise<CinemaAck> {
    const duplicate = this.acknowledgements.get(command.commandId);
    if (duplicate) return { ...duplicate, duplicate: true };
    if (command.expectedRevision !== this.currentRevision)
      return this.remember({ ok: false, commandId: command.commandId, duplicate: false, appMode: this.currentMode, modeEpoch: this.currentEpoch, revision: this.currentRevision, code: 'STALE_REVISION', message: 'Trạng thái video đã thay đổi. Hãy tải lại trước khi điều khiển.' });
    if (this.currentMode !== 'CINEMA')
      return this.remember({ ok: false, commandId: command.commandId, duplicate: false, appMode: this.currentMode, modeEpoch: this.currentEpoch, revision: this.currentRevision, code: 'APP_MODE_NOT_CINEMA', message: 'Chuyển sang Cinema trước khi điều khiển video.' });

    let next = this.media;
    if (command.type === 'SELECT') {
      const record = this.library.get(command.mediaId);
      if (!record) return this.remember({ ok: false, commandId: command.commandId, duplicate: false, appMode: this.currentMode, modeEpoch: this.currentEpoch, revision: this.currentRevision, code: 'CINEMA_MEDIA_NOT_FOUND', message: 'Không tìm thấy video trong thư viện.' });
      if (record.usage !== 'PLAYBACK') return this.remember({ ok: false, commandId: command.commandId, duplicate: false, appMode: this.currentMode, modeEpoch: this.currentEpoch, revision: this.currentRevision, code: 'CINEMA_MEDIA_BACKGROUND_ONLY', message: 'Video này thuộc mục video nền' });
      if (record.kind === 'LOCAL' && (record.durationMs === null || record.durationMs <= 0))
        return this.remember({ ok: false, commandId: command.commandId, duplicate: false, appMode: this.currentMode, modeEpoch: this.currentEpoch, revision: this.currentRevision, code: 'CINEMA_MEDIA_DURATION_UNKNOWN', message: 'Không xác định được thời lượng video.' });
      next = transitionMedia(next, { type: 'LOAD', mediaId: record.id });
      if (record.durationMs !== null && record.durationMs > 0)
        next = transitionMedia(next, { type: 'READY', durationMs: record.durationMs });
      this.resultLightingUntilMs = 0;
    } else if (command.type === 'NEXT') {
      const records = (await this.library.list()).filter((record) => record.usage === 'PLAYBACK');
      const index = records.findIndex((record) => record.id === this.media.mediaId);
      let record: (typeof records)[number] | undefined;
      for (let offset = 1; offset <= records.length; offset += 1) {
        const candidate = records[((index < 0 ? -1 : index) + offset) % records.length]!;
        if (candidate.kind === 'LOCAL' && (candidate.durationMs === null || candidate.durationMs <= 0)) continue;
        record = candidate;
        break;
      }
      if (!record) next = transitionMedia(next, { type: 'CLEAR' });
      else {
        next = transitionMedia(next, { type: 'LOAD', mediaId: record.id });
        if (record.durationMs !== null && record.durationMs > 0)
          next = transitionMedia(next, { type: 'READY', durationMs: record.durationMs });
      }
    } else if (command.type === 'PLAY') {
      if (!this.media.mediaId) return this.remember({ ok: false, commandId: command.commandId, duplicate: false, appMode: this.currentMode, modeEpoch: this.currentEpoch, revision: this.currentRevision, code: 'CINEMA_MEDIA_EMPTY', message: 'Hãy chọn video trước khi phát.' });
      if (this.media.status === 'LOADING') return this.remember({ ok: false, commandId: command.commandId, duplicate: false, appMode: this.currentMode, modeEpoch: this.currentEpoch, revision: this.currentRevision, code: 'CINEMA_MEDIA_NOT_READY', message: 'Video đang khởi tạo. Hãy đợi trình phát sẵn sàng rồi thử lại.' });
      const record = this.library.get(this.media.mediaId);
      if (!record) next = transitionMedia(this.media, { type: 'ERROR', message: 'Không tìm thấy video đã chọn.' });
      else if (record.usage !== 'PLAYBACK') return this.remember({ ok: false, commandId: command.commandId, duplicate: false, appMode: this.currentMode, modeEpoch: this.currentEpoch, revision: this.currentRevision, code: 'CINEMA_MEDIA_BACKGROUND_ONLY', message: 'Video này thuộc mục video nền' });
      else next = transitionMedia(next, { type: 'PLAY', startsAtServerMs: command.startsAtServerMs ?? Math.floor(this.now()) });
    } else if (command.type === 'PAUSE') {
      next = transitionMedia(next, { type: 'PAUSE', positionMs: command.positionMs ?? mediaPositionAt(this.media, this.now()) });
    } else {
      if (this.media.status === 'LOADING') return this.remember({ ok: false, commandId: command.commandId, duplicate: false, appMode: this.currentMode, modeEpoch: this.currentEpoch, revision: this.currentRevision, code: 'CINEMA_MEDIA_NOT_READY', message: 'Video đang khởi tạo. Hãy đợi trình phát sẵn sàng rồi thử lại.' });
      next = transitionMedia(next, {
        type: 'SEEK', positionMs: command.positionMs,
        ...(this.media.status === 'PLAYING' ? { startsAtServerMs: Math.floor(this.now()) } : {}),
      });
    }

    if (next === this.media) return this.remember({ ok: false, commandId: command.commandId, duplicate: false, appMode: this.currentMode, modeEpoch: this.currentEpoch, revision: this.currentRevision, code: 'CINEMA_MEDIA_TRANSITION_INVALID', message: 'Lệnh không phù hợp với trạng thái video hiện tại.' });
    this.media = next;
    this.scheduleMediaEndTimer();
    if ((command.type === 'PLAY' || command.type === 'SELECT') && this.poll.state === 'RESULT') this.clearPoll();
    else this.currentRevision += 1;
    return this.remember({ ok: true, commandId: command.commandId, duplicate: false, appMode: this.currentMode, modeEpoch: this.currentEpoch, revision: this.currentRevision });
  }

  async prepareImportedMedia(mediaId: string, durationMs: number | null): Promise<boolean> {
    const record = this.library.get(mediaId);
    if (!record || record.usage !== 'PLAYBACK') return false;
    if (this.currentMode !== 'CINEMA' || (this.media.mediaId !== null && this.media.mediaId !== mediaId)) return false;
    const validDuration = durationMs !== null && Number.isFinite(durationMs) && durationMs > 0;
    if (this.media.mediaId === mediaId && (!validDuration || this.media.durationMs === Math.floor(durationMs!))
      && ['LOADING', 'READY', 'PLAYING', 'PAUSED', 'ENDED'].includes(this.media.status)) return validDuration;
    let next = this.media;
    next = transitionMedia(next, { type: 'LOAD', mediaId });
    if (validDuration) next = transitionMedia(next, { type: 'READY', durationMs });
    if (next !== this.media) {
      this.media = next;
      this.resultLightingUntilMs = 0;
      this.currentRevision += 1;
    }
    return validDuration;
  }

  reportRemoteMediaReady(mediaId: string, durationMs: number): boolean {
    const record = this.library.setRemoteDuration(mediaId, durationMs);
    if (!record || record.kind === 'LOCAL') return false;
    if (this.media.mediaId !== mediaId || this.media.status !== 'LOADING') return false;
    const next = transitionMedia(this.media, { type: 'READY', durationMs });
    if (next === this.media) return false;
    this.media = next;
    this.currentRevision += 1;
    return true;
  }

  reportRemotePlayerError(mediaId: string, errorCode?: number, reportedPositionMs?: number): boolean {
    const record = this.library.get(mediaId);
    if (!record || record.kind === 'LOCAL' || this.media.mediaId !== mediaId) return false;
    if (this.media.status === 'ERROR') return false;
    const positionMs = Math.min(this.media.durationMs ?? Number.MAX_SAFE_INTEGER, Math.max(0,
      Number.isSafeInteger(reportedPositionMs) ? reportedPositionMs! : mediaPositionAt(this.media, this.now())));
    const minutes = Math.floor(positionMs / 60_000).toString().padStart(2, '0');
    const seconds = Math.floor((positionMs % 60_000) / 1_000).toString().padStart(2, '0');
    const message = errorCode === 5
      ? `YouTube dừng (mã 5) ở ${minutes}:${seconds}. Nên tải video về máy rồi thêm từ máy.`
      : Number.isSafeInteger(errorCode)
        ? `YouTube dừng (mã ${errorCode}) ở ${minutes}:${seconds}.`
        : 'Trình phát video từ xa không thể khởi tạo hoặc phát video.';
    this.media = transitionMedia({ ...this.media, positionMs }, { type: 'ERROR', message });
    console.warn('cinema remote player failed', JSON.stringify({ mediaId, errorCode: errorCode ?? null, positionMs }));
    this.currentRevision += 1;
    return true;
  }

  async deleteMedia(mediaId: string): Promise<void> {
    await this.reconcileMediaFile();
    if (this.media.mediaId === mediaId && this.media.status === 'PLAYING')
      throw new CinemaMediaError('Không thể xoá video đang phát.', 409, 'CINEMA_MEDIA_IN_USE');
    await this.library.delete(mediaId);
    let changed = false;
    if (this.media.mediaId === mediaId) {
      this.media = transitionMedia(this.media, { type: 'CLEAR' });
      this.resultLightingUntilMs = 0;
      this.resetLikeSession(false);
      changed = true;
    }
    if (this.background.mediaId === mediaId) {
      this.background = { mediaId: null };
      this.store.setJsonSetting('cinema_background', this.background, this.now());
      changed = true;
    }
    if (changed) this.currentRevision += 1;
  }

  async reconcileMediaFile(): Promise<boolean> {
    const current = this.media;
    if (!current.mediaId || ['EMPTY', 'ERROR'].includes(current.status)) return false;
    try {
      const selected = this.library.get(current.mediaId);
      if (!selected) throw new CinemaMediaError('Không tìm thấy video đã chọn.', 404, 'CINEMA_MEDIA_NOT_FOUND');
      if (selected.usage !== 'PLAYBACK') throw new CinemaMediaError('Video này thuộc mục video nền', 409, 'CINEMA_MEDIA_BACKGROUND_ONLY');
      if (selected.kind === 'LOCAL') await this.library.size(current.mediaId);
      if (this.media !== current) return false;
      if (current.durationMs !== null && mediaPositionAt(current, this.now()) >= current.durationMs && current.status === 'PLAYING') {
        if (this.loop) {
          const ended = transitionMedia(current, { type: 'ENDED' });
          this.media = transitionMedia(ended, { type: 'PLAY', startsAtServerMs: this.now() });
          this.resultLightingUntilMs = 0;
          this.currentRevision += 1;
          this.cancelMediaEndTimer();
          this.scheduleMediaEndTimer();
          return true;
        }
        this.media = transitionMedia(current, { type: 'ENDED' });
        this.resultLightingUntilMs = this.now() + 8_000;
        this.saveTop100Snapshot();
        this.currentRevision += 1;
        this.cancelMediaEndTimer();
        return true;
      }
      return false;
    }
    catch (error) {
      if (this.media !== current) return false;
      const message = error instanceof CinemaMediaError ? error.message : 'Không tìm thấy video đã chọn.';
      this.media = transitionMedia(current, { type: 'ERROR', message });
      this.currentRevision += 1;
      this.cancelMediaEndTimer();
      return true;
    }
  }

  setCrowdVariant(command: CinemaCrowdSettings): CinemaAck {
    const duplicate = this.acknowledgements.get(command.commandId);
    if (duplicate) return { ...duplicate, duplicate: true };
    if (command.expectedRevision !== this.currentRevision)
      return this.remember({ ok: false, commandId: command.commandId, duplicate: false, appMode: this.currentMode, modeEpoch: this.currentEpoch, revision: this.currentRevision, code: 'STALE_REVISION', message: 'Trạng thái khán giả đã thay đổi. Hãy tải lại trước khi lưu.' });
    if (!(command.variant in CINEMA_CROWD_VARIANTS))
      return this.remember({ ok: false, commandId: command.commandId, duplicate: false, appMode: this.currentMode, modeEpoch: this.currentEpoch, revision: this.currentRevision, code: 'INVALID_CROWD_VARIANT', message: 'Chọn phương án A, B hoặc C.' });
    this.audienceVariant = command.variant;
    this.currentRevision += 1;
    return this.remember({ ok: true, commandId: command.commandId, duplicate: false, appMode: this.currentMode, modeEpoch: this.currentEpoch, revision: this.currentRevision });
  }

  setBackground(command: CinemaBackgroundCommand): CinemaAck {
    const duplicate = this.acknowledgements.get(command.commandId);
    if (duplicate) return { ...duplicate, duplicate: true };
    if (command.expectedRevision !== this.currentRevision)
      return this.remember({ ok: false, commandId: command.commandId, duplicate: false, appMode: this.currentMode, modeEpoch: this.currentEpoch, revision: this.currentRevision, code: 'STALE_REVISION', message: 'Video nền đã thay đổi. Hãy tải lại trước khi lưu.' });
    if (command.mediaId !== null) {
      const record = this.library.get(command.mediaId);
      if (!record)
        return this.remember({ ok: false, commandId: command.commandId, duplicate: false, appMode: this.currentMode, modeEpoch: this.currentEpoch, revision: this.currentRevision, code: 'CINEMA_MEDIA_NOT_FOUND', message: 'Không tìm thấy video nền trong thư viện.' });
      if (record.kind !== 'LOCAL')
        return this.remember({ ok: false, commandId: command.commandId, duplicate: false, appMode: this.currentMode, modeEpoch: this.currentEpoch, revision: this.currentRevision, code: 'CINEMA_REMOTE_SOURCE_UNSUPPORTED', message: 'Video từ xa chưa thể dùng làm video nền.' });
      if (record.usage !== 'BACKGROUND')
        return this.remember({ ok: false, commandId: command.commandId, duplicate: false, appMode: this.currentMode, modeEpoch: this.currentEpoch, revision: this.currentRevision, code: 'CINEMA_MEDIA_NOT_BACKGROUND', message: 'Video này chưa thuộc mục video nền.' });
    }
    this.background = { mediaId: command.mediaId };
    this.store.setJsonSetting('cinema_background', this.background, this.now());
    this.currentRevision += 1;
    return this.remember({ ok: true, commandId: command.commandId, duplicate: false, appMode: this.currentMode, modeEpoch: this.currentEpoch, revision: this.currentRevision });
  }

  setLoop(command: CinemaLoopCommand): CinemaAck {
    const duplicate = this.acknowledgements.get(command.commandId);
    if (duplicate) return { ...duplicate, duplicate: true };
    if (command.expectedRevision !== this.currentRevision)
      return this.remember({ ok: false, commandId: command.commandId, duplicate: false, appMode: this.currentMode, modeEpoch: this.currentEpoch, revision: this.currentRevision, code: 'STALE_REVISION', message: 'Trạng thái lặp video đã thay đổi. Hãy tải lại trước khi lưu.' });
    this.loop = command.loop;
    this.store.setJsonSetting('cinema_loop', this.loop, this.now());
    this.currentRevision += 1;
    return this.remember({ ok: true, commandId: command.commandId, duplicate: false, appMode: this.currentMode, modeEpoch: this.currentEpoch, revision: this.currentRevision });
  }

  setHype(command: CinemaHypeCommand): CinemaAck {
    const duplicate = this.acknowledgements.get(command.commandId);
    if (duplicate) return { ...duplicate, duplicate: true };
    if (command.expectedRevision !== this.currentRevision)
      return this.remember({ ok: false, commandId: command.commandId, duplicate: false, appMode: this.currentMode, modeEpoch: this.currentEpoch, revision: this.currentRevision, code: 'STALE_REVISION', message: 'Trạng thái Cinema đã thay đổi. Hãy tải lại trước khi lưu.' });
    if (command.enabled && this.currentMode !== 'CINEMA')
      return this.remember({ ok: false, commandId: command.commandId, duplicate: false, appMode: this.currentMode, modeEpoch: this.currentEpoch, revision: this.currentRevision, code: 'APP_MODE_NOT_CINEMA', message: 'Chuyển sang Cinema trước khi bật Quẩy cùng MV.' });
    if (this.hype.enabled !== command.enabled) {
      const previousEnabled = this.hype.enabled;
      this.hype = setCinemaHypeEnabled(this.hype, this.hypeMemory, command.enabled);
      if (command.enabled) this.startHypeViewerCountTracking();
      else this.stopHypeViewerCountTracking();
      this.hypeDirty = false;
      if (!command.enabled) this.cancelHypeRefresh();
      if (!command.enabled) {
        this.hypeLikeCreditAtMs.clear();
        this.clearPendingHypeComments();
      }
      this.logHypeEvent('toggle', { from: previousEnabled, to: command.enabled });
      this.currentRevision += 1;
    }
    return this.remember({ ok: true, commandId: command.commandId, duplicate: false, appMode: this.currentMode, modeEpoch: this.currentEpoch, revision: this.currentRevision });
  }

  startHypeParty(command: CinemaHypePartyCommand): CinemaAck {
    const duplicate = this.acknowledgements.get(command.commandId);
    if (duplicate) return { ...duplicate, duplicate: true };
    if (command.expectedRevision !== this.currentRevision)
      return this.remember({ ok: false, commandId: command.commandId, duplicate: false, appMode: this.currentMode, modeEpoch: this.currentEpoch, revision: this.currentRevision, code: 'STALE_REVISION', message: 'Trạng thái Cinema đã thay đổi. Hãy tải lại trước khi bật cả rạp quẩy.' });
    if (this.currentMode !== 'CINEMA')
      return this.remember({ ok: false, commandId: command.commandId, duplicate: false, appMode: this.currentMode, modeEpoch: this.currentEpoch, revision: this.currentRevision, code: 'APP_MODE_NOT_CINEMA', message: 'Chuyển sang Cinema trước khi bật cả rạp quẩy.' });
    if (!this.hype.enabled)
      return this.remember({ ok: false, commandId: command.commandId, duplicate: false, appMode: this.currentMode, modeEpoch: this.currentEpoch, revision: this.currentRevision, code: 'HYPE_DISABLED', message: 'Bật Quẩy cùng MV trước khi bật cả rạp quẩy.' });
    const nowMs = this.now();
    if (this.hype.partyUntilMs !== null && nowMs < this.hype.partyUntilMs)
      return this.remember({ ok: false, commandId: command.commandId, duplicate: false, appMode: this.currentMode, modeEpoch: this.currentEpoch, revision: this.currentRevision, code: 'HYPE_PARTY_ACTIVE', message: 'Cả rạp đang quẩy. Hãy chờ lượt hiện tại kết thúc.' });
    const previous = this.hype;
    this.hype = startCinemaHypeParty(this.hype, this.hypeMemory, nowMs);
    this.logHypePartyTransition(previous, this.hype, 'manual', nowMs);
    this.hypeDirty = false;
    this.lastHypeSnapshotAtMs = nowMs;
    this.currentRevision += 1;
    const ack = this.remember({ ok: true, commandId: command.commandId, duplicate: false, appMode: this.currentMode, modeEpoch: this.currentEpoch, revision: this.currentRevision });
    this.scheduleHypeRefresh();
    return ack;
  }

  setFx(command: CinemaFxCommand): CinemaAck {
    const duplicate = this.acknowledgements.get(command.commandId);
    if (duplicate) return { ...duplicate, duplicate: true };
    if (command.expectedRevision !== this.currentRevision)
      return this.remember({ ok: false, commandId: command.commandId, duplicate: false, appMode: this.currentMode, modeEpoch: this.currentEpoch, revision: this.currentRevision, code: 'STALE_REVISION', message: 'Thiết lập Cinema đã thay đổi. Hãy tải lại trước khi lưu.' });
    const patch = Object.fromEntries(Object.entries(command).filter(([key]) => key !== 'commandId' && key !== 'expectedRevision')) as Partial<CinemaFxSettings>;
    this.fx = { ...this.fx, ...patch };
    this.store.setJsonSetting('cinema_fx', this.fx, this.now());
    console.info('cinema fx changed', JSON.stringify(patch));
    this.currentRevision += 1;
    return this.remember({ ok: true, commandId: command.commandId, duplicate: false, appMode: this.currentMode, modeEpoch: this.currentEpoch, revision: this.currentRevision });
  }

  setHypeLed(command: CinemaHypeLedCommand): CinemaAck {
    const duplicate = this.acknowledgements.get(command.commandId);
    if (duplicate) return { ...duplicate, duplicate: true };
    if (command.expectedRevision !== this.currentRevision)
      return this.remember({ ok: false, commandId: command.commandId, duplicate: false, appMode: this.currentMode, modeEpoch: this.currentEpoch, revision: this.currentRevision, code: 'STALE_REVISION', message: 'Thiết lập Đèn quẩy đã thay đổi. Hãy tải lại trước khi lưu.' });
    const patch = Object.fromEntries(Object.entries(command).filter(([key]) => key !== 'commandId' && key !== 'expectedRevision')) as Partial<CinemaHypeLedSettings>;
    const parsedSettings = CinemaHypeLedSettingsSchema.safeParse({ ...this.hypeLed, ...patch });
    if (!parsedSettings.success)
      return this.remember({ ok: false, commandId: command.commandId, duplicate: false, appMode: this.currentMode, modeEpoch: this.currentEpoch, revision: this.currentRevision, code: 'VALIDATION_FAILED', message: 'Thiết lập Đèn quẩy không hợp lệ.' });
    const previous = this.hypeLed;
    this.hypeLed = parsedSettings.data;
    this.store.setJsonSetting('cinema_hype_led', this.hypeLed, this.now());
    if (JSON.stringify(previous) !== JSON.stringify(this.hypeLed))
      this.logHypeEvent('led-settings', { from: previous, to: this.hypeLed });
    this.currentRevision += 1;
    return this.remember({ ok: true, commandId: command.commandId, duplicate: false, appMode: this.currentMode, modeEpoch: this.currentEpoch, revision: this.currentRevision });
  }

  commandAudio(command: CinemaAudioCommandRequest): CinemaAck {
    const duplicate = this.acknowledgements.get(command.commandId);
    if (duplicate) return { ...duplicate, duplicate: true };
    if (command.expectedRevision !== this.currentRevision)
      return this.remember({ ok: false, commandId: command.commandId, duplicate: false, appMode: this.currentMode, modeEpoch: this.currentEpoch, revision: this.currentRevision, code: 'STALE_REVISION', message: 'Thiết lập Cinema đã thay đổi. Hãy tải lại trước khi điều khiển nhạc.' });
    if (this.currentMode !== 'CINEMA')
      return this.remember({ ok: false, commandId: command.commandId, duplicate: false, appMode: this.currentMode, modeEpoch: this.currentEpoch, revision: this.currentRevision, code: 'APP_MODE_NOT_CINEMA', message: 'Chuyển sang Cinema trước khi điều khiển nhạc.' });
    const { commandId, expectedRevision: _expectedRevision, ...action } = command;
    this.audioCommandSeq += 1;
    this.store.setJsonSetting('cinema_audio_command_seq', this.audioCommandSeq, this.now());
    this.audioCommand = { seq: this.audioCommandSeq, ...action };
    this.currentRevision += 1;
    return this.remember({ ok: true, commandId, duplicate: false, appMode: this.currentMode, modeEpoch: this.currentEpoch, revision: this.currentRevision });
  }

  reportAudioPlayback(status: CinemaAudioStatus, updatedAtMs: number) {
    this.audioPlayback = { ...status, updatedAtMs: Math.max(0, Math.floor(updatedAtMs)) };
  }

  setSeatPace(command: CinemaSeatPaceCommand): CinemaAck {
    const duplicate = this.acknowledgements.get(command.commandId);
    if (duplicate) return { ...duplicate, duplicate: true };
    if (command.expectedRevision !== this.currentRevision)
      return this.remember({ ok: false, commandId: command.commandId, duplicate: false, appMode: this.currentMode, modeEpoch: this.currentEpoch, revision: this.currentRevision, code: 'STALE_REVISION', message: 'Nhịp đổi ghế đã thay đổi. Hãy tải lại trước khi lưu.' });
    const { commandId: _commandId, expectedRevision: _expectedRevision, ...settings } = command;
    this.seatPace = settings;
    this.store.setJsonSetting('cinema_seat_pace', settings, this.now());
    this.currentRevision += 1;
    return this.remember({ ok: true, commandId: command.commandId, duplicate: false, appMode: this.currentMode, modeEpoch: this.currentEpoch, revision: this.currentRevision });
  }

  ingestLike(like: LiveLike): boolean {
    if (this.currentMode !== 'CINEMA' || this.loadLevel === 'L3') return false;
    const current = this.likePlayers.get(like.playerId);
    const seated = this.seatedPlayerIds();
    if (this.loadLevel === 'L2' && (!current || !seated.has(like.playerId))) return false;
    if (!current && !this.makeLikePlayerRoom(seated)) return false;
    if (!current && this.loadLevel === 'L1') this.likeQueueOnlyIds.add(like.playerId);
    if (!current) this.rawLikeNames.set(like.playerId, like.displayName.slice(0, 80));
    const safeDisplayName = current?.safeDisplayName ?? 'Người xem';
    const updated = applyCinemaLikeEvent(current, { ...like, safeDisplayName });
    if (!updated) return false;
    this.likePlayers.delete(updated.playerId);
    this.likePlayers.set(updated.playerId, updated);
    this.pendingLikeSnapshot = true;
    if (updated.countedLikes >= CINEMA_MIN_SEAT_LIKES) this.likeCandidateIds.add(updated.playerId);
    this.recentLikeIds.add(updated.playerId);
    this.scheduleLikeRefresh();
    this.extendHypeActionsForLike(updated.playerId, like.receivedAtMs);
    return true;
  }

  topLikes(limit = 20): CinemaLikeLeader[] {
    const seatByPlayer = new Map(this.likeSeats[this.audienceVariant].map((seat) => [seat.playerId, seat]));
    return this.topLikeCache.slice(0, Math.max(0, Math.min(100, Math.floor(limit)))).map(({ player }, index) => {
      const latest = this.likePlayers.get(player.playerId) ?? player;
      const seat = seatByPlayer.get(latest.playerId);
      const row = seat ? CINEMA_LAYOUT.seats[seat.seatIndex]?.row : undefined;
      return {
        rank: index + 1,
        safeDisplayName: latest.safeDisplayName,
        likeCount: latest.countedLikes,
        score: Math.round(cinemaLikeScore(latest, this.now()) * 10) / 10,
        countedLikes: latest.countedLikes,
        seatLabel: !seat ? 'Chờ' : row === 4 || row === 5 ? 'VIP' : 'Khán giả',
      };
    });
  }

  resetLikes(command: CinemaLikeReset): CinemaAck {
    const duplicate = this.acknowledgements.get(command.commandId);
    if (duplicate) return { ...duplicate, duplicate: true };
    if (command.expectedRevision !== this.currentRevision)
      return this.remember({ ok: false, commandId: command.commandId, duplicate: false, appMode: this.currentMode, modeEpoch: this.currentEpoch, revision: this.currentRevision, code: 'STALE_REVISION', message: 'Trạng thái đã thay đổi. Hãy tải lại trước khi đặt lại lượt xem.' });
    this.resetLikeSession(false);
    this.currentRevision += 1;
    return this.remember({ ok: true, commandId: command.commandId, duplicate: false, appMode: this.currentMode, modeEpoch: this.currentEpoch, revision: this.currentRevision });
  }

  resetLikeSession(incrementRevision = true) {
    this.stopLikeRefresh();
    this.likePlayers.clear();
    this.rawLikeNames.clear();
    this.likeCandidateIds.clear();
    this.recentLikeIds.clear();
    this.likeQueueOnlyIds.clear();
    this.topLikeCache = [];
    this.lastPublishedLikeSignature = '';
    this.pendingLikeSnapshot = false;
    this.likeSeats = { A: [], B: [], C: [] };
    this.likeSeatState = emptyCinemaLikeSeatState();
    if (incrementRevision) this.currentRevision += 1;
    this.persistLikeState();
    this.onLikeSnapshot('likes');
    if (this.currentMode === 'CINEMA') this.scheduleLikeRefresh();
  }

  dispose() {
    this.cancelMediaEndTimer();
    this.cancelHypeRefresh();
    if (this.hypeCommentSummaryHandle !== null) {
      this.cancelSchedule(this.hypeCommentSummaryHandle);
      this.hypeCommentSummaryHandle = null;
    }
    this.clearPendingHypeComments();
    this.stopLikeRefresh();
    this.clearPollTimers();
    this.clearLikeStateWriteTimeout();
    this.unsubscribeLiveLikes?.();
    this.unsubscribeLiveLikes = null;
    this.unsubscribeLiveComments?.();
    this.unsubscribeLiveComments = null;
    this.stopHypeViewerCountTracking();
    this.attachedLiveSession = null;
  }

  private cancelMediaEndTimer(): void {
    if (this.mediaEndHandle === null) return;
    this.cancelSchedule(this.mediaEndHandle);
    this.mediaEndHandle = null;
  }

  private scheduleMediaEndTimer(): void {
    this.cancelMediaEndTimer();
    const media = this.media;
    if (media.status !== 'PLAYING' || media.durationMs === null || media.startsAtServerMs === null) return;
    const endsAt = media.startsAtServerMs + media.durationMs - media.positionMs + 50;
    let handle: unknown;
    handle = this.schedule(() => {
      if (this.mediaEndHandle !== handle) return;
      this.mediaEndHandle = null;
      if (this.media !== media) return;
      void this.reconcileMediaFile().then((changed) => {
        if (changed) this.onLikeSnapshot('state');
      });
    }, Math.max(0, endsAt - this.now()));
    this.mediaEndHandle = handle;
  }

  snapshot(variant: CinemaCrowdVariant = this.audienceVariant, refreshPoll = true): CinemaSnapshot {
    if (refreshPoll) {
      if (this.poll.state === 'OPEN' && this.now() >= this.poll.closesAtMs) this.closePoll();
      this.refreshPollSnapshot();
    }
    const rankedSlots = this.likeSeats[variant].flatMap((seat) => {
      const player = this.likePlayers.get(seat.playerId);
      if (!player) return [];
      const rank = CINEMA_SLOT_PRIORITY[variant].indexOf(seat.seatIndex) + 1;
      const row = CINEMA_LAYOUT.seats[seat.seatIndex]?.row;
      const tier: 'top' | 'vip' | 'audience' = this.likeSeatState.topTierSinceMs[player.playerId] !== undefined ? 'top'
        : row === 4 || row === 5 ? 'vip' : 'audience';
      return [{
        slotId: `cinema-seat-${seat.seatIndex + 1}`,
        playerId: player.playerId,
        spriteId: `front-placeholder-${String((rank - 1) % 12 + 1).padStart(2, '0')}`,
        safeDisplayName: player.safeDisplayName,
        likeCount: player.countedLikes,
        rank,
        tier,
      }];
    }).sort((a, b) => a.rank - b.rank);
    const now = this.now();
    const selectedMedia = this.media.mediaId ? this.library.get(this.media.mediaId) : null;
    const lighting: CinemaLighting = this.media.status === 'PLAYING' && (this.media.startsAtServerMs ?? 0) <= now ? 'PLAYING'
      : this.media.status === 'ENDED' && now < this.resultLightingUntilMs ? 'RESULT' : 'WAITING';
    return {
      revision: this.currentRevision,
      loop: this.loop,
      background: this.background,
      media: {
        state: this.media.status,
        mediaId: this.media.mediaId,
        kind: selectedMedia?.kind ?? null,
        remoteId: selectedMedia && selectedMedia.kind !== 'LOCAL' ? selectedMedia.remoteId : null,
        positionMs: this.media.positionMs,
        durationMs: this.media.durationMs,
        paused: this.media.paused,
        startsAtServerMs: this.media.startsAtServerMs,
        error: this.media.error,
      },
      poll: this.poll,
      audience: { variant, slots: rankedSlots },
      likeRules: { audienceThreshold: this.likeSeatState.audienceThreshold },
      hype: {
        ...this.hype,
        actions: this.loadLevel === 'L3' ? [] : this.hype.actions.map((action) => ({ ...action })),
      },
      hypeLed: { ...this.hypeLed, tap: this.hypeLed.tap ? { ...this.hypeLed.tap } : null },
      mc: this.mcDirector?.snapshotState(now) ?? { visible: false, mode: 'AUTO', text: null, pose: 'IDLE', cueId: null, autoHideAfterMs: 4_000 },
      lighting,
      fx: this.fx,
      audio: { seq: this.audioCommandSeq, command: this.audioCommand, playback: this.audioPlayback },
    };
  }

  private refreshLikeRanking() {
    const nowMs = this.now();
    const seatedIds = new Set(Object.values(this.likeSeats).flatMap((seats) => seats.map((seat) => seat.playerId)));
    for (const id of this.likeCandidateIds) {
      const player = this.likePlayers.get(id);
      if (!player || (nowMs - player.lastLikeAtMs > CINEMA_LIKE_RULES.candidatePruneMs && !seatedIds.has(id))) this.likeCandidateIds.delete(id);
    }
    for (const id of this.recentLikeIds) {
      const player = this.likePlayers.get(id);
      if (!player || nowMs - player.lastLikeAtMs > CINEMA_LIKE_RULES.activeWindowMs) this.recentLikeIds.delete(id);
    }
    const ids = new Set([...this.likeCandidateIds, ...this.recentLikeIds, ...seatedIds]);
    if (this.loadLevel === 'L1') for (const id of this.likeQueueOnlyIds) if (!seatedIds.has(id)) ids.delete(id);
    const players = [...ids].map((id) => this.likePlayers.get(id)).filter((player): player is CinemaLikePlayer => player !== undefined);
    const update = updateCinemaLikeSeats(players, this.likeSeats[this.audienceVariant], nowMs, this.audienceVariant, this.likeSeatState, this.seatPace);
    const visibleIds = new Set([...update.seats.map((seat) => seat.playerId), ...update.topPlayers.slice(0, 100).map(({ player }) => player.playerId)]);
    const namedPlayers = new Map<string, CinemaLikePlayer>();
    for (const sourcePlayer of update.players) {
      let player = sourcePlayer;
      if (visibleIds.has(player.playerId)) {
        const rawName = this.rawLikeNames.get(player.playerId);
        if (rawName !== undefined) {
          let safeDisplayName = 'Người xem';
          try { safeDisplayName = this.safeLikeName(rawName, player.playerId) || safeDisplayName; } catch { /* fail closed for display */ }
          this.rawLikeNames.delete(player.playerId);
          player = { ...player, safeDisplayName };
          namedPlayers.set(player.playerId, player);
        }
      }
    }
    for (const player of update.players) {
      const next = namedPlayers.get(player.playerId) ?? player;
      if (this.likePlayers.get(next.playerId) !== next) this.likePlayers.set(next.playerId, next);
      if (next.countedLikes >= CINEMA_MIN_SEAT_LIKES) this.likeCandidateIds.add(next.playerId);
    }
    this.likeSeatState = { ...update.state, topTierSinceMs: updateCinemaTopTiers(update.players, update.seats, update.state.topTierSinceMs, nowMs) };
    this.likeSeats = { A: update.seats, B: update.seats, C: update.seats };
    this.topLikeCache = update.topPlayers.slice(0, 100).map((item) => ({
      ...item,
      player: namedPlayers.get(item.player.playerId) ?? this.likePlayers.get(item.player.playerId) ?? item.player,
    }));
    this.pendingLikeSnapshot = false;
    if (nowMs - this.lastLikeStateSaveAtMs >= CINEMA_LIKE_RULES.saveIntervalMs) this.persistLikeState(nowMs);
    this.publishLikeSnapshotIfChanged();
  }

  private saveTop100Snapshot() {
    const top = this.topLikeCache.slice(0, 100).map(({ player, score }, index) => ({
      rank: index + 1, displayName: player.safeDisplayName, likeCount: player.countedLikes,
      score: Math.round(score * 10) / 10, countedLikes: player.countedLikes,
    }));
    this.store.setJsonSetting('cinema_like_top100', top, this.now());
  }

  private scheduleLikeRefresh() {
    if (this.likeRefreshHandle !== null || this.currentMode !== 'CINEMA' || this.loadLevel === 'L3'
      || (this.loadLevel === 'L2' && !this.pendingLikeSnapshot)) return;
    this.likeRefreshHandle = this.schedule(() => {
      this.likeRefreshHandle = null;
      if (this.currentMode !== 'CINEMA') return;
      if (this.loadLevel === 'L2') {
        this.pendingLikeSnapshot = false;
        this.publishLikeSnapshotIfChanged();
      } else this.refreshLikeRanking();
      this.scheduleLikeRefresh();
    }, this.loadLevel === 'L1' || this.loadLevel === 'L2' ? 10_000 : CINEMA_LIKE_RULES.tickMs);
  }

  private publishLikeSnapshotIfChanged(): void {
    const nowMs = this.now();
    const signature = JSON.stringify([
      this.likeSeats.A.map(({ playerId, seatIndex }) => [playerId, seatIndex, this.likePlayers.get(playerId)?.countedLikes ?? 0]),
      this.topLikeCache.map(({ player, score }) => {
        const current = this.likePlayers.get(player.playerId) ?? player;
        return [current.playerId, current.countedLikes, Math.round((this.loadLevel === 'L2' ? cinemaLikeScore(current, nowMs) : score) * 10)];
      }),
      this.likeSeatState.audienceThreshold,
    ]);
    if (signature === this.lastPublishedLikeSignature) return;
    this.lastPublishedLikeSignature = signature;
    this.onLikeSnapshot('likes');
  }

  private seatedPlayerIds(): Set<string> {
    return new Set(this.likeSeats.A.map((seat) => seat.playerId));
  }

  private makeLikePlayerRoom(seatedIds: ReadonlySet<string>): boolean {
    if (this.likePlayers.size < CINEMA_LIKE_RULES.maxPersistedPlayers) return true;
    // Map insertion order is an O(1)-updated LRU order; only scan when the hard cap is reached.
    for (const id of this.likePlayers.keys()) {
      if (seatedIds.has(id)) continue;
      this.likePlayers.delete(id);
      this.rawLikeNames.delete(id);
      this.likeCandidateIds.delete(id);
      this.recentLikeIds.delete(id);
      this.likeQueueOnlyIds.delete(id);
      return true;
    }
    return false;
  }

  private stopLikeRefresh() {
    if (this.likeRefreshHandle !== null) this.cancelSchedule(this.likeRefreshHandle);
    this.likeRefreshHandle = null;
  }

  private restoreLikeState() {
    const rowExists = !!this.store.raw.prepare('SELECT 1 FROM settings WHERE key = ?').get('cinema_like_state');
    if (!rowExists) return;
    const restored = deserializeCinemaLikeState(this.store.getJsonSetting('cinema_like_state'), this.now());
    if (!restored.state) {
      console.warn('cinema like state ignored', restored.reason);
      return;
    }
    this.likeSeatState = restored.state.state;
    this.likeSeats = restored.state.seats;
    for (const player of restored.state.players) {
      this.likePlayers.set(player.playerId, player);
      if (player.countedLikes >= CINEMA_MIN_SEAT_LIKES) this.likeCandidateIds.add(player.playerId);
      if (this.now() - player.lastLikeAtMs <= CINEMA_LIKE_RULES.activeWindowMs) this.recentLikeIds.add(player.playerId);
    }
  }

  private clearLikeStateWriteTimeout(): void {
    if (this.likeStateWriteTimeoutHandle !== null) this.cancelSchedule(this.likeStateWriteTimeoutHandle);
    this.likeStateWriteTimeoutHandle = null;
  }

  private likeStateWorkerHalted(): boolean {
    return this.store.commentPersistenceMode === 'worker' &&
      (!this.store.usesCommentPersistenceWorker || this.store.commentPersistenceFallbackReason !== null);
  }

  private recoverUnacknowledgedLikeStateWrite(): void {
    const writing = this.writingLikeStateWrite;
    if (writing) {
      this.clearLikeStateWriteTimeout();
      this.likeStateWriteAttempt += 1;
      this.writingLikeStateWrite = null;
      this.writingLikeStateSignature = null;
      this.pendingLikeStateWrite = this.pendingLikeStateWrite ?? writing;
    }
    if (this.pendingLikeStateWrite) this.flushPendingLikeStateWrite();
  }

  private handleLikeStateWriteTimeout(attempt: number): void {
    if (attempt !== this.likeStateWriteAttempt || !this.writingLikeStateWrite) return;
    const writing = this.writingLikeStateWrite;
    this.likeStateWriteTimeoutHandle = null;
    this.likeStateWriteAttempt += 1;
    this.writingLikeStateWrite = null;
    this.writingLikeStateSignature = null;
    this.pendingLikeStateWrite = this.pendingLikeStateWrite ?? writing;
    if (this.likeStateWorkerHalted()) this.flushPendingLikeStateWrite();
  }

  private persistLikeState(nowMs = this.now()) {
    if (this.likeStateWorkerHalted()) this.recoverUnacknowledgedLikeStateWrite();
    const seatedIds = new Set(Object.values(this.likeSeats).flatMap((seats) => seats.map((seat) => seat.playerId)));
    const players = [...new Set([...this.likeCandidateIds, ...this.recentLikeIds, ...seatedIds])]
      .map((id) => this.likePlayers.get(id))
      .filter((player): player is CinemaLikePlayer => player !== undefined);
    const serialized = serializeCinemaLikeState({ players, seats: this.likeSeats, state: this.likeSeatState }, nowMs);
    if (serialized.byteLength > 1_000_000) {
      console.warn('cinema like state exceeds 1 MB', serialized.byteLength);
      return;
    }
    const signature = cinemaLikeStateSignature(serialized.value);
    this.lastLikeStateSaveAtMs = nowMs;
    if (!signature) return;
    if (signature === this.writingLikeStateSignature) {
      this.pendingLikeStateWrite = null;
      return;
    }
    if (this.writingLikeStateSignature === null && signature === this.persistedLikeStateSignature) return;
    this.pendingLikeStateWrite = { value: serialized.value, signature, atMs: nowMs };
    this.flushPendingLikeStateWrite();
  }

  private flushPendingLikeStateWrite(): void {
    if (this.writingLikeStateSignature !== null || !this.pendingLikeStateWrite) return;
    const next = this.pendingLikeStateWrite;
    this.pendingLikeStateWrite = null;
    if (next.signature === this.persistedLikeStateSignature) return;
    const attempt = ++this.likeStateWriteAttempt;
    this.writingLikeStateSignature = next.signature;
    this.writingLikeStateWrite = next;
    if (this.store.usesCommentPersistenceWorker) {
      this.likeStateWriteTimeoutHandle = this.schedule(
        () => this.handleLikeStateWriteTimeout(attempt), LIKE_STATE_WRITE_ACK_TIMEOUT_MS,
      );
    }
    this.store.setJsonSettingThroughCommentWorker('cinema_like_state', next.value, next.atMs, () => {
      if (attempt !== this.likeStateWriteAttempt) return;
      this.clearLikeStateWriteTimeout();
      this.persistedLikeStateSignature = next.signature;
      this.writingLikeStateWrite = null;
      this.writingLikeStateSignature = null;
      this.flushPendingLikeStateWrite();
    });
  }

  private pollFailure(code: string, message: string) {
    return { ok: false as const, code, message, poll: this.poll, revision: this.currentRevision };
  }

  private restorePoll(): void {
    const questions = this.store.listOpenCounterQuestions().filter((question) => question.mode === 'CINEMA');
    const question = questions.at(-1);
    for (const stale of questions.slice(0, -1)) {
      const staleQuestion: CounterQuestion = { ...stale };
      const staleCounter = new CommentCounter(staleQuestion, this.store.loadCounterBallots(stale.id), this.store.loadCounterEventIds(stale.id));
      const result = staleCounter.result(Math.min(this.now(), stale.closesAtMs));
      this.store.closeCounterQuestion(stale.id, result.closedAtMs, result);
    }
    if (!question) return;
    const restored: CounterQuestion = { ...question };
    const counter = new CommentCounter(restored, this.store.loadCounterBallots(restored.id), this.store.loadCounterEventIds(restored.id));
    const now = Math.floor(this.now());
    if (restored.closesAtMs <= now) {
      // A zero-delay timer may run synchronously in an injected scheduler while the
      // server is still constructing its CinemaRuntime. Finalize the expired row
      // here without broadcasting through callbacks that are not initialized yet.
      const result = counter.result(restored.closesAtMs);
      this.store.closeCounterQuestion(restored.id, result.closedAtMs, result);
      this.poll = {
        state: 'RESULT', questionId: result.questionId, title: result.title,
        options: result.options.map((option) => ({ ...option })), validVotes: result.validVotes,
        otherCount: result.otherCount, otherPercent: result.otherPercent, closedAtMs: result.closedAtMs,
      };
      return;
    }
    this.pollCounter = counter;
    this.poll = {
      state: 'OPEN', questionId: restored.id, title: restored.title, subtitle: null,
      options: restored.options.map((option) => ({ ...option })), openedAtMs: restored.openedAtMs,
      closesAtMs: restored.closesAtMs, display: 'FULL', tally: this.pollTally(this.now()),
    };
    this.pollCounter.snapshot(now);
    this.lastPollSnapshotAtMs = now;
    this.schedulePollClose(restored.closesAtMs - now);
  }

  private ingestPollComment(event: LiveSessionEnvelope<RawComment>): void {
    if (this.currentMode !== 'CINEMA') return;
    const comment = event.value;
    const pollOpen = this.poll.state === 'OPEN' && this.pollCounter !== null;
    const classifiedHypeKind = cinemaHypeCommentKind(comment.text);
    const hypeKind = this.hype.enabled ? classifiedHypeKind : null;
    if (event.duplicate) {
      if (classifiedHypeKind) this.recordHypeCommentOutcome('duplicate');
    } else if (!this.hype.enabled) {
      if (classifiedHypeKind) this.recordHypeCommentOutcome('disabled');
    } else if (!classifiedHypeKind) {
      this.recordHypeCommentOutcome('wrong_phrase');
    }
    // Classify before queueing or hashing. Ordinary chat during a closed poll
    // must not consume the bounded Hype queue and evict real Hype commands.
    if (hypeKind && this.hype.enabled && !event.duplicate) this.enqueueHypeComment({ comment, kind: hypeKind });
    if (!pollOpen || !this.pollCounter) return;
    if (hypeKind && !this.pollCounter.matchesOption(comment.text)) return;
    // The poll-scoped counter already restores and tracks source+eventId in RAM.
    // Avoid a synchronous SQLite lookup for every comment on this hot path.
    const accepted = this.pollCounter.ingest({
      source: comment.source, eventId: comment.eventId, userId: comment.userId, text: comment.text,
      sequence: event.sequence, receivedAtMs: this.now(),
    });
    if (!accepted.accepted) return;
    if (accepted.countsChanged) {
      this.store.recordCounterEvents([accepted.event]);
      this.schedulePollSnapshotRefresh();
    }
  }

  private ingestHypeComment(comment: RawComment, kind?: 'QUAY' | 'DEN'): void {
    if (!this.hype.enabled) return;
    // Likes already use this opaque hash. Never place the provider's raw ID in the public Hype state.
    const playerId = comment.source === 'TIKTOK' ? hashTikTokUserId(comment.userId) : comment.userId;
    const valid = kind !== undefined || cinemaHypeCommentKind(comment.text) !== null;
    if (!valid || !playerId) return;
    const eventId = comment.eventId ? `${comment.source}:${comment.eventId}` : undefined;
    const duplicateEvent = eventId !== undefined && this.hypeMemory.seenEventIds.has(eventId);
    const nowMs = this.now();
    const lastAcceptedBefore = this.hypeMemory.lastAcceptedAtMs.get(playerId);
    const cooldownElapsed = lastAcceptedBefore === undefined
      || nowMs - lastAcceptedBefore >= CINEMA_HYPE_RULES.commentCooldownMs;
    const seatedPlayerIds = this.loadLevel === 'L3' || this.likeSeats.A.length === 0
      ? NO_CINEMA_SEATED_PLAYER_IDS : this.seatedPlayerIds();
    const seatLastLikeAtMs = new Map([...seatedPlayerIds].map((seatPlayerId) => [
      seatPlayerId, this.likePlayers.get(seatPlayerId)?.lastLikeAtMs ?? nowMs,
    ] as const));
    const previous = this.hype;
    const wasPartyActive = previous.partyUntilMs !== null && nowMs < previous.partyUntilMs;
    const expiredActions = previous.actions.filter((action) => action.untilMs <= nowMs).length;
    const next = ingestCinemaHypeComment(this.hype, this.hypeMemory, {
      playerId,
      text: comment.text,
      ...(kind ? { kind } : {}),
      ...(eventId ? { eventId } : {}),
    }, seatedPlayerIds, this.liveViewerCount, nowMs, seatLastLikeAtMs);
    if (duplicateEvent) {
      this.recordHypeCommentOutcome('duplicate');
    } else {
      this.recordHypeCommentOutcome('received');
      if (!cooldownElapsed) this.recordHypeCommentOutcome('cooldown');
      if (cooldownElapsed && !seatedPlayerIds.has(playerId) && !wasPartyActive) {
        const substituteActorId = this.hypeMemory.substituteActorByCommenter.get(playerId);
        const substituteIsActing = substituteActorId !== undefined
          && next.actions.some((action) => action.playerId === substituteActorId && action.untilMs > nowMs);
        this.recordHypeCommentOutcome(substituteIsActing ? 'substituted' : 'no_seat');
      }
    }
    if (expiredActions > 0) this.recordHypeCommentOutcome('expired', expiredActions);
    if (next !== this.hype) {
      this.hype = next;
      this.hypeDirty = true;
      this.scheduleHypeRefresh();
    }
    this.logHypePartyTransition(previous, next, 'bar-full', nowMs);
    if (!duplicateEvent) this.applyHypeCommentLikeCredit(playerId, comment.displayName, nowMs);
  }

  private applyHypeCommentLikeCredit(playerId: string, displayName: string, nowMs: number): void {
    const lastCreditAtMs = this.hypeLikeCreditAtMs.get(playerId);
    if (lastCreditAtMs !== undefined && nowMs - lastCreditAtMs < 10_000) {
      this.touchExistingLikePlayer(playerId, nowMs);
      return;
    }
    if (!this.ingestLike({ playerId, displayName, likeCount: 10, receivedAtMs: nowMs })) {
      this.touchExistingLikePlayer(playerId, nowMs);
      return;
    }
    this.hypeLikeCreditAtMs.delete(playerId);
    this.hypeLikeCreditAtMs.set(playerId, nowMs);
    while (this.hypeLikeCreditAtMs.size > CINEMA_LIKE_RULES.maxPersistedPlayers) {
      const oldestId = this.hypeLikeCreditAtMs.keys().next().value;
      if (oldestId === undefined) break;
      this.hypeLikeCreditAtMs.delete(oldestId);
    }
  }

  /** A valid cooldown comment remains activity for an already-known player, without adding likes. */
  private touchExistingLikePlayer(playerId: string, nowMs: number): void {
    const current = this.likePlayers.get(playerId);
    if (!current || !Number.isFinite(nowMs) || nowMs <= current.lastLikeAtMs) return;
    const updated = { ...current, lastLikeAtMs: nowMs };
    this.likePlayers.delete(playerId);
    this.likePlayers.set(playerId, updated);
    this.pendingLikeSnapshot = true;
    if (updated.countedLikes >= CINEMA_MIN_SEAT_LIKES) this.likeCandidateIds.add(updated.playerId);
    this.recentLikeIds.add(updated.playerId);
    this.scheduleLikeRefresh();
  }

  /** Real likes extend only their owner's active Hype action and recent-person window. */
  private extendHypeActionsForLike(playerId: string, receivedAtMs: number): void {
    if (this.currentMode !== 'CINEMA' || !this.hype.enabled || !Number.isFinite(receivedAtMs)) return;
    const hasOwnAction = this.hype.actions.some((action) => action.playerId === playerId);
    if (!hasOwnAction) return;
    const untilMs = receivedAtMs + CINEMA_HYPE_RULES.actionDurationMs;
    let actionsChanged = false;
    const actions = this.hype.actions.map((action) => {
      if (action.playerId !== playerId || action.untilMs >= untilMs) return action;
      actionsChanged = true;
      return { ...action, untilMs };
    });
    if (this.hypeMemory.recentPeople.has(playerId)) {
      const previousAtMs = this.hypeMemory.recentPeople.get(playerId)!;
      this.hypeMemory.recentPeople.delete(playerId);
      this.hypeMemory.recentPeople.set(playerId, Math.max(previousAtMs, receivedAtMs));
    }
    if (actionsChanged) {
      this.hype = { ...this.hype, actions };
      this.hypeDirty = true;
      this.scheduleHypeRefresh();
    }
  }

  private enqueueHypeComment(pending: PendingHypeComment): void {
    if (this.pendingHypeComments.length - this.pendingHypeCommentStart >= MAX_PENDING_HYPE_COMMENTS) {
      this.recordHypeCommentOutcome('queue_full');
      return;
    }
    this.pendingHypeComments.push(pending);
    if (this.hypeCommentDrainHandle !== null) return;
    this.hypeCommentDrainHandle = setImmediate(() => this.drainHypeComments());
  }

  private drainHypeComments(): void {
    this.hypeCommentDrainHandle = null;
    if (!this.hype.enabled || this.currentMode !== 'CINEMA') {
      this.pendingHypeComments.length = 0;
      this.pendingHypeCommentStart = 0;
      return;
    }
    const end = Math.min(this.pendingHypeComments.length, this.pendingHypeCommentStart + HYPE_COMMENT_BATCH_SIZE);
    while (this.pendingHypeCommentStart < end) {
      const pending = this.pendingHypeComments[this.pendingHypeCommentStart++]!;
      this.ingestHypeComment(pending.comment, pending.kind);
    }
    if (this.pendingHypeCommentStart === this.pendingHypeComments.length) {
      this.pendingHypeComments.length = 0;
      this.pendingHypeCommentStart = 0;
      return;
    }
    if (this.pendingHypeCommentStart >= HYPE_COMMENT_BATCH_SIZE * 4) {
      this.pendingHypeComments.splice(0, this.pendingHypeCommentStart);
      this.pendingHypeCommentStart = 0;
    }
    this.hypeCommentDrainHandle = setImmediate(() => this.drainHypeComments());
  }

  private recordHypeCommentOutcome(reason: HypeCommentReason, amount = 1): void {
    if (!Number.isSafeInteger(amount) || amount < 1) return;
    this.hypeCommentCounts[reason] += amount;
    if (this.hypeCommentSummaryHandle !== null) return;
    try {
      let handle: unknown;
      handle = this.schedule(() => {
        if (this.hypeCommentSummaryHandle !== handle) return;
        this.hypeCommentSummaryHandle = null;
        const counts = this.hypeCommentCounts;
        this.hypeCommentCounts = emptyHypeCommentCounts();
        const changed = Object.fromEntries(Object.entries(counts).filter(([, count]) => count > 0));
        if (Object.keys(changed).length > 0)
          this.logHypeEvent('comment-summary', { windowMs: HYPE_COMMENT_SUMMARY_INTERVAL_MS, counts: changed });
      }, HYPE_COMMENT_SUMMARY_INTERVAL_MS);
      this.hypeCommentSummaryHandle = handle;
    } catch {
      // Diagnostics must never interrupt the Hype comment path.
      this.hypeCommentSummaryHandle = null;
    }
  }

  private logHypeEvent(event: string, details: Record<string, unknown>): void {
    try {
      console.log('[cinema-hype]', JSON.stringify({ atMs: this.now(), event, ...details }));
    } catch {
      // The logger is best-effort; gameplay and persistence remain authoritative.
    }
  }

  private logHypePartyTransition(previous: CinemaHypeState, next: CinemaHypeState, startSource: 'manual' | 'bar-full', nowMs: number): void {
    if (previous.partyUntilMs !== null && nowMs >= previous.partyUntilMs
      && this.lastLoggedHypePartyEndUntilMs !== previous.partyUntilMs) {
      this.logHypeEvent('party-end', {
        from: { partyUntilMs: previous.partyUntilMs, restUntilMs: previous.restUntilMs },
        to: { partyUntilMs: next.partyUntilMs, restUntilMs: next.restUntilMs },
      });
      this.lastLoggedHypePartyEndUntilMs = previous.partyUntilMs;
    }
    if (next.partyUntilMs !== null && next.partyUntilMs !== previous.partyUntilMs) {
      this.logHypeEvent('party-start', {
        source: startSource,
        from: { energy: previous.energy, partyUntilMs: previous.partyUntilMs },
        to: { energy: next.energy, partyUntilMs: next.partyUntilMs },
        ...(startSource === 'bar-full' ? { triggerEnergy: 100 } : {}),
      });
    }
  }

  private clearPendingHypeComments(): void {
    if (this.hypeCommentDrainHandle !== null) clearImmediate(this.hypeCommentDrainHandle);
    this.hypeCommentDrainHandle = null;
    this.pendingHypeComments.length = 0;
    this.pendingHypeCommentStart = 0;
  }

  private startHypeViewerCountTracking(): void {
    this.stopHypeViewerCountTracking();
    this.liveViewerCount = this.attachedLiveSession?.currentViewerCount ?? null;
    this.unsubscribeLiveViewerCount = this.attachedLiveSession?.onViewerCount((event) => {
      this.liveViewerCount = event.value;
      this.scheduleHypeRefresh();
    }) ?? null;
  }

  private stopHypeViewerCountTracking(): void {
    this.unsubscribeLiveViewerCount?.();
    this.unsubscribeLiveViewerCount = null;
    this.liveViewerCount = null;
  }

  private scheduleHypeRefresh(): void {
    if (!this.hype.enabled || this.currentMode !== 'CINEMA' || this.hypeRefreshHandle !== null) return;
    const now = this.now();
    const delay = this.lastHypeSnapshotAtMs === null ? 0 : Math.max(1, 1_000 - (now - this.lastHypeSnapshotAtMs));
    let handle: unknown;
    handle = this.schedule(() => {
      if (this.hypeRefreshHandle !== handle) return;
      this.hypeRefreshHandle = null;
      if (!this.hype.enabled || this.currentMode !== 'CINEMA') return;
      const before = this.hype;
      const nowMs = this.now();
      const expiredActions = before.actions.filter((action) => action.untilMs <= nowMs).length;
      this.hype = tickCinemaHype(this.hype, this.hypeMemory, this.liveViewerCount, nowMs,
        this.loadLevel === 'L3' ? NO_CINEMA_SEATED_PLAYER_IDS : this.seatedPlayerIds());
      if (expiredActions > 0) this.recordHypeCommentOutcome('expired', expiredActions);
      if (this.hype !== before) this.hypeDirty = true;
      this.logHypePartyTransition(before, this.hype, 'bar-full', nowMs);
      if (this.hypeDirty) {
        this.hypeDirty = false;
        this.lastHypeSnapshotAtMs = this.now();
        // Like-channel snapshots do not revise admin commands, so busy chat cannot stale the toggle.
        this.onLikeSnapshot('likes');
      }
      if (this.hype.actions.length > 0 || this.hype.partyUntilMs !== null || this.hypeMemory.recentPeople.size > 0 || this.hypeMemory.partyQueued)
        this.scheduleHypeRefresh();
    }, delay);
    this.hypeRefreshHandle = handle;
  }

  private cancelHypeRefresh(): void {
    if (this.hypeRefreshHandle === null) return;
    this.cancelSchedule(this.hypeRefreshHandle);
    this.hypeRefreshHandle = null;
  }

  private schedulePollClose(delayMs: number): void {
    this.clearPollCloseTimer();
    this.pollTimer = this.schedule(() => {
      this.pollTimer = null;
      if (this.poll.state === 'OPEN') this.closePoll();
    }, Math.max(0, delayMs));
  }

  private schedulePollSnapshotRefresh(): void {
    if (this.pollSnapshotTimer !== null || this.poll.state !== 'OPEN') return;
    const interval = this.loadLevel === 'L0' ? 1_000 : this.loadLevel === 'L3' ? 4_000 : 2_000;
    const delay = this.lastPollSnapshotAtMs === null ? 0 : Math.max(0, interval - (this.now() - this.lastPollSnapshotAtMs));
    this.pollSnapshotTimer = this.schedule(() => {
      this.pollSnapshotTimer = null;
      this.refreshPollSnapshot(true);
    }, delay);
  }

  private refreshPollSnapshot(force = false): void {
    if (this.poll.state !== 'OPEN' || !this.pollCounter) return;
    const now = this.now();
    const interval = this.loadLevel === 'L0' ? 1_000 : this.loadLevel === 'L3' ? 4_000 : 2_000;
    if (!force && this.lastPollSnapshotAtMs !== null && now - this.lastPollSnapshotAtMs < interval) return;
    if (!this.pollCounter.snapshot(now) && !force) return;
    this.poll = { ...this.poll, tally: this.pollTally(now) };
    this.lastPollSnapshotAtMs = now;
    this.currentRevision += 1;
    this.onLikeSnapshot('state');
  }

  private pollTally(nowMs: number): CinemaPollTally | undefined {
    if (!this.pollCounter) return undefined;
    const closedAtMs = Math.max(this.poll.state === 'OPEN' ? this.poll.openedAtMs : nowMs, Math.min(nowMs, this.poll.state === 'OPEN' ? this.poll.closesAtMs : nowMs));
    const result = this.pollCounter.result(closedAtMs);
    return {
      options: result.options.map(({ index, votes, percent }) => ({ index, votes, percent })),
      validVotes: result.validVotes,
      otherCount: result.otherCount,
      otherPercent: result.otherPercent,
    };
  }

  private clearPollCloseTimer(): void {
    if (this.pollTimer !== null) this.cancelSchedule(this.pollTimer);
    this.pollTimer = null;
  }

  private clearPollTimers(): void {
    this.clearPollCloseTimer();
    if (this.pollSnapshotTimer !== null) this.cancelSchedule(this.pollSnapshotTimer);
    this.pollSnapshotTimer = null;
  }

  private speakCinema(eventKey: string, scriptId: string, text: string): void {
    const event = { type: 'WELCOME', scriptId } as const;
    this.mcDirector?.speakAutomatic(eventKey, event, text);
  }

  private remember(ack: CinemaAck): CinemaAck {
    this.acknowledgements.set(ack.commandId, ack);
    while (this.acknowledgements.size > 500) this.acknowledgements.delete(this.acknowledgements.keys().next().value!);
    return ack;
  }
}
