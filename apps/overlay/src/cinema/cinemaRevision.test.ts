import { describe, expect, it } from 'vitest';
import { CinemaPushRevisionGate, shouldAcceptCinemaHttpPoll } from './cinemaRevision';

describe('Cinema revision recovery', () => {
  it('accepts a lower HTTP-polled revision after a higher WebSocket revision', () => {
    const gate = new CinemaPushRevisionGate();
    expect(gate.acceptPush(50)).toBe(true);

    // The poll path only depends on the effect still being active; it never
    // compares against (or mutates) the WebSocket revision cursor.
    expect(shouldAcceptCinemaHttpPoll(true, 2)).toBe(true);
    expect(shouldAcceptCinemaHttpPoll(false, 2)).toBe(false);
    expect(gate.acceptPush(2)).toBe(false);
  });

  it('resets the WebSocket revision cursor after a disconnect and reconnect', () => {
    const gate = new CinemaPushRevisionGate();
    gate.updateSocketConnection(false);
    expect(gate.acceptPush(50)).toBe(true);

    expect(gate.updateSocketConnection(true)).toBe(true);
    expect(gate.acceptPush(1)).toBe(true);
  });

  it('still ignores an older push within the same connection', () => {
    const gate = new CinemaPushRevisionGate();
    gate.updateSocketConnection(true);
    expect(gate.acceptPush(50)).toBe(true);
    expect(gate.acceptPush(1)).toBe(false);
  });
});
