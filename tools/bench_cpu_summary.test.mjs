import assert from 'node:assert/strict';
import test from 'node:test';
import { summarizeBenchCpu } from './bench_cpu_summary.mjs';

const range = (values, startAt = 1_000) => values.map((_, index) => ({ t: startAt + index * 1_000, totalPct: 100 }));
const selfRows = (values, role = 'main.ts', pid = 1, startAt = 1_000) => values.map((pct, index) => ({
  t: startAt + index * 1_000,
  pid,
  role,
  pct,
}));
const summarize = (otherValues, options = {}) => {
  const totalSamples = range(otherValues);
  const selfSamples = options.selfSamples ?? selfRows(otherValues.map((otherPct) => 100 - otherPct));
  return summarizeBenchCpu({
    totalSamples,
    selfSamples,
    startedAtMs: 1_000,
    endedAtMs: 1_000 + otherValues.length * 1_000,
  });
};

test('clean machine samples are CLEAN', () => {
  const { stats } = summarize([10, 12, 8, 11]);
  assert.equal(stats.verdict, 'CLEAN');
  assert.equal(stats.otherAvg, 10.25);
});

test('three consecutive other-CPU samples above 40 are NOISY, but two are CLEAN', () => {
  assert.equal(summarize([45, 45, 0, 0]).stats.verdict, 'CLEAN');
  assert.equal(summarize([45, 45, 45, 0, 0, 0]).stats.verdict, 'NOISY');
  assert.equal(summarize([45, 45, 45, 0, 0, 0]).stats.noisyStreakMaxSec, 3);
});

test('other-CPU average above 25 is NOISY', () => {
  assert.equal(summarize([26, 26, 26, 26]).stats.verdict, 'NOISY');
});

test('missing server CPU samples make the verdict UNKNOWN', () => {
  const { stats } = summarize([10, 10, 10, 10], {
    selfSamples: selfRows([90, 90, 90, 90], 'mock_round_check.ts', 2),
  });
  assert.equal(stats.verdict, 'UNKNOWN');
});

test('sum per PID and use only the newest sample per PID inside the 1500 ms window', () => {
  const { rows, stats } = summarizeBenchCpu({
    totalSamples: [{ t: 2_000, totalPct: 90 }],
    selfSamples: [
      { t: 700, pid: 1, role: 'main.ts', pct: 7 }, // too old for this sample
      { t: 1_000, pid: 1, role: 'main.ts', pct: 10 },
      { t: 1_500, pid: 1, role: 'main.ts', pct: 12 },
      { t: 1_900, pid: 2, role: 'mock_round_check.ts', pct: 20 },
      { t: 1_800, pid: 3, role: 'mock_round_load_producer.mjs', pct: 30 },
    ],
    startedAtMs: 1_000,
    endedAtMs: 5_000,
  });
  assert.deepEqual(rows, [{ t: 2_000, totalPct: 90, benchPct: 62, otherPct: 28 }]);
  assert.equal(stats.verdict, 'UNKNOWN'); // one whole-machine sample cannot cover 80% of the run
});
