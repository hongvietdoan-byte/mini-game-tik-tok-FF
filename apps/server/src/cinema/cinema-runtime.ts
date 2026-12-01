import { CinemaFxSettingsSchema, DEFAULT_CINEMA_FX } from '@quiz/contracts';
import type { AppMode, ChangeAppMode, CinemaCrowdSettings, CinemaCrowdVariant, CinemaFxCommand, CinemaFxSettings, CinemaLighting, CinemaLikeReset, CinemaMediaCommand, CinemaSnapshot } from '@quiz/contracts';
import { applyCinemaLikeEvent, CinemaLikeTopIndex, CINEMA_CROWD_VARIANTS, CINEMA_LIKE_REFRESH_MS, CINEMA_SLOT_PRIORITY, emptyMediaState, isMediaEpochCurrent, mediaPositionAt, topCinemaLikePlayers, transitionMedia, updateCinemaLikeSeats, type CinemaLikePlayer, type CinemaLikeSeat, type MediaState } from '@quiz/cinema-core';
import type { LiveLike } from '@quiz/live-adapters';
import type { Store } from '@quiz/persistence';
import { CinemaMediaError, CinemaMediaLibrary } from './media-library';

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

function isPlayingQuizState(state: string): boolean {
  return ['PREPARE', 'READING', 'ACCEPTING', 'REVEAL', 'LEADERBOARD', 'PAUSED', 'CONNECTION_INTERRUPTED', 'ERROR'].includes(state);
}

export class CinemaRuntime {
  private currentMode: AppMode;
  private currentEpoch: number;
  private currentRevision = 0;
  private media: MediaState = emptyMediaState();
  private fx: CinemaFxSettings;
  private audienceVariant: CinemaCrowdVariant = 'A';
  private readonly likePlayers = new Map<string, CinemaLikePlayer>();
  private readonly likeTopIndex = new CinemaLikeTopIndex(100);
  private topLikeCache: CinemaLikePlayer[] = [];
  private likeSeats: Record<CinemaCrowdVariant, CinemaLikeSeat[]> = { A: [], B: [], C: [] };
  private likeRefreshHandle: unknown = null;
  private resultLightingUntilMs = 0;
  private readonly acknowledgements = new Map<string, CinemaAck>();

  constructor(
    private readonly store: Store,
    private readonly library: CinemaMediaLibrary,
    private readonly now: () => number,
    private readonly quizState: () => { state: string; roundNumber: number | null } | null,
    private readonly safeLikeName: (name: string, playerId: string) => string = (name) => name,
    private readonly onLikeSnapshot: () => void = () => undefined,
    private readonly schedule: (fn: () => void, delayMs: number) => unknown = (fn, delayMs) => setTimeout(fn, delayMs),
    private readonly cancelSchedule: (handle: unknown) => void = (handle) => clearTimeout(handle as NodeJS.Timeout),
  ) {
    this.currentMode = appMode(store.getJsonSetting('app_mode'));
    this.currentEpoch = storedEpoch(store.getJsonSetting('mode_epoch'));
    const storedFx = CinemaFxSettingsSchema.safeParse(store.getJsonSetting('cinema_fx'));
    this.fx = storedFx.success ? storedFx.data : DEFAULT_CINEMA_FX;
    if (store.getJsonSetting('app_mode') === undefined) store.setJsonSetting('app_mode', this.currentMode, now());
    if (store.getJsonSetting('mode_epoch') === undefined) store.setJsonSetting('mode_epoch', this.currentEpoch, now());
  }

  get mode(): AppMode { return this.currentMode; }
  get modeEpoch(): number { return this.currentEpoch; }
  get revision(): number { return this.currentRevision; }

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

