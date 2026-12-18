import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from 'react';
import { GLINT_ANCHORS, nextFloorSweepDelay, nextGlint, nextSweep, type SweepTarget } from '@quiz/cinema-core';
import { canRunFloorSweep } from './cinemaFxLogic';

type Glint = (typeof GLINT_ANCHORS)[number];

function seededRandom(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 0x1_0000_0000;
  };
}

function useFxRandom() {
  const seed = useMemo(() => {
    const raw = new URLSearchParams(window.location.search).get('fxSeed');
    const parsed = raw === null ? null : Number(raw);
    return parsed !== null && Number.isSafeInteger(parsed) ? parsed : null;
  }, []);
  return useMemo(() => seed === null ? () => Math.random() : seededRandom(seed), [seed]);
}

function useReducedMotion() {
  const [reduced, setReduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(query.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  return reduced;
}

function useGlints(enabled: boolean, fast: boolean, rng: () => number) {
  const [glint, setGlint] = useState<Glint | null>(null);
  const recent = useRef<string[]>([]);
  const timeout = useRef<number | null>(null);
  const scheduleNext = useRef<() => void>(() => undefined);

  useEffect(() => {
    let active = true;
    const schedule = () => {
      const next = nextGlint(rng, recent.current);
      timeout.current = window.setTimeout(() => {
        if (!active) return;
        recent.current = [next.anchor.id, ...recent.current].slice(0, 3);
        setGlint(next.anchor);
      }, fast ? Math.max(1, Math.round(next.delayMs / 10)) : next.delayMs);
    };
    scheduleNext.current = schedule;
    if (enabled) schedule();
    else setGlint(null);
    return () => {
      active = false;
      if (timeout.current !== null) window.clearTimeout(timeout.current);
      timeout.current = null;
      setGlint(null);
    };
  }, [enabled, fast, rng]);

  const finish = useCallback(() => {
    setGlint(null);
    if (enabled) scheduleNext.current();
  }, [enabled]);
  return { glint, finish };
}

function useSweeps(enabled: boolean, fast: boolean, rng: () => number) {
  const [target, setTarget] = useState<SweepTarget | null>(null);
  const lastTarget = useRef<SweepTarget | null>(null);
  const timeout = useRef<number | null>(null);
  const scheduleNext = useRef<() => void>(() => undefined);

  useEffect(() => {
    let active = true;
    const schedule = () => {
      const next = nextSweep(rng, lastTarget.current);
      timeout.current = window.setTimeout(() => {
        if (!active) return;
        lastTarget.current = next.target;
        setTarget(next.target);
      }, fast ? Math.max(1, Math.round(next.delayMs / 10)) : next.delayMs);
    };
    scheduleNext.current = schedule;
    if (enabled) schedule();
    else setTarget(null);
    return () => {
      active = false;
      if (timeout.current !== null) window.clearTimeout(timeout.current);
      timeout.current = null;
      setTarget(null);
    };
  }, [enabled, fast, rng]);

  const finish = useCallback(() => {
    setTarget(null);
    if (enabled) scheduleNext.current();
  }, [enabled]);
  return { target, finish };
}

function useFloorSweep(enabled: boolean, fast: boolean, rng: () => number) {
  const [visible, setVisible] = useState(false);
  const timeout = useRef<number | null>(null);
  const scheduleNext = useRef<() => void>(() => undefined);

  useEffect(() => {
    let active = true;
    const schedule = () => {
      const delayMs = nextFloorSweepDelay(rng);
      timeout.current = window.setTimeout(() => {
        if (active) setVisible(true);
      }, fast ? Math.max(1, Math.round(delayMs / 10)) : delayMs);
    };
    scheduleNext.current = schedule;
    if (enabled) schedule();
    else setVisible(false);
    return () => {
      active = false;
      if (timeout.current !== null) window.clearTimeout(timeout.current);
      timeout.current = null;
      setVisible(false);
    };
  }, [enabled, fast, rng]);

  const finish = useCallback(() => {
    setVisible(false);
    if (enabled) scheduleNext.current();
  }, [enabled]);
  return { visible, finish };
}

export function CinemaFxLayer({
  dimOpacity,
  transitionMs,
  lightsOn,
  sparkleEnabled,
  waiting,
  videoSpillEnabled,
  spillRef,
}: {
  dimOpacity: number;
  transitionMs: number;
  lightsOn: boolean;
  sparkleEnabled: boolean;
  waiting: boolean;
  videoSpillEnabled: boolean;
  spillRef: RefObject<HTMLDivElement>;
}) {
  const reducedMotion = useReducedMotion();
  const rng = useFxRandom();
  const query = new URLSearchParams(window.location.search);
  const effectsEnabled = !reducedMotion && query.get('effects') !== '0';
  const sparkleFxEnabled = sparkleEnabled && lightsOn && effectsEnabled;
  const fast = query.get('fxFast') === '1';
  const { glint, finish: finishGlint } = useGlints(sparkleFxEnabled, fast, rng);
  const { target, finish: finishSweep } = useSweeps(sparkleFxEnabled, fast, rng);
  const floor = useFloorSweep(canRunFloorSweep(lightsOn, waiting, !effectsEnabled), fast, rng);
  const stageStyle = {
    '--house-dim': dimOpacity,
    '--house-ms': `${transitionMs}ms`,
    '--cinema-logo-mask': 'url("/assets/cinema-ffa/logo-ffa-tach-nen.png")',
  } as CSSProperties;

  return <>
    <i className="cinema-house-dim" data-layer="7" data-testid="cinema-house-dim" aria-hidden="true" style={stageStyle} />
    <div ref={spillRef} className="cinema-video-spill" data-layer="8" data-testid="cinema-video-spill" aria-hidden="true" />
    <div className="cinema-fx-layer" data-layer="9" data-testid="cinema-fx-layer" aria-hidden="true">
      {glint && <i className="cinema-glint" data-testid="cinema-glint" data-anchor-id={glint.id}
        style={{ left: glint.x, top: glint.y, '--g': `${glint.size}px` } as CSSProperties} onAnimationEnd={finishGlint}>
        <svg viewBox="-10 -10 20 20"><path d="M0-10 1.2-1.2 10 0 1.2 1.2 0 10-1.2 1.2-10 0-1.2-1.2Z" fill="#fff6dc" /></svg>
      </i>}
      {target && <div className={`cinema-sweep cinema-sweep-${target}`} data-testid="cinema-sweep" data-target={target} onAnimationEnd={finishSweep}>
        <i className="cinema-sweep-bar" />
      </div>}
      {floor.visible && <div className="cinema-floor-sweep" data-testid="cinema-floor-sweep" onAnimationEnd={floor.finish}><i /></div>}
    </div>
  </>;
}
