import { afterEach, describe, expect, it, vi } from 'vitest';

const hookHarness = vi.hoisted(() => {
  let cursor = 0;
  const entries: any[] = [];
  let pendingEffects: { index: number; effect: () => void | (() => void) }[] = [];

  return {
    beginRender() { cursor = 0; pendingEffects = []; },
    reset() { cursor = 0; entries.length = 0; pendingEffects = []; },
    useRef(initial: unknown) {
      const index = cursor++;
      entries[index] ??= { value: { current: initial } };
      return entries[index].value;
    },
    useState(initial: unknown) {
      const index = cursor++;
      entries[index] ??= { value: typeof initial === 'function' ? (initial as () => unknown)() : initial };
      return [entries[index].value, (next: unknown) => { entries[index].value = next; }];
    },
    useEffect(effect: () => void | (() => void), deps?: unknown[]) {
      const index = cursor++;
      const previous = entries[index];
      const changed = !previous || deps === undefined || previous.deps === undefined
        || deps.length !== previous.deps.length || deps.some((value, i) => !Object.is(value, previous.deps[i]));
      if (!changed) return;
      entries[index] = { deps, cleanup: previous?.cleanup };
      pendingEffects.push({ index, effect });
    },
    flushEffects() {
      const effects = pendingEffects;
      pendingEffects = [];
      for (const { index, effect } of effects) {
        entries[index].cleanup?.();
        const cleanup = effect();
        entries[index].cleanup = typeof cleanup === 'function' ? cleanup : undefined;
      }
    },
  };
});

vi.mock('react', () => ({
  useEffect: hookHarness.useEffect,
  useRef: hookHarness.useRef,
  useState: hookHarness.useState,
}));

vi.mock('react/jsx-runtime', () => ({
  Fragment: 'fragment',
  jsx: (type: unknown, props: Record<string, unknown>) => ({ type, props }),
  jsxs: (type: unknown, props: Record<string, unknown>) => ({ type, props }),
}));

vi.mock('react/jsx-dev-runtime', () => ({
  Fragment: 'fragment',
  jsxDEV: (type: unknown, props: Record<string, unknown>) => ({ type, props }),
}));

vi.mock('@quiz/contracts', () => ({
  CINEMA_WAITING_MUSIC_TRACKS: [
    { id: 'cinema-waiting-1', name: 'A', assetUrl: '/a.ogg' },
    { id: 'cinema-waiting-2', name: 'B', assetUrl: '/b.ogg' },
    { id: 'cinema-waiting-3', name: 'C', assetUrl: '/c.ogg' },
  ],
}));

import { CinemaAudioLayer } from './CinemaAudioLayer';

type AudioNode = { type: unknown; props: Record<string, any>; ref?: unknown };

function collectAudioNodes(node: any, result: AudioNode[] = []): AudioNode[] {
  if (Array.isArray(node)) { node.forEach((child) => collectAudioNodes(child, result)); return result; }
  if (!node || typeof node !== 'object') return result;
  if (node.type === 'audio') result.push(node as AudioNode);
  const children = node.props?.children;
  if (Array.isArray(children)) children.forEach((child) => collectAudioNodes(child, result));
  else collectAudioNodes(children, result);
  return result;
}

function makeState(seq = 0, command: { seq: number; type: 'NEXT' } | null = null) {
  return {
    serverTimeMs: 1_000,
    revision: seq + 1,
    appMode: 'CINEMA',
    cinema: {
      audio: { seq, command, playback: null },
      fx: { waitingMusicEnabled: true, waitingMusicMode: 'ROTATE', waitingMusicVolumePercent: 100 },
      media: { state: 'READY' },
      poll: { state: 'IDLE' },
      lighting: 'WAITING',
    },
  } as any;
}

function render(state: ReturnType<typeof makeState>, audios: any[]) {
  hookHarness.beginRender();
  const tree = CinemaAudioLayer({ state, mcVoiceActive: false });
  collectAudioNodes(tree).forEach((node, index) => {
    const ref = node.props.ref ?? node.ref;
    if (typeof ref === 'function') ref(audios[index]);
  });
  hookHarness.flushEffects();
}

describe('CinemaAudioLayer crossfade interruption', () => {
  afterEach(() => {
    hookHarness.reset();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('pauses an abandoned A→B fade source when a B→C dashboard command supersedes it', async () => {
    let now = 1_000;
    let nextTimerId = 0;
    const intervals = new Map<number, { callback: () => void; ms: number; nextAt: number }>();
    const fakeWindow = {
      localStorage: { getItem: () => '0', setItem: () => undefined },
      matchMedia: () => ({ matches: false, addEventListener: () => undefined, removeEventListener: () => undefined }),
      setInterval: (callback: () => void, ms: number) => {
        const id = ++nextTimerId;
        intervals.set(id, { callback, ms, nextAt: now + ms });
        return id;
      },
      clearInterval: (id: number) => { intervals.delete(id); },
      setTimeout: () => ++nextTimerId,
      clearTimeout: () => undefined,
    };
    vi.stubGlobal('window', fakeWindow);
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true })));
    vi.spyOn(Date, 'now').mockImplementation(() => now);

    const audios = ['/a.ogg', '/b.ogg', '/c.ogg'].map((src) => ({
      src,
      paused: true,
      volume: 0,
      currentTime: 0,
      duration: 10,
      error: null,
      onended: null as null | (() => void),
      ontimeupdate: null as null | (() => void),
      onerror: null as null | (() => void),
      load: vi.fn(),
      play: vi.fn(async function (this: { paused: boolean }) { this.paused = false; }),
      pause: vi.fn(function (this: { paused: boolean }) { this.paused = true; }),
    }));
    const audioA = audios[0]!;
    const audioB = audios[1]!;
    const audioC = audios[2]!;

    const advanceBy = (durationMs: number) => {
      const endAt = now + durationMs;
      while (true) {
        const due = [...intervals.entries()]
          .filter(([, timer]) => timer.nextAt <= endAt)
          .sort((a, b) => a[1].nextAt - b[1].nextAt)[0];
        if (!due) break;
        const [id, timer] = due;
        now = timer.nextAt;
        timer.nextAt += timer.ms;
        timer.callback();
        if (!intervals.has(id)) continue;
      }
      now = endAt;
    };

    render(makeState(), audios);
    await Promise.resolve();
    await Promise.resolve();
    expect(audioA.load).toHaveBeenCalled();
    expect(audioA.play).toHaveBeenCalled();
    render(makeState(), audios);
    advanceBy(1_500);
    expect(audioA.paused).toBe(false);

    audioA.currentTime = 9;
    audioA.ontimeupdate?.();
    await Promise.resolve();
    await Promise.resolve();
    advanceBy(200);
    expect(audioA.paused).toBe(false);
    expect(audioB.paused).toBe(false);

    audioB.currentTime = 9;
    render(makeState(1, { seq: 1, type: 'NEXT' }), audios);
    await Promise.resolve();
    await Promise.resolve();
    expect(audioA.paused).toBe(true);
    expect(audioB.paused).toBe(false);
    expect(audioC.paused).toBe(false);

    advanceBy(2_000);
    expect(audios.filter((audio) => !audio.paused).map((audio) => audio.src)).toEqual(['/c.ogg']);
  });
});
