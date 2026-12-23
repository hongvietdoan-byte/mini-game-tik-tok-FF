import { describe, expect, it } from 'vitest';
import { ChangeAppModeSchema, CinemaAdminPushPayloadSchema, CinemaAudioCommandRequestSchema, CinemaAudioStatusSchema, CinemaBackgroundCommandSchema, CinemaBackgroundSchema, CinemaFxCommandSchema, CinemaFxSettingsSchema, CinemaHypeCommandSchema, CinemaHypeLedCommandSchema, CinemaHypeLedSettingsSchema, CinemaHypeLedTapSchema, CinemaHypePartyCommandSchema, CinemaHypeStateSchema, CinemaLoopCommandSchema, CinemaMediaBeatStatusSchema, CinemaMediaBeatsResponseSchema, CinemaMediaCommandSchema, CinemaMediaJobSchema, CinemaMediaLinkRequestSchema, CinemaMediaRecordSchema, CinemaPollOpenRequestSchema, CinemaPollSchema, CinemaRemoteMediaErrorCodeSchema, CinemaRemoteMediaReadySchema, CinemaRemoteMediaRequestSchema, CinemaRemotePlayerErrorRequestSchema, CinemaSnapshotSchema, CinemaStatePushPayloadSchema, CinemaStateViewSchema, CINEMA_WAITING_MUSIC_TRACKS, DEFAULT_CINEMA_FX, DEFAULT_CINEMA_HYPE_LED, LoadBoardSnapshotSchema, LoadLevelOverrideRequestSchema, McEventKeySchema, McVisibilityRequestSchema, WS_MESSAGE_TYPES } from './index';

const snapshot = {
  revision: 2,
  media: {
    state: 'READY', mediaId: null, kind: null, remoteId: null, positionMs: 0, durationMs: null,
    paused: false, startsAtServerMs: null, error: null,
  },
  poll: { state: 'IDLE' },
  audience: { slots: [] },
  mc: { visible: false, mode: 'AUTO', text: null, pose: 'IDLE', cueId: null, autoHideAfterMs: 4_000 },
  lighting: 'WAITING',
  fx: DEFAULT_CINEMA_FX,
} as const;

