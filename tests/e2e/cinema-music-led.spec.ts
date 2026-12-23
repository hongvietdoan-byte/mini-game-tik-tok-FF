import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, rmSync, rmdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { expect, test, type APIRequestContext, type Browser, type Page } from '@playwright/test';
import { CINEMA_LAYOUT } from '@quiz/cinema-core';
import { getE2eTempDirectory } from './assets';
import { getE2eServerUrl } from './server-config';

const serverUrl = getE2eServerUrl();
const runId = process.env.QUIZ_E2E_RUN_ID ?? String(process.pid);
const serverDataDirectory = resolve(getE2eTempDirectory(), `server-data-${runId}`);
const adminToken = readFileSync(join(serverDataDirectory, 'admin-token.txt'), 'utf8').trim();
const auth = { authorization: `Bearer ${adminToken}` };
const sourceVideo = join(getE2eTempDirectory(), `c-1015-music-${process.pid}.mp4`);
const clickWav = join(getE2eTempDirectory(), `c-1015-click-${process.pid}.wav`);
const evidenceDirectory = 'E:/temp/c-1015';
const recordingDirectory = join(evidenceDirectory, `run-c-1030-${process.pid}-${Date.now()}`);
const realtimeEvidenceClip = join(evidenceDirectory, 'c-1015-realtime-20s.mp4');
const c1015FixedFrameEvidenceClip = join(evidenceDirectory, 'c-1015-fixed-frame-20s.mp4');
const c1049FixedFrameEvidenceClip = join(evidenceDirectory, 'c-1049-tung-khung-20s.mp4');
const hasFfmpeg = spawnSync('ffmpeg', ['-version'], { stdio: 'ignore' }).status === 0;
type BeatResult = { bpm: number | null; confidence: number; beatsMs: number[]; sections: Array<{ startMs: number; endMs: number; level: string }> };
type PulseSample = {
  elapsedMs: number; videoMs: number; opacity: number; beat: number; animationTimeMs: number;
  animationPlayState: string; animationPending: boolean; visibilityState: DocumentVisibilityState;
  active?: boolean; source?: string; speed?: string; readyState?: number; paused?: boolean; seeking?: boolean;
};
type LedPattern = 'AUTO' | 'STEADY' | 'BLINK' | 'ALT' | 'WAVE' | 'TWINKLE';
const syntheticCharacterSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="273" height="640" viewBox="0 0 273 640">
  <circle cx="136" cy="112" r="70" fill="#f3c6aa"/><path d="M45 600V370q0-110 91-110t92 110v230Z" fill="#12b8ff"/>
  <path d="M70 96q12-92 66-92t67 92l-22 40-45-22-45 22Z" fill="#34221e"/>
  <circle cx="111" cy="110" r="6" fill="#34221e"/><circle cx="161" cy="110" r="6" fill="#34221e"/>
