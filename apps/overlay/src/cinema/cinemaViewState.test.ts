import { describe, expect, it } from 'vitest';
import { resolveCinemaViewState, shouldRenderCinemaResult, shouldUseCinemaResultPreview } from './cinemaViewState';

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
});
