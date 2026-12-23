import { expect, test, type Page } from '@playwright/test';
import { DEFAULT_CINEMA_FX, DEFAULT_CINEMA_HYPE_LED } from '@quiz/contracts';
import type { CinemaAudioPlayback, CinemaAudioSequencedCommand, CinemaAudioStatus, CinemaSnapshot } from '@quiz/contracts';

const silentWave = (() => {
  const sampleRate = 8_000;
  const sampleCount = sampleRate * 20;
  const bytes = Buffer.alloc(44 + sampleCount * 2);
  bytes.write('RIFF', 0);
  bytes.writeUInt32LE(bytes.length - 8, 4);
  bytes.write('WAVEfmt ', 8);
  bytes.writeUInt32LE(16, 16);
  bytes.writeUInt16LE(1, 20);
  bytes.writeUInt16LE(1, 22);
  bytes.writeUInt32LE(sampleRate, 24);
  bytes.writeUInt32LE(sampleRate * 2, 28);
  bytes.writeUInt16LE(2, 32);
  bytes.writeUInt16LE(16, 34);
  bytes.write('data', 36);
  bytes.writeUInt32LE(bytes.length - 44, 40);
  return bytes;
})();

function makeCinemaState(): { appMode: 'CINEMA' | 'QUIZ'; modeEpoch: number; revision: number; modeSwitchDisabledReason: null; serverTimeMs: number; cinema: CinemaSnapshot } {
  const now = Date.now();
  return {
    appMode: 'CINEMA', modeEpoch: 2, revision: 3, modeSwitchDisabledReason: null,
    cinema: {
      revision: 3,
      loop: false,
      background: { mediaId: null },
      media: { state: 'READY', mediaId: null, kind: null, remoteId: null, isLive: false, positionMs: 0, durationMs: null, paused: false, startsAtServerMs: null, error: null },
      poll: { state: 'IDLE' }, audience: { variant: 'A', slots: [] },
      hype: { enabled: false, energy: 0, partyUntilMs: null, actions: [] },
      hypeLed: DEFAULT_CINEMA_HYPE_LED,
      likeRules: { audienceThreshold: 100 }, mc: { visible: false, mode: 'AUTO', text: null, pose: 'IDLE', cueId: null, autoHideAfterMs: 4_000 }, lighting: 'WAITING',
      fx: { ...DEFAULT_CINEMA_FX }, audio: { seq: 0, command: null as CinemaAudioSequencedCommand | null, playback: null as CinemaAudioPlayback | null },
    },
    serverTimeMs: now,
  };
}

async function mockAudioAndStatus(page: Page, getState: () => ReturnType<typeof makeCinemaState>) {
  await page.route('**/assets/audio/cinema-waiting-*.ogg', (route) => route.fulfill({ contentType: 'audio/wav', body: silentWave }));
  await page.route('**/api/cinema/state*', (route) => {
    const state = getState();
    state.serverTimeMs = Date.now();
    return route.fulfill({ json: state });
  });
  await page.route('**/api/cinema/audio/status', async (route) => {
    const body = route.request().postDataJSON() as CinemaAudioStatus;
    const current = getState();
    current.cinema.audio.playback = { ...body, updatedAtMs: Date.now() };
    return route.fulfill({ status: 204, body: '' });
  });
  await page.route('**/api/theme*', (route) => route.fulfill({ json: {
    id: 'default', name: 'Default', version: 1, tokens: {}, fonts: [], assets: {}, texts: {},
    cinemaTokens: {}, cinemaAssets: {}, cinemaSprites: [],
  } }));
}

