import { mkdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { CINEMA_LAYOUT } from '@quiz/cinema-core';
import { getE2eTempDirectory } from './assets';
import { getE2eServerUrl } from './server-config';

const serverUrl = getE2eServerUrl();
const runId = process.env.QUIZ_E2E_RUN_ID ?? String(process.pid);
const dataDirectory = resolve(getE2eTempDirectory(), `server-data-${runId}`);
const adminToken = readFileSync(join(dataDirectory, 'admin-token.txt'), 'utf8').trim();
const outputDirectory = process.env.CINEMA_C0571_OUTPUT_DIR?.trim() || 'E:/temp/c-0571';
const auth = { authorization: `Bearer ${adminToken}` };

type CinemaState = {
  appMode: 'QUIZ' | 'CINEMA';
  modeEpoch: number;
  revision: number;
  serverTimeMs: number;
  mockLikes: { active: boolean; totalEmitted: number };
  cinema: {
    audience: { slots: Array<{ slotId: string; playerId: string; safeDisplayName: string; rank: number; tier: string }> };
    likeRules: { audienceThreshold: number };
  };
};

type Leader = { rank: number; safeDisplayName: string; likeCount: number; countedLikes: number };
type QueueSample = {
  elapsedSec: number;
  threshold: number;
  occupiedSeats: number;
  eligibleWaitingInTop100: number;
  top100Truncated: boolean;
  queueWaitSeconds: { sampleSize: number; p50: number | null; p95: number | null };
};
type AudienceThreshold = 50 | 70 | 100 | 200 | 500 | 1_000;

async function readCinemaState(api: APIRequestContext) {
  const response = await api.get(`${serverUrl}/api/cinema/state`);
  expect(response.ok(), await response.text()).toBe(true);
  return await response.json() as CinemaState;
}

async function ensureCinemaMode(api: APIRequestContext) {
  const state = await readCinemaState(api);
  if (state.appMode === 'CINEMA') return;
  const changed = await api.patch(`${serverUrl}/api/cinema/mode`, { headers: auth, data: {
    commandId: `c0571-cinema-${Date.now()}`, expectedRevision: state.modeEpoch, appMode: 'CINEMA',
  } });
  expect(changed.status(), await changed.text()).toBe(200);
}

async function sample(api: APIRequestContext) {
  return readCinemaState(api);
}

function vipPlayerIds(state: CinemaState) {
  return new Set(state.cinema.audience.slots.filter((seat) => {
    const index = Number(seat.slotId.replace('cinema-seat-', '')) - 1;
    const row = CINEMA_LAYOUT.seats[index]?.row;
    return row === 4 || row === 5;
  }).map((seat) => seat.playerId));
}

async function topLeaders(api: APIRequestContext) {
  const response = await api.get(`${serverUrl}/api/cinema/likes/top?limit=100`, { headers: auth });
  expect(response.ok(), await response.text()).toBe(true);
  return (await response.json() as { leaders: Leader[]; approximate: boolean }).leaders;
}

function rawTop15Coverage(leaders: Leader[], vipIds: Set<string>, threshold: number) {
  const top15 = [...leaders].sort((a, b) => b.countedLikes - a.countedLikes || a.rank - b.rank).slice(0, 15);
  const covered = top15.filter((leader) => {
    const playerId = mockViewerPlayerId(leader.safeDisplayName);
    return playerId !== null && vipIds.has(playerId);
  }).length;
  return { covered, qualifiedCandidates: leaders.filter((leader) => leader.countedLikes >= threshold).length };
}

function mockViewerPlayerId(safeDisplayName: string) {
  const match = /^Mock Viewer (\d+)$/u.exec(safeDisplayName);
  const number = Number(match?.[1]);
  return Number.isInteger(number) && number > 0 ? `mock-viewer-${number - 1}` : null;
}

function percentile(values: number[], fraction: number) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * fraction) - 1)]!;
}

function maxEventsInFixedWindows(events: number[], windowMs: number) {
  const counts = new Map<number, number>();
  for (const event of events) {
    const bucket = Math.floor(event / windowMs);
    counts.set(bucket, (counts.get(bucket) ?? 0) + 1);
  }
  return Math.max(0, ...counts.values());
}

