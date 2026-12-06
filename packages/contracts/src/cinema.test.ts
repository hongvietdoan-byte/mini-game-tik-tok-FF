import { describe, expect, it } from 'vitest';
import { ChangeAppModeSchema, CinemaAudioCommandRequestSchema, CinemaAudioStatusSchema, CinemaFxCommandSchema, CinemaFxSettingsSchema, CinemaMediaCommandSchema, CinemaMediaJobSchema, CinemaMediaRecordSchema, CinemaPollOpenRequestSchema, CinemaPollSchema, CinemaSnapshotSchema, CINEMA_WAITING_MUSIC_TRACKS, DEFAULT_CINEMA_FX, McEventKeySchema, McVisibilityRequestSchema } from './index';

const snapshot = {
  revision: 2,
  media: {
    state: 'READY', mediaId: null, kind: null, positionMs: 0, durationMs: null,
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

  it('validates Cinema FX defaults, partial commands, and strict dim values', () => {
    expect(DEFAULT_CINEMA_FX).toEqual({
      lightsMode: 'AUTO', manualLightsOn: true, dimPercent: 35, transition: 'NORMAL',
      sparkleEnabled: false, videoSpillEnabled: false, waitingMusicEnabled: true,
      waitingMusicVolumePercent: 25, waitingMusicMode: 'ROTATE',
    });
    expect(CinemaFxSettingsSchema.safeParse(DEFAULT_CINEMA_FX).success).toBe(true);
    expect(CinemaFxCommandSchema.safeParse({ commandId: 'fx-1', expectedRevision: 2, sparkleEnabled: true }).success).toBe(true);
    for (const dimPercent of [61, -1, 35.5]) {
      expect(CinemaFxSettingsSchema.safeParse({ ...DEFAULT_CINEMA_FX, dimPercent }).success).toBe(false);
    }
    expect(CinemaFxSettingsSchema.safeParse({ ...DEFAULT_CINEMA_FX, unexpected: true }).success).toBe(false);
    expect(CinemaSnapshotSchema.parse(snapshot).fx).toEqual(DEFAULT_CINEMA_FX);
    expect(CinemaSnapshotSchema.parse(snapshot).audio).toEqual({ seq: 0, command: null, playback: null });
    expect(CinemaFxSettingsSchema.parse({
      lightsMode: 'AUTO', manualLightsOn: true, dimPercent: 35, transition: 'NORMAL', sparkleEnabled: false, videoSpillEnabled: false,
    })).toMatchObject({ waitingMusicEnabled: true, waitingMusicVolumePercent: 25, waitingMusicMode: 'ROTATE' });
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
      id: 'media-1', label: 'File', fileName: 'movie.mp4', mimeType: 'video/mp4', sizeBytes: 12,
      durationMs: 1000, videoCodec: 'h264', audioCodec: null, warning: null,
    } as const;
    expect(CinemaMediaRecordSchema.safeParse(media).success).toBe(true);
    expect(CinemaMediaRecordSchema.safeParse({ ...media, source: 'LINK' }).success).toBe(true);
    expect(CinemaMediaRecordSchema.safeParse({ ...media, source: 'REMOTE' }).success).toBe(false);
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