test('C-0578 program overlay applies increasing audio seq once and does not replay it after reload', async ({ page }) => {
  test.setTimeout(60_000);
  const state = makeCinemaState();
  let appMode: 'CINEMA' | 'QUIZ' = 'CINEMA';
  const quizAudioAssetRequests: string[] = [];
  page.on('request', (request) => {
    const pathname = new URL(request.url()).pathname;
    if (/^\/assets\/audio\/(?:bgm(?:-[^/]+)?\.(?:mp3|ogg)|(?:question-enter|countdown-tick|timeout|correct-answer|top10|victory|transition)\.(?:mp3|ogg))$/u.test(pathname))
      quizAudioAssetRequests.push(pathname);
  });
  await mockAudioAndStatus(page, () => ({ ...state, appMode }));
  await page.addInitScript(() => {
    const originalPlay = HTMLMediaElement.prototype.play;
    (window as unknown as { cinemaAudioPlayCount: number }).cinemaAudioPlayCount = 0;
    HTMLMediaElement.prototype.play = function () {
      if (this instanceof HTMLAudioElement) {
        const target = window as unknown as { cinemaAudioPlayCount: number };
        target.cinemaAudioPlayCount += 1;
        return Promise.resolve();
      }
      return originalPlay.call(this);
    };
  });

  await page.goto('/?mock=lobby&cinema=1&phase=IDLE&role=program');
  await expect(page.getByTestId('cinema-stage')).toBeVisible();
  await expect(page.getByTestId('cinema-audio-runtime')).toHaveAttribute('data-audio-state', 'PLAYING');
  const quizAudio = page.getByTestId('overlay-audio-runtime');
  await expect(quizAudio).toHaveAttribute('data-voice-only', 'true');
  await expect(quizAudio).toHaveAttribute('data-cue-count', '0');
  expect(quizAudioAssetRequests).toEqual([]);
  await expect.poll(() => page.evaluate(() => (window as unknown as { cinemaAudioPlayCount: number }).cinemaAudioPlayCount)).toBe(1);
  await expect.poll(() => state.cinema.audio.playback?.trackId).toBe('cinema-waiting-1');

  state.cinema.audio.seq = 1;
  state.cinema.audio.command = { seq: 1, type: 'NEXT' };
  await expect(page.getByTestId('cinema-audio-runtime')).toHaveAttribute('data-command-seq', '1');
  await expect.poll(() => page.evaluate(() => (window as unknown as { cinemaAudioPlayCount: number }).cinemaAudioPlayCount)).toBe(2);
  await expect.poll(() => state.cinema.audio.playback?.trackId).toBe('cinema-waiting-2');

  await page.reload();
  await expect(page.getByTestId('cinema-stage')).toBeVisible();
  await expect(page.getByTestId('cinema-audio-runtime')).toHaveAttribute('data-command-seq', '1');
  await expect.poll(() => page.evaluate(() => (window as unknown as { cinemaAudioPlayCount: number }).cinemaAudioPlayCount)).toBe(1);
  await expect.poll(() => state.cinema.audio.playback?.trackId).toBe('cinema-waiting-2');
  await page.waitForTimeout(1_100);
  expect(await page.evaluate(() => (window as unknown as { cinemaAudioPlayCount: number }).cinemaAudioPlayCount)).toBe(1);

  for (let index = 0; index < 10; index += 1) {
    appMode = 'QUIZ';
    state.revision += 1;
    await expect(page.getByTestId('cinema-audio-runtime')).toHaveCount(0);
    await expect(quizAudio).toHaveAttribute('data-voice-only', 'false');
    appMode = 'CINEMA';
    state.revision += 1;
    await expect(page.getByTestId('cinema-audio-runtime')).toHaveAttribute('data-audio-state', 'PLAYING');
    await expect(quizAudio).toHaveAttribute('data-voice-only', 'true');
    await expect(quizAudio).toHaveAttribute('data-cue-count', '0');
  }
  await expect.poll(() => state.cinema.audio.playback?.trackId).toBe('cinema-waiting-2');
  expect(await page.evaluate(() => (window as unknown as { cinemaAudioPlayCount: number }).cinemaAudioPlayCount)).toBe(11);
});
