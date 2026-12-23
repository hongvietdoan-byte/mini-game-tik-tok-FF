import { DEFAULT_CINEMA_HYPE_LED, type CinemaHypeLedSettings } from '@quiz/contracts';

export const CINEMA_LED_COLORS = ['#ff2f9a', '#12b8ff', '#ffc21a', '#35f05a', '#a24dff'] as const;
export type CinemaLedMode = 'same' | 'alt' | 'wave';
export type CinemaLedFrame = { mode: CinemaLedMode; colorA: string; colorB: string };
export type CinemaLedStickFrame = { color: string; brightnessPercent: number; group: 'a' | 'b' };
export type CinemaLedMusicSection = { startMs: number; endMs: number; level: 'MID' | 'HIGH' };
export type CinemaLedMusicTimeline = { virtualNowMs: number; pulseIndex: number; nextBeatPositionMs: number };

const LEGACY_BEAT_MS = 600;
const BEATS_PER_MODE = 8;

function normalizedNow(serverNowMs: number) {
  return Number.isFinite(serverNowMs) ? Math.max(0, serverNowMs) : 0;
}

function normalizedModulo(value: number, divisor: number) {
  return ((value % divisor) + divisor) % divisor;
}

export function isLegacyCinemaLedSettings(settings: CinemaHypeLedSettings) {
  return settings.colorMode === 'AUTO' && settings.pattern === 'AUTO' && settings.speed === 'NORMAL'
    && settings.colorA === DEFAULT_CINEMA_HYPE_LED.colorA && settings.colorB === DEFAULT_CINEMA_HYPE_LED.colorB
    && settings.brightnessPercent === 100 && settings.tap === null;
}

export function cinemaLedBeatMs(settings: CinemaHypeLedSettings) {
  if (settings.speed === 'SLOW') return 900;
  if (settings.speed === 'FAST') return 400;
  if (settings.speed === 'TAP') return settings.tap?.periodMs ?? LEGACY_BEAT_MS;
  return LEGACY_BEAT_MS;
}

/** MUSIC remains the legacy NORMAL speed until ready beat data is actively driving a playing local video. */
export function cinemaLedSettingsForPlayback(settings: CinemaHypeLedSettings, musicActive: boolean): CinemaHypeLedSettings {
  return settings.speed === 'MUSIC' && !musicActive ? { ...settings, speed: 'NORMAL' } : settings;
}

/** Map true video position to the stable 600ms LED pattern clock, skipping alternate beats above 120 BPM. */
export function cinemaLedMusicTimeline(positionMs: number, bpm: number, beatsMs: readonly number[]): CinemaLedMusicTimeline | null {
  if (!Number.isFinite(positionMs) || !Number.isFinite(bpm) || bpm < 70 || bpm > 180 || beatsMs.length === 0) return null;
  const stride = bpm > 120 ? 2 : 1;
  const pulseCount = Math.ceil(beatsMs.length / stride);
  const pulseAt = (index: number) => beatsMs[index * stride]!;
  let low = 0;
  let high = pulseCount;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (pulseAt(middle) <= positionMs) low = middle + 1;
    else high = middle;
  }
  const pulseIndex = low - 1;
  if (pulseIndex < 0) return { virtualNowMs: 0, pulseIndex: -1, nextBeatPositionMs: pulseAt(0) };

  const pulseStartMs = pulseAt(pulseIndex);
  const nextBeatPositionMs = pulseIndex + 1 < pulseCount
    ? pulseAt(pulseIndex + 1) : pulseStartMs + (60_000 / bpm) * stride;
  const intervalMs = nextBeatPositionMs - pulseStartMs;
  if (!Number.isFinite(intervalMs) || intervalMs <= 0) return null;
  const phase = Math.max(0, Math.min(1, (positionMs - pulseStartMs) / intervalMs));
  return { virtualNowMs: pulseIndex * LEGACY_BEAT_MS + phase * LEGACY_BEAT_MS, pulseIndex, nextBeatPositionMs };
}

export function cinemaLedMusicSectionAt(positionMs: number, sections: readonly CinemaLedMusicSection[]) {
  return sections.find((section) => positionMs >= section.startMs && positionMs < section.endMs)?.level ?? null;
}

/** MID is a lighter wash, HIGH uses the configured full brightness, and unclassified spans stay visible. */
export function cinemaLedMusicSectionFactor(level: CinemaLedMusicSection['level'] | null) {
  return level === 'HIGH' ? 1 : level === 'MID' ? 0.8 : 0.65;
}

