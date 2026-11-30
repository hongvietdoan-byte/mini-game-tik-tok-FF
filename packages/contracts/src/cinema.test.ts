import { describe, expect, it } from 'vitest';
import { ChangeAppModeSchema, CinemaMediaCommandSchema, CinemaSnapshotSchema } from './index';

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
});
