import { spawn } from 'node:child_process';
import { constants, setPriority } from 'node:os';
import { createWriteStream } from 'node:fs';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export const SAMPLE_RATE = 22_050;
const FFT_SIZE = 512;
const HOP_SIZE = 220;
const MIN_BPM = 70;
const MAX_BPM = 180;
const activeChildren = new Set();

for (const signal of ['SIGTERM', 'SIGINT']) {
  process.on(signal, () => {
    for (const child of activeChildren) child.kill();
  });
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function median(values) {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length >> 1;
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function makeFftPlan(size) {
  const bits = Math.log2(size);
  const reverse = new Uint16Array(size);
  const window = new Float64Array(size);
  const cosine = new Float64Array(size / 2);
  const sine = new Float64Array(size / 2);
  for (let i = 0; i < size; i++) {
    let value = i;
    let reversed = 0;
    for (let bit = 0; bit < bits; bit++) {
      reversed = (reversed << 1) | (value & 1);
      value >>>= 1;
    }
    reverse[i] = reversed;
    window[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (size - 1));
  }
  for (let i = 0; i < size / 2; i++) {
    const angle = 2 * Math.PI * i / size;
    cosine[i] = Math.cos(angle);
    sine[i] = Math.sin(angle);
  }
  return { reverse, window, cosine, sine };
}

const FFT_PLAN = makeFftPlan(FFT_SIZE);

function spectralFluxFrame(ring, writeIndex, previousMagnitude, real, imaginary) {
  const { reverse, window, cosine, sine } = FFT_PLAN;
  for (let i = 0; i < FFT_SIZE; i++) {
    const sample = ring[(writeIndex + i) % FFT_SIZE] * window[i];
    real[reverse[i]] = sample;
    imaginary[reverse[i]] = 0;
  }
  for (let size = 2; size <= FFT_SIZE; size <<= 1) {
    const half = size >> 1;
    const stride = FFT_SIZE / size;
    for (let start = 0; start < FFT_SIZE; start += size) {
      for (let offset = 0; offset < half; offset++) {
        const twiddle = offset * stride;
        const odd = start + offset + half;
        const even = start + offset;
        const rotatedReal = cosine[twiddle] * real[odd] + sine[twiddle] * imaginary[odd];
        const rotatedImaginary = cosine[twiddle] * imaginary[odd] - sine[twiddle] * real[odd];
        real[odd] = real[even] - rotatedReal;
        imaginary[odd] = imaginary[even] - rotatedImaginary;
        real[even] += rotatedReal;
        imaginary[even] += rotatedImaginary;
      }
    }
  }

  let flux = 0;
  let spectralMass = 0;
  for (let bin = 1; bin <= FFT_SIZE / 2; bin++) {
    const magnitude = Math.hypot(real[bin], imaginary[bin]);
    const increase = magnitude - previousMagnitude[bin];
    if (increase > 0) flux += increase;
    spectralMass += magnitude;
    previousMagnitude[bin] = magnitude;
  }
  return spectralMass > 1e-10 ? flux / spectralMass : 0;
}

function autocorrelation(values, lag) {
  let dot = 0;
  let leftEnergy = 0;
  let rightEnergy = 0;
  for (let i = lag; i < values.length; i++) {
    const left = values[i];
    const right = values[i - lag];
    dot += left * right;
    leftEnergy += left * left;
    rightEnergy += right * right;
  }
  const denominator = Math.sqrt(leftEnergy * rightEnergy);
  return denominator > 1e-12 ? dot / denominator : 0;
}

function estimateTempo(flux, durationMs) {
  if (flux.length < 120 || durationMs < 3_000) return { bpm: null, confidence: 0, periodFrames: null, novelty: [] };
  const baseline = median(flux);
  const deviations = flux.map((value) => Math.abs(value - baseline));
  const deviationScale = Math.max(1e-10, median(deviations) * 1.4826);
  const novelty = flux.map((value) => clamp((value - baseline) / deviationScale, 0, 16));
  const frameMs = HOP_SIZE * 1_000 / SAMPLE_RATE;
  const minLag = Math.max(2, Math.ceil(60_000 / (MAX_BPM * frameMs)));
  const maxLag = Math.floor(60_000 / (MIN_BPM * frameMs));
  const correlations = new Map();
  let bestLag = minLag;
  let bestCorrelation = 0;
  for (let lag = minLag; lag <= maxLag; lag++) {
    const correlation = autocorrelation(novelty, lag);
    correlations.set(lag, correlation);
    if (correlation > bestCorrelation) {
      bestCorrelation = correlation;
      bestLag = lag;
    }
  }
  const before = correlations.get(bestLag - 1) ?? bestCorrelation;
  const after = correlations.get(bestLag + 1) ?? bestCorrelation;
  const curvature = before - 2 * bestCorrelation + after;
  const subFrame = Math.abs(curvature) > 1e-9 ? clamp(0.5 * (before - after) / curvature, -0.5, 0.5) : 0;
  const periodFrames = clamp(bestLag + subFrame, 60_000 / (MAX_BPM * frameMs), 60_000 / (MIN_BPM * frameMs));
  const bpm = clamp(60_000 / (periodFrames * frameMs), MIN_BPM, MAX_BPM);
  const expectedBeats = durationMs / 1_000 * bpm / 60;
  let peakCount = 0;
  for (let i = 1; i < novelty.length - 1; i++) {
    if (novelty[i] >= 3 && novelty[i] >= novelty[i - 1] && novelty[i] > novelty[i + 1]) peakCount++;
  }
  const coverage = clamp(peakCount / Math.max(1, expectedBeats * 0.55), 0, 1);
  const confidence = clamp((bestCorrelation - 0.1) / 0.68, 0, 1) * coverage;
  return {
    bpm: confidence >= 0.12 ? Number(bpm.toFixed(2)) : null,
    confidence: Number(confidence.toFixed(3)),
    periodFrames,
    novelty,
  };
}

function phaseScore(novelty, periodFrames, phase, radius) {
  let score = 0;
  let count = 0;
  for (let center = phase; center < novelty.length; center += periodFrames) {
    const expected = Math.round(center);
    let strongest = 0;
    for (let offset = -radius; offset <= radius; offset++) {
      const at = expected + offset;
      if (at >= 0 && at < novelty.length) strongest = Math.max(strongest, novelty[at]);
    }
    score += strongest;
    count++;
  }
  return count ? score / count : 0;
}

function trackBeats(novelty, periodFrames, confidence, durationMs, sampleRate) {
  if (periodFrames === null || confidence < 0.12 || novelty.length === 0) return [];
  const phaseRadius = Math.max(2, Math.min(6, Math.round(periodFrames * 0.08)));
  let phase = 0;
  let bestPhaseScore = -1;
  for (let candidate = 0; candidate < Math.ceil(periodFrames); candidate++) {
    const score = phaseScore(novelty, periodFrames, candidate, phaseRadius);
    if (score > bestPhaseScore) {
      bestPhaseScore = score;
      phase = candidate;
    }
  }

  const centers = [];
  for (let center = phase; center < novelty.length; center += periodFrames) centers.push(center);
  if (centers.length === 0) return [];
  let previous = [];
  let backPointers = [];
  for (let beatIndex = 0; beatIndex < centers.length; beatIndex++) {
    const center = centers[beatIndex];
    const expected = Math.round(center);
    const positions = [];
    for (let offset = -phaseRadius; offset <= phaseRadius; offset++) {
      const position = expected + offset;
      if (position >= 0 && position < novelty.length) positions.push(position);
    }
    const scores = new Float64Array(positions.length);
    const parents = new Int32Array(positions.length).fill(-1);
    for (let index = 0; index < positions.length; index++) {
      const position = positions[index];
      const offsetPenalty = 0.18 * ((position - center) / phaseRadius) ** 2;
      const localScore = novelty[position] - offsetPenalty;
      if (beatIndex === 0) {
        scores[index] = localScore;
        continue;
      }
      let best = -Infinity;
      let parent = -1;
      for (let prevIndex = 0; prevIndex < previous.length; prevIndex++) {
        const delta = position - previous[prevIndex].position;
        if (delta < periodFrames * 0.72 || delta > periodFrames * 1.28) continue;
        const intervalPenalty = 0.7 * ((delta - periodFrames) / Math.max(3, phaseRadius * 2)) ** 2;
        const value = previous[prevIndex].score + localScore - intervalPenalty;
        if (value > best) {
          best = value;
          parent = prevIndex;
        }
      }
      if (parent === -1) {
        scores[index] = localScore;
      } else {
        scores[index] = best;
        parents[index] = parent;
      }
    }
    previous = positions.map((position, index) => ({ position, score: scores[index] }));
    backPointers.push({ positions, parents });
  }

  let finalIndex = 0;
  for (let index = 1; index < previous.length; index++) {
    if (previous[index].score > previous[finalIndex].score) finalIndex = index;
  }
  const tracked = new Array(centers.length);
  for (let beatIndex = centers.length - 1; beatIndex >= 0; beatIndex--) {
    const state = backPointers[beatIndex];
    tracked[beatIndex] = state.positions[finalIndex];
    finalIndex = state.parents[finalIndex] >= 0 ? state.parents[finalIndex] : 0;
  }
  return tracked
    .map((frame) => Number(((frame * HOP_SIZE + FFT_SIZE / 2) * 1_000 / sampleRate).toFixed(1)))
    .filter((timeMs) => timeMs >= 0 && timeMs <= durationMs);
}

function normalizeEnergy(rawEnergy) {
  if (rawEnergy.length === 0) return [];
  const sorted = [...rawEnergy].sort((a, b) => a - b);
  const lowPercentile = sorted[Math.floor((sorted.length - 1) * 0.05)];
  const highPercentile = sorted[Math.floor((sorted.length - 1) * 0.95)];
  const range = highPercentile - lowPercentile;
  const unsmoothed = rawEnergy.map((value) => range > 1e-9 ? clamp((value - lowPercentile) / range, 0, 1) : 0);
  return unsmoothed.map((_, index) => {
    let total = 0;
    let count = 0;
    for (let offset = -2; offset <= 2; offset++) {
      const at = index + offset;
      if (at >= 0 && at < unsmoothed.length) {
        total += unsmoothed[at];
        count++;
      }
    }
    return Number((total / count).toFixed(3));
  });
}

function makeSections(energy, durationMs) {
  if (energy.length === 0) return [];
  const framesPerSection = 40;
  const sections = [];
  for (let start = 0; start < energy.length; start += framesPerSection) {
    const end = Math.min(energy.length, start + framesPerSection);
    const average = energy.slice(start, end).reduce((sum, value) => sum + value, 0) / (end - start);
    const level = average >= 0.67 ? 'HIGH' : average >= 0.34 ? 'MID' : 'LOW';
    const section = { startMs: start * 100, endMs: Math.min(durationMs, end * 100), level };
    const previous = sections.at(-1);
    if (previous?.level === level) previous.endMs = section.endMs;
    else sections.push(section);
  }
  if (sections.length > 1) {
    const last = sections.at(-1);
    if (last.endMs - last.startMs < 4_000) {
      const previous = sections.at(-2);
      previous.endMs = last.endMs;
      sections.pop();
    }
  }
  if (sections.length === 1) sections[0].endMs = durationMs;
  return sections;
}

export function createBeatAnalyzer(sampleRate = SAMPLE_RATE) {
  if (!Number.isFinite(sampleRate) || sampleRate < 8_000) throw new RangeError('sampleRate must be at least 8000 Hz');
  const energyHop = Math.round(sampleRate / 10);
  const ring = new Float64Array(FFT_SIZE);
  const previousMagnitude = new Float64Array(FFT_SIZE / 2 + 1);
  const real = new Float64Array(FFT_SIZE);
  const imaginary = new Float64Array(FFT_SIZE);
  const flux = [];
  const rawEnergy = [];
  let writeIndex = 0;
  let sampleCount = 0;
  let energyCount = 0;
  let energySquares = 0;
  let finished = false;

  function pushSample(value) {
    if (finished) throw new Error('Cannot add samples after finish()');
    const sample = Number.isFinite(value) ? clamp(value, -1, 1) : 0;
    ring[writeIndex] = sample;
    writeIndex = (writeIndex + 1) % FFT_SIZE;
    sampleCount++;
    energySquares += sample * sample;
    energyCount++;
    if (energyCount === energyHop) {
      rawEnergy.push(Math.sqrt(energySquares / energyCount));
      energySquares = 0;
      energyCount = 0;
    }
    if (sampleCount >= FFT_SIZE && (sampleCount - FFT_SIZE) % HOP_SIZE === 0) {
      flux.push(spectralFluxFrame(ring, writeIndex, previousMagnitude, real, imaginary));
    }
  }

  function finish() {
    if (finished) throw new Error('finish() may only be called once');
    finished = true;
    if (energyCount > 0) rawEnergy.push(Math.sqrt(energySquares / energyCount));
    const durationMs = sampleCount * 1_000 / sampleRate;
    const energy = normalizeEnergy(rawEnergy);
    const tempo = estimateTempo(flux, durationMs);
    return {
      bpm: tempo.bpm,
      confidence: tempo.confidence,
      beatsMs: trackBeats(tempo.novelty, tempo.periodFrames, tempo.confidence, durationMs, sampleRate),
      energy,
      sections: makeSections(energy, durationMs),
    };
  }
  return { pushSample, finish };
}

export function analyzeSamples(samples, sampleRate = SAMPLE_RATE) {
  const analyzer = createBeatAnalyzer(sampleRate);
  for (const sample of samples) analyzer.pushSample(sample);
  return analyzer.finish();
}

export function summarizeBeatAnalysis(analysis) {
  return {
    bpm: analysis.bpm,
    confidence: analysis.confidence,
    beatsMs: analysis.beatsMs,
    sections: analysis.sections.filter((section) => section.level === 'MID' || section.level === 'HIGH'),
  };
}

async function spawnBelowNormal(command, args, options = {}) {
  const child = spawn(command, args, { windowsHide: true, ...options });
  activeChildren.add(child);
  child.once('close', () => activeChildren.delete(child));
  child.once('error', () => activeChildren.delete(child));
  await new Promise((resolveReady, rejectReady) => {
    child.once('spawn', resolveReady);
    child.once('error', rejectReady);
  });
  try {
    setPriority(child.pid, constants.priority.PRIORITY_BELOW_NORMAL);
  } catch (error) {
    child.kill();
    throw new Error(`Could not lower ffmpeg priority: ${error.message}`);
  }
  return child;
}

async function decodeToAnalyzer(inputPath, ffmpegPath) {
  const args = [
    '-nostdin', '-hide_banner', '-loglevel', 'error', '-threads', '1', '-filter_threads', '1',
    '-i', inputPath, '-vn', '-sn', '-dn', '-ac', '1', '-ar', String(SAMPLE_RATE),
    '-f', 'f32le', '-acodec', 'pcm_f32le', 'pipe:1',
  ];
  const child = await spawnBelowNormal(ffmpegPath, args, { stdio: ['ignore', 'pipe', 'pipe'] });
  const closed = new Promise((resolveClosed) => child.once('close', (code, signal) => resolveClosed({ code, signal })));
  const stderr = [];
  let stderrBytes = 0;
  child.stderr.on('data', (chunk) => {
    if (stderrBytes >= 16_384) return;
    const limited = chunk.subarray(0, 16_384 - stderrBytes);
    stderr.push(limited);
    stderrBytes += limited.length;
  });
  const analyzer = createBeatAnalyzer();
  let remainder = Buffer.alloc(0);
  try {
    for await (const chunk of child.stdout) {
      const bytes = remainder.length ? Buffer.concat([remainder, chunk]) : chunk;
      const usableLength = bytes.length - (bytes.length % 4);
      for (let offset = 0; offset < usableLength; offset += 4) analyzer.pushSample(bytes.readFloatLE(offset));
      remainder = usableLength < bytes.length ? Buffer.from(bytes.subarray(usableLength)) : Buffer.alloc(0);
    }
  } catch (error) {
    child.kill();
    await closed;
    throw error;
  }
  const exit = await closed;
  if (exit.code !== 0) {
    const detail = Buffer.concat(stderr).toString('utf8').trim();
    throw new Error(`ffmpeg decode failed (${exit.code ?? exit.signal ?? 'unknown'})${detail ? `: ${detail}` : ''}`);
  }
  if (remainder.length !== 0) throw new Error('ffmpeg returned an incomplete f32le sample');
  return analyzer.finish();
}

async function writeClickTrack(beatsMs, durationMs, path) {
  await mkdir(dirname(path), { recursive: true });
  const sampleCount = Math.ceil(durationMs * SAMPLE_RATE / 1_000);
  const output = createWriteStream(path, { flags: 'wx' });
  const chunkSamples = 16_384;
  const clickLength = Math.round(SAMPLE_RATE * 0.035);
  let nextBeat = 0;
  for (let blockStart = 0; blockStart < sampleCount; blockStart += chunkSamples) {
    const count = Math.min(chunkSamples, sampleCount - blockStart);
    const block = Buffer.alloc(count * 2);
    while (nextBeat < beatsMs.length) {
      const clickStart = Math.round(beatsMs[nextBeat] * SAMPLE_RATE / 1_000);
      const clickEnd = clickStart + clickLength;
      const blockEnd = blockStart + count;
      if (clickStart >= blockEnd) break;
      if (clickEnd > blockStart) {
        const first = Math.max(blockStart, clickStart);
        const end = Math.min(blockEnd, clickEnd);
        for (let absolute = first; absolute < end; absolute++) {
          const at = absolute - blockStart;
          const elapsed = absolute - clickStart;
          const envelope = Math.exp(-elapsed / (SAMPLE_RATE * 0.008)) * (1 - elapsed / clickLength);
          const sample = Math.round(Math.sin(2 * Math.PI * 1_200 * elapsed / SAMPLE_RATE) * envelope * 6_000);
          block.writeInt16LE(clamp(sample, -32_767, 32_767), at * 2);
        }
      }
      if (clickEnd <= blockEnd) nextBeat++;
      else break;
    }
    if (!output.write(block)) await new Promise((resolveDrain) => output.once('drain', resolveDrain));
  }
  await new Promise((resolveEnd, rejectEnd) => {
    output.once('error', rejectEnd);
    output.end(resolveEnd);
  });
}

async function mixClicks(inputPath, clickPath, outputPath, ffmpegPath) {
  const args = [
    '-nostdin', '-hide_banner', '-loglevel', 'error', '-threads', '1', '-filter_threads', '1',
    '-i', inputPath, '-f', 's16le', '-ar', String(SAMPLE_RATE), '-ac', '1', '-i', clickPath,
    '-filter_complex', "[0:a:0][1:a:0]amix=inputs=2:duration=first:dropout_transition=0:weights='1 0.8':normalize=0[a]",
    '-map', '[a]', '-vn', '-c:a', 'aac', '-b:a', '192k', '-y', outputPath,
  ];
  const child = await spawnBelowNormal(ffmpegPath, args, { stdio: ['ignore', 'ignore', 'pipe'] });
  const stderr = [];
  child.stderr.on('data', (chunk) => stderr.push(chunk));
  const [code, signal] = await new Promise((resolveClose) => child.once('close', (...result) => resolveClose(result)));
  if (code !== 0) throw new Error(`ffmpeg click mix failed (${code ?? signal ?? 'unknown'}): ${Buffer.concat(stderr).toString('utf8').trim()}`);
}

function parseArguments(argv) {
  const values = {};
  for (let index = 0; index < argv.length; index++) {
    const arg = argv[index];
    if (arg === '--help' || arg === '-h') return { help: true };
    if (arg === '--summary') { values.summary = true; continue; }
    if (!['--input', '--output', '--click-output', '--ffmpeg'].includes(arg)) throw new Error(`Unknown option: ${arg}`);
    const value = argv[index + 1];
    if (!value || value.startsWith('--')) throw new Error(`Missing value for ${arg}`);
    const key = arg.slice(2).replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
    values[key] = value;
    index++;
  }
  if (!values.input) throw new Error('Usage: node tools/analyze-beats.mjs --input <audio-or-video> [--output <json>] [--click-output <m4a>] [--ffmpeg <path>]');
  return values;
}

function helpText() {
  return 'Usage: node tools/analyze-beats.mjs --input <audio-or-video> [--output <json>] [--summary] [--click-output <m4a>] [--ffmpeg <path>]';
}

async function main(argv) {
  const options = parseArguments(argv);
  if (options.help) {
    process.stdout.write(`${helpText()}\n`);
    return;
  }
  const inputPath = resolve(options.input);
  const ffmpegPath = options.ffmpeg ?? 'ffmpeg';
  let peakRssBytes = process.memoryUsage().rss;
  const memoryTimer = setInterval(() => { peakRssBytes = Math.max(peakRssBytes, process.memoryUsage().rss); }, 100);
  const startedAt = performance.now();
  try {
    const analysis = await decodeToAnalyzer(inputPath, ffmpegPath);
    const output = options.summary ? summarizeBeatAnalysis(analysis) : analysis;
    peakRssBytes = Math.max(peakRssBytes, process.memoryUsage().rss);
    const elapsedMs = performance.now() - startedAt;
    if (options.output) {
      const outputPath = resolve(options.output);
      await mkdir(dirname(outputPath), { recursive: true });
      await writeFile(outputPath, `${JSON.stringify(output, null, 2)}\n`, 'utf8');
    } else {
      process.stdout.write(`${JSON.stringify(output, null, 2)}\n`);
    }
    if (options.clickOutput) {
      const clickOutputPath = resolve(options.clickOutput);
      const clickPath = resolve(dirname(clickOutputPath), `.analyze-beats-click-${process.pid}.s16le`);
      try {
        await writeClickTrack(analysis.beatsMs, analysis.energy.length * 100, clickPath);
        await mixClicks(inputPath, clickPath, clickOutputPath, ffmpegPath);
      } finally {
        await rm(clickPath, { force: true });
      }
    }
    process.stderr.write(`analysisMs=${elapsedMs.toFixed(1)} peakRssMiB=${(peakRssBytes / (1024 * 1024)).toFixed(1)} bpm=${analysis.bpm ?? 'n/a'} confidence=${analysis.confidence.toFixed(3)} beats=${analysis.beatsMs.length}\n`);
  } finally {
    clearInterval(memoryTimer);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main(process.argv.slice(2)).catch((error) => {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    process.exitCode = 1;
  });
}
