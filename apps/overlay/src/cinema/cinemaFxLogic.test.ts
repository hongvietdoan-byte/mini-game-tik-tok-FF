import { describe, expect, it } from 'vitest';
import { canRunFloorSweep } from './cinemaFxLogic';

describe('canRunFloorSweep', () => {
  it('runs during the lit waiting state without depending on sparkle settings', () => {
    expect(canRunFloorSweep(true, true, false)).toBe(true);
  });

  it('stops when lights are off, the overlay is not waiting, or motion is disabled', () => {
    expect(canRunFloorSweep(false, true, false)).toBe(false);
    expect(canRunFloorSweep(true, false, false)).toBe(false);
    expect(canRunFloorSweep(true, true, true)).toBe(false);
  });
});
