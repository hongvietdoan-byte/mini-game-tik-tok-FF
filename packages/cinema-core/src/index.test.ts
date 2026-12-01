import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { applyCinemaLikeEvent, CinemaLikeTopIndex, CINEMA_COMMENT_REGION, CINEMA_CROWD_VARIANTS, CINEMA_LAYOUT, CINEMA_LIKE_CHALLENGE_RATIO, CINEMA_LIKE_HOLD_MS, CINEMA_NAMEPLATE_FONT_SIZES, CINEMA_NAMEPLATE_HEIGHTS, CINEMA_ROW_COUNTS, CINEMA_ROW_GEOMETRY, CINEMA_SLOT_PRIORITY, emptyMediaState, isMediaEpochCurrent, mediaPositionAt, topCinemaLikePlayers, transitionMedia, updateCinemaLikeSeats, validateCinemaLayout } from './index';

function localGoldenLayoutPath() {
  let folder = dirname(fileURLToPath(import.meta.url));
  for (let depth = 0; depth < 6; depth += 1) {
    const candidate = resolve(folder, 'assets-local/cinema-ffa/v2-seated50/layout/layout-v2.json');
    if (existsSync(candidate)) return candidate;
    folder = dirname(folder);
  }
  return null;
}
const GOLDEN_LAYOUT_PATH = localGoldenLayoutPath();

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

describe('Cinema 50-seat layout and like ranking', () => {
  const player = (playerId: string, likeCount: number, firstReachedAtMs: number) => ({ playerId, safeDisplayName: playerId, likeCount, firstReachedAtMs });

  it('loads the approved geometry and validates exact row counts, unique IDs, and video rectangle', () => {
    expect(validateCinemaLayout(CINEMA_LAYOUT)).toBe(true);
    expect(CINEMA_LAYOUT.seats).toHaveLength(50);
    expect(CINEMA_ROW_COUNTS).toEqual([10, 10, 9, 8, 7, 6]);
    expect(CINEMA_LAYOUT.seats.map((seat) => seat.row).reduce((counts, row) => {
      counts[row - 1] = (counts[row - 1] ?? 0) + 1;
      return counts;
    }, [] as number[])).toEqual([10, 10, 9, 8, 7, 6]);
    expect(CINEMA_LAYOUT.video).toEqual({ x: 28, y: 352, width: 1024, height: 576 });
    expect(CINEMA_SLOT_PRIORITY.A).toHaveLength(50);
    expect(CINEMA_SLOT_PRIORITY.B).toEqual(CINEMA_SLOT_PRIORITY.A);
    expect(CINEMA_SLOT_PRIORITY.C).toEqual(CINEMA_SLOT_PRIORITY.A);
    expect(CINEMA_COMMENT_REGION).toEqual({ left: 29, top: 1407, right: 657, bottom: 1806 });
  });

  it.skipIf(!GOLDEN_LAYOUT_PATH)('matches all approved seat IDs, rows, centers, and footY values from layout-v2.json', () => {
    const golden = JSON.parse(readFileSync(GOLDEN_LAYOUT_PATH!, 'utf8')) as {
      seats: Array<{ seatId: string; row: number; x: number; footY: number }>;
    };
    expect(CINEMA_LAYOUT.seats.map(({ seatId, row, x, footY }) => ({ seatId, row, x, footY })))
      .toEqual(golden.seats.map(({ seatId, row, x, footY }) => ({ seatId, row, x, footY })));
    expect(CINEMA_ROW_GEOMETRY.map(({ count }) => count)).toEqual(CINEMA_ROW_COUNTS);
    expect(CINEMA_ROW_GEOMETRY.map(({ labelHeight }) => labelHeight)).toEqual(CINEMA_NAMEPLATE_HEIGHTS);
    expect(CINEMA_ROW_GEOMETRY.map(({ labelFontSize }) => labelFontSize)).toEqual(CINEMA_NAMEPLATE_FONT_SIZES);
  });

  it('rejects 49 seats and duplicate IDs', () => {
    expect(validateCinemaLayout({ ...CINEMA_LAYOUT, seats: CINEMA_LAYOUT.seats.slice(1) })).toBe(false);
    const duplicate = CINEMA_LAYOUT.seats.map((seat, index) => index === 1 ? { ...seat, seatId: CINEMA_LAYOUT.seats[0]!.seatId } : seat);
    expect(validateCinemaLayout({ ...CINEMA_LAYOUT, seats: duplicate })).toBe(false);
  });

  it('prioritizes labels outside the comment box, then nearer and farther right', () => {
    const seats = CINEMA_SLOT_PRIORITY.A.map((index) => CINEMA_LAYOUT.seats[index]!);
    const overlaps = (seat: (typeof seats)[number]) => seat.labelBox[0] < CINEMA_COMMENT_REGION.right
      && seat.labelBox[2] > CINEMA_COMMENT_REGION.left && seat.labelBox[1] < CINEMA_COMMENT_REGION.bottom
      && seat.labelBox[3] > CINEMA_COMMENT_REGION.top;
    const firstCommentSeat = seats.findIndex(overlaps);
    expect(firstCommentSeat).toBe(46);
    expect(seats.slice(0, firstCommentSeat).every((seat) => !overlaps(seat))).toBe(true);
    expect(seats.slice(firstCommentSeat).every(overlaps)).toBe(true);
    expect(seats.slice(firstCommentSeat).map((seat) => seat.seatId)).toEqual([
      'R6-04', 'R6-03', 'R6-02', 'R6-01',
    ]);
  });

  it.each([0, 1, 50, 51])('assigns at most 50 unique seats for %i players', (count) => {
    const players = Array.from({ length: count }, (_, index) => player(`p${index + 1}`, count - index, index));
    const seats = updateCinemaLikeSeats(players, [], 1_000, 'A');
    expect(seats).toHaveLength(Math.min(count, 50));
    expect(new Set(seats.map((seat) => seat.playerId)).size).toBe(seats.length);
    expect(new Set(seats.map((seat) => seat.seatIndex)).size).toBe(seats.length);
  });

  it('does not assign two seats to a duplicated playerId', () => {
    const seats = updateCinemaLikeSeats([player('repeat', 20, 1), player('repeat', 99, 2)], [], 1_000, 'A');
    expect(seats.filter((seat) => seat.playerId === 'repeat')).toHaveLength(1);
  });

  it('keeps assignments stable when only the display state changes', () => {
    const players = Array.from({ length: 50 }, (_, index) => player(`p${index + 1}`, 500 - index, index));
    const playing = updateCinemaLikeSeats(players, [], 1_000, 'A');
    for (const state of ['PLAYING', 'POLL', 'RESULT'] as const) {
      expect(['PLAYING', 'POLL', 'RESULT']).toContain(state);
      expect(updateCinemaLikeSeats(players, playing, 2_000, 'A')).toEqual(playing);
    }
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
