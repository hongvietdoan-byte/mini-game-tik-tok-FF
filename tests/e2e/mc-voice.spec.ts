import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { CinemaStatePushPayloadSchema, DEFAULT_CINEMA_FX, DEFAULT_CINEMA_HYPE_LED, type CinemaSnapshot, type McVoiceCue, type PublicSnapshot } from '@quiz/contracts';
import { makeMockSnapshot } from '../../apps/overlay/src/mock/snapshots';
import type { CinemaStateResponse } from '../../apps/overlay/src/cinema/CinemaStage';

type McVoiceProbe = {
  contexts: number;
  voiceStarts: number;
  voiceStops: number;
  activeVoiceSources: number;
  maxConcurrentVoices: number;
  bgmStarts: number;
  sfxStarts: number;
  sfxTargets: number[];
};

declare global {
  interface Window { __mcVoiceProbe?: McVoiceProbe; }
}

const assetUrl = `/api/mc-voice/assets/${'a'.repeat(64)}`;

function cue(cueId: string, durationMs: number, startsAtServerMs: number, eventType: McVoiceCue['eventType'] = 'QUESTION'): McVoiceCue {
  return { cueId, eventType, assetUrl, durationMs, startsAtServerMs };
}

async function installFakeAudioProvider(page: Page) {
  await page.addInitScript(() => {
    const probe: McVoiceProbe = {
      contexts: 0,
      voiceStarts: 0,
      voiceStops: 0,
      activeVoiceSources: 0,
      maxConcurrentVoices: 0,
      bgmStarts: 0,
      sfxStarts: 0,
      sfxTargets: [],
    };
    window.__mcVoiceProbe = probe;

    type GainWithRole = GainNode & { role: string };
    class FakeAudioContext {
      state: AudioContextState = 'running';
      destination = {} as AudioDestinationNode;
      onstatechange: ((this: BaseAudioContext, ev: Event) => unknown) | null = null;
      sampleRate = 44_100;
      private readonly startedAt = Date.now();
      private gainIndex = 0;

      constructor() { probe.contexts += 1; }
      get currentTime() { return (Date.now() - this.startedAt) / 1_000; }

      createGain() {
        const role = ['master', 'sfx', 'bgm', 'voice'][this.gainIndex++] ?? 'other';
        let gainValue = 0;
        const gain = {
          get value() { return gainValue; },
          set value(value: number) { gainValue = value; },
          cancelScheduledValues() {},
          setValueAtTime(value: number) { gainValue = value; },
          setTargetAtTime(value: number) {
            gainValue = value;
            if (role === 'sfx') probe.sfxTargets.push(value);
          },
          exponentialRampToValueAtTime(value: number) { gainValue = value; },
          linearRampToValueAtTime(value: number) { gainValue = value; },
        } as unknown as AudioParam;
        return { role, gain, connect() {} } as unknown as GainWithRole;
      }

      createBufferSource() {
        let destinationRole = '';
        let endTimer = 0;
        let finished = false;
        const source = {
          buffer: null as AudioBuffer | null,
          loop: false,
          onended: null as ((this: AudioScheduledSourceNode, ev: Event) => unknown) | null,
          connect(destination: GainWithRole) { destinationRole = destination.role; },
          start: (when = this.currentTime, _offset = 0, duration = 0.25) => {
            if (destinationRole === 'bgm') { probe.bgmStarts += 1; return; }
            if (destinationRole === 'sfx') { probe.sfxStarts += 1; return; }
            if (destinationRole !== 'voice') return;
            probe.voiceStarts += 1;
            probe.activeVoiceSources += 1;
            probe.maxConcurrentVoices = Math.max(probe.maxConcurrentVoices, probe.activeVoiceSources);
            endTimer = window.setTimeout(() => {
              if (finished) return;
              finished = true;
              probe.activeVoiceSources -= 1;
              source.onended?.call(source as unknown as AudioScheduledSourceNode, new Event('ended'));
            }, Math.max(0, (when - this.currentTime + duration) * 1_000));
          },
          stop: () => {
            if (destinationRole !== 'voice' || finished) return;
            finished = true;
            window.clearTimeout(endTimer);
            probe.voiceStops += 1;
            probe.activeVoiceSources = Math.max(0, probe.activeVoiceSources - 1);
            source.onended?.call(source as unknown as AudioScheduledSourceNode, new Event('ended'));
          },
        };
        return source as unknown as AudioBufferSourceNode;
      }

      createOscillator() {
        const param = { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} } as unknown as AudioParam;
        return { type: 'sine', frequency: param, connect() {}, start() {}, stop() {}, onended: null } as unknown as OscillatorNode;
      }

      createBuffer(channels: number, length: number, sampleRate: number) {
        return { duration: length / sampleRate, getChannelData: () => new Float32Array(length) } as unknown as AudioBuffer;
      }
      createBiquadFilter() {
        const param = { value: 0, setValueAtTime() {} } as unknown as AudioParam;
        return { type: 'lowpass', frequency: param, Q: param, connect() {} } as unknown as BiquadFilterNode;
      }
      decodeAudioData() { return Promise.resolve({ duration: 2.5 } as AudioBuffer); }
      resume() { this.state = 'running'; return Promise.resolve(); }
      close() { this.state = 'closed'; return Promise.resolve(); }
    }

    (window as typeof window & { AudioContext: typeof AudioContext }).AudioContext = FakeAudioContext as unknown as typeof AudioContext;
  });
}

