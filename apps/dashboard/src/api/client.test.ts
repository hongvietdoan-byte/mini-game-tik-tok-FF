import { describe, expect, it } from 'vitest';
import { shouldAcceptCinemaWsRevision } from './client';

describe('dashboard Cinema WebSocket revisions', () => {
  it('accepts current/new revisions and ignores stale or invalid values', () => {
    expect(shouldAcceptCinemaWsRevision(-1, 0)).toBe(true);
    expect(shouldAcceptCinemaWsRevision(7, 8)).toBe(true);
    expect(shouldAcceptCinemaWsRevision(8, 8)).toBe(true);
    expect(shouldAcceptCinemaWsRevision(8, 7)).toBe(false);
    expect(shouldAcceptCinemaWsRevision(8, Number.NaN)).toBe(false);
  });
});