/** Wake on the first 30fps frame at/after a music boundary instead of polling 1ms for currentTime. */
export function cinemaLedMusicFrameDelayMs(mediaDeltaMs: number, playbackRate = 1) {
  if (!Number.isFinite(mediaDeltaMs) || !Number.isFinite(playbackRate) || playbackRate <= 0) return 34;
  const frameMs = 1_000 / 30;
  const framesUntilBoundary = Math.max(1, Math.ceil(Math.max(0, mediaDeltaMs) / frameMs));
  return (framesUntilBoundary * frameMs) / playbackRate + 1;
}

function median(values: readonly number[]) {
  const sorted = [...values].sort((left, right) => left - right);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[middle - 1]! + sorted[middle]!) / 2 : sorted[middle]!;
}

/** Robust tap tempo from four or more server-clock samples. */
export function cinemaLedTapPeriodMs(tapTimes: readonly number[]) {
  if (tapTimes.length < 4) return null;
  const intervals = tapTimes.slice(1).map((tap, index) => tap - tapTimes[index]!);
  if (intervals.some((interval) => !Number.isFinite(interval) || interval <= 0)) return null;
  const center = median(intervals);
  const inliers = intervals.filter((interval) => Math.abs(interval - center) <= center * 0.25);
  if (inliers.length === 0) return null;
  let periodMs = Math.round(median(inliers));
  if (periodMs < 400) periodMs *= 2;
  return Math.max(400, Math.min(1_500, periodMs));
}

function cinemaLedAnchorMs(settings: CinemaHypeLedSettings) {
  return settings.speed === 'TAP' ? settings.tap?.anchorServerMs ?? 0 : 0;
}

function legacyLedFrame(serverNowMs: number, beatMs: number): CinemaLedFrame {
  const beat = Math.floor(normalizedNow(serverNowMs) / beatMs);
  const modeCycle = Math.floor(beat / (BEATS_PER_MODE * 3));
  const modeBeat = beat % BEATS_PER_MODE;
  const mode: CinemaLedMode = (['same', 'alt', 'wave'] as const)[Math.floor(beat / BEATS_PER_MODE) % 3]!;

  if (mode === 'same') {
    const color = CINEMA_LED_COLORS[(modeCycle + Math.floor(modeBeat / 2)) % CINEMA_LED_COLORS.length]!;
    return { mode, colorA: color, colorB: color };
  }

  if (mode === 'alt') {
    const pairIndex = (modeCycle + Math.floor(modeBeat / 4)) % CINEMA_LED_COLORS.length;
    const first = CINEMA_LED_COLORS[pairIndex]!;
    const second = CINEMA_LED_COLORS[(pairIndex + 1) % CINEMA_LED_COLORS.length]!;
    return modeBeat % 2 === 0
      ? { mode, colorA: first, colorB: second }
      : { mode, colorA: second, colorB: first };
  }

  const color = CINEMA_LED_COLORS[(modeCycle + Math.floor(modeBeat / 2)) % CINEMA_LED_COLORS.length]!;
  return { mode, colorA: color, colorB: color };
}

