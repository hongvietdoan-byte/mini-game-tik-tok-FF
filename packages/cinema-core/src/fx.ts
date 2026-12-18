import type { CinemaFxSettings } from '@quiz/contracts';
import type { CinemaState } from './index';

export const LIGHT_TRANSITION_MS = {
  FAST: { down: 1_000, up: 800 },
  NORMAL: { down: 2_500, up: 1_500 },
  SLOW: { down: 4_000, up: 2_500 },
} as const;

/** Resolve house lights independently from the existing screen lighting state. */
export function resolveHouseLights(fx: CinemaFxSettings, viewState: CinemaState) {
  const lightsOn = fx.lightsMode === 'MANUAL' ? fx.manualLightsOn : viewState !== 'PLAYING';
  const transition = LIGHT_TRANSITION_MS[fx.transition];
  return {
    lightsOn,
    dimOpacity: lightsOn ? 0 : fx.dimPercent / 100,
    transitionMs: lightsOn ? transition.up : transition.down,
  };
}

export const GLINT_ANCHORS = [
  { id: 'silk-l', x: 154, y: 144, size: 18 },
  { id: 'silk-r', x: 956, y: 114, size: 18 },
  { id: 'frame-tl', x: 71, y: 331, size: 16 },
  { id: 'frame-tc', x: 532, y: 331, size: 16 },
  { id: 'frame-tr', x: 990, y: 332, size: 16 },
  { id: 'frame-bl', x: 18, y: 897, size: 16 },
  { id: 'frame-br', x: 1061, y: 898, size: 16 },
  { id: 'logo-a', x: 705, y: 118, size: 20 },
  { id: 'logo-b', x: 388, y: 205, size: 14 },
  { id: 'step5-l', x: 30, y: 1564, size: 14 },
  { id: 'step6-r', x: 1050, y: 1738, size: 16 },
] as const;
export const GLINT_DELAY_MS = [8_000, 15_000] as const;
export const SWEEP_DELAY_MS = [45_000, 60_000] as const;
export const FLOOR_SWEEP_DELAY_MS = [12_000, 20_000] as const;

function between(rng: () => number, minimum: number, maximum: number) {
  const value = rng();
  const normalized = Number.isFinite(value) ? Math.min(0.999_999_999, Math.max(0, value)) : 0;
  return minimum + Math.floor(normalized * (maximum - minimum + 1));
}

export function nextGlint(rng: () => number, recentIds: readonly string[]) {
  const recent = new Set(recentIds.slice(0, 3));
  const candidates = GLINT_ANCHORS.filter((anchor) => !recent.has(anchor.id));
  const anchor = candidates[between(rng, 0, Math.max(0, candidates.length - 1))]!;
  return { anchor, delayMs: between(rng, GLINT_DELAY_MS[0], GLINT_DELAY_MS[1]) };
}

export type SweepTarget = 'frame' | 'logo';
export function nextSweep(rng: () => number, last: SweepTarget | null) {
  const target: SweepTarget = last === null
    ? (between(rng, 0, 1) === 0 ? 'frame' : 'logo')
    : last === 'frame' ? 'logo' : 'frame';
  return { target, delayMs: between(rng, SWEEP_DELAY_MS[0], SWEEP_DELAY_MS[1]) };
}

export function nextFloorSweepDelay(rng: () => number) {
  return between(rng, FLOOR_SWEEP_DELAY_MS[0], FLOOR_SWEEP_DELAY_MS[1]);
}
