import { afterEach, describe, expect, it, vi } from 'vitest';
import { CinemaStatePushPayloadSchema, DEFAULT_CINEMA_FX, LoadBoardSnapshotSchema } from '@quiz/contracts';
import { apiClient, shouldAcceptCinemaWsRevision, shouldAcceptLoadBoardWsSeq, type CinemaWsUpdate, type LoadBoardWsUpdate } from './client';

class TestWebSocket {
  static latest: TestWebSocket | null = null;
  readyState = 0;
  onopen: ((event: Event) => void) | null = null;
  onmessage: ((event: MessageEvent) => void) | null = null;
  onerror: ((event: Event) => void) | null = null;
  onclose: ((event: CloseEvent) => void) | null = null;

  constructor(readonly url: string) {
    TestWebSocket.latest = this;
  }

  send() {}
  close() { this.readyState = 3; }
  open() { this.readyState = 1; this.onopen?.(new Event('open')); }
  deliver(frame: unknown) { this.onmessage?.({ data: JSON.stringify(frame) } as MessageEvent); }
}

afterEach(() => vi.unstubAllGlobals());

describe('dashboard Cinema WebSocket revisions', () => {
  it('accepts current/new revisions and ignores stale or invalid values', () => {
    expect(shouldAcceptCinemaWsRevision(-1, 0)).toBe(true);
    expect(shouldAcceptCinemaWsRevision(7, 8)).toBe(true);
    expect(shouldAcceptCinemaWsRevision(8, 8)).toBe(true);
    expect(shouldAcceptCinemaWsRevision(8, 7)).toBe(false);
    expect(shouldAcceptCinemaWsRevision(8, Number.NaN)).toBe(false);
  });

  it('publishes a real-shaped CINEMA_STATE rev=6 poll-tally frame', () => {
    vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
    vi.stubGlobal('window', { setTimeout: () => 1, clearTimeout: () => undefined });
    vi.stubGlobal('WebSocket', TestWebSocket);

    const frame = {
      v: 1,
      type: 'CINEMA_STATE',
      seq: 19,
      sessionId: 'app',
      stateVersion: 6,
      serverTimeMs: 1_796_788_576_367,
      payload: {
        revision: 6,
        serverTimeMs: 1_796_788_576_367,
        state: {
          appMode: 'CINEMA',
          modeEpoch: 2,
          modeSwitchDisabledReason: null,
          cinema: {
            revision: 6,
            media: { state: 'PLAYING', mediaId: 'p6-video', kind: 'LOCAL', positionMs: 1_000, durationMs: 10_000, paused: false, startsAtServerMs: 1_796_788_576_000, error: null },
            poll: {
              state: 'OPEN', questionId: 'p6-poll', title: 'Chọn đội', subtitle: null,
              options: [{ index: 0, label: 'Alpha' }, { index: 1, label: 'Bravo' }, { index: 2, label: 'Charlie' }],
              openedAtMs: 1_796_788_570_000, closesAtMs: 1_796_789_170_000, display: 'FULL',
              tally: {
                options: [{ index: 0, votes: 1, percent: 25 }, { index: 1, votes: 1, percent: 25 }, { index: 2, votes: 1, percent: 25 }],
                validVotes: 3, otherCount: 1, otherPercent: 25,
              },
            },
            audience: { variant: 'A', slots: [] },
            likeRules: { audienceThreshold: 100 },
            mc: { visible: false, mode: 'AUTO', text: null, pose: 'IDLE', cueId: null, autoHideAfterMs: 4_000 },
            lighting: 'WAITING',
            fx: DEFAULT_CINEMA_FX,
            audio: { seq: 0, command: null, playback: null },
          },
          seatPace: { vipMaxSwaps: 3, vipSwapWindowMs: 20_000, audienceMaxChanges: 3, audienceChangeWindowMs: 20_000 },
          mockLikes: { active: false, totalEmitted: 0, viewers: null, likesPerSecond: null, durationSec: null, startedAtMs: null, endsAtMs: null, stoppedAtMs: null, stopReason: null },
        },
      },
    };
    const updates: CinemaWsUpdate[] = [];
    expect(CinemaStatePushPayloadSchema.safeParse(frame.payload).success).toBe(true);
    const subscribeCinema = apiClient.subscribeCinema;
    if (!subscribeCinema) throw new Error('Dashboard client does not expose Cinema push updates.');
    const unsubscribeCinema = subscribeCinema((update) => updates.push(update));
    const unsubscribeSocket = apiClient.subscribe('admin-token', () => undefined, () => undefined);
    try {
      const socket = TestWebSocket.latest;
      if (!socket) throw new Error('WebSocket test double was not constructed.');

      socket.open();
      socket.deliver(frame);

      const stateUpdate = [...updates].reverse().find((update) => update.kind === 'state');
      expect(stateUpdate?.kind).toBe('state');
      if (stateUpdate?.kind !== 'state') throw new Error('CINEMA_STATE frame was not published.');
      expect(stateUpdate.payload).toMatchObject({
        revision: 6,
        serverTimeMs: 1_796_788_576_367,
        state: { cinema: { poll: { state: 'OPEN', tally: { validVotes: 3, otherCount: 1 } } } },
      });
    } finally {
      unsubscribeSocket();
      unsubscribeCinema();
    }
  });
});

