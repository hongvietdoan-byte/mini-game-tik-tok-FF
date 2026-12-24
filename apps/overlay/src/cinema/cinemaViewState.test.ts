import { describe, expect, it } from 'vitest';
import { resolveCinemaViewState, shouldPlayCinemaMedia, shouldRenderCinemaResult, shouldUseCinemaResultPreview } from './cinemaViewState';
import { cinemaPollTimerText } from './cinemaPollTimer';

describe('Cinema screen view state', () => {
  it('shows the idle screen instead of sample results after media ends without a result poll', () => {
    const endedMediaState = {
      mediaState: 'ENDED',
      phase: null,
      pollState: 'IDLE',
      pollDisplay: 'FULL',
      lighting: 'RESULT',
    };
    const viewState = resolveCinemaViewState(endedMediaState);

    expect(viewState).toBe('IDLE');
    expect(shouldRenderCinemaResult(viewState, false, null)).toBe(false);
    expect(shouldUseCinemaResultPreview(null, false)).toBe(false);
  });

  it('shows actual poll results and allows sample rows only in an explicit RESULT preview', () => {
    const liveResult = resolveCinemaViewState({
      phase: null,
      pollState: 'RESULT',
      pollDisplay: 'FULL',
      lighting: 'RESULT',
    });
    const previewResult = resolveCinemaViewState({
      phase: 'RESULT',
      pollState: 'IDLE',
      pollDisplay: 'FULL',
      lighting: 'WAITING',
    });

    expect(shouldRenderCinemaResult(liveResult, true, null)).toBe(true);
    expect(shouldRenderCinemaResult(previewResult, false, 'RESULT')).toBe(true);
    expect(shouldUseCinemaResultPreview('RESULT', false)).toBe(true);
    expect(shouldUseCinemaResultPreview('RESULT', true)).toBe(false);
  });

  it('shows a recent poll result compactly over active video, then returns to video after eight seconds', () => {
    const pollResult = {
      phase: null,
      pollState: 'RESULT',
      pollDisplay: 'FULL',
      lighting: 'RESULT',
      mediaState: 'PLAYING',
      pollQuestionId: 'poll-1',
      pollClosedAtMs: 10_000,
      nowMs: 17_999,
    };

    expect(resolveCinemaViewState(pollResult)).toBe('POLLC');
    expect(resolveCinemaViewState({ ...pollResult, nowMs: 18_000 })).toBe('PLAYING');
    expect(resolveCinemaViewState({ ...pollResult, mediaState: 'LOADING' })).toBe('POLLC');
    expect(resolveCinemaViewState({ ...pollResult, mediaState: 'PAUSED', rememberedVideoPollQuestionId: 'poll-1' })).toBe('POLLC');
  });

  it('does not promote a result shown over video to the full board after the video pauses or ends', () => {
    const rememberedResult = {
      phase: null,
      pollState: 'RESULT',
      pollDisplay: 'FULL',
      lighting: 'RESULT',
      mediaState: 'PAUSED',
      pollQuestionId: 'poll-1',
      pollClosedAtMs: 10_000,
      rememberedVideoPollQuestionId: 'poll-1',
      nowMs: 18_000,
    };

    expect(resolveCinemaViewState(rememberedResult)).toBe('IDLE');
    expect(resolveCinemaViewState({ ...rememberedResult, mediaState: 'ENDED' })).toBe('IDLE');
    expect(shouldRenderCinemaResult('IDLE', true, null)).toBe(false);
  });

  it('keeps the large result board when no video was active at close', () => {
    expect(resolveCinemaViewState({
      phase: null,
      pollState: 'RESULT',
      pollDisplay: 'COMPACT',
      lighting: 'RESULT',
      mediaState: 'PAUSED',
      pollQuestionId: 'poll-2',
      pollClosedAtMs: 10_000,
      nowMs: 10_500,
      rememberedVideoPollQuestionId: null,
    })).toBe('RESULT');
  });

  it('counts down the compact poll timer and clamps expired time at zero', () => {
    expect(cinemaPollTimerText(61_000, 0)).toBe('01:01');
    expect(cinemaPollTimerText(1, 0)).toBe('00:01');
    expect(cinemaPollTimerText(0, 0)).toBe('00:00');
    expect(cinemaPollTimerText(0, 1_000)).toBe('00:00');
  });

  it('plays local, YouTube, and Drive only while their resolved cinema view shows video', () => {
    const kinds = ['LOCAL', 'YOUTUBE', 'DRIVE'];
    const mediaStates = ['LOADING', 'PLAYING', 'PAUSED', 'ENDED'];
    for (const kind of kinds) {
      for (const mediaState of mediaStates) {
        for (const [pollState, pollDisplay] of [
          ['IDLE', 'FULL'], ['OPEN', 'FULL'], ['OPEN', 'COMPACT'], ['RESULT', 'FULL'],
        ] as const) {
          const activeMedia = mediaState === 'PLAYING' || mediaState === 'LOADING';
          const viewState = resolveCinemaViewState({
            phase: null,
            pollState,
            pollDisplay,
            lighting: mediaState === 'PLAYING' ? 'PLAYING' : 'WAITING',
            mediaState,
            pollQuestionId: pollState === 'RESULT' && activeMedia ? 'poll-1' : null,
            pollClosedAtMs: pollState === 'RESULT' ? 10_000 : null,
            nowMs: 15_000,
          });
          const expected = mediaState === 'PLAYING'
            && (pollState === 'IDLE' || pollDisplay === 'COMPACT' || pollState === 'RESULT');
          expect(shouldPlayCinemaMedia(kind, mediaState, viewState), `${kind}/${mediaState}/${pollState}/${pollDisplay}`).toBe(expected);
        }
      }
    }
    expect(shouldPlayCinemaMedia(null, 'PLAYING', 'PLAYING')).toBe(false);
  });
});
