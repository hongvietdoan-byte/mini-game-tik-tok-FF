import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { performance } from 'node:perf_hooks';
import { describe, expect, it } from 'vitest';
import { applyCinemaLikeEvent, cinemaLikeScore, CINEMA_COMMENT_REGION, CINEMA_CROWD_VARIANTS, CINEMA_LAYOUT, CINEMA_LIKE_RULES, CINEMA_NAMEPLATE_FONT_SIZES, CINEMA_NAMEPLATE_HEIGHTS, CINEMA_ROW_COUNTS, CINEMA_ROW_GEOMETRY, CINEMA_SLOT_PRIORITY, emptyCinemaLikeSeatState, emptyMediaState, isMediaEpochCurrent, mediaPositionAt, topCinemaLikePlayers, transitionMedia, updateCinemaLikeSeats, validateCinemaLayout, type CinemaLikePlayer, type CinemaLikeSeat } from './index';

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
  const player = (playerId: string, score = 10, firstReachedAtMs = 0, options: Partial<CinemaLikePlayer> = {}): CinemaLikePlayer => ({
    playerId, safeDisplayName: playerId, bucketTokens: 0, bucketAtMs: 0, heat: score * score, heatAtMs: 0,
    persist: 0, persistAtMs: 0, countedLikes: 100, firstLikeAtMs: 0, persistMinuteIndex: 0,
    persistMinuteLikes: 100, lastPersistMinuteAwarded: null, firstReachedAtMs, lastLikeAtMs: 0,
    everQualified: true, qualifiedAtMs: firstReachedAtMs, everSeated: false, lastSeatEndAtMs: null, ...options,
  });

  function seededSeats(count: number, nowMs = 0) {
    return Array.from({ length: count }, (_, index) => player(`p${String(index).padStart(3, '0')}`, 20 - index / 100, nowMs - count + index, {
      lastLikeAtMs: nowMs, heatAtMs: nowMs,
    }));
  }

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

  it('caps the token bucket at 60 and refills 60 after ten seconds', () => {
    const capped = applyCinemaLikeEvent(undefined, { playerId: 'p', safeDisplayName: 'P', likeCount: 500, receivedAtMs: 0 })!;
    expect(capped.countedLikes).toBe(60);
    const refilled = applyCinemaLikeEvent(capped, { playerId: 'p', safeDisplayName: 'P', likeCount: 60, receivedAtMs: 10_000 })!;
    expect(refilled.countedLikes).toBe(120);
  });

  it('computes the 10-minute heat/persistence examples and rate-limits tool likes', () => {
    const simulate = (rate: number, durationMs: number, startMs = 0) => {
      let current: CinemaLikePlayer | undefined;
      const stepMs = rate === 2 ? 500 : 100;
      for (let at = startMs; at < startMs + durationMs; at += stepMs) current = applyCinemaLikeEvent(current, {
        playerId: 'sim', safeDisplayName: 'sim', likeCount: Math.max(1, Math.round(rate * stepMs / 1000)), receivedAtMs: at,
      }) ?? current;
      return current!;
    };
    const fast = simulate(6, 600_000);
    const slow = simulate(2, 600_000);
    const late = simulate(6, 120_000, 480_000);
    const tool = simulate(1000, 600_000);
    expect(cinemaLikeScore(fast, 600_000)).toBeCloseTo(33, 0);
    expect(cinemaLikeScore(slow, 600_000)).toBeCloseTo(23.5, 0);
    expect(cinemaLikeScore(late, 600_000)).toBeCloseTo(23, 0);
    expect(cinemaLikeScore(tool, 600_000)).toBeCloseTo(32.9, 0);
    expect(cinemaLikeScore(fast, 600_000)).toBeGreaterThan(cinemaLikeScore(late, 600_000));
    expect(cinemaLikeScore(slow, 600_000)).toBeGreaterThan(cinemaLikeScore(late, 600_000));
  });

  it('keeps VIP fair when newcomers arrive late or the incumbent stops liking', () => {
    const race = (newRate: number, newcomerAtMs: number, incumbentRate: number, incumbentStopsAtMs: number | null, runForMs: number) => {
      let incumbent: CinemaLikePlayer | undefined;
      let newcomer: CinemaLikePlayer | undefined;
      let seats: CinemaLikeSeat[] = [];
      let state = emptyCinemaLikeSeatState();
      let keepers = Array.from({ length: 14 }, (_, index) => player(`keeper-${index}`, 1_000, index, {
        countedLikes: 1_000, heat: 1_000_000, lastLikeAtMs: 0, heatAtMs: 0,
      }));
      let firstVipAtMs: number | null = null;
      for (let nowMs = 0; nowMs <= runForMs; nowMs += 500) {
        if (incumbentStopsAtMs === null || nowMs < incumbentStopsAtMs) {
          incumbent = applyCinemaLikeEvent(incumbent, {
            playerId: 'incumbent', safeDisplayName: 'incumbent', likeCount: Math.floor(incumbentRate / 2), receivedAtMs: nowMs,
          }) ?? incumbent;
        }
        if (nowMs >= newcomerAtMs) newcomer = applyCinemaLikeEvent(newcomer, {
          playerId: 'newcomer', safeDisplayName: 'newcomer', likeCount: Math.floor(newRate / 2), receivedAtMs: nowMs,
        }) ?? newcomer;
        if (nowMs % CINEMA_LIKE_RULES.tickMs !== 0) continue;
        keepers = keepers.map((keeper) => ({ ...keeper, lastLikeAtMs: nowMs, heatAtMs: nowMs }));
        const players = [...keepers, ...(incumbent ? [incumbent] : []), ...(newcomer ? [newcomer] : [])];
        const result = updateCinemaLikeSeats(players, seats, nowMs, 'A', state);
        seats = result.seats;
        state = result.state;
        incumbent = result.players.find((item) => item.playerId === 'incumbent');
        newcomer = result.players.find((item) => item.playerId === 'newcomer');
        keepers = keepers.map((keeper) => result.players.find((item) => item.playerId === keeper.playerId) ?? keeper);
        if (seats.some((seat) => seat.playerId === 'newcomer' && [4, 5].includes(CINEMA_LAYOUT.seats[seat.seatIndex]!.row))) {
          firstVipAtMs ??= nowMs;
          break;
        }
      }
      return firstVipAtMs;
    };

    const atFiveMinutes = race(6, 300_000, 2, null, 900_000);
    expect(atFiveMinutes).not.toBeNull();
    expect(atFiveMinutes! - 300_000).toBeGreaterThanOrEqual(120_000);
    expect(atFiveMinutes! - 300_000).toBeLessThanOrEqual(210_000);

    const atTenMinutes = race(6, 600_000, 2, null, 1_200_000);
    // C-0539 chooses the longest-serving VIP after ten minutes; these incumbents
    // score far above the newcomer, so the parity challenge must not replace them.
    expect(atTenMinutes).toBeNull();

    expect(race(6, 300_000, 6, null, 3_600_000)).toBeNull();

    const stopped = race(2, 600_000, 2, 600_000, 900_000);
    expect(stopped).toBeNull();
  });

  it('uses score and first threshold time to sort equal-score candidates', () => {
    const scored = topCinemaLikePlayers([player('later', 10, 200), player('first', 10, 100)], 2, 0);
    expect(scored.map(({ player: item }) => item.playerId)).toEqual(['first', 'later']);
  });

  it('does not seat people below the audience qualification threshold', () => {
    const fiveLikes = Array.from({ length: 50 }, (_, index) => player(`p${index}`, 10 - index / 100, index, {
      countedLikes: 5, everQualified: false, qualifiedAtMs: null, lastLikeAtMs: 0,
    }));
    const result = updateCinemaLikeSeats(fiveLikes, [], 0, 'A');
    expect(result.seats).toHaveLength(0);
    expect(result.seats.every((seat) => ![4, 5].includes(CINEMA_LAYOUT.seats[seat.seatIndex]!.row))).toBe(true);
  });

  it('debounces automatic audience thresholds and keeps people already in queue', () => {
    expect(CINEMA_LIKE_RULES.audienceThresholds).toEqual([[0, 100], [300, 200], [600, 500], [1200, 1000]]);
    const players = seededSeats(350);
    const first = updateCinemaLikeSeats(players, [], 0, 'A');
    expect(first.state).toMatchObject({ audienceThreshold: 100, pendingAudienceThreshold: 200, pendingThresholdSinceMs: 0 });
    const early = updateCinemaLikeSeats(first.players, first.seats, 20_000, 'A', first.state);
    expect(early.state.audienceThreshold).toBe(100);
    const changed = updateCinemaLikeSeats(early.players, early.seats, 30_000, 'A', early.state);
    expect(changed.state.audienceThreshold).toBe(200);
    expect(changed.seats.filter((seat) => ![4, 5].includes(CINEMA_LAYOUT.seats[seat.seatIndex]!.row)).length).toBe(35);
  });

  it('keeps a never-sat viewer out during inactivity and admits them again on a new like', () => {
    const waiting = Array.from({ length: 52 }, (_, index) => player(`p${index}`, 20 - index / 100, index, { everSeated: index < 50 }));
    const initial = updateCinemaLikeSeats(waiting, [], 0, 'A');
    const target = initial.players.find((item) => item.playerId === 'p50')!;
    const quiet = initial.players.map((item) => item.playerId === 'p50' ? { ...item, lastLikeAtMs: 0 } : { ...item, lastLikeAtMs: 61_000 });
    const absent = updateCinemaLikeSeats(quiet, initial.seats, 61_000, 'A', initial.state);
    expect(absent.seats.some((seat) => seat.playerId === target.playerId)).toBe(false);
    const returned = absent.players.map((item) => item.playerId === 'p50' ? { ...item, lastLikeAtMs: 62_000 } : item);
    const rejoined = updateCinemaLikeSeats(returned, absent.seats, 62_000, 'A', absent.state);
    expect(rejoined.seats.some((seat) => seat.playerId === target.playerId)).toBe(true);
    expect(rejoined.players.find((item) => item.playerId === target.playerId)?.everSeated).toBe(true);
  });

  it('requires a qualified threshold for VIP while allowing immediate vacant VIP fill', () => {
    const below = player('below', 99, 0, { countedLikes: 99, everQualified: false, qualifiedAtMs: null });
    const qualified = player('qualified', 10, 1);
    const result = updateCinemaLikeSeats([below, qualified], [], 0, 'A');
    expect(result.seats.filter((seat) => [4, 5].includes(CINEMA_LAYOUT.seats[seat.seatIndex]!.row)).map((seat) => seat.playerId)).toEqual(['qualified']);
  });

  it('queues never-seated viewers by score, then qualification time, before viewers who already sat', () => {
    const vip = Array.from({ length: 15 }, (_, index) => player(`vip-${index}`, 200 - index, index));
    const alreadySat = player('already-sat', 20, 1, { everSeated: true, lastSeatEndAtMs: -10_000 });
    const higherScoreLater = player('higher-score-later', 10, 2, { qualifiedAtMs: 2_000 });
    const sameScoreEarlier = player('same-score-earlier', 10, 3, { qualifiedAtMs: 1_500 });
    const lowerScoreEarlier = player('lower-score-earlier', 1, 4, { qualifiedAtMs: 1_000 });
    const result = updateCinemaLikeSeats([...vip, alreadySat, higherScoreLater, sameScoreEarlier, lowerScoreEarlier], [], 0, 'A');
    const audienceIds = result.seats
      .filter((seat) => ![4, 5].includes(CINEMA_LAYOUT.seats[seat.seatIndex]!.row))
      .map((seat) => seat.playerId);
    expect(audienceIds.slice(0, 4)).toEqual(['same-score-earlier', 'higher-score-later', 'lower-score-earlier', 'already-sat']);
  });

  it('holds VIP incumbents until 60 seconds and then accepts a challenger only at both thresholds', () => {
    const original = Array.from({ length: 15 }, (_, index) => player(`p${String(index).padStart(2, '0')}`, 10, index, { lastLikeAtMs: 0 }));
    original.push(player('z-new', 10, 15, { lastLikeAtMs: 0 }));
    const first = updateCinemaLikeSeats(original, [], 0, 'A');
    const candidate = original.map((item) => item.playerId === 'z-new' ? { ...item, heat: 144 } : item);
    const at40 = candidate.map((item) => ({ ...item, heatAtMs: 40_000, lastLikeAtMs: 40_000 }));
    const early = updateCinemaLikeSeats(at40, first.seats, 40_000, 'A', first.state);
    expect(early.seats.some((seat) => seat.playerId === 'z-new' && [4, 5].includes(CINEMA_LAYOUT.seats[seat.seatIndex]!.row))).toBe(false);
    const at60 = candidate.map((item) => ({ ...item, heatAtMs: 60_000, lastLikeAtMs: 60_000 }));
    const atHold = updateCinemaLikeSeats(at60, early.seats, 60_000, 'A', early.state);
    expect(atHold.seats.some((seat) => seat.playerId === 'z-new' && [4, 5].includes(CINEMA_LAYOUT.seats[seat.seatIndex]!.row))).toBe(true);
  });

  it('applies VIP three swaps per rolling twenty seconds while filling vacancies for free', () => {
    let players = [...Array.from({ length: 15 }, (_, index) => player(`p${String(index).padStart(2, '0')}`, 10, index)), ...Array.from({ length: 4 }, (_, index) => player(`z${index}`, 10, 20 + index))];
    let result = updateCinemaLikeSeats(players, [], 0, 'A');
    let lastSeat = result.seats;
    let state = result.state;
    for (let tick = 1; tick <= 3; tick += 1) {
      const now = 60_000 + tick * 5_000;
      players = players.map((item) => item.playerId.startsWith('z') ? { ...item, heat: 400 + tick * 100, heatAtMs: now, lastLikeAtMs: now } : { ...item, heatAtMs: now, lastLikeAtMs: now });
      result = updateCinemaLikeSeats(players, lastSeat, now, 'A', state);
      lastSeat = result.seats;
      state = result.state;
    }
    expect(state.vipChangeTimesMs).toHaveLength(3);
    const fourthTime = 80_000;
    players = players.map((item) => item.playerId === 'z3' ? { ...item, heat: 10_000, heatAtMs: fourthTime, lastLikeAtMs: fourthTime } : { ...item, heatAtMs: fourthTime, lastLikeAtMs: fourthTime });
    const blocked = updateCinemaLikeSeats(players, lastSeat, fourthTime, 'A', state);
    expect(blocked.state.vipChangeTimesMs).toHaveLength(3);
    expect(blocked.seats.filter((seat) => [4, 5].includes(CINEMA_LAYOUT.seats[seat.seatIndex]!.row))).toHaveLength(15);
  });

  it('gives a VIP-bumped player first place in the audience queue and fills the freed seat in one tick', () => {
    const incumbents = Array.from({ length: 16 }, (_, index) => player(`p${String(index).padStart(2, '0')}`, 10, index));
    const first = updateCinemaLikeSeats(incumbents, [], 0, 'A');
    const challenger = incumbents.map((item) => item.playerId === 'p15' ? { ...item, heat: 144, heatAtMs: 60_000, lastLikeAtMs: 60_000 } : { ...item, heatAtMs: 60_000, lastLikeAtMs: 60_000 });
    const next = updateCinemaLikeSeats(challenger, first.seats, 60_000, 'A', first.state);
    const vipIds = new Set(next.seats.filter((seat) => [4, 5].includes(CINEMA_LAYOUT.seats[seat.seatIndex]!.row)).map((seat) => seat.playerId));
    const oldWeakest = [...first.seats].find((seat) => [4, 5].includes(CINEMA_LAYOUT.seats[seat.seatIndex]!.row) && !vipIds.has(seat.playerId));
    expect(oldWeakest).toBeDefined();
    expect(next.seats.some((seat) => seat.playerId === oldWeakest?.playerId && ![4, 5].includes(CINEMA_LAYOUT.seats[seat.seatIndex]!.row))).toBe(true);
  });

  it('limits audience changes to five per rolling ten seconds and sorts waiting candidates by score', () => {
    const players = seededSeats(80);
    const first = updateCinemaLikeSeats(players, [], 0, 'A');
    const active = first.players.map((item) => ({ ...item, lastLikeAtMs: 70_000, heatAtMs: 70_000 }));
    const rotated = updateCinemaLikeSeats(active, first.seats, 70_000, 'A', first.state);
    expect(rotated.state.audienceChangeTimesMs).toHaveLength(5);
    const next = updateCinemaLikeSeats(active.map((item) => item.playerId === 'p79' ? { ...item, heat: 10_000 } : item), rotated.seats, 75_000, 'A', rotated.state);
    expect(next.state.audienceChangeTimesMs).toHaveLength(5);
  });

  it('moves an audience viewer promoted to VIP and fills that audience vacancy immediately', () => {
    const players = Array.from({ length: 51 }, (_, index) => player(`p${String(index).padStart(2, '0')}`, index === 50 ? 8 : 10, index));
    const first = updateCinemaLikeSeats(players, [], 0, 'A');
    const promoted = players.map((item) => item.playerId === 'p50' ? { ...item, heat: 40_000, heatAtMs: 60_000, lastLikeAtMs: 60_000 } : { ...item, heatAtMs: 60_000, lastLikeAtMs: 60_000 });
    const next = updateCinemaLikeSeats(promoted, first.seats, 60_000, 'A', first.state);
    const vipIds = new Set(next.seats.filter((seat) => [4, 5].includes(CINEMA_LAYOUT.seats[seat.seatIndex]!.row)).map((seat) => seat.playerId));
    expect(vipIds.has('p50')).toBe(true);
    expect(next.seats.filter((seat) => ![4, 5].includes(CINEMA_LAYOUT.seats[seat.seatIndex]!.row))).toHaveLength(35);
  });

  it('does not admit sub-threshold users and expires waiting users after 61 seconds', () => {
    const players = seededSeats(70);
    const initial = updateCinemaLikeSeats(players, [], 0, 'A');
    const low = player('low', 20, 1, { countedLikes: 99, everQualified: false, qualifiedAtMs: null });
    const aged = initial.players.map((item) => ({ ...item, lastLikeAtMs: 0 }));
    const next = updateCinemaLikeSeats([...aged, low], initial.seats, 61_000, 'A', initial.state);
    expect(next.seats.some((seat) => seat.playerId === 'low')).toBe(false);
    expect(next.seats.some((seat) => aged.some((item) => item.playerId === seat.playerId && item.everSeated === false))).toBe(false);
  });

  it('replaces the longest-serving VIP first after ten minutes when a challenger ties its score', () => {
    const players = Array.from({ length: 16 }, (_, index) => player(`p${String(index).padStart(2, '0')}`, 10, index));
    const first = updateCinemaLikeSeats(players, [], 0, 'A');
    const now = CINEMA_LIKE_RULES.vipLongTenureMs + 5_000;
    const atTenMinutes = players.map((item) => ({ ...item, heatAtMs: now, lastLikeAtMs: now }));
    const tenureMsById = new Map([['p00', 12 * 60_000], ['p01', 15 * 60_000], ['p02', 20 * 60_000]]);
    const seats = first.seats.map((seat) => {
      const tenureMs = tenureMsById.get(seat.playerId) ?? 2 * 60_000;
      return { ...seat, vipSinceMs: now - tenureMs };
    });
    const rotation = updateCinemaLikeSeats(atTenMinutes, seats, now, 'A', first.state);
    expect(rotation.state.vipChangeTimesMs).toHaveLength(1);
    expect(rotation.seats.filter((seat) => [4, 5].includes(CINEMA_LAYOUT.seats[seat.seatIndex]!.row))).toHaveLength(15);
    const bumpedSeat = rotation.seats.find((seat) => seat.playerId === 'p02');
    expect(bumpedSeat).toBeDefined();
    expect([4, 5]).not.toContain(CINEMA_LAYOUT.seats[bumpedSeat!.seatIndex]!.row);
    expect(rotation.seats.some((seat) => seat.playerId === 'p15'
      && [4, 5].includes(CINEMA_LAYOUT.seats[seat.seatIndex]!.row))).toBe(true);
  });

  it('uses tier-independent seat priorities for A/B/C and never duplicates a player', () => {
    const result = updateCinemaLikeSeats(seededSeats(51), [], 0, 'A');
    expect(result.seats).toHaveLength(50);
    expect(new Set(result.seats.map((seat) => seat.playerId)).size).toBe(result.seats.length);
    expect(new Set(result.seats.map((seat) => seat.seatIndex)).size).toBe(result.seats.length);
    expect(updateCinemaLikeSeats(result.players, result.seats, 5_000, 'B', result.state).seats.length).toBe(50);
  });

  it('benchmarks 20,000 eligible players for 50 ticks and 50,000 ingest events', () => {
    let players = Array.from({ length: 20_000 }, (_, index) => player(`viewer-${index}`, (index % 500) / 10 + 1, index, { lastLikeAtMs: 1_000, heatAtMs: 1_000 }));
    let seats: CinemaLikeSeat[] = [];
    let state = emptyCinemaLikeSeatState();
    for (let tick = 0; tick < 5; tick += 1) {
      const warmup = updateCinemaLikeSeats(players, seats, 1_000, 'A', state);
      players = warmup.players;
      seats = warmup.seats;
      state = warmup.state;
    }
    const tickTimes: number[] = [];
    for (let tick = 0; tick < 50; tick += 1) {
      const now = 1_000;
      const start = performance.now();
      const result = updateCinemaLikeSeats(players, seats, now, 'A', state);
      tickTimes.push(performance.now() - start);
      players = result.players;
      seats = result.seats;
      state = result.state;
    }
    const sortedTickTimes = [...tickTimes].sort((a, b) => a - b);
    const p50 = sortedTickTimes[Math.floor(tickTimes.length * .5)]!;
    const p99 = sortedTickTimes[Math.ceil(tickTimes.length * .99) - 1]!;
    const ingestWarmup = new Map<string, CinemaLikePlayer>();
    for (let index = 0; index < 5_000; index += 1) {
      const id = `warmup-${index % 2_000}`;
      const updated = applyCinemaLikeEvent(ingestWarmup.get(id), { playerId: id, safeDisplayName: id, likeCount: 1, receivedAtMs: index });
      if (updated) ingestWarmup.set(id, updated);
    }
    const ingestPlayers = new Map<string, CinemaLikePlayer>();
    const ingestStart = performance.now();
    for (let index = 0; index < 50_000; index += 1) {
      const id = `ingest-${index % 20_000}`;
      const updated = applyCinemaLikeEvent(ingestPlayers.get(id), { playerId: id, safeDisplayName: id, likeCount: 1, receivedAtMs: index });
      if (updated) ingestPlayers.set(id, updated);
    }
    const ingestMs = performance.now() - ingestStart;
    console.info(`cinema-likes perf tickP50=${p50.toFixed(2)}ms tickP99=${p99.toFixed(2)}ms ingest50k=${ingestMs.toFixed(2)}ms`);
    expect(p99).toBeLessThan(5);
    expect(ingestMs).toBeLessThan(50);
  });
});
