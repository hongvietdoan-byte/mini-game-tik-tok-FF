import { createReadStream } from 'node:fs';
import type { Readable } from 'node:stream';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { ChangeAppModeSchema, CinemaAudioCommandRequestSchema, CinemaAudioStatusSchema, CinemaAudienceSettingsSchema, CinemaBackgroundCommandSchema, CinemaCrowdSettingsSchema, CinemaCrowdVariantSchema, CinemaFxCommandSchema, CinemaHypeCommandSchema, CinemaHypeLedCommandSchema, CinemaHypePartyCommandSchema, CinemaLikeResetSchema, CinemaLoopCommandSchema, CinemaMediaCommandSchema, CinemaMediaLinkRequestSchema, CinemaMediaUsageSchema, CinemaMockLikesSchema, CinemaPollDisplayRequestSchema, CinemaPollOpenRequestSchema, CinemaRemoteMediaReadySchema, CinemaRemoteMediaRequestSchema, CinemaRemotePlayerErrorRequestSchema, CinemaRemotePlayerRetryRequestSchema, CinemaSeatPaceCommandSchema, McVisibilityRequestSchema } from '@quiz/contracts';
import type { CinemaLiveConnection, CinemaSnapshot } from '@quiz/contracts';
import type { CinemaRuntime } from './cinema-runtime';
import type { CinemaBeatAnalysis } from './beat-analysis';
import type { CinemaMockLikeLoad } from './mock-like-load';

type CinemaMockLikesController = Pick<CinemaMockLikeLoad, 'snapshot' | 'start' | 'stop'>;
import { CinemaMediaError, CinemaMediaLibrary, parseByteRange } from './media-library';
import type { CinemaMediaLinkJobs } from './media-link-jobs';
import { parseCinemaRemoteUrl } from './remote-media';
import type { DriveMediaProxy } from './drive-media-proxy';
import type { CinemaWsChange } from './cinema-ws-publisher';

type CinemaGuard = (request: FastifyRequest, reply: FastifyReply, mutating: boolean) => boolean;
type CinemaOriginGuard = (request: FastifyRequest) => boolean;

function logCinemaAction(type: string, ok: boolean, code?: unknown, positionMs?: number): void {
  const safeType = /^[A-Z_]{1,32}$/u.test(type) ? type : 'UNKNOWN';
  const safeCode = typeof code === 'string' && /^[A-Z0-9_]{1,64}$/u.test(code) ? code : 'UNKNOWN';
  const position = Number.isSafeInteger(positionMs) && positionMs! >= 0 ? positionMs! : 'na';
  console.log('[cinema-action] type=%s positionMs=%s result=%s', safeType, position, ok ? 'ok' : `error:${safeCode}`);
}

