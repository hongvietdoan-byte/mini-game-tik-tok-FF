import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeSamples, SAMPLE_RATE, summarizeBeatAnalysis } from './analyze-beats.mjs';

function syntheticBeatTrack(bpm, seconds = 18, seed = 0x51f15e) {
  let state = seed >>> 0;
  const random = () => {
    state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0;
    return (state / 0x1_0000_0000) * 2 - 1;
  };
  const samples = new Float32Array(Math.round(seconds * SAMPLE_RATE));
  const periodMs = 60_000 / bpm;
  let beatMs = 0;
  for (let index = 0; index < samples.length; index++) {
    const timeMs = index * 1_000 / SAMPLE_RATE;
    let value = random() * 0.018 + 0.018 * Math.sin(2 * Math.PI * 137 * index / SAMPLE_RATE);
    while (timeMs - beatMs > 32) beatMs += periodMs;
    const elapsedMs = timeMs - beatMs;
    if (elapsedMs >= 0) {
      const envelope = Math.exp(-elapsedMs / 5.5);
      value += envelope * (0.58 * Math.sin(2 * Math.PI * 1_300 * elapsedMs / 1_000)
        + 0.2 * Math.sin(2 * Math.PI * 3_100 * elapsedMs / 1_000));
    }
    samples[index] = Math.max(-1, Math.min(1, value));
  }
  return samples;
}

function matchRate(expected, actual) {
  const unmatched = new Set(actual);
  let within40Ms = 0;
  for (const beat of expected) {
    let closest = null;
    for (const candidate of unmatched) {
      if (closest === null || Math.abs(candidate - beat) < Math.abs(closest - beat)) closest = candidate;
    }
    if (closest !== null && Math.abs(closest - beat) <= 40) {
      within40Ms++;
      unmatched.delete(closest);
    }
  }
  return within40Ms / expected.length;
}

for (const bpm of [90, 110, 128, 150]) {
  test(`tracks noisy ${bpm} BPM without a half/double tempo`, () => {
    const seconds = 18;
    const periodMs = 60_000 / bpm;
    const result = analyzeSamples(syntheticBeatTrack(bpm, seconds));
    assert.ok(result.bpm !== null, `confidence=${result.confidence}`);
    assert.ok(Math.abs(result.bpm - bpm) / bpm <= 0.02, `expected ${bpm}, got ${result.bpm}`);
    assert.ok(result.bpm > bpm * 0.75 && result.bpm < bpm * 1.25, 'tempo must not be half or double');
    const expected = Array.from({ length: Math.floor((seconds * 1_000 - 40) / periodMs) + 1 }, (_, index) => index * periodMs);
    assert.ok(matchRate(expected, result.beatsMs) >= 0.95, `matched ${(matchRate(expected, result.beatsMs) * 100).toFixed(1)}%; confidence=${result.confidence}`);
    assert.ok(result.energy.every((value) => value >= 0 && value <= 1));
    assert.ok(result.sections.every((section) => ['LOW', 'MID', 'HIGH'].includes(section.level)));
    for (let index = 1; index < result.sections.length; index++) {
      assert.ok(result.sections[index].startMs - result.sections[index - 1].startMs >= 4_000);
    }
  });
}

test('silence and non-rhythmic noise return low confidence without throwing', () => {
  const silence = analyzeSamples(new Float32Array(SAMPLE_RATE * 5));
  assert.ok(silence.confidence < 0.1);
  assert.equal(silence.bpm, null);
  assert.deepEqual(silence.beatsMs, []);

  let state = 0x12345678;
  const noise = new Float32Array(SAMPLE_RATE * 8);
  for (let index = 0; index < noise.length; index++) {
    state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0;
    noise[index] = ((state / 0x1_0000_0000) * 2 - 1) * 0.3;
  }
  const noisy = analyzeSamples(noise);
  assert.ok(noisy.confidence < 0.25, `unexpected confidence=${noisy.confidence}, bpm=${noisy.bpm}`);
});

test('summary output keeps only public beat data and MID/HIGH sections', () => {
  assert.deepEqual(summarizeBeatAnalysis({
    bpm: 110, confidence: 0.8, beatsMs: [0, 545.5], energy: [0.1, 0.9],
    sections: [
      { startMs: 0, endMs: 4_000, level: 'LOW' },
      { startMs: 4_000, endMs: 8_000, level: 'MID' },
    ],
  }), {
    bpm: 110, confidence: 0.8, beatsMs: [0, 545.5],
    sections: [{ startMs: 4_000, endMs: 8_000, level: 'MID' }],
  });
});
