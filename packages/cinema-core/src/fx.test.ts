import { describe, expect, it } from 'vitest';
import { DEFAULT_CINEMA_FX } from '@quiz/contracts';
import { FLOOR_SWEEP_DELAY_MS, GLINT_ANCHORS, GLINT_DELAY_MS, LIGHT_TRANSITION_MS, nextFloorSweepDelay, nextGlint, nextSweep, resolveHouseLights, SWEEP_DELAY_MS } from './fx';

describe('Cinema FX', () => {
  it('resolves AUTO and MANUAL lights for every visible Cinema state and transition', () => {
    for (const transition of ['FAST', 'NORMAL', 'SLOW'] as const) {
      for (const viewState of ['IDLE', 'PLAYING', 'POLL', 'RESULT'] as const) {
        const auto = resolveHouseLights({ ...DEFAULT_CINEMA_FX, transition, dimPercent: 35 }, viewState);
        expect(auto).toEqual(viewState === 'PLAYING'
          ? { lightsOn: false, dimOpacity: 0.35, transitionMs: LIGHT_TRANSITION_MS[transition].down }
          : { lightsOn: true, dimOpacity: 0, transitionMs: LIGHT_TRANSITION_MS[transition].up });
        for (const manualLightsOn of [false, true]) {
          expect(resolveHouseLights({ ...DEFAULT_CINEMA_FX, lightsMode: 'MANUAL', manualLightsOn, transition, dimPercent: 35 }, viewState)).toEqual({
            lightsOn: manualLightsOn,
            dimOpacity: manualLightsOn ? 0 : 0.35,
            transitionMs: manualLightsOn ? LIGHT_TRANSITION_MS[transition].up : LIGHT_TRANSITION_MS[transition].down,
          });
        }
      }
    }
  });

  it('chooses glints with bounded delays and avoids the previous three anchors', () => {
    let seed = 0x51f15e;
    const rng = () => { seed = (seed * 1_664_525 + 1_013_904_223) >>> 0; return seed / 0x1_0000_0000; };
    let recent: string[] = [];
    for (let index = 0; index < 1_000; index += 1) {
      const next = nextGlint(rng, recent);
      expect(GLINT_ANCHORS.some(({ id }) => id === next.anchor.id)).toBe(true);
      expect(next.delayMs).toBeGreaterThanOrEqual(GLINT_DELAY_MS[0]);
      expect(next.delayMs).toBeLessThanOrEqual(GLINT_DELAY_MS[1]);
      expect(recent.slice(0, 3)).not.toContain(next.anchor.id);
      recent = [next.anchor.id, ...recent].slice(0, 3);
    }
  });

  it('repeats a seeded glint sequence and alternates frame/logo sweeps', () => {
    const sequence = (seedValue: number) => {
      let seed = seedValue;
      const rng = () => { seed = (seed * 1_664_525 + 1_013_904_223) >>> 0; return seed / 0x1_0000_0000; };
      const recent: string[] = [];
      return Array.from({ length: 20 }, () => {
        const next = nextGlint(rng, recent);
        recent.unshift(next.anchor.id);
        recent.splice(3);
        return [next.anchor.id, next.delayMs];
      });
    };
    expect(sequence(1)).toEqual(sequence(1));

    let seed = 9;
    const rng = () => { seed = (seed * 1_664_525 + 1_013_904_223) >>> 0; return seed / 0x1_0000_0000; };
    let last: 'frame' | 'logo' | null = null;
    let previous: 'frame' | 'logo' | null = null;
    for (let index = 0; index < 20; index += 1) {
      const next = nextSweep(rng, last);
      expect(next.delayMs).toBeGreaterThanOrEqual(SWEEP_DELAY_MS[0]);
      expect(next.delayMs).toBeLessThanOrEqual(SWEEP_DELAY_MS[1]);
      if (previous) expect(next.target).not.toBe(previous);
      previous = last = next.target;
    }
  });

  it('keeps the subtle floor sweep interval between 12 and 20 seconds', () => {
    expect(nextFloorSweepDelay(() => 0)).toBe(FLOOR_SWEEP_DELAY_MS[0]);
    expect(nextFloorSweepDelay(() => 1)).toBe(FLOOR_SWEEP_DELAY_MS[1]);
  });
});
