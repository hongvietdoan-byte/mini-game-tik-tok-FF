import { afterEach, describe, expect, it, vi } from 'vitest';
import { execFileSync, spawnSync } from 'node:child_process';
import { monitorEventLoopDelay } from 'node:perf_hooks';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { Store } from '@quiz/persistence';
import { CinemaMediaLibrary } from './media-library';
import { CinemaBeatAnalysis, type BeatAnalyzerRunner } from './beat-analysis';

const directories: string[] = [];
const stores: Store[] = [];
afterEach(async () => {
  await Promise.all(directories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })));
  for (const store of stores.splice(0)) store.close();
});

async function fixture() {
  const directory = await mkdtemp(join(tmpdir(), 'cinema-beats-'));
  directories.push(directory);
  const store = new Store(':memory:');
  stores.push(store);
  const library = new CinemaMediaLibrary(store, directory, Date.now,
    async () => ({ durationMs: 8_000, videoCodec: 'h264', audioCodec: 'aac' }), async () => 1_000_000_000);
  const addLocal = () => library.addFromStream('sample.mp4', Readable.from([Buffer.from('test-video-bytes')]), undefined, 'FILE', undefined, 16);
  return { directory, library, addLocal };
}

function analyzerPayload(confidence = 0.84) {
  return {
    bpm: confidence >= 0.3 ? 110 : null,
    confidence,
    beatsMs: [0, 545.5, 1_091],
    sections: [
      { startMs: 0, endMs: 4_000, level: 'LOW' },
      { startMs: 4_000, endMs: 8_000, level: 'MID' },
    ],
    energy: [0.1, 0.4],
  };
}

function makeRunner(payload = analyzerPayload(), waitMs = 0): BeatAnalyzerRunner {
  return async (_inputPath, outputPath, signal) => {
    if (waitMs > 0) await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(resolve, waitMs);
      signal.addEventListener('abort', () => { clearTimeout(timer); reject(new Error('aborted')); }, { once: true });
    });
    await writeFile(outputPath, JSON.stringify(payload), 'utf8');
  };
}

async function waitForStatus(analysis: CinemaBeatAnalysis, library: CinemaMediaLibrary, mediaId: string, expected: string) {
  const until = Date.now() + 2_000;
  while (analysis.status(library.get(mediaId)!) !== expected && Date.now() < until)
    await new Promise((resolve) => setTimeout(resolve, 5));
  expect(analysis.status(library.get(mediaId)!)).toBe(expected);
}

async function writeSyntheticMusicVideo(directory: string) {
  const sampleRate = 22_050;
  const durationSec = 36;
  const sampleCount = durationSec * sampleRate;
  const wavPath = join(directory, 'music-clicks.wav');
  const videoPath = join(directory, 'music-clicks.mp4');
  const wav = Buffer.alloc(44 + sampleCount * 2);
  wav.write('RIFF', 0); wav.writeUInt32LE(wav.length - 8, 4); wav.write('WAVE', 8);
  wav.write('fmt ', 12); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22); wav.writeUInt32LE(sampleRate, 24);
  wav.writeUInt32LE(sampleRate * 2, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34);
  wav.write('data', 36); wav.writeUInt32LE(sampleCount * 2, 40);
  const clickSamples = Math.round(sampleRate * 0.035);
  for (let beatMs = 0; beatMs < durationSec * 1_000; beatMs += 60_000 / 90) {
    const start = Math.round(beatMs * sampleRate / 1_000);
    for (let offset = 0; offset < clickSamples && start + offset < sampleCount; offset++) {
      const envelope = Math.exp(-offset / (sampleRate * 0.008)) * (1 - offset / clickSamples);
      const sample = Math.round(Math.sin(2 * Math.PI * 1_200 * offset / sampleRate) * envelope * 13_000);
      wav.writeInt16LE(sample, 44 + (start + offset) * 2);
    }
  }
  await writeFile(wavPath, wav);
  execFileSync('ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-y', '-threads', '1', '-filter_threads', '1',
    '-f', 'lavfi', '-i', `testsrc2=size=320x180:rate=15:duration=${durationSec}`,
    '-f', 's16le', '-ar', String(sampleRate), '-ac', '1', '-i', wavPath,
    '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'libx264', '-preset', 'ultrafast', '-tune', 'zerolatency',
    '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '64k', '-shortest', '-movflags', '+faststart', videoPath,
  ], { stdio: 'pipe' });
  return videoPath;
}