async function installVoiceSnapshots(page: Page, onHello: (
  send: (seq: number, stateVersion: number, voiceCue: McVoiceCue | null) => void,
  sendCinemaState: (state: CinemaStateResponse, seq: number) => void,
) => void, baseSnapshot?: PublicSnapshot) {
  const base = baseSnapshot ?? makeMockSnapshot('question');
  if (!base) throw new Error('Missing question snapshot fixture.');
  await page.routeWebSocket('/ws', (socket) => {
    socket.onMessage((raw) => {
      const message = JSON.parse(String(raw)) as { type?: string };
      if (message.type !== 'HELLO') return;
      const send = (seq: number, stateVersion: number, voiceCue: McVoiceCue | null) => {
        const payload = { ...base, stateVersion, mcVoiceCue: voiceCue } as PublicSnapshot;
        socket.send(JSON.stringify({
          v: 1,
          type: 'STATE_SNAPSHOT',
          seq,
          sessionId: payload.sessionId,
          stateVersion,
          serverTimeMs: Date.now(),
          payload,
        }));
      };
      const sendCinemaState = (state: CinemaStateResponse, seq: number) => {
        const serverTimeMs = Date.now();
        state.serverTimeMs = serverTimeMs;
        state.cinema.revision = state.revision;
        const { revision, serverTimeMs: _serverTimeMs, ...view } = state;
        const payload = { revision, serverTimeMs, state: view };
        const validation = CinemaStatePushPayloadSchema.safeParse(payload);
        if (!validation.success) throw new Error(`Invalid Cinema state push: ${validation.error.message}`);
        socket.send(JSON.stringify({
          v: 1, type: 'CINEMA_STATE', seq, sessionId: base.sessionId, stateVersion: base.stateVersion,
          serverTimeMs,
          payload,
        }));
      };
      onHello(send, sendCinemaState);
    });
  });
}

async function probe(page: Page) {
  return page.evaluate(() => window.__mcVoiceProbe!);
}

function makeCinemaState(mediaState: 'READY' | 'PLAYING'): CinemaStateResponse {
  const now = Date.now();
  const revision = 1;
  return {
    appMode: 'CINEMA', modeEpoch: 1, revision, modeSwitchDisabledReason: null, serverTimeMs: now,
    cinema: {
      revision,
      loop: false,
      background: { mediaId: null },
      media: {
        state: mediaState,
        mediaId: mediaState === 'PLAYING' ? 'c0681-voice-duck-video' : null,
        kind: mediaState === 'PLAYING' ? 'LOCAL' : null,
        remoteId: null,
        isLive: false,
        positionMs: 0, durationMs: mediaState === 'PLAYING' ? 10_000 : null,
        paused: mediaState !== 'PLAYING', startsAtServerMs: mediaState === 'PLAYING' ? now : null, error: null,
      },
      poll: { state: 'IDLE' }, audience: { variant: 'A', slots: [] },
      hype: { enabled: false, energy: 0, partyUntilMs: null, actions: [] },
      hypeLed: DEFAULT_CINEMA_HYPE_LED,
      likeRules: { audienceThreshold: 100 },
      mc: { visible: false, mode: 'MANUAL_HIDE', text: null, pose: 'IDLE', cueId: null, autoHideAfterMs: 4_000 },
      lighting: 'WAITING', fx: { ...DEFAULT_CINEMA_FX, waitingMusicVolumePercent: 100 },
      audio: { seq: 0, command: null, playback: null },
    } as CinemaSnapshot,
    seatPace: { vipMaxSwaps: 2, vipSwapWindowMs: 15_000, audienceMaxChanges: 2, audienceChangeWindowMs: 15_000 },
    mockLikes: { active: false, totalEmitted: 0, viewers: null, likesPerSecond: null, durationSec: null,
      startedAtMs: null, endsAtMs: null, stoppedAtMs: null, stopReason: null },
  };
}

