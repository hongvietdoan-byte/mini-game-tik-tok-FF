const WINDOW_MS = 1_500;

/** Join whole-machine samples with the newest in-window CPU sample for each bench PID. */
export function summarizeBenchCpu({ totalSamples, selfSamples, startedAtMs, endedAtMs }) {
  const totals = [...totalSamples].sort((a, b) => a.t - b.t);
  const self = [...selfSamples].sort((a, b) => a.t - b.t);
  const rows = totals.map((sample) => {
    const latestByPid = new Map();
    for (const candidate of self) {
      if (candidate.t <= sample.t - WINDOW_MS) continue;
      if (candidate.t > sample.t) break;
      const prior = latestByPid.get(candidate.pid);
      if (!prior || candidate.t > prior.t) latestByPid.set(candidate.pid, candidate);
    }
    const benchPct = [...latestByPid.values()].reduce((sum, candidate) => sum + candidate.pct, 0);
    return {
      t: sample.t,
      totalPct: sample.totalPct,
      benchPct: +benchPct.toFixed(2),
      otherPct: +Math.max(0, sample.totalPct - benchPct).toFixed(2),
    };
  });

  const elapsedSeconds = Math.max(1, (endedAtMs - startedAtMs) / 1_000);
  const expectedSamples = Math.max(1, Math.floor(elapsedSeconds));
  const serverRows = rows.filter((row) => self.some((sample) =>
    sample.role === 'main.ts' && sample.t > row.t - WINDOW_MS && sample.t <= row.t));
  const coverage = rows.length / expectedSamples;
  const serverCoverage = serverRows.length / expectedSamples;
  const other = rows.map((row) => row.otherPct);
  let noisyStreak = 0;
  let noisyStreakMaxSec = 0;
  let priorNoisyAt = null;
  for (const row of rows) {
    if (row.otherPct > 40) {
      noisyStreak = priorNoisyAt !== null && row.t - priorNoisyAt <= WINDOW_MS ? noisyStreak + 1 : 1;
      priorNoisyAt = row.t;
      noisyStreakMaxSec = Math.max(noisyStreakMaxSec, noisyStreak);
    } else {
      noisyStreak = 0;
      priorNoisyAt = null;
    }
  }

  const stats = {
    samples: rows.length,
    totalAvg: average(rows.map((row) => row.totalPct)),
    totalMax: maximum(rows.map((row) => row.totalPct)),
    benchAvg: average(rows.map((row) => row.benchPct)),
    benchMax: maximum(rows.map((row) => row.benchPct)),
    otherAvg: average(other),
    otherP95: percentile95(other),
    otherMax: maximum(other),
    noisyStreakMaxSec,
    verdict: !self.some((sample) => sample.role === 'main.ts') || serverCoverage < 0.8 || coverage < 0.8
      ? 'UNKNOWN'
      : average(other) > 25 || noisyStreakMaxSec >= 3 ? 'NOISY' : 'CLEAN',
  };
  return { rows, stats };
}

function average(values) {
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0;
}

function maximum(values) {
  return values.length ? Math.max(...values) : 0;
}

function percentile95(values) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.max(0, Math.ceil(sorted.length * 0.95) - 1)] ?? 0;
}