export async function registerCinemaRoutes(options: {
  app: FastifyInstance;
  runtime: CinemaRuntime;
  library: CinemaMediaLibrary;
  beatAnalysis?: CinemaBeatAnalysis;
  mediaJobs?: CinemaMediaLinkJobs;
  driveMedia?: DriveMediaProxy;
  guard: CinemaGuard;
  sameOrigin: CinemaOriginGuard;
  now: () => number;
  broadcast: (change?: CinemaWsChange) => void;
  mockLikes: CinemaMockLikesController;
  liveConnection?: () => CinemaLiveConnection;
  decorateSnapshot?: (snapshot: CinemaSnapshot, nowMs: number) => CinemaSnapshot;
}) {
  const { app, runtime, library, beatAnalysis, mediaJobs, driveMedia, guard, sameOrigin, now, broadcast, liveConnection, decorateSnapshot } = options;
  const { mockLikes } = options;
  if (mediaJobs) app.addHook('onClose', async () => mediaJobs.dispose());
  if (beatAnalysis) app.addHook('onClose', async () => beatAnalysis.dispose());
  app.addContentTypeParser('application/x-cinema-video', (_request, payload, done) => done(null, payload));

  app.get<{ Querystring: { crowd?: string } }>('/api/cinema/state', async (request) => {
    await runtime.reconcileMediaFile();
    const queryVariant = CinemaCrowdVariantSchema.safeParse(request.query.crowd);
    const snapshot = runtime.snapshot(queryVariant.success ? queryVariant.data : undefined);
    const serverTimeMs = Math.floor(now());
    return {
      appMode: runtime.mode,
      modeEpoch: runtime.modeEpoch,
      revision: runtime.revision,
      modeSwitchDisabledReason: runtime.modeLockReason(runtime.mode === 'QUIZ' ? 'CINEMA' : 'QUIZ'),
      cinema: decorateSnapshot ? decorateSnapshot(snapshot, serverTimeMs) : snapshot,
      seatPace: runtime.getSeatPace(),
      mockLikes: mockLikes.snapshot(),
      liveConnection: liveConnection?.() ?? { status: 'DISCONNECTED', username: null },
      serverTimeMs,
    };
  });

  app.post('/api/cinema/poll/open', async (request, reply) => {
    if (!guard(request, reply, true)) return reply;
    const parsed = CinemaPollOpenRequestSchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      logCinemaAction('POLL_OPEN', false, 'VALIDATION_FAILED');
      return reply.code(422).send({ ok: false, code: 'VALIDATION_FAILED', message: 'Thông tin bình chọn không hợp lệ.' });
    }
    const result = runtime.openPoll(parsed.data);
    logCinemaAction('POLL_OPEN', result.ok, result.ok ? undefined : result.code);
    if (!result.ok) return reply.code(409).send(result);
    broadcast();
    return reply.code(200).send(result);
  });

  app.post('/api/cinema/poll/close', async (request, reply) => {
    if (!guard(request, reply, true)) return reply;
    if (!z.object({}).strict().safeParse(request.body ?? {}).success) {
      logCinemaAction('POLL_CLOSE', false, 'VALIDATION_FAILED');
      return reply.code(422).send({ ok: false, code: 'VALIDATION_FAILED', message: 'Lệnh đóng bình chọn không hợp lệ.' });
    }
    const result = runtime.closePoll();
    logCinemaAction('POLL_CLOSE', result.ok, result.ok ? undefined : result.code);
    if (!result.ok) return reply.code(409).send(result);
    broadcast();
    return reply.code(200).send(result);
  });

  app.post('/api/cinema/poll/display', async (request, reply) => {
    if (!guard(request, reply, true)) return reply;
    const parsed = CinemaPollDisplayRequestSchema.safeParse(request.body ?? {});
    if (!parsed.success) return reply.code(422).send({ ok: false, code: 'VALIDATION_FAILED', message: 'Cách hiển thị bình chọn không hợp lệ.' });
    const result = runtime.setPollDisplay(parsed.data.display);
    if (!result.ok) return reply.code(409).send(result);
    broadcast();
    return reply.code(200).send(result);
  });

  app.post('/api/cinema/poll/clear', async (request, reply) => {
    if (!guard(request, reply, true)) return reply;
    if (!z.object({}).strict().safeParse(request.body ?? {}).success)
      return reply.code(422).send({ ok: false, code: 'VALIDATION_FAILED', message: 'Lệnh xoá bình chọn không hợp lệ.' });
    const result = runtime.clearPoll();
    broadcast();
    return reply.code(200).send(result);
  });

  app.post('/api/mc/visibility', async (request, reply) => {
    if (!guard(request, reply, true)) return reply;
    const parsed = McVisibilityRequestSchema.safeParse(request.body ?? {});
    if (!parsed.success) return reply.code(422).send({ ok: false, code: 'VALIDATION_FAILED', message: 'Chế độ hiện MC không hợp lệ.' });
    const mc = runtime.setMcVisibility(parsed.data.mode);
    broadcast();
    return reply.code(200).send({ ok: true, mc });
  });

  app.get<{ Querystring: { limit?: string } }>('/api/cinema/likes/top', async (request, reply) => {
    if (!guard(request, reply, false)) return reply;
    const requestedLimit = Number(request.query.limit);
    const limit = Number.isInteger(requestedLimit) && requestedLimit >= 1 ? Math.min(100, requestedLimit) : 20;
    return { leaders: runtime.topLikes(limit), approximate: true, refreshedEveryMs: 5_000 };
  });

  app.patch('/api/cinema/seat-pace', async (request, reply) => {
    if (!guard(request, reply, true)) return reply;
    const parsed = CinemaSeatPaceCommandSchema.safeParse(request.body ?? {});
    if (!parsed.success) return reply.code(422).send({ ok: false, code: 'VALIDATION_FAILED', message: 'Nhịp đổi ghế không hợp lệ.' });
    const ack = runtime.setSeatPace(parsed.data);
    if (ack.ok) broadcast();
    return reply.code(ack.ok ? 200 : 409).send(ack);
  });

  app.get('/api/cinema/media', async (request, reply) => {
    if (!guard(request, reply, false)) return reply;
    const records = await library.list();
    return {
      media: records.map((record) => ({ ...record, beatStatus: beatAnalysis?.status(record) ?? (record.kind === 'LOCAL' ? 'NONE' : 'UNSUPPORTED') })),
      jobs: mediaJobs?.list() ?? [],
    };
  });

  app.get<{ Params: { mediaId: string } }>('/api/cinema/media/:mediaId/beats', async (request, reply) => {
    // The public Cinema overlay consumes this endpoint without an admin bearer token.
    // It exposes only beat timing for an already-addressed media UUID, never media files or user data.
    const record = library.get(request.params.mediaId);
    if (!record) return reply.code(404).send({ ok: false, code: 'CINEMA_MEDIA_NOT_FOUND', message: 'Không tìm thấy video.' });
    if (!beatAnalysis) return reply.code(503).send({ ok: false, code: 'CINEMA_BEAT_ANALYSIS_UNAVAILABLE', message: 'Phân tích nhịp chưa khả dụng.' });
    const status = beatAnalysis.status(record);
    reply.header('x-cinema-beat-status', status);
    if (status === 'UNSUPPORTED')
      return reply.code(422).send({ ok: false, code: 'CINEMA_BEATS_UNSUPPORTED', beatStatus: status });
    if (status === 'FAILED')
      return reply.code(422).send({ ok: false, code: 'CINEMA_BEATS_FAILED', beatStatus: status });
    if (status === 'NONE') beatAnalysis.request(record.id);
    const result = beatAnalysis.result(record.id);
    reply.header('x-cinema-beat-status', beatAnalysis.status(record));
    if (!result) {
      return reply.code(202).send({ ok: true, beatStatus: 'ANALYZING' });
    }
    return reply.code(200).send(result);
  });

  app.post('/api/cinema/media/link', async (request, reply) => {
    if (!guard(request, reply, true)) return reply;
    if (!mediaJobs) return reply.code(503).send({ ok: false, code: 'CINEMA_MEDIA_JOBS_UNAVAILABLE', message: 'Tải video từ liên kết hiện không khả dụng.' });
    const parsed = CinemaMediaLinkRequestSchema.safeParse(request.body ?? {});
    if (!parsed.success) return reply.code(422).send({ ok: false, code: 'VALIDATION_FAILED', message: 'Thông tin liên kết video không hợp lệ.' });
    try {
      return reply.code(202).send({ ok: true, job: mediaJobs.create(parsed.data.url, parsed.data.label, parsed.data.usage) });
    } catch (error) {
      return cinemaError(reply, error);
    }
  });

  app.post('/api/cinema/media/remote', async (request, reply) => {
    if (!guard(request, reply, true)) return reply;
    const parsed = CinemaRemoteMediaRequestSchema.safeParse(request.body ?? {});
    if (!parsed.success) return reply.code(422).send({ ok: false, code: 'VALIDATION_FAILED', message: 'Thông tin video từ xa không hợp lệ.' });
    try {
      const mediaSource = parseCinemaRemoteUrl(parsed.data.url);
      const media = library.addRemote(mediaSource.kind, mediaSource.remoteId, parsed.data.label,
        mediaSource.kind === 'YOUTUBE' && (mediaSource.isLive || parsed.data.live === true));
      broadcast();
      return reply.code(201).send({ ok: true, media: { ...media, beatStatus: 'UNSUPPORTED' } });
    } catch (error) {
      return cinemaError(reply, error);
    }
  });

  app.post<{ Params: { mediaId: string } }>('/api/cinema/media/:mediaId/ready', async (request, reply) => {
    if (typeof request.headers.origin !== 'string' || !sameOrigin(request))
      return reply.code(403).send({ ok: false, code: 'FORBIDDEN_ORIGIN', message: 'Origin không được phép.' });
    const parsed = CinemaRemoteMediaReadySchema.safeParse(request.body ?? {});
    if (!parsed.success) return reply.code(422).send({ ok: false, code: 'VALIDATION_FAILED', message: 'Thời lượng video từ xa không hợp lệ.' });
    const media = library.get(request.params.mediaId);
    if (!media) return reply.code(404).send({ ok: false, code: 'CINEMA_MEDIA_NOT_FOUND', message: 'Không tìm thấy video.' });
    if (media.kind === 'LOCAL') return reply.code(422).send({ ok: false, code: 'CINEMA_REMOTE_SOURCE_UNSUPPORTED', message: 'Video này không dùng trình phát từ xa.' });
    if ((parsed.data.durationMs === null) !== (media.kind === 'YOUTUBE' && media.isLive))
      return reply.code(422).send({ ok: false, code: 'VALIDATION_FAILED', message: 'Thông tin thời lượng live không hợp lệ.' });
    if (runtime.reportRemoteMediaReady(media.id, parsed.data.durationMs)) broadcast();
    return reply.code(204).send();
  });

  app.post<{ Params: { mediaId: string } }>('/api/cinema/media/:mediaId/player-retry', async (request, reply) => {
    if (typeof request.headers.origin !== 'string' || !sameOrigin(request))
      return reply.code(403).send({ ok: false, code: 'FORBIDDEN_ORIGIN', message: 'Origin không được phép.' });
    const parsed = CinemaRemotePlayerRetryRequestSchema.safeParse(request.body ?? {});
    if (!parsed.success) return reply.code(422).send({ ok: false, code: 'VALIDATION_FAILED', message: 'Thông tin nối lại không hợp lệ.' });
    if (runtime.reportRemotePlayerRetry(request.params.mediaId, parsed.data.code, parsed.data.attemptCount, parsed.data.event))
      return reply.code(204).send();
    return reply.code(404).send({ ok: false, code: 'CINEMA_MEDIA_NOT_FOUND', message: 'Không tìm thấy video live.' });
  });

  app.post<{ Params: { mediaId: string } }>('/api/cinema/media/:mediaId/ended', async (request, reply) => {
    if (typeof request.headers.origin !== 'string' || !sameOrigin(request))
      return reply.code(403).send({ ok: false, code: 'FORBIDDEN_ORIGIN', message: 'Origin không được phép.' });
    if (runtime.reportRemoteMediaEnded(request.params.mediaId)) {
      broadcast();
      return reply.code(204).send();
    }
    return reply.code(404).send({ ok: false, code: 'CINEMA_MEDIA_NOT_FOUND', message: 'Không tìm thấy video live.' });
  });

  app.post<{ Params: { mediaId: string } }>('/api/cinema/media/:mediaId/player-error', async (request, reply) => {
    if (typeof request.headers.origin !== 'string' || !sameOrigin(request))
      return reply.code(403).send({ ok: false, code: 'FORBIDDEN_ORIGIN', message: 'Origin không được phép.' });
    const parsed = CinemaRemotePlayerErrorRequestSchema.safeParse(request.body ?? {});
    if (!parsed.success) return reply.code(422).send({ ok: false, code: 'VALIDATION_FAILED', message: 'Thông tin lỗi trình phát không hợp lệ.' });
    const media = library.get(request.params.mediaId);
    if (!media) return reply.code(404).send({ ok: false, code: 'CINEMA_MEDIA_NOT_FOUND', message: 'Không tìm thấy video.' });
    if (media.kind === 'LOCAL') return reply.code(422).send({ ok: false, code: 'CINEMA_REMOTE_SOURCE_UNSUPPORTED', message: 'Video này không dùng trình phát từ xa.' });
    if (runtime.reportRemotePlayerError(media.id, parsed.data.code, parsed.data.positionMs, parsed.data.attemptCount ?? 1)) {
      broadcast();
      return reply.code(200).send({ ok: true, code: 'CINEMA_REMOTE_PLAYER_FAILED', message: runtime.snapshot().media.error ?? 'Trình phát video từ xa không thể phát video.' });
    }
    return reply.code(204).send();
  });

  app.post<{ Params: { jobId: string } }>('/api/cinema/media/jobs/:jobId/cancel', async (request, reply) => {
    if (!guard(request, reply, true)) return reply;
    if (!mediaJobs) return reply.code(503).send({ ok: false, code: 'CINEMA_MEDIA_JOBS_UNAVAILABLE', message: 'Tải video từ liên kết hiện không khả dụng.' });
    if (!mediaJobs.cancel(request.params.jobId)) return reply.code(404).send({ ok: false, code: 'CINEMA_MEDIA_JOB_NOT_FOUND' });
    return reply.code(200).send({ ok: true });
  });

  app.post<{ Params: { jobId: string } }>('/api/cinema/media/jobs/:jobId/retry', async (request, reply) => {
    if (!guard(request, reply, true)) return reply;
    if (!mediaJobs) return reply.code(503).send({ ok: false, code: 'CINEMA_MEDIA_JOBS_UNAVAILABLE', message: 'Tải video từ liên kết hiện không khả dụng.' });
    const job = mediaJobs.retry(request.params.jobId);
    if (!job) return reply.code(404).send({ ok: false, code: 'CINEMA_MEDIA_JOB_NOT_RETRYABLE' });
    return reply.code(202).send({ ok: true, job });
  });

  app.delete<{ Params: { mediaId: string } }>('/api/cinema/media/:mediaId', async (request, reply) => {
    if (!guard(request, reply, true)) return reply;
    try {
      await beatAnalysis?.cancel(request.params.mediaId);
      await runtime.deleteMedia(request.params.mediaId);
      broadcast();
      return reply.code(200).send({ ok: true, mediaId: request.params.mediaId });
    } catch (error) {
      return cinemaError(reply, error);
    }
  });

  app.post<{ Headers: { 'x-file-name'?: string; 'x-media-label'?: string; 'x-media-usage'?: string }; Body: Readable }>('/api/cinema/media/import', {
    bodyLimit: Number.MAX_SAFE_INTEGER,
  }, async (request, reply) => {
    if (!guard(request, reply, true)) return reply;
    const fileName = request.headers['x-file-name'];
    if (typeof fileName !== 'string') return reply.code(422).send({ ok: false, code: 'CINEMA_MEDIA_FILENAME_REQUIRED', message: 'Thiếu tên video.' });
    const controller = new AbortController();
    const abortImport = () => controller.abort(new Error('Video import aborted'));
    request.raw.once('aborted', abortImport);
    try {
      const decodedName = decodeURIComponent(fileName);
      const labelHeader = request.headers['x-media-label'];
      const label = typeof labelHeader === 'string' ? decodeURIComponent(labelHeader) : undefined;
      const parsedUsage = CinemaMediaUsageSchema.safeParse(request.headers['x-media-usage'] ?? 'PLAYBACK');
      if (!parsedUsage.success) throw new CinemaMediaError('Phân loại video không hợp lệ.', 422, 'VALIDATION_FAILED');
      const rawLength = request.headers['content-length'];
      const expectedBytes = rawLength === undefined ? undefined : Number(rawLength);
      if (expectedBytes !== undefined && (!Number.isSafeInteger(expectedBytes) || expectedBytes < 0))
        throw new CinemaMediaError('Kích thước video không hợp lệ.', 422, 'CINEMA_MEDIA_SIZE_INVALID');
      const media = await library.addFromStream(decodedName, request.body as unknown as Readable, label, 'FILE', controller.signal, expectedBytes, parsedUsage.data);
      await runtime.prepareImportedMedia(media.id, media.durationMs);
      beatAnalysis?.request(media.id);
      broadcast();
      return reply.code(201).send({ ok: true, media: { ...media, beatStatus: beatAnalysis?.status(media) ?? 'NONE' } });
    } catch (error) {
      return cinemaError(reply, error);
    } finally {
      request.raw.removeListener('aborted', abortImport);
    }
  });

  app.patch('/api/cinema/mode', async (request, reply) => {
    if (!guard(request, reply, true)) return reply;
    const parsed = ChangeAppModeSchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      logCinemaAction('MODE', false, 'VALIDATION_FAILED');
      return reply.code(422).send({ ok: false, code: 'VALIDATION_FAILED', message: parsed.error.issues.map((item) => item.message).join('; ') });
    }
    const ack = runtime.changeMode(parsed.data);
    logCinemaAction('MODE', ack.ok, ack.ok ? undefined : ack.code);
    if (ack.ok) {
      if (parsed.data.appMode === 'QUIZ') mockLikes.stop('mode-switch');
      broadcast();
    }
    return reply.code(ack.ok ? 200 : 409).send(ack);
  });

  app.post('/api/cinema/mock/likes', async (request, reply) => {
    if (!guard(request, reply, true)) return reply;
    const parsed = CinemaMockLikesSchema.safeParse(request.body ?? {});
    if (!parsed.success) return reply.code(422).send({ ok: false, code: 'VALIDATION_FAILED', message: parsed.error.issues.map((item) => item.message).join('; ') });
    const result = mockLikes.start(parsed.data);
    return reply.code(result.ok ? 202 : 409).send(result);
  });

  app.post('/api/cinema/mock/likes/stop', async (request, reply) => {
    if (!guard(request, reply, true)) return reply;
    const stopped = mockLikes.stop('manual');
    return { ok: true, stopped, mockLikes: mockLikes.snapshot() };
  });

  app.post('/api/cinema/commands', async (request, reply) => {
    if (!guard(request, reply, true)) return reply;
    const parsed = CinemaMediaCommandSchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      logCinemaAction('UNKNOWN', false, 'VALIDATION_FAILED');
      return reply.code(422).send({ ok: false, code: 'VALIDATION_FAILED', message: parsed.error.issues.map((item) => item.message).join('; ') });
    }
    const command = parsed.data;
    const requestedPositionMs = command.type === 'SEEK' || command.type === 'PAUSE' ? command.positionMs : undefined;
    let ack: Awaited<ReturnType<typeof runtime.changeMedia>>;
    try {
      ack = await runtime.changeMedia(command);
    } catch (error) {
      logCinemaAction(command.type, false, typeof error === 'object' && error !== null && 'code' in error ? error.code : 'UNKNOWN', requestedPositionMs);
      throw error;
    }
    const positionMs = ack.ok && (command.type === 'PLAY' || command.type === 'PAUSE' || command.type === 'SEEK')
      ? runtime.snapshot(undefined, false).media.positionMs : requestedPositionMs;
    logCinemaAction(command.type, ack.ok, ack.ok ? undefined : ack.code, positionMs);
    if (ack.ok) {
      if (command.type === 'SELECT' || command.type === 'NEXT') {
        const selectedMediaId = runtime.snapshot(undefined, false).media.mediaId;
        if (selectedMediaId) beatAnalysis?.request(selectedMediaId);
      }
      broadcast();
    }
    return reply.code(ack.ok ? 200 : 409).send(ack);
  });

  app.post('/api/cinema/background', async (request, reply) => {
    if (!guard(request, reply, true)) return reply;
    const parsed = CinemaBackgroundCommandSchema.safeParse(request.body ?? {});
    if (!parsed.success) return reply.code(422).send({ ok: false, code: 'VALIDATION_FAILED', message: parsed.error.issues.map((item) => item.message).join('; ') });
    const ack = runtime.setBackground(parsed.data);
    if (ack.ok && !ack.duplicate) broadcast();
    return reply.code(ack.ok ? 200 : 409).send(ack);
  });

  app.patch('/api/cinema/loop', async (request, reply) => {
    if (!guard(request, reply, true)) return reply;
    const parsed = CinemaLoopCommandSchema.safeParse(request.body ?? {});
    if (!parsed.success) return reply.code(422).send({ ok: false, code: 'VALIDATION_FAILED', message: 'Thiết lập lặp video không hợp lệ.' });
    const ack = runtime.setLoop(parsed.data);
    if (ack.ok && !ack.duplicate) broadcast();
    return reply.code(ack.ok ? 200 : 409).send(ack);
  });

  app.post('/api/cinema/hype', async (request, reply) => {
    if (!guard(request, reply, true)) return reply;
    const parsed = CinemaHypeCommandSchema.safeParse(request.body ?? {});
    if (!parsed.success) return reply.code(422).send({ ok: false, code: 'VALIDATION_FAILED', message: 'Thiết lập Quẩy cùng MV không hợp lệ.' });
    const ack = runtime.setHype(parsed.data);
    if (ack.ok && !ack.duplicate) broadcast('state');
    return reply.code(ack.ok ? 200 : 409).send(ack);
  });

  app.post('/api/cinema/hype/led', async (request, reply) => {
    if (!guard(request, reply, true)) return reply;
    const parsed = CinemaHypeLedCommandSchema.safeParse(request.body ?? {});
    if (!parsed.success) return reply.code(422).send({ ok: false, code: 'VALIDATION_FAILED', message: 'Thiết lập Đèn quẩy không hợp lệ.' });
    const ack = runtime.setHypeLed(parsed.data);
    if (ack.ok && !ack.duplicate) broadcast();
    return reply.code(ack.ok ? 200 : ack.code === 'VALIDATION_FAILED' ? 422 : 409).send(ack);
  });

  app.post('/api/cinema/hype/party', async (request, reply) => {
    if (!guard(request, reply, true)) return reply;
    const parsed = CinemaHypePartyCommandSchema.safeParse(request.body ?? {});
    if (!parsed.success) return reply.code(422).send({ ok: false, code: 'VALIDATION_FAILED', message: 'Lệnh cả rạp quẩy không hợp lệ.' });
    const ack = runtime.startHypeParty(parsed.data);
    if (ack.ok && !ack.duplicate) broadcast('state');
    return reply.code(ack.ok ? 200 : 409).send(ack);
  });

  app.post('/api/cinema/audio/command', async (request, reply) => {
    if (!guard(request, reply, true)) return reply;
    const parsed = CinemaAudioCommandRequestSchema.safeParse(request.body ?? {});
    if (!parsed.success) return reply.code(422).send({ ok: false, code: 'VALIDATION_FAILED', message: 'Lệnh nhạc nền không hợp lệ.' });
    const ack = runtime.commandAudio(parsed.data);
    if (ack.ok) broadcast();
    return reply.code(ack.ok ? 200 : 409).send(ack);
  });

  app.post('/api/cinema/audio/status', async (request, reply) => {
    // Overlay program reports playback without the admin token. Require an explicit allowed Origin
    // so an unrelated site cannot forge the public status with a cross-site POST.
    if (typeof request.headers.origin !== 'string' || !sameOrigin(request))
      return reply.code(403).send({ ok: false, code: 'FORBIDDEN_ORIGIN', message: 'Origin không được phép.' });
    const parsed = CinemaAudioStatusSchema.safeParse(request.body ?? {});
    if (!parsed.success) return reply.code(422).send({ ok: false, code: 'VALIDATION_FAILED', message: 'Trạng thái nhạc nền không hợp lệ.' });
    runtime.reportAudioPlayback(parsed.data, now());
    return reply.code(204).send();
  });

  app.put('/api/cinema/audience', async (request, reply) => {
    if (!guard(request, reply, true)) return reply;
    const parsed = CinemaAudienceSettingsSchema.safeParse(request.body ?? {});
    if (!parsed.success) return reply.code(422).send({ ok: false, code: 'VALIDATION_FAILED', message: 'Số lượng khán giả phải từ 40 đến 100.' });
    const variant = parsed.data.count <= 50 ? 'A' : parsed.data.count <= 70 ? 'B' : 'C';
    const ack = runtime.setCrowdVariant({ ...parsed.data, variant });
    if (ack.ok) broadcast();
    return reply.code(ack.ok ? 200 : 409).send(ack);
  });

  app.patch('/api/cinema/crowd', async (request, reply) => {
    if (!guard(request, reply, true)) return reply;
    const parsed = CinemaCrowdSettingsSchema.safeParse(request.body ?? {});
    if (!parsed.success) return reply.code(422).send({ ok: false, code: 'VALIDATION_FAILED', message: 'Chọn phương án A, B hoặc C.' });
    const ack = runtime.setCrowdVariant(parsed.data);
    if (ack.ok) broadcast();
    return reply.code(ack.ok ? 200 : 409).send(ack);
  });

  app.patch('/api/cinema/fx', async (request, reply) => {
    if (!guard(request, reply, true)) return reply;
    const parsed = CinemaFxCommandSchema.safeParse(request.body ?? {});
    if (!parsed.success) return reply.code(422).send({ ok: false, code: 'VALIDATION_FAILED', message: 'Thiết lập đèn và hiệu ứng Cinema không hợp lệ.' });
    const ack = runtime.setFx(parsed.data);
    if (ack.ok) broadcast();
    return reply.code(ack.ok ? 200 : 409).send(ack);
  });

  app.post('/api/cinema/likes/reset', async (request, reply) => {
    if (!guard(request, reply, true)) return reply;
    const parsed = CinemaLikeResetSchema.safeParse(request.body ?? {});
    if (!parsed.success) return reply.code(422).send({ ok: false, code: 'VALIDATION_FAILED', message: 'Lệnh đặt lại không hợp lệ.' });
    const ack = runtime.resetLikes(parsed.data);
    if (ack.ok) broadcast();
    return reply.code(ack.ok ? 200 : 409).send(ack);
  });

  app.get<{ Params: { mediaId: string } }>('/cinema/media/:mediaId', async (request, reply) => {
    try {
      const record = library.get(request.params.mediaId);
      if (!record) throw new CinemaMediaError('Không tìm thấy video.', 404, 'CINEMA_MEDIA_NOT_FOUND');
      if (record.kind !== 'LOCAL') throw new CinemaMediaError('Video từ xa phải được phát qua trình phát tương ứng.', 400, 'CINEMA_REMOTE_SOURCE_UNSUPPORTED');
      const size = await library.size(request.params.mediaId);
      const range = parseByteRange(request.headers.range, size);
      reply.header('Accept-Ranges', 'bytes').header('Cache-Control', 'no-store').type(record.mimeType);
      if (range === false) return reply.code(416).header('Content-Range', `bytes */${size}`).send();
      if (range === null) return reply.header('Content-Length', size).send(createReadStream(library.pathForMedia(request.params.mediaId)));
      const length = range.end - range.start + 1;
      return reply.code(206)
        .header('Content-Range', `bytes ${range.start}-${range.end}/${size}`)
        .header('Content-Length', length)
        .send(createReadStream(library.pathForMedia(request.params.mediaId), { start: range.start, end: range.end }));
    } catch (error) {
      return cinemaError(reply, error);
    }
  });

  app.get<{ Params: { mediaId: string } }>('/cinema/stream/:mediaId', async (request, reply) => {
    if (!driveMedia) return reply.code(503).send({ ok: false, code: 'CINEMA_REMOTE_UPSTREAM_FAILED', message: 'Luồng Google Drive hiện không khả dụng.' });
    const record = library.get(request.params.mediaId);
    if (!record) return reply.code(404).send({ ok: false, code: 'CINEMA_MEDIA_NOT_FOUND', message: 'Không tìm thấy video.' });
    if (record.kind !== 'DRIVE') return reply.code(404).send({ ok: false, code: 'CINEMA_REMOTE_SOURCE_UNSUPPORTED', message: 'Chỉ video Google Drive được phát qua luồng này.' });
    const rangeHeader = request.headers.range;
    if (rangeHeader !== undefined && !/^bytes=(?:\d+-\d*|-\d+)$/u.test(rangeHeader.trim()))
      return reply.code(416).header('Accept-Ranges', 'bytes').send({ ok: false, code: 'CINEMA_REMOTE_RANGE_INVALID', message: 'Khoảng byte video không hợp lệ.' });
    const controller = new AbortController();
    const abort = () => controller.abort(new Error('Remote media client disconnected'));
    const disconnect = () => { if (!reply.raw.writableEnded) abort(); };
    request.raw.once('aborted', abort);
    reply.raw.once('close', disconnect);
    try {
      const upstream = await driveMedia.open(request.params.mediaId, rangeHeader, controller.signal);
      const cleanup = () => {
        request.raw.removeListener('aborted', abort);
        reply.raw.removeListener('close', disconnect);
      };
      upstream.once('end', cleanup);
      upstream.once('close', cleanup);
      const contentType = (upstream.headers['content-type'] ?? 'video/mp4').split(';', 1)[0]!.trim();
      reply.header('Cache-Control', 'no-store').header('Accept-Ranges', upstream.headers['accept-ranges'] ?? 'bytes').type(contentType || 'video/mp4');
      for (const name of ['content-length', 'content-range'] as const) {
        const value = upstream.headers[name];
        if (value) reply.header(name, value);
      }
      return reply.code(upstream.statusCode ?? 502).send(upstream);
    } catch (error) {
      request.raw.removeListener('aborted', abort);
      reply.raw.removeListener('close', disconnect);
      return cinemaError(reply, error);
    }
  });
}

function cinemaError(reply: FastifyReply, error: unknown) {
  if (error instanceof CinemaMediaError)
    return reply.code(error.statusCode).send({ ok: false, code: error.code, message: error.message });
  if (error instanceof URIError)
    return reply.code(422).send({ ok: false, code: 'CINEMA_MEDIA_FILENAME_INVALID', message: 'Tên video không hợp lệ.' });
  return reply.code(500).send({ ok: false, code: 'CINEMA_MEDIA_FAILED', message: 'Không thể xử lý video.' });
}