    this.currentMode = command.appMode;
    this.currentEpoch += 1;
    this.store.setJsonSetting('app_mode', this.currentMode, this.now());
    this.store.setJsonSetting('mode_epoch', this.currentEpoch, this.now());
    if (this.currentMode === 'QUIZ' && this.media.status === 'PLAYING') {
      const positionMs = mediaPositionAt(this.media, this.now());
      this.media = transitionMedia(this.media, { type: 'PAUSE', positionMs });
      this.currentRevision += 1;
    }
    if (command.appMode === 'CINEMA') this.resetLikeSession(false);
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
      if (record.durationMs === null || record.durationMs <= 0)
        return this.remember({ ok: false, commandId: command.commandId, duplicate: false, appMode: this.currentMode, modeEpoch: this.currentEpoch, revision: this.currentRevision, code: 'CINEMA_MEDIA_DURATION_UNKNOWN', message: 'Không xác định được thời lượng video.' });
      if (record.id !== this.media.mediaId) this.resetLikeSession(false);
      next = transitionMedia(next, { type: 'LOAD', mediaId: record.id });
      next = transitionMedia(next, { type: 'READY', durationMs: record.durationMs });
      this.resultLightingUntilMs = 0;
    } else if (command.type === 'NEXT') {
      const records = await this.library.list();
      const index = records.findIndex((record) => record.id === this.media.mediaId);
      const record = records[index + 1] ?? records[0];
      if (!record) next = transitionMedia(next, { type: 'CLEAR' });
      else if (record.durationMs && record.durationMs > 0) {
        if (record.id !== this.media.mediaId) this.resetLikeSession(false);
        next = transitionMedia(next, { type: 'LOAD', mediaId: record.id });
        next = transitionMedia(next, { type: 'READY', durationMs: record.durationMs });
      }
    } else if (command.type === 'PLAY') {
      if (!this.media.mediaId) return this.remember({ ok: false, commandId: command.commandId, duplicate: false, appMode: this.currentMode, modeEpoch: this.currentEpoch, revision: this.currentRevision, code: 'CINEMA_MEDIA_EMPTY', message: 'Hãy chọn video trước khi phát.' });
      const record = this.library.get(this.media.mediaId);
      if (!record) next = transitionMedia(this.media, { type: 'ERROR', message: 'Không tìm thấy video đã chọn.' });
      else next = transitionMedia(next, { type: 'PLAY', startsAtServerMs: command.startsAtServerMs ?? this.now() });
    } else if (command.type === 'PAUSE') {
      next = transitionMedia(next, { type: 'PAUSE', positionMs: command.positionMs ?? mediaPositionAt(this.media, this.now()) });
    } else {
      next = transitionMedia(next, {
        type: 'SEEK', positionMs: command.positionMs,
        ...(this.media.status === 'PLAYING' ? { startsAtServerMs: this.now() } : {}),
      });
    }

    if (next === this.media) return this.remember({ ok: false, commandId: command.commandId, duplicate: false, appMode: this.currentMode, modeEpoch: this.currentEpoch, revision: this.currentRevision, code: 'CINEMA_MEDIA_TRANSITION_INVALID', message: 'Lệnh không phù hợp với trạng thái video hiện tại.' });
    this.media = next;
    this.currentRevision += 1;
    return this.remember({ ok: true, commandId: command.commandId, duplicate: false, appMode: this.currentMode, modeEpoch: this.currentEpoch, revision: this.currentRevision });
  }

  async reconcileMediaFile(): Promise<void> {
    if (!this.media.mediaId || ['EMPTY', 'ERROR'].includes(this.media.status)) return;
    try {
      await this.library.size(this.media.mediaId);
      if (this.media.durationMs !== null && mediaPositionAt(this.media, this.now()) >= this.media.durationMs && this.media.status === 'PLAYING') {
        this.media = transitionMedia(this.media, { type: 'ENDED' });
        this.resultLightingUntilMs = this.now() + 8_000;
        this.saveTop100Snapshot();
        this.currentRevision += 1;
      }
    }
    catch (error) {
      const message = error instanceof CinemaMediaError ? error.message : 'Không tìm thấy video đã chọn.';
      this.media = transitionMedia(this.media, { type: 'ERROR', message });
      this.currentRevision += 1;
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

  ingestLike(like: LiveLike): boolean {
    if (this.currentMode !== 'CINEMA') return false;
    const current = this.likePlayers.get(like.playerId);
    const safeDisplayName = current?.safeDisplayName ?? this.safeLikeName(like.displayName, like.playerId);
    const updated = applyCinemaLikeEvent(current, { ...like, safeDisplayName });
    if (!updated) return false;
    this.likePlayers.set(updated.playerId, updated);
    this.likeTopIndex.update(updated);
    if (this.likeRefreshHandle === null) this.likeRefreshHandle = this.schedule(() => {
      this.likeRefreshHandle = null;
      this.refreshLikeRanking();
    }, CINEMA_LIKE_REFRESH_MS);
    return true;
  }

  topLikes(limit = 20) {
    return this.topLikeCache.slice(0, Math.max(0, Math.min(100, Math.floor(limit)))).map((player, index) => ({
      rank: index + 1, safeDisplayName: player.safeDisplayName, likeCount: player.likeCount,
    }));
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
    if (this.likeRefreshHandle !== null) this.cancelSchedule(this.likeRefreshHandle);
    this.likeRefreshHandle = null;
    this.likePlayers.clear();
    this.likeTopIndex.clear();
    this.topLikeCache = [];
    this.likeSeats = { A: [], B: [], C: [] };
    if (incrementRevision) this.currentRevision += 1;
    this.onLikeSnapshot();
  }

  dispose() {
    if (this.likeRefreshHandle !== null) this.cancelSchedule(this.likeRefreshHandle);
    this.likeRefreshHandle = null;
  }

  snapshot(variant: CinemaCrowdVariant = this.audienceVariant): CinemaSnapshot {
    const rankedSlots = this.likeSeats[variant].flatMap((seat) => {
      const player = this.likePlayers.get(seat.playerId);
      if (!player) return [];
      const rank = CINEMA_SLOT_PRIORITY[variant].indexOf(seat.seatIndex) + 1;
      return [{
        slotId: `cinema-seat-${seat.seatIndex + 1}`,
        playerId: player.playerId,
        spriteId: `front-placeholder-${String((rank - 1) % 12 + 1).padStart(2, '0')}`,
        safeDisplayName: player.safeDisplayName,
        likeCount: player.likeCount,
        rank,
      }];
    }).sort((a, b) => a.rank - b.rank);
    const now = this.now();
    const lighting: CinemaLighting = this.media.status === 'PLAYING' && (this.media.startsAtServerMs ?? 0) <= now ? 'PLAYING'
      : this.media.status === 'ENDED' && now < this.resultLightingUntilMs ? 'RESULT' : 'WAITING';
    return {
      revision: this.currentRevision,
      media: {
        state: this.media.status,
        mediaId: this.media.mediaId,
        kind: this.media.mediaId ? 'LOCAL' : null,
        positionMs: this.media.positionMs,
        durationMs: this.media.durationMs,
        paused: this.media.paused,
        startsAtServerMs: this.media.startsAtServerMs,
        error: this.media.error,
      },
      poll: { state: 'IDLE' },
      audience: { variant, slots: rankedSlots },
      mc: { visible: false, text: null },
      lighting,
      fx: this.fx,
    };
  }

  private refreshLikeRanking() {
    this.topLikeCache = this.likeTopIndex.values();
    const candidates = new Map(this.topLikeCache.map((player) => [player.playerId, player]));
    for (const seats of Object.values(this.likeSeats)) for (const seat of seats) {
      const incumbent = this.likePlayers.get(seat.playerId);
      if (incumbent) candidates.set(incumbent.playerId, incumbent);
    }
    const players = [...candidates.values()];
    this.likeSeats = {
      A: updateCinemaLikeSeats(players, this.likeSeats.A, this.now(), 'A'),
      B: updateCinemaLikeSeats(players, this.likeSeats.B, this.now(), 'B'),
      C: updateCinemaLikeSeats(players, this.likeSeats.C, this.now(), 'C'),
    };
    this.onLikeSnapshot();
  }

  private saveTop100Snapshot() {
    const top = topCinemaLikePlayers(this.likePlayers.values(), 100).map((player, index) => ({
      rank: index + 1, displayName: player.safeDisplayName, likeCount: player.likeCount,
    }));
    this.store.setJsonSetting('cinema_like_top100', top, this.now());
  }

  private remember(ack: CinemaAck): CinemaAck {
    this.acknowledgements.set(ack.commandId, ack);
    while (this.acknowledgements.size > 500) this.acknowledgements.delete(this.acknowledgements.keys().next().value!);
    return ack;
  }
}