describe('Cinema P1 contracts', () => {
  it('keeps P1 polling idle and rejects identity/comment data in public snapshots', () => {
    expect(CinemaSnapshotSchema.parse(snapshot).poll).toEqual({ state: 'IDLE' });
    expect(CinemaSnapshotSchema.safeParse({ ...snapshot, audience: { slots: [], userId: 'private' } }).success).toBe(false);
    expect(CinemaSnapshotSchema.safeParse({ ...snapshot, pending: ['raw comment'] }).success).toBe(false);
  });

  it('requires command ids and expected revisions for mode and media commands', () => {
    expect(ChangeAppModeSchema.safeParse({ commandId: 'switch-1', expectedRevision: 3, appMode: 'CINEMA' }).success).toBe(true);
    expect(ChangeAppModeSchema.safeParse({ commandId: 'switch-1', appMode: 'CINEMA' }).success).toBe(false);
    expect(CinemaMediaCommandSchema.safeParse({ commandId: 'seek-1', expectedRevision: 2, type: 'SEEK', positionMs: 1000 }).success).toBe(true);
  });

  it('accepts remote Cinema sources without exposing their source URLs', () => {
    expect(CinemaSnapshotSchema.safeParse({
      ...snapshot,
      media: { ...snapshot.media, state: 'LOADING', mediaId: 'remote-drive', kind: 'DRIVE', remoteId: 'drive-file-id' },
    }).success).toBe(true);
    expect(CinemaRemoteMediaRequestSchema.safeParse({ url: 'https://drive.google.com/file/d/drive-file-id/view' }).success).toBe(true);
    expect(CinemaRemoteMediaReadySchema.safeParse({ durationMs: 1_000 }).success).toBe(true);
    expect(CinemaRemoteMediaReadySchema.safeParse({ durationMs: null }).success).toBe(true);
    expect(CinemaRemoteMediaReadySchema.safeParse({ durationMs: 43_200_001 }).success).toBe(false);
    expect(CinemaRemoteMediaErrorCodeSchema.safeParse('CINEMA_MEDIA_NOT_READY').success).toBe(true);
  });

  it('defaults Cinema background for legacy snapshots and validates background commands', () => {
    expect(CinemaSnapshotSchema.parse(snapshot).background).toEqual({ mediaId: null });
    expect(CinemaSnapshotSchema.parse(snapshot).loop).toBe(false);
    expect(CinemaBackgroundSchema.safeParse({ mediaId: '  clip-1  ' }).data).toEqual({ mediaId: 'clip-1' });
    expect(CinemaBackgroundSchema.safeParse({ mediaId: null }).success).toBe(true);
    expect(CinemaBackgroundSchema.safeParse({ mediaId: ' ' }).success).toBe(false);
    expect(CinemaBackgroundSchema.safeParse({ mediaId: null, extra: true }).success).toBe(false);
    expect(CinemaBackgroundCommandSchema.safeParse({ commandId: 'background-1', expectedRevision: 3, mediaId: 'clip-1' }).success).toBe(true);
    expect(CinemaBackgroundCommandSchema.safeParse({ commandId: 'background-1', expectedRevision: 3, mediaId: null }).success).toBe(true);
    expect(CinemaBackgroundCommandSchema.safeParse({ commandId: 'background-1', expectedRevision: -1, mediaId: null }).success).toBe(false);
    expect(CinemaBackgroundCommandSchema.safeParse({ commandId: 'background-1', expectedRevision: 3, mediaId: null, extra: true }).success).toBe(false);
  });

  it('defaults legacy loop settings off and requires a command revision', () => {
    expect(CinemaLoopCommandSchema.safeParse({ commandId: 'loop-on', expectedRevision: 3, loop: true }).success).toBe(true);
    expect(CinemaLoopCommandSchema.safeParse({ commandId: 'loop-on', expectedRevision: 3, loop: true, extra: true }).success).toBe(false);
    expect(CinemaSnapshotSchema.safeParse({ ...snapshot, loop: 'true' }).success).toBe(false);
  });

  it('defaults legacy hype state off and validates bounded Hype payloads and admin commands', () => {
    expect(CinemaSnapshotSchema.parse(snapshot).hype).toEqual({
      enabled: false, energy: 0, partyUntilMs: null, restUntilMs: null, actions: [],
    });
    expect(CinemaHypeStateSchema.safeParse({
      enabled: true, energy: 100, partyUntilMs: 1234,
      actions: [{ playerId: 'opaque-player-1', kind: 'QUAY', untilMs: 5678 }],
    }).data?.restUntilMs).toBeNull();
    expect(CinemaHypeStateSchema.safeParse({
      enabled: true, energy: 101, partyUntilMs: null, actions: [],
    }).success).toBe(false);
    expect(CinemaHypeStateSchema.safeParse({
      enabled: true, energy: 50, partyUntilMs: null,
      actions: Array.from({ length: 48 }, (_, index) => ({ playerId: `p${index}`, kind: index % 2 ? 'DEN' : 'QUAY', untilMs: 1000 })),
    }).success).toBe(true);
    expect(CinemaHypeStateSchema.safeParse({
      enabled: true, energy: 50, partyUntilMs: null,
      actions: Array.from({ length: 49 }, (_, index) => ({ playerId: `p${index}`, kind: index % 2 ? 'DEN' : 'QUAY', untilMs: 1000 })),
    }).success).toBe(false);
    expect(CinemaHypeStateSchema.safeParse({
      enabled: true, energy: 50, partyUntilMs: null, actions: [], userId: 'provider-id',
    }).success).toBe(false);
    expect(CinemaHypeCommandSchema.safeParse({
      commandId: 'hype-1', expectedRevision: 3, enabled: true,
    }).success).toBe(true);
    expect(CinemaHypeCommandSchema.safeParse({
      commandId: 'hype-1', expectedRevision: -1, enabled: true,
    }).success).toBe(false);
    expect(CinemaHypePartyCommandSchema.safeParse({ commandId: 'party-1', expectedRevision: 3 }).success).toBe(true);
    expect(CinemaHypePartyCommandSchema.safeParse({ commandId: 'party-1', expectedRevision: 3, extra: true }).success).toBe(false);
  });

  it('defaults and validates strict Hype LED settings, patch commands, and tap boundaries', () => {
    expect(DEFAULT_CINEMA_HYPE_LED).toEqual({
      colorMode: 'AUTO', colorA: '#ff2f9a', colorB: '#12b8ff', pattern: 'AUTO', speed: 'NORMAL',
      brightnessPercent: 100, tap: null,
    });
    expect(CinemaHypeLedSettingsSchema.parse({})).toEqual(DEFAULT_CINEMA_HYPE_LED);
    expect(CinemaSnapshotSchema.parse(snapshot).hypeLed).toEqual(DEFAULT_CINEMA_HYPE_LED);
    expect(CinemaHypeLedSettingsSchema.safeParse({ ...DEFAULT_CINEMA_HYPE_LED, speed: 'TAP', tap: null }).success).toBe(false);
    expect(CinemaHypeLedSettingsSchema.safeParse({ ...DEFAULT_CINEMA_HYPE_LED, colorMode: 'SINGLE', colorA: '#0000aa', speed: 'TAP', tap: { periodMs: 400, anchorServerMs: 0 } }).success).toBe(true);
    expect(CinemaHypeLedSettingsSchema.safeParse({ ...DEFAULT_CINEMA_HYPE_LED, colorA: '#FF2F9A' }).success).toBe(false);
    expect(CinemaHypeLedSettingsSchema.safeParse({ ...DEFAULT_CINEMA_HYPE_LED, colorB: '#12345g' }).success).toBe(false);
    expect(CinemaHypeLedSettingsSchema.safeParse({ ...DEFAULT_CINEMA_HYPE_LED, colorMode: 'RAINBOW' }).success).toBe(false);
    expect(CinemaHypeLedSettingsSchema.safeParse({ ...DEFAULT_CINEMA_HYPE_LED, pattern: 'CHASE' }).success).toBe(false);
    expect(CinemaHypeLedSettingsSchema.safeParse({ ...DEFAULT_CINEMA_HYPE_LED, speed: 'MEDIUM' }).success).toBe(false);
    for (const brightnessPercent of [39, 101, 80.5])
      expect(CinemaHypeLedSettingsSchema.safeParse({ ...DEFAULT_CINEMA_HYPE_LED, brightnessPercent }).success).toBe(false);
    for (const periodMs of [399, 1_501, 900.5])
      expect(CinemaHypeLedTapSchema.safeParse({ periodMs, anchorServerMs: 0 }).success).toBe(false);
    expect(CinemaHypeLedTapSchema.safeParse({ periodMs: 400, anchorServerMs: 0 }).success).toBe(true);
    expect(CinemaHypeLedTapSchema.safeParse({ periodMs: 1_500, anchorServerMs: 1_234 }).success).toBe(true);
    expect(CinemaHypeLedTapSchema.safeParse({ periodMs: 900, anchorServerMs: -1 }).success).toBe(false);
    expect(CinemaHypeLedSettingsSchema.safeParse({ ...DEFAULT_CINEMA_HYPE_LED, unexpected: true }).success).toBe(false);
    expect(CinemaHypeLedCommandSchema.safeParse({ commandId: 'hype-led-1', expectedRevision: 2, speed: 'TAP' }).success).toBe(true);
    expect(CinemaHypeLedCommandSchema.safeParse({ commandId: 'hype-led-1', expectedRevision: 2, tap: null, extra: true }).success).toBe(false);
  });

  it('adds MUSIC speed without changing defaults or breaking legacy Hype LED settings', () => {
    expect(CinemaHypeLedSettingsSchema.parse({})).toEqual(DEFAULT_CINEMA_HYPE_LED);
    const legacySettings = {
      colorMode: 'DUAL', colorA: '#001122', colorB: '#334455', pattern: 'ALT',
      speed: 'FAST', brightnessPercent: 82,
    } as const;
    expect(CinemaHypeLedSettingsSchema.parse(legacySettings)).toEqual({ ...legacySettings, tap: null });
    expect(CinemaHypeLedSettingsSchema.parse({ speed: 'MUSIC' })).toMatchObject({ speed: 'MUSIC', tap: null });
    expect(CinemaHypeLedCommandSchema.safeParse({ commandId: 'hype-led-music', expectedRevision: 0, speed: 'MUSIC' }).success).toBe(true);
  });

  it('validates beat status, preserves older media records, and shapes beat endpoint data', () => {
    const legacyLocalRecord = {
      id: 'media-1', label: 'Clip', kind: 'LOCAL', usage: 'PLAYBACK', durationMs: 40_000,
      videoCodec: 'h264', audioCodec: 'aac', warning: null, remoteId: null,
      fileName: 'clip.mp4', mimeType: 'video/mp4', sizeBytes: 1_024, source: 'FILE',
    } as const;
    expect(CinemaMediaRecordSchema.parse(legacyLocalRecord)).toEqual(legacyLocalRecord);
    for (const beatStatus of ['NONE', 'ANALYZING', 'READY', 'LOW_CONFIDENCE', 'UNSUPPORTED', 'FAILED'] as const) {
      expect(CinemaMediaBeatStatusSchema.parse(beatStatus)).toBe(beatStatus);
      expect(CinemaMediaRecordSchema.parse({ ...legacyLocalRecord, beatStatus }).beatStatus).toBe(beatStatus);
    }
    expect(CinemaMediaBeatStatusSchema.safeParse('RUNNING').success).toBe(false);

    const beats = {
      bpm: 110,
      confidence: 0.82,
      beatsMs: [0, 545.5, 1_091],
      sections: [
        { startMs: 0, endMs: 15_000, level: 'MID' },
        { startMs: 15_000, endMs: 40_000, level: 'HIGH' },
      ],
    } as const;
    expect(CinemaMediaBeatsResponseSchema.parse(beats)).toEqual(beats);
    expect(CinemaMediaBeatsResponseSchema.safeParse({ ...beats, extra: true }).success).toBe(false);
    expect(CinemaMediaBeatsResponseSchema.safeParse({ ...beats, confidence: 1.01 }).success).toBe(false);
    expect(CinemaMediaBeatsResponseSchema.safeParse({ ...beats, bpm: 200 }).success).toBe(false);
    expect(CinemaMediaBeatsResponseSchema.safeParse({ ...beats, sections: [{ startMs: 10, endMs: 10, level: 'MID' }] }).success).toBe(false);
    expect(CinemaMediaBeatsResponseSchema.safeParse({ ...beats, sections: [{ startMs: 0, endMs: 100, level: 'LOW' }] }).success).toBe(false);
  });

  it('validates Cinema FX defaults, partial commands, and strict dim values', () => {
    expect(DEFAULT_CINEMA_FX).toEqual({
      lightsMode: 'AUTO', manualLightsOn: true, dimPercent: 35, transition: 'NORMAL',
      sparkleEnabled: false, videoSpillEnabled: false, mainVideoVolumePercent: 100, waitingMusicEnabled: true,
      waitingMusicVolumePercent: 25, waitingMusicMode: 'ROTATE',
    });
    expect(CinemaFxSettingsSchema.safeParse(DEFAULT_CINEMA_FX).success).toBe(true);
    expect(CinemaFxCommandSchema.safeParse({ commandId: 'fx-1', expectedRevision: 2, sparkleEnabled: true }).success).toBe(true);
    for (const dimPercent of [61, -1, 35.5]) {
      expect(CinemaFxSettingsSchema.safeParse({ ...DEFAULT_CINEMA_FX, dimPercent }).success).toBe(false);
    }
    for (const mainVideoVolumePercent of [-1, 101, 40.5]) {
      expect(CinemaFxSettingsSchema.safeParse({ ...DEFAULT_CINEMA_FX, mainVideoVolumePercent }).success).toBe(false);
    }
    expect(CinemaFxSettingsSchema.safeParse({ ...DEFAULT_CINEMA_FX, unexpected: true }).success).toBe(false);
    expect(CinemaSnapshotSchema.parse(snapshot).fx).toEqual(DEFAULT_CINEMA_FX);
    expect(CinemaSnapshotSchema.parse(snapshot).audio).toEqual({ seq: 0, command: null, playback: null });
    expect(CinemaFxSettingsSchema.parse({
      lightsMode: 'AUTO', manualLightsOn: true, dimPercent: 35, transition: 'NORMAL', sparkleEnabled: false, videoSpillEnabled: false,
    })).toMatchObject({ mainVideoVolumePercent: 100, waitingMusicEnabled: true, waitingMusicVolumePercent: 25, waitingMusicMode: 'ROTATE' });
  });

  it('limits Cinema waiting music to the two approved tracks and validates sequenced commands/status', () => {
    expect(CINEMA_WAITING_MUSIC_TRACKS.map((track) => track.name)).toEqual(['Disco funk', 'Aurora Ride']);
    expect(CinemaAudioCommandRequestSchema.safeParse({ commandId: 'audio-next', expectedRevision: 1, type: 'NEXT' }).success).toBe(true);
    expect(CinemaAudioCommandRequestSchema.safeParse({ commandId: 'audio-select', expectedRevision: 1, type: 'SELECT', trackId: 'cinema-waiting-3' }).success).toBe(false);
    expect(CinemaAudioStatusSchema.safeParse({ state: 'PLAYING', trackId: 'cinema-waiting-1', positionMs: 0, durationMs: null }).success).toBe(true);
  });
});