async function installCinemaRoutes(page: Page, state: CinemaStateResponse) {
  const testVideo = readFileSync(new URL('../fixtures/cinema-probe.mp4', import.meta.url));
  const audioSamples = 8_000 * 60;
  const silentWav = Buffer.alloc(44 + audioSamples, 128);
  silentWav.write('RIFF', 0);
  silentWav.writeUInt32LE(36 + audioSamples, 4);
  silentWav.write('WAVEfmt ', 8);
  silentWav.writeUInt32LE(16, 16);
  silentWav.writeUInt16LE(1, 20);
  silentWav.writeUInt16LE(1, 22);
  silentWav.writeUInt32LE(8_000, 24);
  silentWav.writeUInt32LE(8_000, 28);
  silentWav.writeUInt16LE(1, 32);
  silentWav.writeUInt16LE(8, 34);
  silentWav.write('data', 36);
  silentWav.writeUInt32LE(audioSamples, 40);
  await page.route('**/api/cinema/state*', (route) => {
    state.serverTimeMs = Date.now();
    state.cinema.revision = state.revision;
    return route.fulfill({ json: state });
  });
  await page.route('**/api/cinema/audio/status', (route) => route.fulfill({ status: 204, body: '' }));
  await page.route('**/assets/audio/cinema-waiting-*.ogg', (route) => route.fulfill({ status: 200, contentType: 'audio/wav', body: silentWav }));
  await page.route('**/cinema/media/c0681-voice-duck-video*', (route) => route.fulfill({ status: 200, contentType: 'video/mp4', body: testVideo }));
  await page.route('**/api/theme*', (route) => route.fulfill({ json: {
    id: 'default', name: 'Default', version: 1, tokens: {}, fonts: [], assets: {}, texts: {},
    cinemaTokens: {}, cinemaAssets: {}, cinemaSprites: [],
  } }));
  await page.addInitScript(() => {
    HTMLMediaElement.prototype.load = function () {};
    HTMLMediaElement.prototype.play = function () { return Promise.resolve(); };
  });
}

