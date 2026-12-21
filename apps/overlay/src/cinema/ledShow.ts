export const CINEMA_LED_COLORS = ['#ff2f9a', '#12b8ff', '#ffc21a', '#35f05a', '#a24dff'] as const;
export type CinemaLedMode = 'same' | 'alt' | 'wave';
export type CinemaLedFrame = { mode: CinemaLedMode; colorA: string; colorB: string };

const BEAT_MS = 600;
const BEATS_PER_MODE = 8;

/** Pure, server-clock keyed light palette and concert mode. */
export function ledFrame(serverNowMs: number): CinemaLedFrame {
  const now = Number.isFinite(serverNowMs) ? Math.max(0, serverNowMs) : 0;
  const beat = Math.floor(now / BEAT_MS);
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

export function nextCinemaLedBoundary(serverNowMs: number) {
  const now = Number.isFinite(serverNowMs) ? Math.max(0, serverNowMs) : 0;
  return (Math.floor(now / BEAT_MS) + 1) * BEAT_MS;
}
