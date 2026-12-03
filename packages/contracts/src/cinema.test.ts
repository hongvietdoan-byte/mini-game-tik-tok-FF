import { describe, expect, it } from 'vitest';
import { ChangeAppModeSchema, CinemaFxCommandSchema, CinemaFxSettingsSchema, CinemaMediaCommandSchema, CinemaSnapshotSchema, DEFAULT_CINEMA_FX } from './index';

const snapshot = {
  revision: 2,
  media: {
    state: 'READY', mediaId: null, kind: null, positionMs: 0, durationMs: null,
    paused: false, startsAtServerMs: null, error: null,
  },
  poll: { state: 'IDLE' },
  audience: { slots: [] },
  mc: { visible: false, text: null },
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
      sparkleEnabled: false, videoSpillEnabled: false,
    });
    expect(CinemaFxSettingsSchema.safeParse(DEFAULT_CINEMA_FX).success).toBe(true);
    expect(CinemaFxCommandSchema.safeParse({ commandId: 'fx-1', expectedRevision: 2, sparkleEnabled: true }).success).toBe(true);
    for (const dimPercent of [61, -1, 35.5]) {
      expect(CinemaFxSettingsSchema.safeParse({ ...DEFAULT_CINEMA_FX, dimPercent }).success).toBe(false);
    }
    expect(CinemaFxSettingsSchema.safeParse({ ...DEFAULT_CINEMA_FX, unexpected: true }).success).toBe(false);
    expect(CinemaSnapshotSchema.parse(snapshot).fx).toEqual(DEFAULT_CINEMA_FX);
  });
});