function stableHash(value: string) {
  let hash = 0x811c9dc5;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** Stable legacy-compatible frame, keyed only by server time and persisted settings. */
export function ledFrame(serverNowMs: number, settings: CinemaHypeLedSettings = DEFAULT_CINEMA_HYPE_LED): CinemaLedFrame {
  const now = normalizedNow(serverNowMs);
  if (isLegacyCinemaLedSettings(settings)) return legacyLedFrame(now, LEGACY_BEAT_MS);

  const beatMs = cinemaLedBeatMs(settings);
  const anchor = cinemaLedAnchorMs(settings);
  const beat = Math.floor((now - anchor) / beatMs);
  const cycle = Math.floor(beat / (BEATS_PER_MODE * 3));
  const auto = legacyLedFrame(Math.max(0, now - anchor), beatMs);
  const autoIndex = normalizedModulo(cycle + Math.floor(normalizedModulo(beat, BEATS_PER_MODE) / 2), CINEMA_LED_COLORS.length);
  const autoColor = CINEMA_LED_COLORS[autoIndex]!;
  const autoNext = CINEMA_LED_COLORS[(autoIndex + 1) % CINEMA_LED_COLORS.length]!;
  const isAlt = settings.pattern === 'ALT' || (settings.pattern === 'AUTO' && auto.mode === 'alt');

  if (settings.pattern === 'STEADY') {
    const color = settings.colorMode === 'SINGLE' ? settings.colorA
      : settings.colorMode === 'DUAL' ? settings.colorA
        : settings.colorMode === 'AUTO' ? autoColor : CINEMA_LED_COLORS[0];
    return settings.colorMode === 'DUAL'
      ? { mode: 'alt', colorA: settings.colorA, colorB: settings.colorB }
      : { mode: 'same', colorA: color, colorB: color };
  }

  const mode: CinemaLedMode = settings.pattern === 'WAVE' ? 'wave'
    : settings.pattern === 'ALT' ? 'alt'
      : settings.pattern === 'AUTO' ? auto.mode : 'same';
  if (settings.colorMode === 'SINGLE') return { mode, colorA: settings.colorA, colorB: settings.colorA };
  if (settings.colorMode === 'DUAL') return { mode: isAlt ? 'alt' : mode, colorA: settings.colorA, colorB: settings.colorB };
  if (settings.colorMode === 'PER_PERSON') return { mode, colorA: CINEMA_LED_COLORS[0], colorB: CINEMA_LED_COLORS[0] };
  if (settings.pattern === 'AUTO') return auto;
  return isAlt
    ? { mode, colorA: beat % 2 === 0 ? autoColor : autoNext, colorB: beat % 2 === 0 ? autoNext : autoColor }
    : { mode, colorA: autoColor, colorB: autoColor };
}

/** Per-person sample used by the overlay and the six-stick dashboard preview. */
export function ledStickFrame(serverNowMs: number, settings: CinemaHypeLedSettings, playerId: string, column = 0): CinemaLedStickFrame {
  const now = normalizedNow(serverNowMs);
  const beatMs = cinemaLedBeatMs(settings);
  const beat = Math.floor((now - cinemaLedAnchorMs(settings)) / beatMs);
  const hash = stableHash(playerId);
  const group: 'a' | 'b' = hash % 2 === 0 ? 'a' : 'b';
  const frame = ledFrame(now, settings);
  let color = frame.colorA;

  if (settings.colorMode === 'SINGLE') color = settings.colorA;
  else if (settings.colorMode === 'DUAL') {
    const swap = (settings.pattern === 'ALT' || (settings.pattern === 'AUTO' && frame.mode === 'alt')) && beat % 2 !== 0;
    color = group === (swap ? 'b' : 'a') ? settings.colorA : settings.colorB;
  } else if (settings.colorMode === 'PER_PERSON') color = CINEMA_LED_COLORS[hash % CINEMA_LED_COLORS.length]!;
  else if (settings.pattern === 'ALT') {
    const baseIndex = normalizedModulo(Math.floor(beat / 2), CINEMA_LED_COLORS.length);
    const first = CINEMA_LED_COLORS[baseIndex]!;
    const second = CINEMA_LED_COLORS[(baseIndex + 1) % CINEMA_LED_COLORS.length]!;
    color = group === (beat % 2 === 0 ? 'a' : 'b') ? first : second;
  } else if (settings.pattern === 'AUTO' && frame.mode === 'alt') color = group === 'a' ? frame.colorA : frame.colorB;

  const brightness = settings.brightnessPercent / 100;
  let level = 1;
  switch (settings.pattern) {
    case 'STEADY':
      level = 1;
      break;
    case 'BLINK':
      level = normalizedModulo(beat, 2) === 0 ? 1 : 0.55;
      break;
    case 'ALT':
      level = settings.colorMode === 'SINGLE' || settings.colorMode === 'PER_PERSON'
        ? normalizedModulo(beat + (group === 'a' ? 0 : 1), 2) === 0 ? 1 : 0.55 : 1;
      break;
    case 'WAVE': {
      const waveColumn = normalizedModulo(beat, 10);
      level = normalizedModulo(Math.round(column) - waveColumn, 10) === 0 ? 1 : 0.55;
      break;
    }
    case 'TWINKLE':
      level = normalizedModulo(beat + (hash % 2), 2) === 0 ? 1 : 0.55;
      break;
    case 'AUTO':
      if (frame.mode === 'wave') {
        const phase = normalizedModulo(now - cinemaLedAnchorMs(settings), beatMs * 2) / (beatMs * 2);
        level = 0.75 + 0.25 * Math.cos(phase * Math.PI * 2);
      } else level = normalizedModulo(beat, 2) === 0 ? 1 : 0.75;
      break;
  }

  return { color, brightnessPercent: Math.round(brightness * level * 100), group };
}

export function nextCinemaLedBoundary(serverNowMs: number, settings: CinemaHypeLedSettings = DEFAULT_CINEMA_HYPE_LED) {
  const now = normalizedNow(serverNowMs);
  if (isLegacyCinemaLedSettings(settings)) return (Math.floor(now / LEGACY_BEAT_MS) + 1) * LEGACY_BEAT_MS;
  const period = cinemaLedBeatMs(settings);
  const anchor = cinemaLedAnchorMs(settings);
  const nextBeat = anchor + (Math.floor((now - anchor) / period) + 1) * period;
  return Math.max(now + 1, nextBeat);
}
