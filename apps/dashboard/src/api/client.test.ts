import { afterEach, describe, expect, it, vi } from 'vitest';
import { CinemaStatePushPayloadSchema, DEFAULT_CINEMA_FX, LoadBoardSnapshotSchema } from '@quiz/contracts';
import { apiClient, shouldAcceptCinemaWsRevision, shouldAcceptLoadBoardWsSeq, shouldMarkCinemaPushSeen, type CinemaWsUpdate, type LoadBoardWsUpdate } from './client';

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
  disconnect() { this.readyState = 3; this.onclose?.({} as CloseEvent); }
  open() { this.readyState = 1; this.onopen?.(new Event('open')); }
  deliver(frame: unknown) { this.onmessage?.({ data: JSON.stringify(frame) } as MessageEvent); }
}

afterEach(() => vi.unstubAllGlobals());

describe('dashboard Cinema WebSocket revisions', () => {
  it('keeps polling until a current CINEMA_STATE frame is applied', () => {
    expect(shouldMarkCinemaPushSeen({ kind: 'state', revision: 8 }, 7)).toBe(true);
    expect(shouldMarkCinemaPushSeen({ kind: 'state', revision: 7 }, 8)).toBe(false);
    expect(shouldMarkCinemaPushSeen({ kind: 'state', revision: Number.NaN }, 7)).toBe(false);
    expect(shouldMarkCinemaPushSeen({ kind: 'admin', revision: 100 }, 7)).toBe(false);
    expect(shouldMarkCinemaPushSeen({ kind: 'status' }, 7)).toBe(false);
  });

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
            media: { state: 'PLAYING', mediaId: 'p6-video', kind: 'LOCAL', remoteId: null, isLive: false, positionMs: 1_000, durationMs: 10_000, paused: false, startsAtServerMs: 1_796_788_576_000, error: null },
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

  it('parses LOAD_BOARD frames, drops invalid/stale seq, and resets seq after reconnect', () => {
    const reconnectCallbacks: Array<() => void> = [];
    vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
    vi.stubGlobal('window', {
      setTimeout: (callback: () => void) => { reconnectCallbacks.push(callback); return 1; },
      clearTimeout: () => undefined,
    });
    vi.stubGlobal('WebSocket', TestWebSocket);

    const serverTimeMs = 1_796_788_576_367;
    const payload = LoadBoardSnapshotSchema.parse({
      viewers: null,
      commentsPerSec: 0,
      likesPerSec: 0,
      eventLoopP99Ms: null,
      commentQueueLagMs: null,
      rssMb: 128.5,
      level: 'L0',
      forcedLevel: null,
      levelTransition: null,
      history: [{
        atMs: serverTimeMs,
        viewers: null,
        commentsPerSec: 0,
        likesPerSec: 0,
        eventLoopP99Ms: null,
        commentQueueLagMs: null,
        rssMb: 128.5,
        level: 'L0',
      }],
    });
    const frame = (seq: number, framePayload: unknown = payload) => ({
      v: 1,
      type: 'LOAD_BOARD',
      seq,
      sessionId: 'app',
      stateVersion: 0,
      serverTimeMs,
      payload: framePayload,
    });
    expect(LoadBoardSnapshotSchema.safeParse(payload).success).toBe(true);
    expect(shouldAcceptLoadBoardWsSeq(-1, 1)).toBe(true);
    expect(shouldAcceptLoadBoardWsSeq(19, 18)).toBe(false);

    const updates: LoadBoardWsUpdate[] = [];
    const subscribeLoadBoard = apiClient.subscribeLoadBoard;
    if (!subscribeLoadBoard) throw new Error('Dashboard client does not expose load-board updates.');
    const unsubscribeLoadBoard = subscribeLoadBoard((update) => updates.push(update));
    const unsubscribeSocket = apiClient.subscribe('admin-token', () => undefined, () => undefined);
    try {
      const firstSocket = TestWebSocket.latest;
      if (!firstSocket) throw new Error('Initial WebSocket was not constructed.');
      firstSocket.open();
      firstSocket.deliver(frame(19));
      firstSocket.deliver(frame(18));
      firstSocket.deliver(frame(20, { ...payload, level: 'AUTO' }));
      expect(updates.map((update) => update.payload.level)).toEqual(['L0']);

      firstSocket.disconnect();
      const reconnectSocket = reconnectCallbacks.shift();
      if (!reconnectSocket) throw new Error('Reconnect timer was not scheduled.');
      reconnectSocket();
      const secondSocket = TestWebSocket.latest;
      if (!secondSocket || secondSocket === firstSocket) throw new Error('WebSocket did not reconnect.');
      secondSocket.open();
      secondSocket.deliver(frame(1));

      expect(updates.map((update) => update.payload.level)).toEqual(['L0', 'L0']);
      expect(updates[0]?.payload.history[0]?.atMs).toBe(serverTimeMs);
    } finally {
      unsubscribeSocket();
      unsubscribeLoadBoard();
    }
  });
});
