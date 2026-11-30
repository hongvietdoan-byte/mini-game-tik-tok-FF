import { describe, expect, it } from 'vitest';
import { emptyMediaState, isMediaEpochCurrent, mediaPositionAt, transitionMedia } from './index';

function ready() {
  return transitionMedia(transitionMedia(emptyMediaState(), { type: 'LOAD', mediaId: 'm-1' }), { type: 'READY', durationMs: 10_000 });
}

describe('cinema media state machine', () => {
  it('follows EMPTY → LOADING → READY ⇄ PLAYING ⇄ PAUSED → ENDED', () => {
    expect(emptyMediaState().status).toBe('EMPTY');
    const loading = transitionMedia(emptyMediaState(), { type: 'LOAD', mediaId: 'm-1' });
    expect(loading.status).toBe('LOADING');
    const loaded = transitionMedia(loading, { type: 'READY', durationMs: 10_000 });
    expect(loaded.status).toBe('READY');
    const playing = transitionMedia(loaded, { type: 'PLAY', startsAtServerMs: 1_000 });
    expect(playing.status).toBe('PLAYING');
    expect(mediaPositionAt(playing, 2_500)).toBe(1_500);
    const paused = transitionMedia(playing, { type: 'PAUSE', positionMs: mediaPositionAt(playing, 2_500) });
    expect(paused).toMatchObject({ status: 'PAUSED', paused: true, positionMs: 1_500 });
    expect(transitionMedia(paused, { type: 'PLAY', startsAtServerMs: 2_500 }).status).toBe('PLAYING');
    expect(transitionMedia(playing, { type: 'ENDED' })).toMatchObject({ status: 'ENDED', positionMs: 10_000 });
  });

  it.each(['EMPTY', 'LOADING', 'READY', 'PLAYING', 'PAUSED', 'ENDED', 'ERROR'] as const)(
    'can enter ERROR from %s', (status) => {
      const source = status === 'EMPTY' ? emptyMediaState()
        : status === 'LOADING' ? transitionMedia(emptyMediaState(), { type: 'LOAD', mediaId: 'm-1' })
          : status === 'READY' ? ready()
            : status === 'PLAYING' ? transitionMedia(ready(), { type: 'PLAY', startsAtServerMs: 0 })
              : status === 'PAUSED' ? transitionMedia(transitionMedia(ready(), { type: 'PLAY', startsAtServerMs: 0 }), { type: 'PAUSE' })
                : status === 'ENDED' ? transitionMedia(ready(), { type: 'ENDED' })
                  : transitionMedia(emptyMediaState(), { type: 'ERROR', message: 'previous' });
      expect(transitionMedia(source, { type: 'ERROR', message: 'bad codec' })).toMatchObject({ status: 'ERROR', error: 'bad codec' });
    },
  );

  it('clamps seeks and ignores invalid transitions', () => {
    const loaded = ready();
    expect(transitionMedia(loaded, { type: 'PAUSE' })).toBe(loaded);
    expect(transitionMedia(loaded, { type: 'SEEK', positionMs: 99_000 }).positionMs).toBe(10_000);
    expect(transitionMedia(loaded, { type: 'SEEK', positionMs: -10 }).positionMs).toBe(0);
  });

  it('accepts only current epoch messages', () => {
    expect(isMediaEpochCurrent(4, 4)).toBe(true);
    expect(isMediaEpochCurrent(3, 4)).toBe(false);
    expect(isMediaEpochCurrent(Number.NaN, 4)).toBe(false);
  });
});