describe('P3 Cinema poll and MC contracts', () => {
  it('keeps legacy Cinema MC snapshots readable and defaults the additive public state', () => {
    expect(CinemaSnapshotSchema.parse(snapshot).mc).toEqual({
      visible: false, mode: 'AUTO', text: null, pose: 'IDLE', cueId: null, autoHideAfterMs: 4_000,
    });
  });

  it('accepts aggregate public poll snapshots and requires a close timestamp for results', () => {
    expect(CinemaPollSchema.safeParse({
      state: 'OPEN', questionId: 'q1', title: 'Chọn đáp án', subtitle: null,
      options: [{ index: 0, label: 'A' }, { index: 1, label: 'B' }],
      openedAtMs: 10, closesAtMs: 20, display: 'FULL',
    }).success).toBe(true);
    const result = {
      state: 'RESULT', questionId: 'q1', title: 'Chọn đáp án', closedAtMs: 21,
      options: [{ index: 0, label: 'A', votes: 9, percent: 90 }, { index: 1, label: 'B', votes: 1, percent: 10 }],
      validVotes: 10, otherCount: 0, otherPercent: 0,
    } as const;
    expect(CinemaPollSchema.safeParse(result).success).toBe(true);
    const { closedAtMs: _closedAtMs, ...withoutClosedAt } = result;
    expect(CinemaPollSchema.safeParse(withoutClosedAt).success).toBe(false);
    expect(CinemaPollSchema.safeParse({ ...result, votes: [{ userId: 'private', optionIndex: 0 }] }).success).toBe(false);
  });

  it('accepts an additive OPEN tally and keeps source optional for legacy media records', () => {
    const open = {
      state: 'OPEN', questionId: 'q1', title: 'Chọn', subtitle: null,
      options: [{ index: 0, label: 'A' }, { index: 1, label: 'B' }],
      openedAtMs: 10, closesAtMs: 20, display: 'FULL',
      tally: { options: [{ index: 0, votes: 1, percent: 100 }, { index: 1, votes: 0, percent: 0 }], validVotes: 1, otherCount: 0, otherPercent: 0 },
    } as const;
    expect(CinemaPollSchema.safeParse(open).success).toBe(true);
    expect(CinemaPollSchema.safeParse({ ...open, tally: { ...open.tally, unknown: true } }).success).toBe(false);
    const media = {
      id: 'media-1', label: 'File', kind: 'LOCAL', usage: 'PLAYBACK', remoteId: null, fileName: 'movie.mp4', mimeType: 'video/mp4', sizeBytes: 12,
      durationMs: 1000, videoCodec: 'h264', audioCodec: null, warning: null,
    } as const;
    expect(CinemaMediaRecordSchema.safeParse(media).success).toBe(true);
    expect(CinemaMediaRecordSchema.safeParse({ ...media, source: 'LINK' }).success).toBe(true);
    expect(CinemaMediaRecordSchema.safeParse({ ...media, source: 'REMOTE' }).success).toBe(false);
    expect(CinemaMediaRecordSchema.safeParse({
      ...media, kind: 'DRIVE', remoteId: 'drive-file-id', fileName: null, mimeType: null, sizeBytes: 0,
      durationMs: null, videoCodec: null, audioCodec: null, warning: null, source: 'LINK',
    }).success).toBe(true);
    expect(CinemaMediaRecordSchema.safeParse({
      ...media, kind: 'YOUTUBE', remoteId: 'youtube-video-id', fileName: null, mimeType: null, sizeBytes: 0,
      durationMs: null, videoCodec: null, audioCodec: null, warning: null, source: 'LINK',
    }).success).toBe(true);
    expect(CinemaMediaRecordSchema.parse({
      ...media, kind: 'YOUTUBE', remoteId: 'youtube-video-id', fileName: null, mimeType: null, sizeBytes: 0,
      durationMs: null, videoCodec: null, audioCodec: null, warning: null, source: 'LINK',
    })).toMatchObject({ isLive: false });
    expect(CinemaMediaRecordSchema.parse({
      ...media, kind: 'YOUTUBE', remoteId: 'youtube-video-id', isLive: true, fileName: null, mimeType: null, sizeBytes: 0,
      durationMs: null, videoCodec: null, audioCodec: null, warning: null, source: 'LINK',
    })).toMatchObject({ isLive: true });
    expect(CinemaMediaRecordSchema.safeParse({ ...media, usage: 'OTHER' }).success).toBe(false);
    expect(CinemaMediaLinkRequestSchema.parse({ url: 'https://media.example/clip.mp4' }).usage).toBe('PLAYBACK');
    expect(CinemaRemoteMediaRequestSchema.parse({ url: 'https://youtu.be/abcdefghijk', live: true }).live).toBe(true);
    expect(CinemaMediaLinkRequestSchema.parse({ url: 'https://media.example/clip.mp4', usage: 'BACKGROUND' }).usage).toBe('BACKGROUND');
    expect(CinemaMediaLinkRequestSchema.safeParse({ url: 'https://media.example/clip.mp4', usage: 'OTHER' }).success).toBe(false);
    expect(CinemaMediaJobSchema.safeParse({
      id: 'job-1', source: 'LINK', label: 'movie.mp4', fileName: 'movie.mp4', state: 'QUEUED',
      receivedBytes: 0, totalBytes: null, error: null, createdAtMs: 1,
    }).success).toBe(true);
  });

  it('validates bounded poll-open and namespaced MC controls', () => {
    const request = { title: 'Câu hỏi', options: ['A', 'B'], durationSec: 30, allowChange: true, display: 'COMPACT' };
    expect(CinemaPollOpenRequestSchema.safeParse(request).success).toBe(true);
    expect(CinemaPollOpenRequestSchema.safeParse({ ...request, options: ['A'], durationSec: 9 }).success).toBe(false);
    expect(McVisibilityRequestSchema.safeParse({ mode: 'MANUAL_HIDE' }).success).toBe(true);
    expect(McEventKeySchema.safeParse('cinema.poll.opened').success).toBe(true);
    expect(McEventKeySchema.safeParse('quiz.ROUND_START').success).toBe(true);
    expect(McEventKeySchema.safeParse('poll.opened').success).toBe(false);
  });
});