</svg>`;

function median(values: readonly number[]) {
  const sorted = [...values].sort((left, right) => left - right);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[middle - 1]! + sorted[middle]!) / 2 : sorted[middle]!;
}

function percentile(values: readonly number[], percentileValue: number) {
  const sorted = [...values].sort((left, right) => left - right);
  return sorted[Math.max(0, Math.ceil(sorted.length * percentileValue) - 1)] ?? 0;
}

async function samplePulseOpacity(page: Page, durationMs = 10_000) {
  return page.evaluate(async (sampleDurationMs) => {
    const layer = document.querySelector<HTMLElement>('[data-testid="cinema-hype-lit-sticks"]');
    const video = document.querySelector<HTMLVideoElement>('[data-testid="cinema-screen-video"]');
    const stage = document.querySelector<HTMLElement>('[data-testid="cinema-stage"]');
    if (!layer || !video) throw new Error('C-1030 pulse wrapper or local video is missing.');
    const startedAt = performance.now();
    const samples: PulseSample[] = [];
    const frameTimesMs: number[] = [];
    let rafActive = true;
    let rafId = 0;
    const captureFrame = (frameMs: number) => {
      frameTimesMs.push(frameMs);
      if (rafActive) rafId = requestAnimationFrame(captureFrame);
    };
    rafId = requestAnimationFrame(captureFrame);
    while (performance.now() - startedAt < sampleDurationMs) {
      const sampleNow = performance.now();
      const animation = layer.getAnimations().find((candidate) => candidate.playState === 'running') ?? layer.getAnimations()[0];
      const opacity = Number.parseFloat(getComputedStyle(layer).opacity);
      samples.push({
        elapsedMs: sampleNow - startedAt,
        videoMs: video.currentTime * 1_000,
        opacity,
        beat: Number(layer.dataset.musicPulseIndex ?? '-1'),
        animationTimeMs: Number(animation?.currentTime ?? -1),
        animationPlayState: animation?.playState ?? 'none',
        animationPending: animation?.pending ?? false,
        visibilityState: document.visibilityState,
        active: stage?.dataset.musicActive === 'true',
        source: stage?.dataset.cinemaSnapshotSource ?? 'MISSING',
        speed: stage?.dataset.hypeLedSpeed ?? 'MISSING',
        readyState: video.readyState,
        paused: video.paused,
        seeking: video.seeking,
      });
      await new Promise((resolve) => setTimeout(resolve, 2));
    }
    rafActive = false;
    cancelAnimationFrame(rafId);
    return { samples, frameTimesMs };
  }, durationMs);
}

function summarizeC1049Trace(trace: Awaited<ReturnType<typeof samplePulseOpacity>>, beats: BeatResult, debugLogs: string[]) {
  const gapsMs = trace.frameTimesMs.slice(1).map((frameMs, index) => frameMs - trace.frameTimesMs[index]!);
  const firstVideoMs = trace.samples[0]?.videoMs ?? 0;
  const lastVideoMs = trace.samples[trace.samples.length - 1]?.videoMs ?? firstVideoMs;
  const updates = debugLogs.flatMap((line) => {
    const match = line.match(/\[CinemaMusic\] update source=(GET|WS).* beat=(\d+) videoMs=([0-9.]+)/);
    if (!match) return [];
    const beat = Number(match[2]);
    const videoMs = Number(match[3]);
    const expectedMs = beats.beatsMs[beat];
    return expectedMs === undefined || videoMs < firstVideoMs - 100 || videoMs > lastVideoMs + 100 ? []
      : [{ source: match[1]!, beat, videoMs, expectedMs, errorMs: Math.abs(videoMs - expectedMs) }];
  });
  const transitions = trace.samples.filter((sample, index) => sample.beat >= 0
    && (index === 0 || sample.beat !== trace.samples[index - 1]?.beat));
  const completeBeatIndices = beats.beatsMs.map((beatMs, index) => ({ beatMs, index }))
    .filter(({ beatMs }) => beatMs >= firstVideoMs + 80 && beatMs + 80 <= lastVideoMs)
    .map(({ index }) => index);
  const transitionCounts = new Map<number, number>();
  for (const sample of transitions) transitionCounts.set(sample.beat, (transitionCounts.get(sample.beat) ?? 0) + 1);
  const flatBeats = completeBeatIndices.filter((index) => transitionCounts.get(index) !== 1);
  const outliers = [...updates].sort((left, right) => right.errorMs - left.errorMs).slice(0, 5);
  const rewinds = trace.samples.slice(1).filter((sample, index) => sample.videoMs + 40 < trace.samples[index]!.videoMs).length;
  return {
    callbacks: trace.frameTimesMs.length,
    maxGapMs: Math.max(0, ...gapsMs),
    p95GapMs: percentile(gapsMs, 0.95),
    sampleCount: trace.samples.length,
    activePercent: trace.samples.length ? trace.samples.filter((sample) => sample.active).length / trace.samples.length * 100 : 0,
    transitions: transitions.length,
    completeBeatCounts: completeBeatIndices.map((index) => `${index}:${transitionCounts.get(index) ?? 0}`),
    flatBeats,
    errorMaxMs: Math.max(0, ...updates.map((update) => update.errorMs)),
    errorP95Ms: percentile(updates.map((update) => update.errorMs), 0.95),
    outliers,
    seekingSamples: trace.samples.filter((sample) => sample.seeking).length,
    rewinds,
    activeChanges: debugLogs.filter((line) => line.includes('[CinemaMusic] musicActive=')).slice(0, 12),
    updates,
  };
}

function measureCinemaCropLuma(videoPath: string) {
  const result = spawnSync('ffmpeg', [
    '-hide_banner', '-i', videoPath,
    '-vf', 'crop=12:40:482:1412,signalstats,metadata=print:key=lavfi.signalstats.YAVG',
    '-an', '-f', 'null', '-',
  ], { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 });
  if (result.error || result.status !== 0)
    throw new Error(`C-1034 ffmpeg luma measurement failed: ${result.error?.message ?? result.stderr}`);
  return [...result.stderr.matchAll(/lavfi\.signalstats\.YAVG=([0-9.]+)/g)].map((match) => Number(match[1]));
}

function longestNearFlatFrameRun(values: readonly number[]) {
  let longest = values.length ? 1 : 0;
  let run = longest;
  for (let index = 1; index < values.length; index += 1) {
    run = Math.abs(values[index]! - values[index - 1]!) < 2 ? run + 1 : 1;
    longest = Math.max(longest, run);
  }
  return longest;
}

function lumaPeakFrames(values: readonly number[], smoothingWindowFrames = 3) {
  // At 25 fps one beat is about 16.7 frames. The fixed-frame fallback asks for
  // a five-frame mean to suppress one-frame capture spikes; real-time clips
  // keep the original three-frame window. Neither path changes the interval gate.
  // Use a right-hand prominence window just under half a beat and the centre of
  // the high-luma crest so a plateau does not move the reported beat to its edge.
  const rightWindowFrames = 8;
  const smoothingRadius = Math.floor(smoothingWindowFrames / 2);
  const smoothed = values.map((_, index) => {
    const window = values.slice(Math.max(0, index - smoothingRadius),
      Math.min(values.length, index + smoothingRadius + 1));
    return window.reduce((sum, value) => sum + value, 0) / window.length;
  });
  const candidates: Array<{ frame: number; level: number }> = [];
  for (let index = 5; index < smoothed.length - rightWindowFrames; index += 1) {
    const level = smoothed[index]!;
    const leftFloor = Math.min(...smoothed.slice(index - 5, index));
    const rightFloor = Math.min(...smoothed.slice(index + 1, index + rightWindowFrames + 1));
    if (level >= smoothed[index - 1]! && level >= smoothed[index + 1]!
      && (level > smoothed[index - 1]! || level > smoothed[index + 1]!)) {
      const prominenceFloor = Math.max(leftFloor, rightFloor);
      const prominence = level - prominenceFloor;
      if (prominence < 10) continue;
      const crestFloor = prominenceFloor + prominence * 0.9;
      let crestStart = index;
      let crestEnd = index;
      while (crestStart > index - 5 && smoothed[crestStart - 1]! >= crestFloor) crestStart -= 1;
      while (crestEnd < index + 5 && smoothed[crestEnd + 1]! >= crestFloor) crestEnd += 1;
      // A half-frame plateau centre is quantized toward its earlier frame.
      // Keeping this tie-break consistent avoids moving one crest by a full
      // frame relative to its neighbors while leaving the ±80ms gate intact.
      candidates.push({ frame: Math.floor((crestStart + crestEnd) / 2), level });
    }
  }
  const selected: number[] = [];
  for (const candidate of [...candidates].sort((left, right) => right.level - left.level)) {
    if (selected.every((existing) => Math.abs(existing - candidate.frame) >= 10)) selected.push(candidate.frame);
  }
  return selected.sort((left, right) => left - right);
}

async function captureCinemaFramesAtFixedVideoTimes(page: Page, outputDirectory: string, startVideoTimeSec: number,
  durationSec = 20, fps = 30) {
  mkdirSync(outputDirectory, { recursive: true });
  const frameCount = durationSec * fps;
  await page.evaluate(() => {
    const video = document.querySelector<HTMLVideoElement>('[data-testid="cinema-screen-video"]');
    if (!video) throw new Error('C-1049 frame capture requires a local Cinema video.');
    video.playbackRate = 1;
    if (!video.paused) video.pause();
  });
  for (let index = 0; index < frameCount; index += 1) {
    const targetTimeSec = startVideoTimeSec + index / fps;
    await page.evaluate(async (target) => {
      const video = document.querySelector<HTMLVideoElement>('[data-testid="cinema-screen-video"]');
      if (!video) throw new Error('C-1049 frame capture lost the local Cinema video.');
      video.autoplay = false;
      video.removeAttribute('autoplay');
      if (!video.paused) video.pause();
      // Keep the production timeline active while the test holds the actual
      // media element paused between individually selected source frames.
      Object.defineProperty(video, 'paused', { configurable: true, get: () => false });
      if (Math.abs(video.currentTime - target) > 0.001) {
        await new Promise<void>((resolve, reject) => {
          const cleanup = () => {
            window.clearTimeout(timeout);
            video.removeEventListener('seeked', onSeeked);
            video.removeEventListener('error', onError);
          };
          const onSeeked = () => { cleanup(); resolve(); };
          const onError = () => { cleanup(); reject(new Error(`C-1049 video decode failed at ${target.toFixed(3)}s.`)); };
          const timeout = window.setTimeout(() => {
            cleanup();
            reject(new Error(`C-1049 seek timed out at ${target.toFixed(3)}s.`));
          }, 2_000);
          video.addEventListener('seeked', onSeeked, { once: true });
          video.addEventListener('error', onError, { once: true });
          video.currentTime = target;
        });
      }
      video.pause();
      if (video.seeking || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA
        || Math.abs(video.currentTime - target) > 1 / 60) {
        throw new Error(`C-1049 seek did not settle at target=${target.toFixed(3)}s, video=${video.currentTime.toFixed(3)}s, readyState=${video.readyState}, paused=${video.paused}, seeking=${video.seeking}.`);
      }
    }, targetTimeSec);
    await page.clock.runFor(1_000 / fps);
    const framePath = join(outputDirectory, `frame-${String(index).padStart(5, '0')}.jpg`);
    await page.screenshot({ path: framePath, type: 'jpeg', quality: 88, animations: 'allow' });
  }
  return { frameCount, fps, outputDirectory };
}

async function replaceLocalVideoElement(page: Page) {
  return page.evaluate(async () => {
    const previous = document.querySelector<HTMLVideoElement>('[data-testid="cinema-screen-video"]');
    if (!previous) throw new Error('C-1034 original local video element is missing.');
    const replacement = previous.cloneNode(false) as HTMLVideoElement;
    previous.pause();
    replacement.autoplay = true;
    replacement.muted = true;
    replacement.setAttribute('muted', '');
    replacement.playsInline = true;
    replacement.preload = 'auto';
    previous.replaceWith(replacement);
    if (replacement.readyState < 1) {
      await new Promise<void>((resolve, reject) => {
        const timeout = window.setTimeout(() => reject(new Error('C-1034 replacement video metadata timed out.')), 5_000);
        replacement.addEventListener('loadedmetadata', () => { window.clearTimeout(timeout); resolve(); }, { once: true });
        replacement.addEventListener('error', () => { window.clearTimeout(timeout); reject(new Error('C-1034 replacement video failed to load.')); }, { once: true });
      });
    }
    const previousTime = previous.currentTime;
    const targetTime = Number.isFinite(replacement.duration)
      ? Math.min(previousTime + 2, Math.max(0, replacement.duration - 0.25)) : previousTime + 2;
    try { replacement.currentTime = targetTime; } catch { /* The first playing frame still rephases to the analysed timeline. */ }
    await replacement.play();
    return { oldConnected: previous.isConnected, newConnected: replacement.isConnected, readyState: replacement.readyState,
      paused: replacement.paused, previousTime, targetTime, currentTime: replacement.currentTime };
  });
}

function pulseEntries(samples: readonly PulseSample[]) {
  const entries: PulseSample[] = [];
  let abovePeak = false;
  for (const sample of samples) {
    const isAbovePeak = sample.opacity >= 0.95;
    if (isAbovePeak && !abovePeak) entries.push(sample);
    abovePeak = isAbovePeak;
  }
  return entries;
}

function writeSyntheticClickTrack(path: string, durationSec: number, bpm: number) {
  const sampleRate = 22_050;
  const sampleCount = durationSec * sampleRate;
  const wav = Buffer.alloc(44 + sampleCount * 2);
  wav.write('RIFF', 0); wav.writeUInt32LE(wav.length - 8, 4); wav.write('WAVE', 8);
  wav.write('fmt ', 12); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22); wav.writeUInt32LE(sampleRate, 24);
  wav.writeUInt32LE(sampleRate * 2, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34);
  wav.write('data', 36); wav.writeUInt32LE(sampleCount * 2, 40);
  const clickSamples = Math.round(sampleRate * 0.035);
  const periodMs = 60_000 / bpm;
  for (let beatMs = 0; beatMs < durationSec * 1_000; beatMs += periodMs) {
    const start = Math.round(beatMs * sampleRate / 1_000);
    for (let offset = 0; offset < clickSamples && start + offset < sampleCount; offset++) {
      const envelope = Math.exp(-offset / (sampleRate * 0.008)) * (1 - offset / clickSamples);
      const sample = Math.round(Math.sin(2 * Math.PI * 1_200 * offset / sampleRate) * envelope * 13_000);
      wav.writeInt16LE(sample, 44 + (start + offset) * 2);
    }
  }
  writeFileSync(path, wav);
}

async function readCinemaState(request: APIRequestContext) {
  const response = await request.get(`${serverUrl}/api/cinema/state`);
  expect(response.ok(), await response.text()).toBe(true);
  return await response.json() as {
    appMode: string; modeEpoch: number; revision: number; serverTimeMs: number;
    cinema: {
      media: { state: string; mediaId: string | null };
      audience?: { slots: Array<{ playerId: string | null }> };
      hype?: { enabled?: boolean; partyUntilMs?: number | null; actions?: Array<{ playerId: string }> };
    };
  };
}

async function ensureCinema(request: APIRequestContext) {
  let state = await readCinemaState(request);
  if (state.appMode !== 'CINEMA') {
    const response = await request.patch(`${serverUrl}/api/cinema/mode`, { headers: auth, data: {
      commandId: `c1015-mode-${Date.now()}`, expectedRevision: state.modeEpoch, appMode: 'CINEMA',
    } });
    expect(response.status(), await response.text()).toBe(200);
    state = await readCinemaState(request);
  }
  return state;
}

async function mediaCommand(request: APIRequestContext, type: 'SELECT' | 'PLAY' | 'PAUSE' | 'SEEK', mediaId?: string, positionMs?: number, startsAtServerMs?: number) {
  const state = await readCinemaState(request);
  const response = await request.post(`${serverUrl}/api/cinema/commands`, { headers: auth, data: {
    commandId: `c1015-${type.toLowerCase()}-${Date.now()}-${Math.random()}`,
    expectedRevision: state.revision,
    type,
    ...(type === 'SELECT' ? { mediaId } : {}),
    ...(type === 'SEEK' ? { positionMs } : {}),
    ...(type === 'PLAY' ? { startsAtServerMs: startsAtServerMs ?? Date.now() + 1_000 } : {}),
    ...(type === 'PAUSE' && positionMs !== undefined ? { positionMs } : {}),
  } });
  expect(response.status(), await response.text()).toBe(200);
}

async function setLedSpeed(request: APIRequestContext, speed: 'NORMAL' | 'MUSIC') {
  const state = await readCinemaState(request);
  const response = await request.post(`${serverUrl}/api/cinema/hype/led`, { headers: auth, data: {
    commandId: `c1015-led-${speed.toLowerCase()}-${Date.now()}-${Math.random()}`,
    expectedRevision: state.revision,
    speed,
  } });
  expect(response.status(), await response.text()).toBe(200);
}

async function setLedPattern(request: APIRequestContext, pattern: LedPattern) {
  const state = await readCinemaState(request);
  const response = await request.post(`${serverUrl}/api/cinema/hype/led`, { headers: auth, data: {
    commandId: `c1015-pattern-${pattern.toLowerCase()}-${Date.now()}-${Math.random()}`,
    expectedRevision: state.revision,
    pattern,
  } });
  expect(response.status(), await response.text()).toBe(200);
}

async function setHypeEnabled(request: APIRequestContext, enabled: boolean) {
  const state = await readCinemaState(request);
  const response = await request.post(`${serverUrl}/api/cinema/hype`, { headers: auth, data: {
    commandId: `c1015-hype-${enabled ? 'on' : 'off'}-${Date.now()}-${Math.random()}`,
    expectedRevision: state.revision,
    enabled,
  } });
  expect(response.status(), await response.text()).toBe(200);
}

async function startHypeParty(request: APIRequestContext) {
  const state = await readCinemaState(request);
  if (typeof state.cinema.hype?.partyUntilMs === 'number' && state.cinema.hype.partyUntilMs > state.serverTimeMs) return;
  const response = await request.post(`${serverUrl}/api/cinema/hype/party`, { headers: auth, data: {
    commandId: `c1015-party-${Date.now()}-${Math.random()}`,
    expectedRevision: state.revision,
  } });
  expect(response.status(), await response.text()).toBe(200);
}

async function startMockCinemaSession(request: APIRequestContext) {
  const config = { mode: 'MOCK' as const, packId: 'demo', questionsPerRound: 10, allowDemoQuestions: true, seed: 1_032 };
  const created = await request.post(`${serverUrl}/api/sessions`, { headers: auth, data: {
    name: 'C-1032 live Hype continuity', config,
  } });
  expect(created.status(), await created.text()).toBe(201);
  const { sessionId } = await created.json() as { sessionId: string };
  const connected = await request.post(`${serverUrl}/api/live/connect`, { headers: auth, data: { config } });
  expect(connected.status(), await connected.text()).toBe(200);
  await expect.poll(async () => {
    const response = await request.get(`${serverUrl}/api/sessions/${sessionId}/state`, { headers: auth });
    if (!response.ok()) return 'MISSING';
    return (await response.json() as { live: { status: string } }).live.status;
  }, { timeout: 10_000 }).toBe('CONNECTED');
  return sessionId;
}

async function postMockHypeComment(request: APIRequestContext, sessionId: string, playerId: string, eventId: string) {
  const response = await request.post(`${serverUrl}/api/sessions/${sessionId}/comments`, { headers: auth, data: {
    userId: playerId, displayName: playerId, text: 'QUAY', eventId,
  } });
  expect(response.ok(), await response.text()).toBe(true);
}

async function stopMockCinemaSession(request: APIRequestContext, sessionId: string) {
  await request.post(`${serverUrl}/api/cinema/mock/likes/stop`, { headers: auth }).catch(() => undefined);
  const response = await request.get(`${serverUrl}/api/sessions/${sessionId}/state`, { headers: auth }).catch(() => null);
  if (!response?.ok()) return;
  const snapshot = await response.json() as { public?: { stateVersion?: number }; sessionStatus?: string };
  if (snapshot.sessionStatus !== 'OPEN' || typeof snapshot.public?.stateVersion !== 'number') return;
  await request.post(`${serverUrl}/api/sessions/${sessionId}/commands`, { headers: auth, data: {
    commandId: `c1032-cleanup-${Date.now()}`, expectedStateVersion: snapshot.public.stateVersion,
    operatorId: 'e2e', requestedAtMs: Date.now(), command: { type: 'STOP', reason: 'Dọn phiên C-1032.' },
  } }).catch(() => undefined);
}

async function waitForAnalyzedBeats(request: APIRequestContext, mediaId: string) {
  const deadline = Date.now() + 60_000;
  let lastStatus = 'ANALYZING';
  while (Date.now() < deadline) {
    const response = await request.get(`${serverUrl}/api/cinema/media/${encodeURIComponent(mediaId)}/beats`);
    lastStatus = response.headers()['x-cinema-beat-status'] ?? 'MISSING';
    if (response.status() === 200) return { status: lastStatus, beats: await response.json() as {
      bpm: number | null; confidence: number; beatsMs: number[]; sections: Array<{ startMs: number; endMs: number; level: string }>;
    } };
    if (response.status() !== 202) throw new Error(`C-1015 beat API ${response.status()}: ${await response.text()}`);
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error(`C-1015 beat analysis timed out with ${lastStatus}.`);
}

async function createGamePage(
  browser: Browser,
  speed: 'NORMAL' | 'MUSIC',
  onRecordingStart?: (wallTimeMs: number) => void,
  beatOverride?: BeatResult,
  options: {
    liveSnapshots?: boolean;
    onDebugLog?: (line: string) => void;
    onCinemaSnapshot?: (source: 'GET' | 'WS', state: Record<string, any>) => void;
    recordVideo?: boolean;
    fixedFrameClock?: boolean;
  } = {},
) {
  let speedNow = speed;
  let patternNow: 'AUTO' | 'STEADY' = 'AUTO';
  let hypeEnabled = true;
  const slots = CINEMA_LAYOUT.seats.slice(0, 50).map((seat, index) => ({
    slotId: seat.seatId,
    spriteId: seat.referenceSprite,
    safeDisplayName: `Khán giả ${index + 1}`,
    playerId: `c1015-music-${index + 1}`,
    tier: 'audience' as const,
  }));
  const liveHypePartyUntilMs = Date.now() + 600_000;
  const context = await browser.newContext({
    viewport: { width: 1_080, height: 1_920 },
    ...(options.recordVideo === false ? {} : { recordVideo: { dir: recordingDirectory, size: { width: 1_080, height: 1_920 } } }),
  });
  onRecordingStart?.(Date.now());
  const page = await context.newPage();
  if (options.fixedFrameClock) await page.clock.install({ time: Date.now() });
  if (options.onDebugLog) {
    await page.exposeFunction('__onCinemaMusicDebugLog', (line: string) => options.onDebugLog?.(line));
    await page.addInitScript(() => {
      const debugWindow = window as unknown as {
        __cinemaMusicDebugLog?: (line: string) => void;
        __onCinemaMusicDebugLog?: (line: string) => void | Promise<void>;
      };
      debugWindow.__cinemaMusicDebugLog = (line) => { void debugWindow.__onCinemaMusicDebugLog?.(line); };
    });
  }
  let musicBeatReady = false;
  let freezeState = false;
  const fulfillSyntheticCharacter = (route: import('@playwright/test').Route) => route.fulfill({
    status: 200, contentType: 'image/svg+xml', body: syntheticCharacterSvg,
  });
  await page.route('**/assets/chibi-clean-back/**', fulfillSyntheticCharacter);
  await page.route('**/assets/cinema-ffa/front-row/**', fulfillSyntheticCharacter);
  await page.routeWebSocket('**/ws', (socket) => {
    const server = socket.connectToServer();
    server.onMessage((message) => {
      if (typeof message !== 'string') {
        socket.send(message);
        return;
      }
      try {
        const envelope = JSON.parse(message) as { type?: string; payload?: { serverTimeMs?: number; state?: { cinema?: Record<string, any> } } };
        const cinema = envelope.type === 'CINEMA_STATE' ? envelope.payload?.state?.cinema : undefined;
        if (cinema && typeof envelope.payload?.serverTimeMs === 'number') {
          if (freezeState) return;
          cinema.audience = { variant: 'A', slots };
          if (options.liveSnapshots) {
            cinema.hype = { ...cinema.hype, enabled: true, partyUntilMs: liveHypePartyUntilMs };
          } else {
            cinema.hype = { enabled: hypeEnabled, energy: 65, partyUntilMs: envelope.payload.serverTimeMs + 100_000, restUntilMs: envelope.payload.serverTimeMs + 130_000, actions: [] };
            cinema.hypeLed = { colorMode: 'AUTO', colorA: '#ff2f9a', colorB: '#12b8ff', pattern: patternNow, speed: speedNow, brightnessPercent: 100, tap: null };
          }
          options.onCinemaSnapshot?.('WS', cinema);
          socket.send(JSON.stringify(envelope));
          return;
        }
      } catch {
        // Forward unrelated or non-JSON frames unchanged.
      }
      socket.send(message);
    });
  });
  await page.route('**/api/cinema/state*', async (route) => {
    try {
      if (freezeState) {
        await route.fulfill({ status: 503, contentType: 'application/json', body: '{"ok":false}' });
        return;
      }
      const response = await route.fetch();
      const body = await response.json() as { serverTimeMs: number; cinema: Record<string, any> };
      body.cinema.audience = { variant: 'A', slots };
      if (options.liveSnapshots) {
        body.cinema.hype = { ...body.cinema.hype, enabled: true, partyUntilMs: liveHypePartyUntilMs };
      } else {
        body.cinema.hype = { enabled: hypeEnabled, energy: 65, partyUntilMs: body.serverTimeMs + 100_000, restUntilMs: body.serverTimeMs + 130_000, actions: [] };
        body.cinema.hypeLed = { colorMode: 'AUTO', colorA: '#ff2f9a', colorB: '#12b8ff', pattern: patternNow, speed: speedNow, brightnessPercent: 100, tap: null };
      }
      options.onCinemaSnapshot?.('GET', body.cinema);
      await route.fulfill({ response, body: JSON.stringify(body) });
    } catch {
      await route.abort().catch(() => undefined);
    }
  });
  await page.route('**/api/cinema/media/*/beats', async (route) => {
    const response = await route.fetch();
    if (response.ok() && response.headers()['x-cinema-beat-status'] === 'READY') musicBeatReady = true;
    await route.fulfill({ response, ...(beatOverride ? { body: JSON.stringify(beatOverride) } : {}) });
  });
  try {
    await page.goto('/?role=program');
    await expect(page.getByTestId('cinema-stage')).toBeVisible();
    await expect(page.getByTestId('cinema-audience-slot')).toHaveCount(50, { timeout: 20_000 });
    if (!options.liveSnapshots)
      await expect(page.getByTestId('cinema-hype-light-stick')).toHaveCount(50, { timeout: 20_000 });
    await expect(page.locator('[data-testid="cinema-audience-slot"][data-entry-complete="true"]')).toHaveCount(50, { timeout: 30_000 });
    await expect(page.getByTestId('cinema-screen-video')).toBeVisible();
    return { context, page, musicBeatReady: () => musicBeatReady, setSpeed: (next: 'NORMAL' | 'MUSIC') => {
      speedNow = next;
      if (next === 'MUSIC') musicBeatReady = false;
      freezeState = false;
    }, setPattern: (next: 'AUTO' | 'STEADY') => { patternNow = next; freezeState = false; },
    setHypeEnabled: (next: boolean) => { hypeEnabled = next; freezeState = false; },
    freezeStateUpdates: () => { freezeState = true; } };
  } catch (error) {
    await context.close().catch(() => undefined);
    throw error;
  }
}

test.beforeAll(() => {
  mkdirSync(getE2eTempDirectory(), { recursive: true });
  mkdirSync(evidenceDirectory, { recursive: true });
  mkdirSync(recordingDirectory);
  writeSyntheticClickTrack(clickWav, 180, 90);
  execFileSync('ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-y', '-threads', '1', '-filter_threads', '1',
    '-f', 'lavfi', '-i', 'testsrc2=size=640x360:rate=30:duration=180',
    '-f', 's16le', '-ar', '22050', '-ac', '1', '-i', clickWav,
    '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'libx264', '-preset', 'ultrafast', '-tune', 'zerolatency',
    '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '96k', '-shortest', '-movflags', '+faststart', sourceVideo,
  ], { stdio: 'pipe' });
});

async function removeTestArtifactWithRetry(path: string) {
  let lastError: unknown;
  for (let attempt = 0; attempt < 8; attempt += 1) {
    try {
      rmSync(path, { force: true });
      return;
    } catch (error) {
      lastError = error;
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
  }
  throw lastError;
}

test.afterAll(async () => {
  rmSync(clickWav, { force: true });
  rmSync(sourceVideo, { force: true });
  for (const file of readdirSync(recordingDirectory)) {
    if (file === 'c1015-music-led-raw.webm' || /^page@.*\.webm$/i.test(file)) {
      await removeTestArtifactWithRetry(join(recordingDirectory, file));
    }
  }
  try { rmdirSync(recordingDirectory); } catch { /* Keep unexpected non-test files untouched. */ }
});

test('C-1015: real Cinema overlay follows 40+ analyzed click beats and stays within CPU budget', async ({ browser, request }) => {
  test.skip(process.env.QUIZ_CINEMA_ENABLED !== '1', 'C-1015 music E2E requires the real Cinema API.');
  test.skip(!hasFfmpeg, 'C-1015 music E2E requires ffmpeg.');
  test.setTimeout(process.env.C1049_FRAME_CAPTURE === '1' ? 420_000 : 240_000);

  await ensureCinema(request);
  const uploaded = await request.post(`${serverUrl}/api/cinema/media/import`, {
    headers: { ...auth, 'content-type': 'application/x-cinema-video', 'x-file-name': 'c1015-synthetic-clicks.mp4', 'x-media-usage': 'PLAYBACK' },
    data: readFileSync(sourceVideo),
  });
  expect(uploaded.status(), await uploaded.text()).toBe(201);
  const mediaId = (await uploaded.json() as { media: { id: string } }).media.id;
  await mediaCommand(request, 'SELECT', mediaId);
  await mediaCommand(request, 'PLAY');
  const { status: analysisStatus, beats } = await waitForAnalyzedBeats(request, mediaId);
  expect(analysisStatus, 'real server-side beat analysis must become READY').toBe('READY');
  expect(beats.bpm).not.toBeNull();
  expect(Math.abs((beats.bpm ?? 0) - 90) / 90, 'synthetic clicks must be analyzed within 2% of 90 BPM').toBeLessThanOrEqual(0.02);
  expect(beats.confidence).toBeGreaterThanOrEqual(0.3);
  expect(beats.beatsMs.length).toBeGreaterThanOrEqual(40);
  if (!beats.bpm) throw new Error('C-1015 analysis returned no tempo.');

  const hypeState = await readCinemaState(request);
  const hype = await request.post(`${serverUrl}/api/cinema/hype`, { headers: auth, data: {
    commandId: `c1015-hype-${Date.now()}`, expectedRevision: hypeState.revision, enabled: true,
  } });
  expect(hype.status(), await hype.text()).toBe(200);
  await setLedSpeed(request, 'NORMAL');

  const { context, page, musicBeatReady, setSpeed, setPattern, setHypeEnabled: setPageHypeEnabled, freezeStateUpdates } = await createGamePage(browser, 'NORMAL');
  await page.bringToFront();
  await expect.poll(() => page.evaluate(() => document.visibilityState)).toBe('visible');
  let activeMediaId: string | null = mediaId;
  const cdp = await context.newCDPSession(page);
  await cdp.send('Performance.enable');
  try {
    const readTaskDuration = async () => {
      const result = await cdp.send('Performance.getMetrics') as { metrics: Array<{ name: string; value: number }> };
      const metric = result.metrics.find((item) => item.name === 'TaskDuration');
      if (!metric) throw new Error('Chromium did not provide TaskDuration.');
      return metric.value;
    };
    await expect.poll(() => page.evaluate(() => {
      const video = document.querySelector<HTMLVideoElement>('[data-testid="cinema-screen-video"]');
      return Boolean(video && video.readyState >= 2 && !video.paused && video.currentTime > 1);
    }), { timeout: 10_000 }).toBe(true);
    const hasRunningPulse = () => page.evaluate(() => {
      const layer = document.querySelector<HTMLElement>('[data-testid="cinema-hype-lit-sticks"]');
      return Boolean(layer?.getAnimations().some((animation) => animation.playState === 'running'));
    });
    await expect.poll(() => hasRunningPulse()).toBe(false);
    freezeStateUpdates();
    const normalSamples: number[] = [];
    const musicSamples: number[] = [];
    const pairDeltas: number[] = [];
    let currentSpeed: 'NORMAL' | 'MUSIC' = 'NORMAL';
    for (const speed of ['NORMAL', 'MUSIC', 'NORMAL', 'MUSIC', 'NORMAL', 'MUSIC'] as const) {
      if (speed !== currentSpeed) {
        await setLedSpeed(request, speed);
        setSpeed(speed);
        currentSpeed = speed;
        await page.waitForTimeout(1_000);
      }
      if (speed === 'MUSIC') {
        await expect.poll(() => musicBeatReady(), { timeout: 10_000 }).toBe(true);
        await expect.poll(() => page.locator('[data-testid="cinema-stage"]').getAttribute('data-hype-led-beat'), { timeout: 10_000 }).not.toBeNull();
      }
      if (speed !== 'NORMAL' || musicSamples.length > 0) {
        await page.waitForTimeout(600);
        freezeStateUpdates();
      }
      const before = await readTaskDuration();
      const started = performance.now();
      await page.waitForTimeout(10_000);
      const elapsed = performance.now() - started;
      const after = await readTaskDuration();
      const cpuPercent = (after - before) / (elapsed / 1_000) * 100;
      if (speed === 'MUSIC') {
        musicSamples.push(cpuPercent);
        pairDeltas.push(cpuPercent - normalSamples[normalSamples.length - 1]!);
      } else normalSamples.push(cpuPercent);
      console.info(`[C-1015] Chromium TaskDuration / wall: ${speed} sample ${speed === 'MUSIC' ? musicSamples.length : normalSamples.length}=${cpuPercent.toFixed(3)}% (50 seats).`);
    }
    const normalCpuPercent = median(normalSamples);
    const musicCpuPercent = median(musicSamples);
    const cpuDeltaPp = musicCpuPercent - normalCpuPercent;
    const pairedMedianDeltaPp = median(pairDeltas);
    console.info(`[C-1015] Chromium TaskDuration / wall: NORMAL=[${normalSamples.map((value) => value.toFixed(3)).join(', ')}]%, MUSIC=[${musicSamples.map((value) => value.toFixed(3)).join(', ')}]%, pair delta=[${pairDeltas.map((value) => value.toFixed(3)).join(', ')}] pp; medians NORMAL=${normalCpuPercent.toFixed(3)}%, MUSIC=${musicCpuPercent.toFixed(3)}%, raw median delta=${cpuDeltaPp.toFixed(3)} pp, paired median delta=${pairedMedianDeltaPp.toFixed(3)} pp (50 seats).`);
    expect(pairDeltas, 'C-1015 CPU gate requires three alternating NORMAL/MUSIC pairs').toHaveLength(3);
    expect(pairedMedianDeltaPp, `median paired MUSIC delta exceeded 0.5pp: ${pairedMedianDeltaPp.toFixed(3)} pp`).toBeLessThanOrEqual(0.5);

    const alignment = await page.evaluate(async (beatTimes) => {
      const stage = document.querySelector<HTMLElement>('[data-testid="cinema-stage"]');
      const video = document.querySelector<HTMLVideoElement>('[data-testid="cinema-screen-video"]');
      if (!stage || !video) throw new Error('C-1015 game video/stage missing.');
      const samples: Array<{ beat: number; videoMs: number; expectedMs: number; errorMs: number }> = [];
      let lastBeat = Number(stage.dataset.hypeLedBeat ?? '-1');
      const startedAt = performance.now();
      while (samples.length < 40 && performance.now() - startedAt < 32_000) {
        const beat = Number(stage.dataset.hypeLedBeat ?? '-1');
        if (Number.isInteger(beat) && beat >= 0 && beat !== lastBeat) {
          const expectedMs = beatTimes[beat];
          if (expectedMs !== undefined) {
            const videoMs = video.currentTime * 1_000;
            samples.push({ beat, videoMs, expectedMs, errorMs: Math.abs(videoMs - expectedMs) });
          }
          lastBeat = beat;
        }
        await new Promise((resolve) => setTimeout(resolve, 8));
      }
      return { samples, maxErrorMs: Math.max(0, ...samples.map((sample) => sample.errorMs)) };
    }, beats.beatsMs);
    const alignmentErrors = alignment.samples.map((sample) => sample.errorMs);
    const alignmentMedianErrorMs = median(alignmentErrors);
    const alignmentP95ErrorMs = percentile(alignmentErrors, 0.95);
    console.info(`[C-1015] analyzed beat alignment raw errors: count=${alignment.samples.length}, median=${alignmentMedianErrorMs.toFixed(1)} ms, p95=${alignmentP95ErrorMs.toFixed(1)} ms, max=${alignment.maxErrorMs.toFixed(1)} ms, bpm=${beats.bpm}, confidence=${beats.confidence.toFixed(3)}.`);
    console.info(`[C-1015] largest beat errors: ${[...alignment.samples].sort((left, right) => right.errorMs - left.errorMs).slice(0, 5)
      .map((sample) => `#${sample.beat}:${sample.videoMs.toFixed(1)}-${sample.expectedMs.toFixed(1)}=${sample.errorMs.toFixed(1)}ms`).join(', ')}.`);
    const pulseTrace = await samplePulseOpacity(page);
    const pulseSamples = pulseTrace.samples;
    const pulsePeaks = pulseEntries(pulseSamples);
    const pulseMinimum = Math.min(...pulseSamples.map((sample) => sample.opacity));
    const pulseMaximum = Math.max(...pulseSamples.map((sample) => sample.opacity));
    const firstPulseVideoMs = pulseSamples[0]?.videoMs ?? 0;
    const lastPulseVideoMs = pulseSamples[pulseSamples.length - 1]?.videoMs ?? firstPulseVideoMs;
    const completePulseIndices = beats.beatsMs.map((beatMs, index) => ({ beatMs, index }))
      .filter(({ beatMs }) => beatMs >= firstPulseVideoMs + 80 && beatMs + 80 <= lastPulseVideoMs)
      .map(({ index }) => index);
    const pulseIndexTransitions = pulseSamples.filter((sample, index) => index === 0
      ? sample.beat >= 0
      : sample.beat >= 0 && sample.beat !== pulseSamples[index - 1]?.beat);
    const peakCountsByBeat = new Map<number, number>();
    for (const sample of pulseIndexTransitions) peakCountsByBeat.set(sample.beat, (peakCountsByBeat.get(sample.beat) ?? 0) + 1);
    const completePeakCounts = completePulseIndices.map((index) => peakCountsByBeat.get(index) ?? 0);
    const pulsePeakLagsMs = pulsePeaks.flatMap((peak) => {
      const expectedMs = beats.beatsMs[peak.beat];
      return expectedMs === undefined ? [] : [peak.videoMs - expectedMs];
    });
    const pulsePeakPhasesMs = pulsePeaks.map((peak) => peak.animationTimeMs);
    const pulseFrameGapsMs = pulseTrace.frameTimesMs.slice(1).map((frameMs, index) => frameMs - pulseTrace.frameTimesMs[index]!);
    const maxPulseFrameGapMs = Math.max(0, ...pulseFrameGapsMs);
    const firstFiveSamplesPerBeat = pulseIndexTransitions.map((transition) => {
      const startIndex = pulseSamples.indexOf(transition);
      const samples = pulseSamples.slice(startIndex, startIndex + 5);
      return `beat=${transition.beat}[${samples.map((sample) => `${sample.opacity.toFixed(3)}@${sample.animationTimeMs.toFixed(1)}ms/${sample.animationPlayState}/pending=${sample.animationPending}`).join(';')}]`;
    });
    console.info(`[C-1030] 90 BPM opacity pulse over 10s: samples=${pulseSamples.length}, complete beats=${completePulseIndices.length}, threshold peaks=${pulsePeaks.length}, minimum=${pulseMinimum.toFixed(3)}, maximum=${pulseMaximum.toFixed(3)}, complete beat IDs=[${completePulseIndices.join(', ')}], peak beat IDs=[${pulsePeaks.map((peak) => peak.beat).join(', ')}], peak lag raw video-clock=[${pulsePeakLagsMs.map((value) => value.toFixed(1)).join(', ')}]ms, WAAPI phase=[${pulsePeakPhasesMs.map((value) => value.toFixed(1)).join(', ')}]ms.`);
    // Preserve the live recording and luma diagnostics after a timing failure.
    expect.soft(alignment.samples, 'at least 40 distinct analyzed beats must reach the live game').toHaveLength(40);
    expect.soft(alignment.maxErrorMs, 'LED pulse must stay within one 30fps frame plus media-clock error').toBeLessThanOrEqual(55);
    expect.soft(alignmentP95ErrorMs, 'C-1015 p95 beat sync must stay within 80ms').toBeLessThanOrEqual(80);
    console.info(`[C-1046] rAF frame pacing: callbacks=${pulseTrace.frameTimesMs.length}, maxGapMs=${maxPulseFrameGapMs.toFixed(1)}, p95GapMs=${percentile(pulseFrameGapsMs, 0.95).toFixed(1)}, visibility=${[...new Set(pulseSamples.map((sample) => sample.visibilityState))].join(',')}; first five style samples per beat: ${firstFiveSamplesPerBeat.join(' ')}`);
    expect(pulseSamples.length).toBeGreaterThan(500);
    expect(pulsePeaks.length / 10, '90 BPM pulse must not exceed two peaks per second').toBeLessThanOrEqual(2);
    expect(completePulseIndices.length).toBeGreaterThanOrEqual(10);
    expect(completePeakCounts.every((count) => count === 1), `one real WAAPI pulse-index start per complete used beat; counts=${completePeakCounts.join(',')}`).toBe(true);
    expect(pulseMinimum, 'pulse trough must stay at or above 0.45').toBeGreaterThanOrEqual(0.45);
    expect(pulseMinimum, 'pulse trough must stay at or below 0.55').toBeLessThanOrEqual(0.55);
    expect(pulsePeakPhasesMs.every((phase) => phase >= 0 && phase <= 60),
      'each real opacity peak must occur within the first 60ms of its beat animation').toBe(true);
    expect(pulsePeakLagsMs.every((lag) => lag >= -alignment.maxErrorMs - 8 && lag <= 60 + alignment.maxErrorMs + (1_000 / 30)),
      'video-currentTime peak timestamps must stay within 60ms plus beat-sync error and one sampled video frame').toBe(true);

    await setLedPattern(request, 'STEADY');
    setPattern('STEADY');
    await expect.poll(() => hasRunningPulse()).toBe(false);
    await expect.poll(() => page.locator('[data-testid="cinema-hype-lit-sticks"]').evaluate((layer) => getComputedStyle(layer).opacity)).toBe('1');
    await setLedPattern(request, 'AUTO');
    setPattern('AUTO');
    await expect.poll(() => hasRunningPulse()).toBe(true);
    const rephasedPulse = await page.evaluate(() => {
      const layer = document.querySelector<HTMLElement>('[data-testid="cinema-hype-lit-sticks"]');
      const video = document.querySelector<HTMLVideoElement>('[data-testid="cinema-screen-video"]');
      const animation = layer?.getAnimations().find((candidate) => candidate.playState === 'running');
      return {
        beat: Number(layer?.dataset.musicPulseIndex ?? '-1'),
        videoMs: (video?.currentTime ?? 0) * 1_000,
        phaseMs: Number(animation?.currentTime ?? 0),
        playbackRate: video?.playbackRate ?? 1,
      };
    });
    const expectedRephasedBeat = beats.beatsMs.reduce((index, beatMs, candidate) => beatMs <= rephasedPulse.videoMs ? candidate : index, -1);
    const rephaseErrorMs = expectedRephasedBeat < 0 ? Number.POSITIVE_INFINITY
      : Math.abs(rephasedPulse.phaseMs * rephasedPulse.playbackRate - (rephasedPulse.videoMs - beats.beatsMs[expectedRephasedBeat]!));
    console.info(`[C-1033] pattern AUTO rephase: pulse=${rephasedPulse.beat}, expected=${expectedRephasedBeat}, phaseErrorMs=${rephaseErrorMs.toFixed(1)}.`);
    expect.soft(rephasedPulse.beat, 'switching the LED pattern must restore the currently active music beat').toBe(expectedRephasedBeat);
    expect.soft(rephaseErrorMs, 'pattern changes may not carry pulse phase drift into the next beat').toBeLessThanOrEqual(80);
    const nextRephasedBeat = expectedRephasedBeat + 1;
    expect.soft(nextRephasedBeat).toBeLessThan(beats.beatsMs.length);
    const nextBeatVideoMs = await page.evaluate((targetBeat) => new Promise<number>((resolve, reject) => {
      const layer = document.querySelector<HTMLElement>('[data-testid="cinema-hype-lit-sticks"]');
      const video = document.querySelector<HTMLVideoElement>('[data-testid="cinema-screen-video"]');
      if (!layer || !video) { reject(new Error('C-1033 next-beat video or pulse layer is missing.')); return; }
      const deadline = performance.now() + 1_500;
      const capture = () => {
        const currentBeat = Number(layer.dataset.musicPulseIndex ?? '-1');
        if (currentBeat >= targetBeat) { resolve(video.currentTime * 1_000); return; }
        if (performance.now() >= deadline) { reject(new Error(`C-1033 next beat ${targetBeat} was not observed; last=${currentBeat}.`)); return; }
        requestAnimationFrame(capture);
      };
      requestAnimationFrame(capture);
    }), nextRephasedBeat);
    const nextBeatErrorMs = Math.abs(nextBeatVideoMs - beats.beatsMs[nextRephasedBeat]!);
    console.info(`[C-1033] next beat after pattern change: expected=${beats.beatsMs[nextRephasedBeat]!.toFixed(1)}ms, actual=${nextBeatVideoMs.toFixed(1)}ms, error=${nextBeatErrorMs.toFixed(1)}ms (about ${(nextBeatErrorMs / (60_000 / beats.bpm)).toFixed(3)} beats).`);
    expect.soft(nextBeatErrorMs, 'the first beat after changing the LED pattern must return to the analyzed timeline').toBeLessThanOrEqual(80);

    await mediaCommand(request, 'PAUSE');
    await expect.poll(() => page.evaluate(() => {
      const layer = document.querySelector<HTMLElement>('[data-testid="cinema-hype-lit-sticks"]');
      return layer ? { opacity: getComputedStyle(layer).opacity, running: layer.getAnimations().some((animation) => animation.playState === 'running') } : null;
    })).toEqual({ opacity: '1', running: false });
    const seekPositionMs = Math.round(beats.beatsMs[60]!) + 250;
    await mediaCommand(request, 'SEEK', undefined, seekPositionMs);
    await mediaCommand(request, 'PLAY', undefined, undefined, Date.now() - 500);
    await expect.poll(() => page.evaluate((positionMs) => {
      const video = document.querySelector<HTMLVideoElement>('[data-testid="cinema-screen-video"]');
      return Boolean(video && !video.paused && !video.seeking && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA
        && video.currentTime * 1_000 >= positionMs);
    }, seekPositionMs), { timeout: 10_000 }).toBe(true);
    let seekPulseDebug: Record<string, unknown> = {};
    const seekPulseDeadline = Date.now() + 5_000;
    while (Date.now() < seekPulseDeadline) {
      seekPulseDebug = await page.evaluate(() => {
        const layer = document.querySelector<HTMLElement>('[data-testid="cinema-hype-lit-sticks"]');
        const stage = document.querySelector<HTMLElement>('[data-testid="cinema-stage"]');
        const video = document.querySelector<HTMLVideoElement>('[data-testid="cinema-screen-video"]');
        return {
          running: Boolean(layer?.getAnimations().some((animation) => animation.playState === 'running')),
          opacity: layer ? getComputedStyle(layer).opacity : 'missing',
          pulse: layer?.dataset.musicPulseIndex ?? null,
          ledMode: stage?.dataset.hypeLedMode ?? null,
          ledBeat: stage?.dataset.hypeLedBeat ?? null,
          videoMs: video ? Math.round(video.currentTime * 1_000) : null,
          paused: video?.paused ?? null,
          seeking: video?.seeking ?? null,
          readyState: video?.readyState ?? null,
        };
      });
      if (seekPulseDebug.running && seekPulseDebug.seeking === false && Number(seekPulseDebug.readyState) >= 2) break;
      await page.waitForTimeout(250);
    }
    console.info(`[C-1030] post-seek poll: ${JSON.stringify(seekPulseDebug)}.`);
    expect.soft(seekPulseDebug.running, `post-seek pulse did not start: ${JSON.stringify(seekPulseDebug)}`).toBe(true);
    const seekPhase = await page.evaluate(() => {
      const layer = document.querySelector<HTMLElement>('[data-testid="cinema-hype-lit-sticks"]');
      const video = document.querySelector<HTMLVideoElement>('[data-testid="cinema-screen-video"]');
      const animation = layer?.getAnimations().find((candidate) => candidate.playState === 'running');
      const effect = animation?.effect as KeyframeEffect | undefined;
      const frames = effect?.getKeyframes() ?? [];
      return { beat: Number(layer?.dataset.musicPulseIndex ?? '-1'), currentTime: Number(animation?.currentTime ?? 0), duration: Number(effect?.getTiming().duration ?? 0), opacity: Number.parseFloat(layer ? getComputedStyle(layer).opacity : '1'), videoMs: (video?.currentTime ?? 0) * 1_000, playbackRate: video?.playbackRate ?? 1, peakOffset: Number(frames[1]?.offset ?? 0) };
    });
    const seekPhaseErrorMs = Math.abs(seekPhase.currentTime * seekPhase.playbackRate - (seekPhase.videoMs - beats.beatsMs[seekPhase.beat]!));
    console.info(`[C-1030] seek phase: beat=${seekPhase.beat}, video=${seekPhase.videoMs.toFixed(1)}ms, WAAPI phase=${seekPhase.currentTime.toFixed(1)}/${seekPhase.duration.toFixed(1)}ms, playbackRate=${seekPhase.playbackRate}, phase error=${seekPhaseErrorMs.toFixed(1)}ms, opacity=${seekPhase.opacity.toFixed(3)}.`);
    expect.soft(seekPhase.beat).toBeGreaterThanOrEqual(0);
    expect.soft(seekPhase.currentTime).toBeGreaterThan(0);
    expect.soft(seekPhase.currentTime).toBeLessThan(seekPhase.duration);
    expect.soft(seekPhaseErrorMs, 'seek into a beat must resume at the correct WAAPI phase').toBeLessThanOrEqual(80);
    expect.soft(seekPhase.peakOffset * seekPhase.duration).toBeCloseTo(20, 0);
    await mediaCommand(request, 'PAUSE');
    await expect.poll(() => page.locator('[data-testid="cinema-hype-lit-sticks"]').evaluate((layer) => getComputedStyle(layer).opacity)).toBe('1');

    await page.evaluate(() => {
      const layer = document.querySelector<HTMLElement>('[data-testid="cinema-hype-lit-sticks"]');
      (window as unknown as { __c1015PulseLayer?: HTMLElement }).__c1015PulseLayer = layer ?? undefined;
    });
    await setHypeEnabled(request, false);
    setPageHypeEnabled(false);
    await expect(page.locator('[data-testid="cinema-hype-lit-sticks"]')).toHaveCount(0);
    const unmountedPulse = await page.evaluate(() => {
      const layer = (window as unknown as { __c1015PulseLayer?: HTMLElement }).__c1015PulseLayer;
      return layer ? { opacity: getComputedStyle(layer).opacity, animations: layer.getAnimations().filter((animation) => animation.playState === 'running').length } : null;
    });
    expect.soft(unmountedPulse).toEqual({ opacity: '', animations: 0 });

    await context.close();
    await setHypeEnabled(request, true);
    await startHypeParty(request);
    await setLedPattern(request, 'AUTO');
    await mediaCommand(request, 'PLAY', undefined, undefined, Date.now() - 500);
    const beats150: BeatResult = { bpm: 150, confidence: 0.99, beatsMs: Array.from({ length: 450 }, (_, index) => index * 400), sections: [] };
    const pulse150Page = await createGamePage(browser, 'MUSIC', undefined, beats150);
    try {
      await expect.poll(() => pulse150Page.musicBeatReady(), { timeout: 10_000 }).toBe(true);
      let pulse150Debug: Record<string, unknown> = {};
      const pulse150Deadline = Date.now() + 10_000;
      while (Date.now() < pulse150Deadline) {
        pulse150Debug = await pulse150Page.page.evaluate(() => {
          const layer = document.querySelector<HTMLElement>('[data-testid="cinema-hype-lit-sticks"]');
          const stage = document.querySelector<HTMLElement>('[data-testid="cinema-stage"]');
          const video = document.querySelector<HTMLVideoElement>('[data-testid="cinema-screen-video"]');
          return { running: Boolean(layer?.getAnimations().some((animation) => animation.playState === 'running')),
            opacity: layer ? getComputedStyle(layer).opacity : 'missing', pulse: layer?.dataset.musicPulseIndex ?? null,
            beat: stage?.dataset.hypeLedBeat ?? null, videoMs: video ? Math.round(video.currentTime * 1_000) : null,
            paused: video?.paused ?? null, seeking: video?.seeking ?? null };
        });
        if (pulse150Debug.running) break;
        await pulse150Page.page.waitForTimeout(250);
      }
      console.info(`[C-1030] 150 BPM start state: ${JSON.stringify(pulse150Debug)}.`);
      expect.soft(pulse150Debug.running, `150 BPM pulse did not start: ${JSON.stringify(pulse150Debug)}`).toBe(true);
      const pulse150Samples = (await samplePulseOpacity(pulse150Page.page)).samples;
      const pulse150Peaks = pulseEntries(pulse150Samples);
      console.info(`[C-1030] 150 BPM dropped-beat opacity pulse over 10s: samples=${pulse150Samples.length}, threshold peaks=${pulse150Peaks.length}, rate=${(pulse150Peaks.length / 10).toFixed(2)}/s, minimum=${Math.min(...pulse150Samples.map((sample) => sample.opacity)).toFixed(3)}.`);
      expect.soft(pulse150Peaks.length / 10, '150 BPM pulse must drop alternate beats and stay at or below two peaks per second').toBeLessThanOrEqual(2);
    } finally {
      await pulse150Page.context.close();
    }

    await mediaCommand(request, 'PAUSE', undefined, 0);
    await mediaCommand(request, 'SEEK', undefined, 0);
    await startHypeParty(request);
    const startsAtServerMs = Date.now() + 5_000;
    await mediaCommand(request, 'PLAY', undefined, undefined, startsAtServerMs);
    const recordingStartedAt: { wallTimeMs: number } = { wallTimeMs: 0 };
    const clipDebugLogs: string[] = [];
    const captureFramesInsteadOfRecordVideo = process.env.C1049_FRAME_CAPTURE === '1';
    const evidenceClip = captureFramesInsteadOfRecordVideo ? c1015FixedFrameEvidenceClip : realtimeEvidenceClip;
    const clipGame = await createGamePage(browser, 'MUSIC', (wallTimeMs) => { recordingStartedAt.wallTimeMs = wallTimeMs; }, undefined, {
      liveSnapshots: true,
      onDebugLog: (line) => clipDebugLogs.push(line),
      recordVideo: !captureFramesInsteadOfRecordVideo,
      fixedFrameClock: captureFramesInsteadOfRecordVideo,
    });
    await expect.poll(() => clipGame.musicBeatReady(), { timeout: 10_000 }).toBe(true);
    await expect.poll(() => clipGame.page.evaluate(() => {
      const video = document.querySelector<HTMLVideoElement>('[data-testid="cinema-screen-video"]');
      return Boolean(video && video.readyState >= 2 && !video.paused && video.currentTime > 0.5);
    }), { timeout: 10_000 }).toBe(true);
    await clipGame.page.waitForTimeout(Math.max(0, startsAtServerMs - Date.now()) + 1_000);
    const clipStart = await clipGame.page.evaluate(() => ({
      wallTimeMs: Date.now(),
      sourceVideoTimeSec: document.querySelector<HTMLVideoElement>('[data-testid="cinema-screen-video"]')?.currentTime ?? 0,
    }));
    let rawClip: string;
    if (captureFramesInsteadOfRecordVideo) {
      const frameDirectory = join(recordingDirectory, 'c1049-fixed-frame-capture');
      clipGame.freezeStateUpdates();
      await clipGame.page.clock.pauseAt(clipStart.wallTimeMs);
      const captured = await captureCinemaFramesAtFixedVideoTimes(clipGame.page, frameDirectory,
        clipStart.sourceVideoTimeSec, 20, 30);
      console.info(`[C-1049] deterministic clip used fixed-time individual screenshots, not Playwright recordVideo: ${JSON.stringify(captured)}.`);
      await clipGame.context.close();
      rawClip = join(recordingDirectory, 'c1015-fixed-frame-raw.mp4');
      execFileSync('ffmpeg', [
        '-hide_banner', '-loglevel', 'error', '-y', '-framerate', '30', '-i', join(frameDirectory, 'frame-%05d.jpg'),
        '-ss', String(clipStart.sourceVideoTimeSec), '-i', sourceVideo, '-t', '20', '-map', '0:v:0', '-map', '1:a:0',
        '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '28', '-c:a', 'aac', '-b:a', '96k', '-shortest', rawClip,
      ], { stdio: 'pipe' });
    } else {
      await clipGame.page.waitForTimeout(20_500);
      const clipVideo = clipGame.page.video();
      await clipGame.context.close();
      if (!clipVideo) throw new Error('C-1015 could not record the real Cinema page.');
      rawClip = join(recordingDirectory, 'c1015-music-led-raw.webm');
      await clipVideo.saveAs(rawClip);
      const clipStartInRecordingSec = (clipStart.wallTimeMs - recordingStartedAt.wallTimeMs) / 1_000;
      execFileSync('ffmpeg', [
        '-hide_banner', '-loglevel', 'error', '-y', '-ss', String(clipStartInRecordingSec), '-i', rawClip,
        '-ss', String(clipStart.sourceVideoTimeSec), '-i', sourceVideo, '-t', '20', '-map', '0:v:0', '-map', '1:a:0',
        '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '28', '-c:a', 'aac', '-b:a', '96k', '-shortest',
        '-movflags', '+faststart', evidenceClip,
      ], { stdio: 'pipe' });
    }
    console.info(`[C-1034] music diagnostics from the exact clip recording: ${clipDebugLogs.join(' | ')}`);
    expect(clipDebugLogs.some((line) => line.includes('musicActive=true') && /source=(GET|WS)/.test(line)
      && line.includes('"videoConnected":true') && line.includes('"timeline":true')),
      'the recorded page must log active state with its actual GET/WS source and video readiness').toBe(true);
    expect(clipDebugLogs.some((line) => line.includes('videoBinding') && line.includes('heldMatchesCurrent=true')
      && line.includes('nextConnected=true')),
    'the exact clip recording must also log binding to the current connected video').toBe(true);
    if (captureFramesInsteadOfRecordVideo) {
      execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', rawClip, '-c', 'copy', '-movflags', '+faststart', evidenceClip], { stdio: 'pipe' });
    }
    const probe = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', evidenceClip], { encoding: 'utf8' }).trim();
    console.info(`[C-1015] actual Cinema game clip with synthetic click audio: ${evidenceClip}; duration=${probe}s.`);
    expect(Number(probe)).toBeGreaterThanOrEqual(19.9);
    expect(Number(probe)).toBeLessThanOrEqual(20.1);
    const lumaValues = measureCinemaCropLuma(evidenceClip);
    const longestFlatFrames = longestNearFlatFrameRun(lumaValues);
    const peakFrames = lumaPeakFrames(lumaValues);
    const lumaFps = captureFramesInsteadOfRecordVideo ? 30 : 25;
    const peakIntervalsMs = peakFrames.slice(1).map((frame, index) => (frame - peakFrames[index]!) * 1_000 / lumaFps);
    const rawFiveToSeventeenSeconds = lumaValues.slice(5 * lumaFps, 17 * lumaFps).map((value) => Number(value.toFixed(2)));
    console.info(`[C-1034] clip luma: frames=${lumaValues.length}, fps=${lumaFps}, crop=12x40@482,1412, longest near-flat run (adjacent delta <2)=${longestFlatFrames} frames, detected peaks=${peakFrames.length}, intervalsMs=[${peakIntervalsMs.map((value) => value.toFixed(0)).join(',')}].`);
    console.info(`[C-1034] raw crop YAVG frames 5–17s (${rawFiveToSeventeenSeconds.length} values): [${rawFiveToSeventeenSeconds.join(',')}].`);
    expect(lumaValues.length, `the full 20s clip must contain about ${lumaFps * 20} measured frames`)
      .toBeGreaterThanOrEqual(lumaFps * 20 - 10);
    expect(lumaValues.length).toBeLessThanOrEqual(lumaFps * 20 + 10);
    expect(longestFlatFrames, 'no run of 10 frames may have adjacent luma deltas below 2').toBeLessThan(10);
    expect(peakFrames.length).toBeGreaterThanOrEqual(25);
    expect(peakIntervalsMs.every((interval) => Math.abs(interval - 667) <= 80),
      `every detected luma peak interval must be within 80ms of 667ms: ${peakIntervalsMs.join(',')}`).toBe(true);
    expect(pulseMaximum, 'the sampled pulse must still reach the >=0.95 peak range').toBeGreaterThanOrEqual(0.95);
  } finally {
    await context.close().catch(() => undefined);
    await mediaCommand(request, 'PAUSE').catch(() => undefined);
    if (activeMediaId) await request.delete(`${serverUrl}/api/cinema/media/${encodeURIComponent(activeMediaId)}`, { headers: auth }).catch(() => undefined);
  }
});

test('C-1049: separate real-game frame pacing from recordVideo', async ({ browser, request }) => {
  test.skip(process.env.QUIZ_CINEMA_ENABLED !== '1', 'C-1049 requires the real Cinema API.');
  test.skip(!hasFfmpeg, 'C-1049 requires ffmpeg.');
  const frameCaptureFallback = process.env.C1049_FRAME_CAPTURE === '1';
  const evidenceClip = frameCaptureFallback ? c1049FixedFrameEvidenceClip : realtimeEvidenceClip;
  test.setTimeout(frameCaptureFallback ? 420_000 : 180_000);

  let activeMediaId: string | null = null;
  let noRecordGame: Awaited<ReturnType<typeof createGamePage>> | null = null;
  let recordGame: Awaited<ReturnType<typeof createGamePage>> | null = null;
  try {
    await ensureCinema(request);
    const uploaded = await request.post(`${serverUrl}/api/cinema/media/import`, {
      headers: { ...auth, 'content-type': 'application/x-cinema-video', 'x-file-name': 'c1049-game-90-bpm.mp4', 'x-media-usage': 'PLAYBACK' },
      data: readFileSync(sourceVideo),
    });
    expect(uploaded.status(), await uploaded.text()).toBe(201);
    const mediaId = ((await uploaded.json()) as { media: { id: string } }).media.id;
    activeMediaId = mediaId;
    await mediaCommand(request, 'SELECT', mediaId);
    await mediaCommand(request, 'PLAY');
    const { status: analysisStatus, beats } = await waitForAnalyzedBeats(request, mediaId);
    expect(analysisStatus).toBe('READY');
    expect(beats.bpm).toBeCloseTo(90, 0);
    await setHypeEnabled(request, true);
    await setLedSpeed(request, 'MUSIC');
    await setLedPattern(request, 'AUTO');
    await startHypeParty(request);

    const unrecordedLogs: string[] = [];
    const unrecordedSnapshots: Array<{ source: 'GET' | 'WS'; speed: unknown; mediaState: unknown; mediaId: unknown }> = [];
    noRecordGame = await createGamePage(browser, 'MUSIC', undefined, undefined, {
      liveSnapshots: true,
      onDebugLog: (line) => unrecordedLogs.push(line),
      onCinemaSnapshot: (source, state) => unrecordedSnapshots.push({
        source,
        speed: state.hypeLed?.speed,
        mediaState: state.media?.state,
        mediaId: state.media?.mediaId,
      }),
      recordVideo: false,
    });
    await expect.poll(() => noRecordGame!.musicBeatReady(), { timeout: 10_000 }).toBe(true);
    await expect.poll(() => noRecordGame!.page.evaluate(() => {
      const video = document.querySelector<HTMLVideoElement>('[data-testid="cinema-screen-video"]');
      const stage = document.querySelector<HTMLElement>('[data-testid="cinema-stage"]');
      return Boolean(video && video.readyState >= 2 && !video.paused && video.currentTime > 0.5
        && stage?.dataset.musicActive === 'true');
    }), { timeout: 10_000 }).toBe(true);
    const unrecordedTrace = await samplePulseOpacity(noRecordGame.page, 10_000);
    const unrecorded = summarizeC1049Trace(unrecordedTrace, beats, unrecordedLogs);
    console.info(`[C-1049] no recordVideo: ${JSON.stringify({ ...unrecorded, activeChanges: unrecorded.activeChanges, snapshotSources: [...new Set(unrecordedSnapshots.map((snapshot) => `${snapshot.source}:${snapshot.speed}:${snapshot.mediaState}:${snapshot.mediaId === activeMediaId}`))] })}; no loop/seek/question command was sent during this 10s window.`);
    expect.soft(unrecorded.callbacks, 'unrecorded page should get at least 550 rAF callbacks in 10s').toBeGreaterThanOrEqual(550);
    expect.soft(unrecorded.activePercent, 'musicActive should stay true in the unrecorded game window').toBeGreaterThanOrEqual(99);
    expect.soft(unrecorded.flatBeats, 'every complete beat should update exactly once').toEqual([]);

    await noRecordGame.context.close();
    noRecordGame = null;
    await mediaCommand(request, 'PAUSE', undefined, 0);
    await mediaCommand(request, 'SEEK', undefined, 0);
    await startHypeParty(request);
    const startsAtServerMs = Date.now() + 3_000;
    await mediaCommand(request, 'PLAY', undefined, undefined, startsAtServerMs);
    const recordingStartedAt = { wallTimeMs: 0 };
    const recordedLogs: string[] = [];
    recordGame = await createGamePage(browser, 'MUSIC', (wallTimeMs) => { recordingStartedAt.wallTimeMs = wallTimeMs; }, undefined, {
      liveSnapshots: true,
      onDebugLog: (line) => recordedLogs.push(line),
      recordVideo: !frameCaptureFallback,
      fixedFrameClock: frameCaptureFallback,
    });
    await expect.poll(() => recordGame!.musicBeatReady(), { timeout: 10_000 }).toBe(true);
    await expect.poll(() => recordGame!.page.evaluate(() => {
      const video = document.querySelector<HTMLVideoElement>('[data-testid="cinema-screen-video"]');
      return Boolean(video && video.readyState >= 2 && !video.paused && video.currentTime > 0.5);
    }), { timeout: 10_000 }).toBe(true);
    await recordGame.page.waitForTimeout(Math.max(0, startsAtServerMs - Date.now()) + 1_000);
    const clipStart = await recordGame.page.evaluate(() => ({
      wallTimeMs: Date.now(),
      sourceVideoTimeSec: document.querySelector<HTMLVideoElement>('[data-testid="cinema-screen-video"]')?.currentTime ?? 0,
    }));
    let recorded: ReturnType<typeof summarizeC1049Trace> | null = null;
    if (frameCaptureFallback) {
      // Stop live clock-offset snapshots before capturing the real game at fixed media times.
      recordGame.freezeStateUpdates();
      // The fixed page clock can already have advanced beyond `clipStart.wallTimeMs`
      // by the time the control call reaches Playwright. Pause a short step ahead,
      // then take the actual media start from the paused page below.
      const pauseAtMs = await recordGame.page.evaluate(() => Date.now() + 250);
      await recordGame.page.clock.pauseAt(pauseAtMs);
      const frameStartVideoTimeSec = await recordGame.page.evaluate(() =>
        document.querySelector<HTMLVideoElement>('[data-testid="cinema-screen-video"]')?.currentTime ?? 0);
      const frameDirectory = join(recordingDirectory, 'c1049-fixed-frame-capture');
      const captured = await captureCinemaFramesAtFixedVideoTimes(recordGame.page, frameDirectory, frameStartVideoTimeSec, 20, 30);
      await recordGame.context.close();
      recordGame = null;
      execFileSync('ffmpeg', [
        '-hide_banner', '-loglevel', 'error', '-y', '-framerate', '30', '-i', join(frameDirectory, 'frame-%05d.jpg'),
        '-ss', String(frameStartVideoTimeSec), '-i', sourceVideo, '-t', '20', '-map', '0:v:0', '-map', '1:a:0',
        '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '28', '-c:a', 'aac', '-b:a', '96k', '-shortest',
        '-movflags', '+faststart', evidenceClip,
      ], { stdio: 'pipe' });
      console.info(`[C-1049] fallback clip assembled from ${captured.frameCount} individually sought screenshots at ${captured.fps}fps with frozen state snapshots and a rendered frame wait, then muxed with source audio; it is not a real-time recording.`);
    } else {
      const recordedTrace = await samplePulseOpacity(recordGame.page, 10_000);
      await recordGame.page.waitForTimeout(10_500);
      const clipVideo = recordGame.page.video();
      await recordGame.context.close();
      recordGame = null;
      if (!clipVideo) throw new Error('C-1049 Playwright recordVideo did not produce a clip.');
      const rawClip = join(recordingDirectory, 'c1015-music-led-raw.webm');
      await clipVideo.saveAs(rawClip);
      const clipStartInRecordingSec = (clipStart.wallTimeMs - recordingStartedAt.wallTimeMs) / 1_000;
      execFileSync('ffmpeg', [
        '-hide_banner', '-loglevel', 'error', '-y', '-ss', String(clipStartInRecordingSec), '-i', rawClip,
        '-ss', String(clipStart.sourceVideoTimeSec), '-i', sourceVideo, '-t', '20', '-map', '0:v:0', '-map', '1:a:0',
        '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '28', '-c:a', 'aac', '-b:a', '96k', '-shortest',
        '-movflags', '+faststart', evidenceClip,
      ], { stdio: 'pipe' });
      recorded = summarizeC1049Trace(recordedTrace, beats, recordedLogs);
    }
    const probe = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', evidenceClip], { encoding: 'utf8' }).trim());
    const luma = measureCinemaCropLuma(evidenceClip);
    const flatFrames = longestNearFlatFrameRun(luma);
    const peaks = lumaPeakFrames(luma, frameCaptureFallback ? 5 : 3);
    const lumaFps = frameCaptureFallback ? 30 : 25;
    const peakIntervalsMs = peaks.slice(1).map((frame, index) => (frame - peaks[index]!) * 1_000 / lumaFps);
    if (recorded) console.info(`[C-1049] with recordVideo: ${JSON.stringify({ ...recorded, activeChanges: recorded.activeChanges })}.`);
    console.info(`[C-1049] ${frameCaptureFallback ? 'fixed-frame fallback' : 'recordVideo'} clip=${evidenceClip}, durationSec=${probe.toFixed(3)}, lumaFps=${lumaFps}, lumaFrames=${luma.length}, longestNearFlatFrames=${flatFrames}, lumaPeaks=${peaks.length}, peakIntervalsMs=[${peakIntervalsMs.map((value) => value.toFixed(1)).join(',')}], lumaFrames5to8s=[${luma.slice(lumaFps * 5, lumaFps * 8).map((value) => value.toFixed(2)).join(',')}].`);
    if (recorded) {
      expect.soft(recorded.callbacks, 'recordVideo page should get at least 550 rAF callbacks in 10s').toBeGreaterThanOrEqual(550);
      expect.soft(recorded.activePercent, 'musicActive should stay true while recording').toBeGreaterThanOrEqual(99);
    }
    expect.soft(probe).toBeGreaterThanOrEqual(19.9);
    expect.soft(probe).toBeLessThanOrEqual(20.1);
    expect.soft(flatFrames, 'recorded clip must not have a ten-frame flat stretch').toBeLessThan(10);
    expect.soft(peaks.length).toBeGreaterThanOrEqual(25);
    expect.soft(peakIntervalsMs.every((interval) => Math.abs(interval - 667) <= 80),
      `every clip luma peak interval must be within 80ms of 667ms: ${peakIntervalsMs.join(',')}`).toBe(true);
  } finally {
    await noRecordGame?.context.close().catch(() => undefined);
    await recordGame?.context.close().catch(() => undefined);
    await mediaCommand(request, 'PAUSE').catch(() => undefined);
    if (activeMediaId) await request.delete(`${serverUrl}/api/cinema/media/${encodeURIComponent(activeMediaId)}`, { headers: auth }).catch(() => undefined);
  }
});

test('C-1032: live GET/WS status updates do not drop the real 90 BPM pulse', async ({ browser, request }) => {
  test.skip(process.env.QUIZ_CINEMA_ENABLED !== '1', 'C-1032 requires the real Cinema API.');
  test.skip(!hasFfmpeg, 'C-1032 requires ffmpeg.');
  test.setTimeout(120_000);

  let mockSessionId: string | null = null;
  let activeMediaId: string | null = null;
  try {
    const sessionId = await startMockCinemaSession(request);
    mockSessionId = sessionId;
    await ensureCinema(request);
    const uploaded = await request.post(`${serverUrl}/api/cinema/media/import`, {
      headers: { ...auth, 'content-type': 'application/x-cinema-video', 'x-file-name': 'c1032-live-status-clicks.mp4', 'x-media-usage': 'PLAYBACK' },
      data: readFileSync(sourceVideo),
    });
    expect(uploaded.status(), await uploaded.text()).toBe(201);
    const mediaId = (await uploaded.json() as { media: { id: string } }).media.id;
    activeMediaId = mediaId;
    await mediaCommand(request, 'SELECT', mediaId);
    await mediaCommand(request, 'PLAY');
    const { beats } = await waitForAnalyzedBeats(request, mediaId);
    expect(beats.bpm).toBeCloseTo(90, 0);
    await setHypeEnabled(request, true);
    await setLedSpeed(request, 'MUSIC');
    await setLedPattern(request, 'AUTO');
    await startHypeParty(request);
    const liveStartState = await readCinemaState(request);
    expect(liveStartState.cinema.hype?.enabled).toBe(true);
    expect(liveStartState.cinema.hype?.partyUntilMs).toBeGreaterThan(liveStartState.serverTimeMs);
    const hypePlayers = ['c1015-music-1', 'c1015-music-2', 'c1015-music-3'];
    for (const [index, playerId] of hypePlayers.entries())
      await postMockHypeComment(request, sessionId, playerId, `c1032-warmup-${index + 1}-${Date.now()}`);
    await expect.poll(async () => {
      const state = await readCinemaState(request);
      return hypePlayers.every((playerId) => state.cinema.audience?.slots.some((slot) => slot.playerId === playerId));
    }, { timeout: 15_000 }).toBe(true);

    const debugLogs: string[] = [];
    const observedSnapshots: Array<{ source: 'GET' | 'WS'; pattern: 'AUTO' | 'STEADY' }> = [];
    const live = await createGamePage(browser, 'MUSIC', undefined, undefined, {
      liveSnapshots: true,
      onDebugLog: (line) => debugLogs.push(line),
      onCinemaSnapshot: (source, state) => {
        const pattern = state.hypeLed?.pattern;
        if (pattern === 'AUTO' || pattern === 'STEADY') observedSnapshots.push({ source, pattern });
      },
    });
    try {
      await expect.poll(() => live.musicBeatReady()).toBe(true);
      console.info(`[C-1032] initial DOM: ${JSON.stringify(await live.page.evaluate(() => {
        const stage = document.querySelector<HTMLElement>('[data-testid="cinema-stage"]');
        return { hype: stage?.dataset.hype ?? null, speed: stage?.dataset.hypeLedSpeed ?? null,
          source: stage?.dataset.cinemaSnapshotSource ?? null, media: stage?.dataset.mediaId ?? null,
          state: stage?.dataset.mediaState ?? null, sticks: stage?.querySelectorAll('.cinema-hype-light-stick').length ?? 0,
          pulse: stage?.querySelector('[data-testid="cinema-hype-lit-sticks"]')?.getAttribute('data-music-pulse-index') ?? null };
      }))}`);
      await expect.poll(() => live.page.locator('[data-testid="cinema-stage"]').getAttribute('data-music-active')).toBe('true');
      debugLogs.length = 0;
      const startedAt = Date.now();
      const pulseTracePromise = samplePulseOpacity(live.page, 20_000);
      const updates = [3_000, 8_000, 13_000, 18_000];
      const updatedPlayers: string[] = [];
      const observedLiveActionSnapshots: string[] = [];
      const expectedSnapshotSource: 'GET' | 'WS' = process.env.QUIZ_CINEMA_WS_PUSH === '1' ? 'WS' : 'GET';
      for (const [index, atMs] of updates.entries()) {
        await live.page.waitForTimeout(Math.max(0, atMs - (Date.now() - startedAt)));
        const playerId = hypePlayers[index % hypePlayers.length]!;
        await postMockHypeComment(request, sessionId, playerId, `c1032-hype-${index + 1}-${Date.now()}`);
        await expect.poll(async () => (await readCinemaState(request)).cinema.hype?.actions?.some((action) => action.playerId === playerId) ?? false).toBe(true);
        const pattern: LedPattern = index % 2 === 0 ? 'STEADY' : 'AUTO';
        const snapshotCountBeforeCommand = observedSnapshots.length;
        await setLedPattern(request, pattern);
        await expect.poll(() => observedSnapshots.slice(snapshotCountBeforeCommand)
          .some((snapshot) => snapshot.source === expectedSnapshotSource && snapshot.pattern === pattern), { timeout: 5_000 }).toBe(true);
        observedLiveActionSnapshots.push(`${expectedSnapshotSource}:${pattern}:${index}:${playerId}`);
        updatedPlayers.push(playerId);
      }
      const pulseSamples = (await pulseTracePromise).samples;
      const samples = pulseSamples.flatMap((sample) => typeof sample.active === 'boolean' ? [{
        elapsedMs: sample.elapsedMs,
        active: sample.active,
        pulseIndex: sample.beat >= 0 ? sample.beat : null,
        source: sample.source ?? 'MISSING',
        speed: sample.speed ?? 'MISSING',
        readyState: sample.readyState ?? 0,
        paused: sample.paused ?? true,
        seeking: sample.seeking ?? false,
      }] : []);
      expect(updatedPlayers.length, 'at least three real Hype comments must occur during the live sample').toBeGreaterThanOrEqual(3);
      expect(samples.length).toBeGreaterThanOrEqual(1_000);
      const activeSamples = samples.filter((sample) => sample.active || sample.pulseIndex !== null).length;
      let inactiveSinceMs: number | null = null;
      let longestInactiveRunMs = 0;
      for (const sample of samples) {
        if (!sample.active && sample.pulseIndex === null) {
          inactiveSinceMs ??= sample.elapsedMs;
        } else if (inactiveSinceMs !== null) {
          longestInactiveRunMs = Math.max(longestInactiveRunMs, sample.elapsedMs - inactiveSinceMs);
          inactiveSinceMs = null;
        }
      }
      if (inactiveSinceMs !== null) longestInactiveRunMs = Math.max(longestInactiveRunMs,
        (samples[samples.length - 1]?.elapsedMs ?? inactiveSinceMs) - inactiveSinceMs);
      const readyPlayingSamples = samples.filter((sample) => sample.readyState >= 2 && !sample.paused && !sample.seeking).length;
      console.info(`[C-1032] non-frozen 20s continuity: samples=${samples.length}, active-or-pulse=${activeSamples}/${samples.length}, hypeUpdates=${updatedPlayers.length}, sources=${[...new Set(samples.map((sample) => sample.source))].join(',')}, speeds=${[...new Set(samples.map((sample) => sample.speed))].join(',')}.`);
      console.info(`[C-1032] longest inactive run=${longestInactiveRunMs.toFixed(1)}ms; ready/playing/not-seeking=${readyPlayingSamples}/${samples.length}.`);
      console.info(`[C-1032] non-frozen state transitions: ${debugLogs.join(' | ')}`);
      expect(activeSamples, '100% of 20s samples must retain active music timeline or pulse index').toBe(samples.length);
      expect(longestInactiveRunMs, 'no inactive timeline stretch may last a full 90 BPM beat').toBeLessThan(667);
      expect(samples.every((sample) => sample.speed === 'MUSIC' && !sample.paused),
        'MUSIC speed and playback must remain active during the live run').toBe(true);
      expect(readyPlayingSamples / samples.length, 'at least 90% of frames must have a ready video outside brief seek transitions')
        .toBeGreaterThanOrEqual(0.9);
      console.info(`[C-1032] live Hype snapshots received: players=${updatedPlayers.join(',')}, distinct source/pattern/index/player updates=${[...observedLiveActionSnapshots].join(',')}.`);
      expect(observedLiveActionSnapshots.length, 'overlay must receive at least three real Hype action updates').toBeGreaterThanOrEqual(3);
      const usedIndices = [...new Set(samples.flatMap((sample) => sample.pulseIndex === null ? [] : [sample.pulseIndex]))];
      expect(usedIndices.length).toBeGreaterThanOrEqual(25);
      expect(usedIndices.every((index, position) => position === 0 || index - usedIndices[position - 1]! <= 2),
        `no more than one used beat may be missing: ${usedIndices.join(',')}`).toBe(true);
      const pulsePeaks = pulseEntries(pulseSamples);
      const firstVideoMs = pulseSamples[0]?.videoMs ?? 0;
      const lastVideoMs = pulseSamples[pulseSamples.length - 1]?.videoMs ?? firstVideoMs;
      const completeBeatIndices = beats.beatsMs.map((beatMs, index) => ({ beatMs, index }))
        .filter(({ beatMs }) => beatMs >= firstVideoMs + 80 && beatMs + 80 <= lastVideoMs)
        .map(({ index }) => index);
      const peakCounts = new Map<number, number>();
      const pulseIndexTransitions = pulseSamples.filter((sample, index) => index === 0
        ? sample.beat >= 0
        : sample.beat >= 0 && sample.beat !== pulseSamples[index - 1]?.beat);
      for (const sample of pulseIndexTransitions) peakCounts.set(sample.beat, (peakCounts.get(sample.beat) ?? 0) + 1);
      const completePeakCounts = completeBeatIndices.map((index) => peakCounts.get(index) ?? 0);
      const updateCounts = new Map<number, number>();
      for (const line of debugLogs) {
        const match = line.match(/\[CinemaMusic\] update .* beat=(\d+)/);
        if (match) {
          const index = Number(match[1]);
          updateCounts.set(index, (updateCounts.get(index) ?? 0) + 1);
        }
      }
      const completeUpdateCounts = completeBeatIndices.map((index) => updateCounts.get(index) ?? 0);
      console.info(`[C-1032] 90 BPM live pulse over 20s: frameSamples=${pulseSamples.length}, complete beats=${completeBeatIndices.length}, sampled opacity peaks=${pulsePeaks.length}, WAAPI starts per beat=[${completePeakCounts.join(',')}], sampled peak beat IDs=[${pulsePeaks.map((peak) => peak.beat).join(',')}], used beat IDs=[${usedIndices.join(',')}].`);
      console.info(`[C-1038] scheduled updates per complete beat=[${completeUpdateCounts.join(',')}].`);
      expect(completeBeatIndices.length).toBeGreaterThanOrEqual(25);
      expect(completePeakCounts.every((count) => count === 1), `one WAAPI peak start per complete beat; counts=${completePeakCounts.join(',')}`).toBe(true);
      expect(completeUpdateCounts.every((count) => count === 1), `exactly one scheduled music update per complete beat; counts=${completeUpdateCounts.join(',')}`).toBe(true);
      expect(observedLiveActionSnapshots.length, `configured ${expectedSnapshotSource} path must deliver live Hype/LED snapshots`)
        .toBeGreaterThanOrEqual(3);
    } finally {
      await live.context.close();
    }
  } finally {
    await mediaCommand(request, 'PAUSE').catch(() => undefined);
    if (activeMediaId) await request.delete(`${serverUrl}/api/cinema/media/${encodeURIComponent(activeMediaId)}`, { headers: auth }).catch(() => undefined);
    if (mockSessionId) await stopMockCinemaSession(request, mockSessionId);
  }
});

test('C-1034: MUSIC pulse rebinds when the local video DOM node is replaced', async ({ browser, request }) => {
  test.skip(process.env.QUIZ_CINEMA_ENABLED !== '1', 'C-1034 requires the real Cinema API.');
  test.skip(!hasFfmpeg, 'C-1034 requires ffmpeg.');
  test.setTimeout(90_000);

  let activeMediaId: string | null = null;
  let game: Awaited<ReturnType<typeof createGamePage>> | null = null;
  const debugLogs: string[] = [];
  try {
    await ensureCinema(request);
    const uploaded = await request.post(`${serverUrl}/api/cinema/media/import`, {
      headers: { ...auth, 'content-type': 'application/x-cinema-video', 'x-file-name': 'c1034-rebind-90-bpm.mp4', 'x-media-usage': 'PLAYBACK' },
      data: readFileSync(sourceVideo),
    });
    expect(uploaded.status(), await uploaded.text()).toBe(201);
    activeMediaId = ((await uploaded.json()) as { media: { id: string } }).media.id;
    await mediaCommand(request, 'SELECT', activeMediaId);
    await mediaCommand(request, 'PLAY');
    const { beats } = await waitForAnalyzedBeats(request, activeMediaId);
    expect(beats.bpm).toBeCloseTo(90, 0);
    await setHypeEnabled(request, true);
    await setLedSpeed(request, 'MUSIC');
    await setLedPattern(request, 'AUTO');
    await startHypeParty(request);

    const liveGame = await createGamePage(browser, 'MUSIC', undefined, undefined, { onDebugLog: (line) => debugLogs.push(line) });
    game = liveGame;
    await expect.poll(() => liveGame.musicBeatReady(), { timeout: 10_000 }).toBe(true);
    await expect.poll(() => liveGame.page.locator('[data-testid="cinema-stage"]').getAttribute('data-music-active')).toBe('true');
    await expect.poll(() => liveGame.page.locator('[data-testid="cinema-hype-lit-sticks"]').evaluate((layer) =>
      layer.getAnimations().some((animation) => animation.playState === 'running'))).toBe(true);
    const swap = await replaceLocalVideoElement(liveGame.page);
    expect(swap).toMatchObject({ oldConnected: false, newConnected: true, paused: false });
    expect(swap.targetTime - swap.previousTime, 'replacement must jump far enough to distinguish a stale video clock').toBeGreaterThanOrEqual(1.9);
    await expect.poll(() => liveGame.page.evaluate((beatTimes) => {
      const stage = document.querySelector<HTMLElement>('[data-testid="cinema-stage"]');
      const video = document.querySelector<HTMLVideoElement>('[data-testid="cinema-screen-video"]');
      const layer = document.querySelector<HTMLElement>('[data-testid="cinema-hype-lit-sticks"]');
      const videoMs = (video?.currentTime ?? 0) * 1_000;
      const expectedBeat = beatTimes.reduce((latest, beatMs, index) => beatMs <= videoMs ? index : latest, -1);
      return Boolean(stage?.dataset.musicActive === 'true' && video?.isConnected && video.readyState >= 2
        && !video.paused && !video.seeking && layer?.getAnimations().some((animation) => animation.playState === 'running')
        && Number(layer?.dataset.musicPulseIndex ?? '-1') === expectedBeat);
    }, beats.beatsMs), { timeout: 850, intervals: [20, 50, 100, 100, 150, 200, 200] }).toBe(true);
    const replacementState = await liveGame.page.evaluate((beatTimes) => {
      const layer = document.querySelector<HTMLElement>('[data-testid="cinema-hype-lit-sticks"]');
      const video = document.querySelector<HTMLVideoElement>('[data-testid="cinema-screen-video"]');
      const videoMs = (video?.currentTime ?? 0) * 1_000;
      const expectedBeat = beatTimes.reduce((latest, beatMs, index) => beatMs <= videoMs ? index : latest, -1);
      return { pulseIndex: Number(layer?.dataset.musicPulseIndex ?? '-1'), expectedBeat, videoMs,
        active: document.querySelector<HTMLElement>('[data-testid="cinema-stage"]')?.dataset.musicActive ?? null };
    }, beats.beatsMs);
    console.info(`[C-1034] replacement video within one beat: ${JSON.stringify({ ...swap, replacementState })}; diagnostics=${debugLogs.join(' | ')}.`);
    expect(replacementState.pulseIndex).toBe(replacementState.expectedBeat);
    expect(debugLogs.some((line) => line.includes('videoBinding') && line.includes('heldMatchesCurrent=true')),
      'the listener must attach to the current connected video element after replacement').toBe(true);
  } finally {
    await game?.context.close().catch(() => undefined);
    await mediaCommand(request, 'PAUSE').catch(() => undefined);
    if (activeMediaId) await request.delete(`${serverUrl}/api/cinema/media/${encodeURIComponent(activeMediaId)}`, { headers: auth }).catch(() => undefined);
  }
});
