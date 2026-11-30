import type { AppMode, ChangeAppMode, CinemaAudienceSettings, CinemaLighting, CinemaMediaCommand, CinemaSnapshot } from '@quiz/contracts';
import { emptyMediaState, isMediaEpochCurrent, mediaPositionAt, transitionMedia, type MediaState } from '@quiz/cinema-core';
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
  private audienceCount = 70;
  private resultLightingUntilMs = 0;
  private readonly acknowledgements = new Map<string, CinemaAck>();

  constructor(
    private readonly store: Store,
    private readonly library: CinemaMediaLibrary,
    private readonly now: () => number,
    private readonly quizState: () => { state: string; roundNumber: number | null } | null,
  ) {
    this.currentMode = appMode(store.getJsonSetting('app_mode'));
    this.currentEpoch = storedEpoch(store.getJsonSetting('mode_epoch'));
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
      next = transitionMedia(next, { type: 'LOAD', mediaId: record.id });
      next = transitionMedia(next, { type: 'READY', durationMs: record.durationMs });
      this.resultLightingUntilMs = 0;
    } else if (command.type === 'NEXT') {
      const records = await this.library.list();
      const index = records.findIndex((record) => record.id === this.media.mediaId);
      const record = records[index + 1] ?? records[0];
      if (!record) next = transitionMedia(next, { type: 'CLEAR' });
      else if (record.durationMs && record.durationMs > 0) {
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
        this.currentRevision += 1;
      }
    }
    catch (error) {
      const message = error instanceof CinemaMediaError ? error.message : 'Không tìm thấy video đã chọn.';
      this.media = transitionMedia(this.media, { type: 'ERROR', message });
      this.currentRevision += 1;
    }
  }

  setAudienceCount(command: CinemaAudienceSettings): CinemaAck {
    const duplicate = this.acknowledgements.get(command.commandId);
    if (duplicate) return { ...duplicate, duplicate: true };
    if (command.expectedRevision !== this.currentRevision)
      return this.remember({ ok: false, commandId: command.commandId, duplicate: false, appMode: this.currentMode, modeEpoch: this.currentEpoch, revision: this.currentRevision, code: 'STALE_REVISION', message: 'Trạng thái khán giả đã thay đổi. Hãy tải lại trước khi lưu.' });
    if (!Number.isInteger(command.count) || command.count < 40 || command.count > 100)
      return this.remember({ ok: false, commandId: command.commandId, duplicate: false, appMode: this.currentMode, modeEpoch: this.currentEpoch, revision: this.currentRevision, code: 'INVALID_AUDIENCE_COUNT', message: 'Số lượng khán giả phải từ 40 đến 100.' });
    this.audienceCount = command.count;
    this.currentRevision += 1;
    return this.remember({ ok: true, commandId: command.commandId, duplicate: false, appMode: this.currentMode, modeEpoch: this.currentEpoch, revision: this.currentRevision });
  }

  snapshot(): CinemaSnapshot {
    const slots = Array.from({ length: this.audienceCount }, (_, index) => {
      const name = `Khán giả ${String(index + 1).padStart(2, '0')}`;
      return {
        slotId: `audience-${index + 1}`,
        playerId: `fake-player-${index + 1}`,
        spriteId: `front-placeholder-${String((index % 12) + 1).padStart(2, '0')}`,
        name,
      };
    });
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
      audience: { slots },
      mc: { visible: false, text: null },
      lighting,
    };
  }

  private remember(ack: CinemaAck): CinemaAck {
    this.acknowledgements.set(ack.commandId, ack);
    while (this.acknowledgements.size > 500) this.acknowledgements.delete(this.acknowledgements.keys().next().value!);
    return ack;
  }
}