test('C-0681 program Cinema phát giọng MC một lần, không phát ở preview và giảm âm thanh Cinema', async ({ page }) => {
  test.setTimeout(60_000);
  const base = makeMockSnapshot('question');
  if (!base) throw new Error('Missing question snapshot fixture.');
  const cinemaBase = { ...base, features: { ...(base.features ?? {}), cinema: true } } as PublicSnapshot;
  const state = makeCinemaState('READY');
  let sendProgram: (seq: number, stateVersion: number, voiceCue: McVoiceCue | null) => void = (_seq, _stateVersion, _voiceCue) => {
    throw new Error('Overlay WebSocket did not send HELLO.');
  };

  await installFakeAudioProvider(page);
  await installCinemaRoutes(page, state);
  await page.route('**/api/mc-voice/assets/**', (route) => route.fulfill({ status: 200, contentType: 'audio/mpeg', body: 'fake audio' }));
  let sendCinemaState: (state: CinemaStateResponse, seq: number) => void = (_state, _seq) => {
    throw new Error('Overlay WebSocket did not send HELLO.');
  };
  await installVoiceSnapshots(page, (send, sendState) => {
    sendProgram = send;
    sendCinemaState = sendState;
    send(1, 1, null);
    sendState(state, 2);
  }, cinemaBase);
  await page.goto('/?role=program', { waitUntil: 'domcontentloaded' });
  await expect(page.getByTestId('cinema-stage')).toBeVisible();
  await expect(page.getByTestId('cinema-mc-layer')).toHaveAttribute('data-visible', 'false');
  const music = page.locator('audio[src*="cinema-waiting-1.ogg"]');
  const musicVolume = () => music.evaluate((element) => (element as HTMLAudioElement).volume);
  const configuredMusicVolume = state.cinema.fx.waitingMusicVolumePercent / 100;
  await expect(page.getByTestId('cinema-audio-runtime')).toHaveAttribute('data-audio-state', 'PLAYING');
  let baselineMusicVolume = 0;
  await expect.poll(async () => {
    const firstSample = await musicVolume();
    await page.waitForTimeout(300);
    baselineMusicVolume = await musicVolume();
    return Math.abs(baselineMusicVolume - firstSample) <= 0.01
      && baselineMusicVolume >= configuredMusicVolume * 0.9;
  }, { timeout: 5_000 }).toBe(true);

  const firstCue = cue('f20b774a-24a2-44ee-a7a1-b21b874f2f00', 900, Date.now(), 'OPERATOR_CHAT');
  sendProgram(2, 2, firstCue);
  setTimeout(() => sendProgram(3, 3, { ...firstCue }), 100);
  await expect.poll(async () => (await probe(page)).voiceStarts).toBe(1);
  await page.waitForTimeout(150);
  console.log(`C-0681 music baseline=${baselineMusicVolume} during voice=${await musicVolume()}`);
  expect(await probe(page)).toMatchObject({ bgmStarts: 0, sfxStarts: 0 });
  const expectedDuckVolume = configuredMusicVolume * 0.3;
  await expect.poll(async () => Math.abs(await musicVolume() - expectedDuckVolume) <= 0.03, { timeout: 2_000 }).toBe(true);
  await expect.poll(async () => await musicVolume() >= configuredMusicVolume * 0.9, { timeout: 2_500 }).toBe(true);

  state.revision += 1;
  state.cinema.media = {
    state: 'PLAYING', mediaId: 'c0681-voice-duck-video', kind: 'LOCAL', remoteId: null, isLive: false, positionMs: 0, durationMs: 10_000,
    paused: false, startsAtServerMs: Date.now(), error: null,
  };
  state.cinema.lighting = 'PLAYING';
  sendCinemaState(state, 5);
  const videoCue = cue('036a024d-e5b0-4f21-9b0c-768f725f28d1', 900, Date.now(), 'OPERATOR_CHAT');
  sendProgram(6, 6, videoCue);
  const video = page.getByTestId('cinema-screen-video');
  await expect(video).toBeVisible();
  await expect.poll(async () => (await probe(page)).voiceStarts).toBe(2);
  await expect.poll(() => video.evaluate((element) => (element as HTMLVideoElement).volume), { timeout: 1_000 }).toBeCloseTo(0.3, 1);
  await expect.poll(() => video.evaluate((element) => (element as HTMLVideoElement).volume), { timeout: 2_500 }).toBeGreaterThan(0.95);
  await expect(page.getByTestId('overlay-audio-runtime')).toHaveAttribute('data-voice-only', 'true');
  await expect(page.getByTestId('overlay-audio-runtime')).toHaveAttribute('data-cue-count', '0');

  const preview = await page.context().newPage();
  const previewState = makeCinemaState('READY');
  await installFakeAudioProvider(preview);
  await installCinemaRoutes(preview, previewState);
  await preview.route('**/api/mc-voice/assets/**', (route) => route.fulfill({ status: 200, contentType: 'audio/mpeg', body: 'fake audio' }));
  await installVoiceSnapshots(preview, (send) => {
    send(1, 1, cue('134602b4-853b-42ab-9b23-21155db9b4a4', 900, Date.now(), 'OPERATOR_CHAT'));
  }, cinemaBase);
  await preview.goto('/?role=preview', { waitUntil: 'domcontentloaded' });
  await expect(preview.getByTestId('cinema-stage')).toBeVisible();
  await page.waitForTimeout(250);
  expect(await probe(preview)).toEqual({ contexts: 0, voiceStarts: 0, voiceStops: 0, activeVoiceSources: 0, maxConcurrentVoices: 0, bgmStarts: 0, sfxStarts: 0, sfxTargets: [] });
  await preview.close();
});

test('program phát một lần cho mỗi cueId trùng trong snapshot và duck SFX', async ({ page }) => {
  await installFakeAudioProvider(page);
  await page.route('**/api/mc-voice/assets/**', (route) => route.fulfill({ status: 200, contentType: 'audio/mpeg', body: 'fake audio' }));
  await installVoiceSnapshots(page, (send) => {
    const first = cue('5313b7b7-5a67-4f2d-a17e-f9406f5f4321', 3_000, Date.now() + 50);
    send(1, 1, first);
    setTimeout(() => send(2, 2, { ...first }), 300);
  });

  await page.goto('/?role=program&sfx=0.6&bgm=0', { waitUntil: 'domcontentloaded' });
  await expect(page.getByTestId('stage')).toBeVisible();
  await expect.poll(async () => (await probe(page)).voiceStarts).toBe(1);
  await page.waitForTimeout(450);
  expect((await probe(page)).voiceStarts).toBe(1);

  const result = await probe(page);
  expect(result.contexts).toBe(1);
  expect(result.maxConcurrentVoices).toBe(1);
  expect(result.sfxTargets.some((value) => Math.abs(value - 0.6 * 0.18) < 0.00001)).toBe(true);
  expect(result.sfxTargets.some((value) => Math.abs(value - 0.6) < 0.00001)).toBe(true);
});