function predictedThresholdCrossings(viewers: number, likesPerSecond: number, durationSec: number, initialSeed: number) {
  let seed = initialSeed >>> 0;
  const random = () => {
    seed = (Math.imul(seed ^ (seed >>> 15), seed | 1) + 0x6d2b79f5) >>> 0;
    let value = seed;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 0x1_0000_0000;
  };
  const thresholds: AudienceThreshold[] = [50, 70, 100, 200, 500, 1_000];
  const crossings = new Map<AudienceThreshold, Map<string, number>>(
    thresholds.map((threshold) => [threshold, new Map<string, number>()]),
  );
  const players = new Map<string, { tokens: number; bucketAtMs: number; countedLikes: number }>();
  let emitted = 0;
  for (let tick = 1; tick <= durationSec * 4; tick += 1) {
    const elapsedMs = tick * 250;
    const targetTotal = Math.floor(elapsedMs * likesPerSecond / 1_000);
    for (let index = emitted; index < targetTotal; index += 1) {
      const playerId = `mock-viewer-${Math.floor(random() ** 3 * viewers)}`;
      const current = players.get(playerId) ?? { tokens: 60, bucketAtMs: elapsedMs, countedLikes: 0 };
      const tokens = Math.min(60, current.tokens + Math.max(0, elapsedMs - current.bucketAtMs) * 6 / 1_000);
      const counted = Math.min(1, Math.floor(tokens + 1e-9));
      const countedLikes = current.countedLikes + counted;
      for (const threshold of thresholds) {
        if (current.countedLikes < threshold && countedLikes >= threshold) crossings.get(threshold)!.set(playerId, elapsedMs);
      }
      players.set(playerId, { tokens: tokens - counted, bucketAtMs: elapsedMs, countedLikes });
    }
    emitted = targetTotal;
  }
  return crossings;
}

async function capture(page: Page, scale: number, second: number) {
  mkdirSync(outputDirectory, { recursive: true });
  await page.screenshot({ path: join(outputDirectory, `${scale}-viewers-${second}s.png`), fullPage: true });
}

test.afterEach(async ({ request }) => {
  try {
    await request.post(`${serverUrl}/api/cinema/mock/likes/stop`, { headers: auth });
    const current = await request.get(`${serverUrl}/api/sessions/current`);
    const sessionId = (await current.json() as { sessionId: string | null }).sessionId;
    if (!sessionId) return;
    const state = await request.get(`${serverUrl}/api/sessions/${sessionId}/state`, { headers: auth });
    if (!state.ok()) return;
    const snapshot = await state.json() as { public: { stateVersion: number }; sessionStatus: string };
    if (snapshot.sessionStatus !== 'OPEN') return;
    await request.post(`${serverUrl}/api/sessions/${sessionId}/commands`, { headers: auth, data: {
      commandId: `c0571-cleanup-${Date.now()}`, expectedStateVersion: snapshot.public.stateVersion,
      operatorId: 'e2e', requestedAtMs: Date.now(), command: { type: 'STOP', reason: 'Dọn phiên C-0571.' },
    } });
  } catch {
    // Server shutdown after a failed E2E should not hide the assertion that failed first.
  }
});

