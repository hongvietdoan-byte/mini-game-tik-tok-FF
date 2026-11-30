import { describe, expect, it } from 'vitest';
import { applyCinemaLikeEvent, CinemaLikeTopIndex, CINEMA_COMMENT_REGION, CINEMA_CROWD_VARIANTS, CINEMA_LIKE_CHALLENGE_RATIO, CINEMA_LIKE_HOLD_MS, CINEMA_SLOT_PRIORITY, emptyMediaState, isMediaEpochCurrent, mediaPositionAt, scoreCinemaSeatPriority, topCinemaLikePlayers, transitionMedia, updateCinemaLikeSeats } from './index';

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

describe('Cinema likes and configurable seating priority', () => {
  const player = (playerId: string, likeCount: number, firstReachedAtMs: number) => ({ playerId, safeDisplayName: playerId, likeCount, firstReachedAtMs });

  it('keeps the approved A seat map and applies the same B/C scoring weights', () => {
    expect(CINEMA_CROWD_VARIANTS.A.rows).toEqual([5, 7, 8, 10]);
    expect(CINEMA_SLOT_PRIORITY.A).toEqual([3, 4, 8, 7, 9, 6, 10, 2, 1, 0, 15, 16, 14, 17, 5, 11, 13, 18, 24, 25, 23, 26, 12, 19, 22, 27, 21, 28, 20, 29]);
    expect(CINEMA_SLOT_PRIORITY.B).toEqual(scoreCinemaSeatPriority('B'));
    expect(CINEMA_SLOT_PRIORITY.C).toEqual(scoreCinemaSeatPriority('C'));
    expect(CINEMA_COMMENT_REGION).toEqual({ left: 29, top: 1407, right: 657, bottom: 1806 });
  });

  it('retains occupied seats for 30 seconds and challenges only at 10 percent or more', () => {
    const initial = [player('a', 100, 0), player('b', 90, 1)];
    const first = updateCinemaLikeSeats(initial, [], 0, 'A');
    expect(first.slice(0, 2).map((seat) => seat.playerId)).toEqual(['a', 'b']);
    const below = [player('a', 100, 0), player('b', 109, 1)];
    expect(updateCinemaLikeSeats(below, first, CINEMA_LIKE_HOLD_MS - 1, 'A').slice(0, 2).map((seat) => seat.playerId)).toEqual(['a', 'b']);
    const atThreshold = [player('a', 100, 0), player('b', Math.ceil(100 * CINEMA_LIKE_CHALLENGE_RATIO), 1)];
    expect(updateCinemaLikeSeats(atThreshold, first, CINEMA_LIKE_HOLD_MS, 'A').slice(0, 2).map((seat) => seat.playerId)).toEqual(['b', 'a']);
  });

  it('uses first reached as the stable tie-breaker and clears state on reset', () => {
    const tied = topCinemaLikePlayers([player('later', 20, 200), player('first', 20, 100)], 2);
    expect(tied.map((item) => item.playerId)).toEqual(['first', 'later']);
    expect(applyCinemaLikeEvent(undefined, { playerId: 'p', safeDisplayName: 'Nguyễn Ánh', likeCount: 3, receivedAtMs: 10 }))
      .toMatchObject({ likeCount: 3, firstReachedAtMs: 10, safeDisplayName: 'Nguyễn Ánh' });
    expect(applyCinemaLikeEvent(player('p', 3, 10), { playerId: 'p', safeDisplayName: 'new alias ignored by caller', likeCount: 2, receivedAtMs: 20 }))
      .toMatchObject({ likeCount: 5, firstReachedAtMs: 10 });
    expect(applyCinemaLikeEvent(undefined, { playerId: '', safeDisplayName: 'x', likeCount: 1, receivedAtMs: 1 })).toBeNull();
  });

  it('keeps the incremental bounded heap equal to a full top-N ranking and clears it on reset', () => {
    const index = new CinemaLikeTopIndex(3);
    const players = new Map<string, ReturnType<typeof player>>();
    for (let value = 0; value < 200; value += 1) {
      const id = `viewer-${value}`;
      const next = player(id, (value * 17) % 41, value);
      players.set(id, next);
      index.update(next);
      if (value % 13 === 0) {
        const current = players.get('viewer-7');
        if (current) {
          const updated = player(current.playerId, current.likeCount + 100 + value, current.firstReachedAtMs);
          players.set(current.playerId, updated);
          index.update(updated);
        }
      }
      expect(index.values()).toEqual(topCinemaLikePlayers(players.values(), 3));
    }
    index.clear();
    expect(index.values()).toEqual([]);
  });
});