describe('Cinema beat analysis', () => {
  it.skipIf(spawnSync('ffmpeg', ['-version'], { stdio: 'ignore' }).status !== 0)(
    'keeps server event-loop p99 within 10ms of idle while the real analyzer worker processes video', async () => {
      const { directory, library } = await fixture();
      const videoPath = await writeSyntheticMusicVideo(directory);
      const media = await library.addFromStream('music-clicks.mp4', Readable.from([await readFile(videoPath)]), undefined, 'FILE');
      const analysis = new CinemaBeatAnalysis(library, () => false);
      const delay = monitorEventLoopDelay({ resolution: 10 });
      try {
        delay.enable();
        await new Promise((resolve) => setTimeout(resolve, 1_500));
        const idleP99Ms = delay.percentile(99) / 1e6;
        delay.reset();
        analysis.request(media.id);
        await waitForStatus(analysis, library, media.id, 'READY');
        const measuredForMs = Date.now();
        while (Date.now() - measuredForMs < 1_500) await new Promise((resolve) => setTimeout(resolve, 10));
        const analysisP99Ms = delay.percentile(99) / 1e6;
        console.info(`[C-1015] server event-loop delay p99 idle=${idleP99Ms.toFixed(2)} ms, analyzing=${analysisP99Ms.toFixed(2)} ms, delta=${(analysisP99Ms - idleP99Ms).toFixed(2)} ms.`);
        expect(analysisP99Ms, 'analyzer worker must not stall the API event loop').toBeLessThanOrEqual(idleP99Ms + 10);
        expect(analysis.result(media.id)?.beatsMs.length ?? 0).toBeGreaterThanOrEqual(40);
      } finally {
        delay.disable();
        await analysis.dispose();
      }
    },
  );

  it('waits while playback is active and processes queued local videos one at a time', async () => {
    const { library, addLocal } = await fixture();
    const first = await addLocal();
    const second = await addLocal();
    let playing = true;
    let active = 0;
    let maxActive = 0;
    const runner: BeatAnalyzerRunner = async (_inputPath, outputPath) => {
      active += 1;
      maxActive = Math.max(maxActive, active);
      await new Promise((resolve) => setTimeout(resolve, 20));
      await writeFile(outputPath, JSON.stringify(analyzerPayload()), 'utf8');
      active -= 1;
    };
    const analysis = new CinemaBeatAnalysis(library, () => playing, { runner, playingRetryMs: 5 });
    analysis.request(first.id);
    analysis.request(second.id);
    await new Promise((resolve) => setTimeout(resolve, 25));
    expect(active).toBe(0);
    playing = false;
    await waitForStatus(analysis, library, first.id, 'READY');
    await waitForStatus(analysis, library, second.id, 'READY');
    expect(maxActive).toBe(1);
    expect(analysis.result(first.id)).toEqual({ bpm: 110, confidence: 0.84, beatsMs: [0, 545.5, 1_091], sections: [{ startMs: 4_000, endMs: 8_000, level: 'MID' }] });
    await analysis.dispose();
  });

  it('uses hash sidecar cache, marks remote sources unsupported, and deletes sidecars with media', async () => {
    const { directory, library, addLocal } = await fixture();
    const local = await addLocal();
    const remote = library.addRemote('YOUTUBE', 'abcdefghijk');
    const runner = vi.fn(makeRunner());
    const analysis = new CinemaBeatAnalysis(library, () => false, { runner });
    expect(analysis.request(remote.id)).toBe('UNSUPPORTED');
    analysis.request(local.id);
    await waitForStatus(analysis, library, local.id, 'READY');
    expect((await readdir(directory)).some((file) => file.startsWith(`${local.fileName}.`) && file.endsWith('.beats.json'))).toBe(true);

    const cachedRunner = vi.fn(makeRunner());
    const restarted = new CinemaBeatAnalysis(library, () => false, { runner: cachedRunner });
    restarted.request(local.id);
    await waitForStatus(restarted, library, local.id, 'READY');
    expect(cachedRunner).not.toHaveBeenCalled();
    await restarted.cancel(local.id);
    await library.delete(local.id);
    expect((await readdir(directory)).some((file) => file.endsWith('.beats.json'))).toBe(false);
    await analysis.dispose();
    await restarted.dispose();
  });

  it('marks analyzer errors as FAILED and low confidence as LOW_CONFIDENCE', async () => {
    const { library, addLocal } = await fixture();
    const failedMedia = await addLocal();
    const lowMedia = await addLocal();
    const failed = new CinemaBeatAnalysis(library, () => false, { runner: async () => { throw new Error('ffmpeg missing'); } });
    const low = new CinemaBeatAnalysis(library, () => false, { runner: makeRunner(analyzerPayload(0.2)) });
    failed.request(failedMedia.id);
    low.request(lowMedia.id);
    await waitForStatus(failed, library, failedMedia.id, 'FAILED');
    await waitForStatus(low, library, lowMedia.id, 'LOW_CONFIDENCE');
    expect(failed.result(failedMedia.id)).toBeNull();
    expect(low.result(lowMedia.id)?.confidence).toBe(0.2);
    await failed.dispose();
    await low.dispose();
  });

  it('kills a worker that exceeds its analysis timeout and marks it FAILED', async () => {
    const { library, addLocal } = await fixture();
    const media = await addLocal();
    const hangingScript = join(directories[directories.length - 1]!, 'hang.mjs');
    await writeFile(hangingScript, 'setInterval(() => {}, 1000);\n', 'utf8');
    const analysis = new CinemaBeatAnalysis(library, () => false, { analyzerScriptPath: hangingScript, timeoutMs: 30 });
    analysis.request(media.id);
    await waitForStatus(analysis, library, media.id, 'FAILED');
    await analysis.dispose();
  });
});
