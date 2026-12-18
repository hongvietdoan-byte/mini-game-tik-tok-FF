export function canRunFloorSweep(lightsOn: boolean, waiting: boolean, reducedMotionOrDisabled: boolean): boolean {
  return lightsOn && waiting && !reducedMotionOrDisabled;
}