describe('dashboard LOAD_BOARD WebSocket sequence', () => {
  it('accepts current/new sequences and rejects older or invalid values', () => {
    expect(shouldAcceptLoadBoardWsSeq(-1, 0)).toBe(true);
    expect(shouldAcceptLoadBoardWsSeq(12, 13)).toBe(true);
    expect(shouldAcceptLoadBoardWsSeq(13, 13)).toBe(true);
    expect(shouldAcceptLoadBoardWsSeq(13, 12)).toBe(false);
    expect(shouldAcceptLoadBoardWsSeq(-1, -1)).toBe(false);
    expect(shouldAcceptLoadBoardWsSeq(0, Number.NaN)).toBe(false);
  });

  it('publishes only schema-valid, non-stale LOAD_BOARD frames and resets seq on reconnect', () => {
    vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
    const reconnectCallbacks: Array<() => void> = [];
    vi.stubGlobal('window', {
      setTimeout: (callback: () => void) => { reconnectCallbacks.push(callback); return reconnectCallbacks.length; },
      clearTimeout: () => undefined,
    });
    vi.stubGlobal('WebSocket', TestWebSocket);

    const payload = {
      viewers: 12,
      commentsPerSec: 2.4,
      likesPerSec: 3.2,
      eventLoopP99Ms: 10.1,
      commentQueueLagMs: 100,
      rssMb: 60.3,
      level: 'L0',
      forcedLevel: null,
      history: [{
        atMs: 1_796_788_576_000,
        viewers: 12,
        commentsPerSec: 2.4,
        likesPerSec: 3.2,
        eventLoopP99Ms: 10.1,
        commentQueueLagMs: 100,
        rssMb: 60.3,
        level: 'L0',
      }],
    };
    expect(LoadBoardSnapshotSchema.safeParse(payload).success).toBe(true);

    const updates: LoadBoardWsUpdate[] = [];
    const subscribeLoadBoard = apiClient.subscribeLoadBoard;
    if (!subscribeLoadBoard) throw new Error('Dashboard client does not expose load-board push updates.');
    const unsubscribeLoadBoard = subscribeLoadBoard((update) => updates.push(update));
    updates.length = 0;
    const unsubscribeSocket = apiClient.subscribe('admin-token', () => undefined, () => undefined);
    try {
      const socket = TestWebSocket.latest;
      if (!socket) throw new Error('WebSocket test double was not constructed.');

      socket.open();
      socket.deliver({ v: 1, type: 'LOAD_BOARD', seq: 20, sessionId: 'app', stateVersion: 20, serverTimeMs: 1_796_788_576_000, payload });
      expect(updates).toHaveLength(1);
      const first = updates[0];
      if (!first) throw new Error('LOAD_BOARD frame was not published.');
      expect(first.payload).toEqual(payload);

      socket.deliver({ v: 1, type: 'LOAD_BOARD', seq: 19, payload });
      socket.deliver({ v: 1, type: 'LOAD_BOARD', seq: 21, payload: { ...payload, unexpected: true } });
      expect(updates).toHaveLength(1);

      socket.onclose?.({} as CloseEvent);
      const runReconnect = reconnectCallbacks[0];
      if (!runReconnect) throw new Error('WebSocket reconnect was not scheduled.');
      runReconnect();
      const reconnectedSocket = TestWebSocket.latest;
      if (!reconnectedSocket || reconnectedSocket === socket) throw new Error('WebSocket did not reconnect.');
      reconnectedSocket.open();
      reconnectedSocket.deliver({ v: 1, type: 'LOAD_BOARD', seq: 2, payload });
      expect(updates).toHaveLength(2);
      const afterReconnect = updates[1];
      if (!afterReconnect) throw new Error('LOAD_BOARD frame was not accepted after reconnect.');
      expect(afterReconnect.payload).toEqual(payload);
    } finally {
      unsubscribeSocket();
      unsubscribeLoadBoard();
    }
  });
});
