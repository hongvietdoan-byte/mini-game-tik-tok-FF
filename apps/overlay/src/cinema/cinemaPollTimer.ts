export function cinemaPollTimerText(closesAtMs: number, nowMs: number): string {
  const seconds = Math.max(0, Math.ceil((closesAtMs - nowMs) / 1_000));
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}