test('C-0571 MOCK likes fill Cinema seats at three scales and stop safely', async ({ page, request }) => {
  test.skip(process.env.QUIZ_CINEMA_ENABLED !== '1', 'C-0571 cần Cinema bật để gọi API Cinema thật.');
  test.setTimeout(720_000);
  const config = { mode: 'MOCK' as const, packId: 'demo', questionsPerRound: 10, allowDemoQuestions: true, seed: 571 };
  const created = await request.post(`${serverUrl}/api/sessions`, { headers: auth, data: {
    name: 'C-0571 Cinema mock likes', config,
  } });
  expect(created.status(), await created.text()).toBe(201);
  const { sessionId } = await created.json() as { sessionId: string };
  const connect = await request.post(`${serverUrl}/api/live/connect`, { headers: auth, data: { config } });
  expect(connect.status(), await connect.text()).toBe(200);
  await expect.poll(async () => {
    const response = await request.get(`${serverUrl}/api/sessions/${sessionId}/state`, { headers: auth });
    if (!response.ok()) return 'MISSING';
    return (await response.json() as { live: { status: string } }).live.status;
  }, { timeout: 10_000 }).toBe('CONNECTED');

  await ensureCinemaMode(request);
  await page.setViewportSize({ width: 1080, height: 1920 });
  await page.goto('/?phase=IDLE');
  await expect(page.getByTestId('cinema-audience')).toBeVisible();
  await expect(page.getByTestId('cinema-seat')).toHaveCount(50);

  const scaleResults: Array<Record<string, unknown>> = [];
  const scenarios = [
    { viewers: 500, likesPerSecond: 2_000, durationSec: 60 },
    { viewers: 5_000, likesPerSecond: 2_000, durationSec: 60 },
    { viewers: 20_000, likesPerSecond: 2_000, durationSec: 120 },
  ];

  for (const scenario of scenarios) {
    const resetState = await readCinemaState(request);
    const reset = await request.post(`${serverUrl}/api/cinema/likes/reset`, { headers: auth, data: {
      commandId: `c0571-reset-${scenario.viewers}-${Date.now()}`, expectedRevision: resetState.revision,
    } });
    expect(reset.status(), await reset.text()).toBe(200);

    const seed = 57_100 + scenario.viewers;
    const thresholdCrossings = predictedThresholdCrossings(scenario.viewers, scenario.likesPerSecond, scenario.durationSec, seed);
    const start = await request.post(`${serverUrl}/api/cinema/mock/likes`, { headers: auth, data: {
      ...scenario, seed,
    } });
    const startResult = await start.json() as { state: { startedAtMs: number | null } };
    expect(start.status(), JSON.stringify(startResult)).toBe(202);
    const startedAtServerMs = startResult.state.startedAtMs;
    if (startedAtServerMs === null) throw new Error('C-0571 mock likes response missing startedAtMs.');
    const thresholdEntries = new Map<string, {
      playerId: string;
      crossedAtMs: number;
      threshold: number;
      occupiedSeatsAtCrossing: number;
      seatAtMs: number | null;
    }>();
    const queueEnteredAtByPlayer = new Map<string, number>();
    const seatWaitsMs: number[] = [];
    const audienceChangesAtMs: number[] = [];
    const queueSamples: QueueSample[] = [];
    const lastSeats = new Map<string, { playerId: string | null; changedAtMs: number }>();
    const vipSeatChanges: number[] = [];
    let firstSeatMs: number | null = null;
    let occupiedAt30s: number | null = null;
    let occupiedAt60s: number | null = null;
    let occupiedAt120s: number | null = null;
    let rawTop15CoverageAt60s: number | null = null;
    let rawTop15CoverageAt120s: number | null = null;
    let rawTop15QualifiedCandidatesAt60s: number | null = null;
    let rawTop15QualifiedCandidatesAt120s: number | null = null;
    let vipSeatsFilledAt60s: number | null = null;
    let vipSeatsFilledAt120s: number | null = null;
    let previousSampleElapsedMs = 0;
    let previousSeatCount = 0;
    let previousThreshold: AudienceThreshold = 50;

    await capture(page, scenario.viewers, 0);
    const capturedSeconds = new Set([0]);
    const screenshotSeconds = scenario.durationSec === 120 ? [30, 60, 90, 120] : [30, 60];
    let elapsedMs = 0;
    while (elapsedMs < scenario.durationSec * 1_000) {
      await page.waitForTimeout(250);
      const current = await sample(request);
      elapsedMs = current.serverTimeMs - startedAtServerMs;
      const seats = current.cinema.audience.slots;
      const leaders = await topLeaders(request);
      const threshold = current.cinema.likeRules.audienceThreshold as AudienceThreshold;
      const seatedIds = new Set(seats.map((seat) => seat.playerId));
      const previouslySeatedIds = new Set([...lastSeats.values()].flatMap((seat) => seat.playerId ? [seat.playerId] : []));
      if (seats.length > 0 && firstSeatMs === null) firstSeatMs = elapsedMs;
      if (elapsedMs >= 30_000 && occupiedAt30s === null) occupiedAt30s = seats.length;
      const currentVipIds = vipPlayerIds(current);
      if (elapsedMs >= 60_000 && rawTop15CoverageAt60s === null) {
        occupiedAt60s = seats.length;
        vipSeatsFilledAt60s = seats.filter((seat) => currentVipIds.has(seat.playerId)).length;
        const rawCoverage = rawTop15Coverage(leaders, currentVipIds, threshold);
        rawTop15CoverageAt60s = rawCoverage.covered;
        rawTop15QualifiedCandidatesAt60s = rawCoverage.qualifiedCandidates;
        if (rawCoverage.qualifiedCandidates >= 15) expect(vipSeatsFilledAt60s).toBe(15);
      }
      if (scenario.durationSec === 120 && elapsedMs >= 120_000 && rawTop15CoverageAt120s === null) {
        occupiedAt120s = seats.length;
        vipSeatsFilledAt120s = seats.filter((seat) => currentVipIds.has(seat.playerId)).length;
        const rawCoverage = rawTop15Coverage(leaders, currentVipIds, threshold);
        rawTop15CoverageAt120s = rawCoverage.covered;
        rawTop15QualifiedCandidatesAt120s = rawCoverage.qualifiedCandidates;
        if (rawCoverage.qualifiedCandidates >= 15) expect(vipSeatsFilledAt120s).toBe(15);
      }

      const eligibleWaiting = leaders.filter((leader) => {
        const playerId = mockViewerPlayerId(leader.safeDisplayName);
        return playerId !== null && leader.countedLikes >= threshold && !seatedIds.has(playerId);
      });
      for (const leader of leaders) {
        const playerId = mockViewerPlayerId(leader.safeDisplayName);
        if (playerId === null) continue;
        if (leader.countedLikes >= threshold) {
          if (!queueEnteredAtByPlayer.has(playerId)) queueEnteredAtByPlayer.set(playerId, elapsedMs);
        } else queueEnteredAtByPlayer.delete(playerId);
      }
      if (threshold === previousThreshold) {
        const crossings = thresholdCrossings.get(threshold)!;
        for (const [playerId, crossedAtMs] of crossings) {
          if (crossedAtMs <= previousSampleElapsedMs || crossedAtMs > elapsedMs
            || previousSeatCount >= CINEMA_LAYOUT.seats.length || seats.length >= CINEMA_LAYOUT.seats.length
            || previouslySeatedIds.has(playerId) || thresholdEntries.has(playerId)) continue;
          thresholdEntries.set(playerId, {
            playerId, crossedAtMs, threshold,
            occupiedSeatsAtCrossing: Math.max(previousSeatCount, seats.length), seatAtMs: null,
          });
        }
      }
      for (const entry of thresholdEntries.values()) {
        if (entry.seatAtMs === null && seatedIds.has(entry.playerId)) {
          entry.seatAtMs = elapsedMs;
          seatWaitsMs.push(Math.max(0, elapsedMs - entry.crossedAtMs));
        }
      }

      const queueWaitsSeconds = eligibleWaiting.flatMap((leader) => {
        const playerId = mockViewerPlayerId(leader.safeDisplayName);
        const enteredAtMs = playerId === null ? undefined : queueEnteredAtByPlayer.get(playerId);
        return enteredAtMs === undefined ? [] : [(elapsedMs - enteredAtMs) / 1_000];
      });
      const checkpointSeconds = scenario.durationSec === 120 ? [30, 60, 90, 120] : [30, 60];
      for (const second of checkpointSeconds) {
        if (elapsedMs >= second * 1_000 && !queueSamples.some((item) => item.elapsedSec === second)) {
          queueSamples.push({
            elapsedSec: second,
            threshold,
            occupiedSeats: seats.length,
            eligibleWaitingInTop100: eligibleWaiting.length,
            top100Truncated: leaders.length === 100,
            queueWaitSeconds: {
              sampleSize: queueWaitsSeconds.length,
              p50: percentile(queueWaitsSeconds, 0.5),
              p95: percentile(queueWaitsSeconds, 0.95),
            },
          });
        }
      }

      const seatsBySlot = new Map(seats.map((seat) => [seat.slotId, seat]));
      for (let index = 0; index < CINEMA_LAYOUT.seats.length; index += 1) {
        const slotId = `cinema-seat-${index + 1}`;
        const playerId = seatsBySlot.get(slotId)?.playerId ?? null;
        const previous = lastSeats.get(slotId);
        if (previous && previous.playerId && playerId && previous.playerId !== playerId) {
          const seatLayout = CINEMA_LAYOUT.seats[index]!;
          if (seatLayout.row === 4 || seatLayout.row === 5) {
            const gapMs = elapsedMs - previous.changedAtMs;
            vipSeatChanges.push(gapMs);
            expect(gapMs).toBeGreaterThanOrEqual(15_000);
          } else if (!seatedIds.has(previous.playerId) && !previouslySeatedIds.has(playerId)) {
            audienceChangesAtMs.push(elapsedMs);
          }
        }
        if (!previous || previous.playerId !== playerId) lastSeats.set(slotId, { playerId, changedAtMs: elapsedMs });
      }

      for (const second of screenshotSeconds) {
        if (elapsedMs >= second * 1_000 && !capturedSeconds.has(second)) {
          await capture(page, scenario.viewers, second);
          capturedSeconds.add(second);
        }
      }
      previousSampleElapsedMs = elapsedMs;
      previousSeatCount = seats.length;
      previousThreshold = threshold;
    }

    const finalState = await readCinemaState(request);
    const waitsSeconds = seatWaitsMs.map((waitMs) => waitMs / 1_000);
    const eligibleRecords = [...thresholdEntries.values()];
    const lateOrUnseated = eligibleRecords.filter((entry) => entry.seatAtMs === null || entry.seatAtMs - entry.crossedAtMs > 10_000)
      .map((entry) => ({
        playerId: entry.playerId,
        crossedThresholdAtSec: entry.crossedAtMs / 1_000,
        threshold: entry.threshold,
        occupiedSeatsAtCrossing: entry.occupiedSeatsAtCrossing,
        seatAtSec: entry.seatAtMs === null ? null : entry.seatAtMs / 1_000,
      }));
    const maxAudienceSeatChangesPer10sBucket = maxEventsInFixedWindows(audienceChangesAtMs, 10_000);
    const longQueueObserved = queueSamples.some((item) => item.occupiedSeats === CINEMA_LAYOUT.seats.length
      && item.eligibleWaitingInTop100 >= 5);
    const result = {
      viewers: scenario.viewers,
      likesPerSecond: scenario.likesPerSecond,
      durationSec: scenario.durationSec,
      elapsedClock: 'serverTimeMs - mockLikes.startedAtMs',
      totalEmitted: finalState.mockLikes.totalEmitted,
      firstSeatSeconds: firstSeatMs === null ? null : firstSeatMs / 1_000,
      thresholdToSeatWhileAvailableSeconds: { sampleSize: waitsSeconds.length, p50: percentile(waitsSeconds, 0.5), p95: percentile(waitsSeconds, 0.95) },
      occupiedSlots30s: occupiedAt30s,
      occupiedSlots60s: occupiedAt60s,
      occupiedSlots120s: occupiedAt120s,
      vipSeatsFilledAt60s,
      vipSeatsFilledAt120s,
      rawTop15VipCoverageAt60s: rawTop15CoverageAt60s,
      activeThresholdAndQualifiedCandidatesAt60s: { threshold: queueSamples.find((item) => item.elapsedSec === 60)?.threshold, count: rawTop15QualifiedCandidatesAt60s },
      rawTop15QualifiedCandidatesAt60s,
      rawTop15VipCoverageAt120s: rawTop15CoverageAt120s,
      activeThresholdAndQualifiedCandidatesAt120s: { threshold: queueSamples.find((item) => item.elapsedSec === 120)?.threshold, count: rawTop15QualifiedCandidatesAt120s },
      rawTop15QualifiedCandidatesAt120s,
      queueSamples,
      audienceSeatChangesPer10sFixedBucket: maxAudienceSeatChangesPer10sBucket,
      audienceQueueObserved: longQueueObserved,
      audienceSeatChangeTimesSec: audienceChangesAtMs.map((atMs) => atMs / 1_000),
      minVipSeatSwapIntervalSeconds: vipSeatChanges.length ? Math.min(...vipSeatChanges) / 1_000 : null,
      eventLoopMaxMs: 'N/A (không có số đo trong health/bench endpoint hiện có)',
    };
    console.log(`C-0571 measurement ${JSON.stringify(result)}`);
    if (maxAudienceSeatChangesPer10sBucket > 5) console.log(`C-0571 audience rotation detail ${JSON.stringify(audienceChangesAtMs.map((atMs) => atMs / 1_000))}`);
    if ((result.thresholdToSeatWhileAvailableSeconds as { p95: number | null }).p95 !== null
      && (result.thresholdToSeatWhileAvailableSeconds as { p95: number }).p95 > 10) {
      console.log(`C-0571 threshold-to-seat >10s detail ${JSON.stringify(lateOrUnseated)}`);
    }
    expect(result.totalEmitted).toBe(scenario.likesPerSecond * scenario.durationSec);
    expect(firstSeatMs).not.toBeNull();
    expect((result.thresholdToSeatWhileAvailableSeconds as { sampleSize: number }).sampleSize).toBeGreaterThan(0);
    expect((result.thresholdToSeatWhileAvailableSeconds as { p95: number | null }).p95).not.toBeNull();
    expect((result.thresholdToSeatWhileAvailableSeconds as { p95: number }).p95).toBeLessThanOrEqual(10);
    expect(maxAudienceSeatChangesPer10sBucket).toBeLessThanOrEqual(5);
    if (longQueueObserved && scenario.durationSec === 120) expect(maxAudienceSeatChangesPer10sBucket).toBeGreaterThanOrEqual(3);
    expect(result.vipSeatsFilledAt60s).toBe(15);
    expect(result.rawTop15VipCoverageAt60s).not.toBeNull();
    if (scenario.durationSec === 120) {
      expect(result.vipSeatsFilledAt120s).toBe(15);
      expect(result.rawTop15VipCoverageAt120s).not.toBeNull();
    }
    expect(finalState.mockLikes.active).toBe(false);
    scaleResults.push(result);
  }

  expect(scaleResults).toHaveLength(3);

  const modeState = await readCinemaState(request);
  const midRun = await request.post(`${serverUrl}/api/cinema/mock/likes`, { headers: auth, data: {
    viewers: 500, likesPerSecond: 100, durationSec: 60, seed: 571,
  } });
  expect(midRun.status()).toBe(202);
  await page.waitForTimeout(1_000);
  const stopped = await request.post(`${serverUrl}/api/cinema/mock/likes/stop`, { headers: auth });
  expect(stopped.status()).toBe(200);
  const stoppedState = await readCinemaState(request);
  const frozenSlots = stoppedState.cinema.audience.slots;
  const frozenCount = stoppedState.mockLikes.totalEmitted;
  await page.waitForTimeout(1_000);
  const afterStop = await readCinemaState(request);
  expect(afterStop.mockLikes.totalEmitted).toBe(frozenCount);
  expect(afterStop.cinema.audience.slots).toEqual(frozenSlots);

  const restarted = await request.post(`${serverUrl}/api/cinema/mock/likes`, { headers: auth, data: {
    viewers: 500, likesPerSecond: 100, durationSec: 60, seed: 572,
  } });
  expect(restarted.status()).toBe(202);
  const quizMode = await request.patch(`${serverUrl}/api/cinema/mode`, { headers: auth, data: {
    commandId: 'c0571-switch-to-quiz', expectedRevision: modeState.modeEpoch, appMode: 'QUIZ',
  } });
  expect(quizMode.status(), await quizMode.text()).toBe(200);
  const quizState = await readCinemaState(request);
  expect(quizState.mockLikes.active).toBe(false);
  const stillOpen = await request.get(`${serverUrl}/api/sessions/${sessionId}/state`, { headers: auth });
  expect(stillOpen.status()).toBe(200);
  expect((await stillOpen.json() as { sessionStatus: string }).sessionStatus).toBe('OPEN');
  await page.waitForTimeout(1_000);
  expect((await readCinemaState(request)).mockLikes.totalEmitted).toBe(0);
});
