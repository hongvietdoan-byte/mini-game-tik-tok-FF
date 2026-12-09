import { afterEach, describe, expect, it, vi } from 'vitest';
import { CinemaStatePushPayloadSchema, DEFAULT_CINEMA_FX } from '@quiz/contracts';
import { apiClient, shouldAcceptCinemaWsRevision, type CinemaWsUpdate } from './client';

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

  it('publishes a real-shaped CINEMA_STATE rev=6 poll-tally frame with fractional scheduler time', () => {
    vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
    vi.stubGlobal('window', { setTimeout: () => 1, clearTimeout: () => undefined });
    vi.stubGlobal('WebSocket', TestWebSocket);

    const frame = {
      v: 1,
      type: 'CINEMA_STATE',
      seq: 19,
      sessionId: 'app',
      stateVersion: 6,
      serverTimeMs: 1_796_788_576_367.734,
      payload: {
        revision: 6,
        serverTimeMs: 1_796_788_576_367.734,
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
    expect(CinemaStatePushPayloadSchema.safeParse(frame.payload).success).toBe(false);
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