describe('P4 Cinema WebSocket contracts', () => {
  const stateResponse = {
    appMode: 'CINEMA', modeEpoch: 2, revision: 7, modeSwitchDisabledReason: null,
    cinema: snapshot,
    seatPace: { vipMaxSwaps: 3, vipSwapWindowMs: 20_000, audienceMaxChanges: 3, audienceChangeWindowMs: 20_000 },
    mockLikes: {
      active: false, totalEmitted: 0, viewers: null, likesPerSecond: null, durationSec: null,
      startedAtMs: null, endsAtMs: null, stoppedAtMs: null, stopReason: null,
    },
    liveConnection: { status: 'CONNECTED', username: '@cinema_room' },
    serverTimeMs: 1_700_000_000_000,
  } as const;

  it('carries all GET /api/cinema/state fields, with only revision and server time lifted into the WS payload', () => {
    expect(CinemaStateViewSchema.safeParse({
      appMode: stateResponse.appMode,
      modeEpoch: stateResponse.modeEpoch,
      modeSwitchDisabledReason: stateResponse.modeSwitchDisabledReason,
      cinema: stateResponse.cinema,
      seatPace: stateResponse.seatPace,
      mockLikes: stateResponse.mockLikes,
      liveConnection: stateResponse.liveConnection,
    }).success).toBe(true);
    const { revision, serverTimeMs, ...state } = stateResponse;
    expect(CinemaStatePushPayloadSchema.safeParse({ revision, serverTimeMs, state }).success).toBe(true);
    expect(CinemaStateViewSchema.safeParse({
      appMode: stateResponse.appMode,
      modeEpoch: stateResponse.modeEpoch,
      modeSwitchDisabledReason: stateResponse.modeSwitchDisabledReason,
      cinema: { ...stateResponse.cinema, userId: 'provider-id' },
      seatPace: stateResponse.seatPace,
      mockLikes: stateResponse.mockLikes,
    }).success).toBe(false);
  });

  it('limits admin pushes to media, jobs, and aggregate safe like leaders', () => {
    const payload = {
      revision: 8,
      media: [{
        id: 'm1', label: 'Clip', kind: 'LOCAL', usage: 'PLAYBACK', remoteId: null, fileName: 'clip.mp4', mimeType: 'video/mp4', sizeBytes: 10,
        durationMs: 1000, videoCodec: 'h264', audioCodec: null, warning: null,
      }],
      jobs: [{
        id: 'j1', source: 'LINK', label: 'Clip', fileName: 'clip.mp4', state: 'QUEUED',
        receivedBytes: 0, totalBytes: null, error: null, createdAtMs: 1,
      }],
      likes: {
        leaders: [{ rank: 1, safeDisplayName: 'Viewer', likeCount: 10, score: 2.5, countedLikes: 10, seatLabel: 'VIP' }],
        approximate: true,
      },
    } as const;
    expect(CinemaAdminPushPayloadSchema.safeParse(payload).success).toBe(true);
    expect(CinemaAdminPushPayloadSchema.safeParse({ ...payload, likes: { ...payload.likes, leaders: [{ ...payload.likes.leaders[0], userId: 'provider-id' }] } }).success).toBe(false);
    expect(CinemaAdminPushPayloadSchema.safeParse({ ...payload, unexpected: true }).success).toBe(false);
  });

  it('defines the admin load board payload and caps its rolling history at 60 samples', () => {
    const snapshotFields = {
      viewers: null, commentsPerSec: 0, likesPerSec: 0,
      eventLoopP99Ms: null, commentQueueLagMs: null, rssMb: 128.5, level: 'L0',
    } as const;
    const point = { atMs: 1_700_000_000_000, ...snapshotFields };
    const payload = {
      ...snapshotFields, forcedLevel: null, levelTransition: null, history: [point],
    } as const;
    expect(WS_MESSAGE_TYPES).toContain('LOAD_BOARD');
    expect(LoadBoardSnapshotSchema.safeParse(payload).success).toBe(true);
    expect(LoadBoardSnapshotSchema.safeParse({ ...payload, level: 'AUTO' }).success).toBe(false);
    expect(LoadBoardSnapshotSchema.safeParse({ ...payload, history: Array.from({ length: 61 }, (_, i) => ({ ...point, atMs: point.atMs + i })) }).success).toBe(false);
    expect(LoadBoardSnapshotSchema.safeParse({ ...payload, rssMb: -1 }).success).toBe(false);
    expect(LoadLevelOverrideRequestSchema.safeParse({ forcedLevel: null }).success).toBe(true);
    expect(LoadLevelOverrideRequestSchema.safeParse({ forcedLevel: 'AUTO' }).success).toBe(false);
  });

  it('validates bounded remote player error reports without URL fields', () => {
    expect(CinemaRemotePlayerErrorRequestSchema.safeParse({ code: 5, positionMs: 43_200_000 }).success).toBe(true);
    expect(CinemaRemotePlayerErrorRequestSchema.safeParse({}).success).toBe(true);
    expect(CinemaRemotePlayerErrorRequestSchema.safeParse({ code: 5, positionMs: 1.5 }).success).toBe(false);
    expect(CinemaRemotePlayerErrorRequestSchema.safeParse({ code: 5, positionMs: 43_200_001 }).success).toBe(false);
    expect(CinemaRemotePlayerErrorRequestSchema.safeParse({ code: 5, positionMs: 100, url: 'https://example.invalid/video' }).success).toBe(false);
  });
});