test('ROUND_WINNER ẩn bong bóng nhưng vẫn phát cue voice của MC', async ({ page }) => {
  await installFakeAudioProvider(page);
  await page.route('**/api/mc-voice/assets/**', (route) => route.fulfill({ status: 200, contentType: 'audio/mpeg', body: 'fake audio' }));
  const winnerSnapshot = makeMockSnapshot('round-winner');
  if (!winnerSnapshot) throw new Error('Missing three-winner round fixture.');
  await installVoiceSnapshots(page, (send) => {
    send(1, 1, cue('8123386f-f29b-4a39-b56e-833adfe9bd21', 3_000, Date.now() + 50, 'ROUND_COMPLETE_GENERIC'));
  }, winnerSnapshot);

  await page.goto('/?role=program&bgm=0', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('[data-testid^="podium-slot-"]')).toHaveCount(3);
  await expect(page.locator('.v3-mc--voice-only')).toBeVisible();
  await expect(page.locator('.v3-bubble')).toHaveCount(0);
  await expect.poll(async () => (await probe(page)).voiceStarts).toBe(1);
});

test('cue mới dừng giọng cũ trước khi phát, không chồng audio', async ({ page }) => {
  await installFakeAudioProvider(page);
  await page.route('**/api/mc-voice/assets/**', (route) => route.fulfill({ status: 200, contentType: 'audio/mpeg', body: 'fake audio' }));
  await installVoiceSnapshots(page, (send) => {
    send(1, 1, cue('5313b7b7-5a67-4f2d-a17e-f9406f5f4321', 5_000, Date.now()));
    setTimeout(() => send(2, 2, cue('694a9b45-252b-4eba-8d3b-7108e729142b', 1_500, Date.now() + 50)), 1_000);
  });

  await page.goto('/?role=program&sfx=0.6&bgm=0', { waitUntil: 'domcontentloaded' });
  await expect(page.getByTestId('stage')).toBeVisible();
  await expect.poll(async () => (await probe(page)).voiceStarts).toBe(1);
  await expect.poll(async () => (await probe(page)).voiceStarts).toBe(2);
  const result = await probe(page);
  expect(result.voiceStops).toBeGreaterThanOrEqual(1);
  expect(result.maxConcurrentVoices).toBe(1);
});

test('preview nhận cùng snapshot nhưng tuyệt đối không tạo audio provider hay phát tiếng', async ({ page }) => {
  await installFakeAudioProvider(page);
  await page.route('**/api/mc-voice/assets/**', (route) => route.fulfill({ status: 200, contentType: 'audio/mpeg', body: 'fake audio' }));
  await installVoiceSnapshots(page, (send) => {
    send(1, 1, cue('5313b7b7-5a67-4f2d-a17e-f9406f5f4321', 1_000, Date.now()));
  });

  await page.goto('/?role=preview&sfx=0.6', { waitUntil: 'domcontentloaded' });
  await expect(page.getByTestId('stage')).toBeVisible();
  await page.waitForTimeout(250);
  expect(await probe(page)).toEqual({ contexts: 0, voiceStarts: 0, voiceStops: 0, activeVoiceSources: 0, maxConcurrentVoices: 0, bgmStarts: 0, sfxStarts: 0, sfxTargets: [] });
});

test('asset MC 404 được bỏ qua im lặng, không làm lỗi overlay', async ({ page }) => {
  await installFakeAudioProvider(page);
  await page.route('**/api/mc-voice/assets/**', (route) => route.fulfill({ status: 404, body: 'not found' }));
  await installVoiceSnapshots(page, (send) => {
    send(1, 1, cue('5313b7b7-5a67-4f2d-a17e-f9406f5f4321', 1_000, Date.now()));
  });

  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  await page.goto('/?role=program&sfx=0.6', { waitUntil: 'domcontentloaded' });
  await expect(page.getByTestId('stage')).toBeVisible();
  await expect(page.getByTestId('overlay-audio-runtime')).toHaveAttribute('data-audio-state', 'running');
  await page.waitForTimeout(150);
  expect((await probe(page)).voiceStarts).toBe(0);
  expect(pageErrors).toEqual([]);
});
