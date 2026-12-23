import { describe, expect, it, vi } from 'vitest';
import { cinemaYoutubePlayerVars, createYoutubeCaptionSuppressor } from './CinemaYoutubePlayer';

describe('Cinema YouTube player captions', () => {
  it('does not request captions or a default caption language', () => {
    const playerVars = cinemaYoutubePlayerVars('http://127.0.0.1:4173');

    expect(playerVars).not.toHaveProperty('cc_load_policy');
    expect(playerVars).not.toHaveProperty('cc_lang_pref');
    expect(playerVars.origin).toBe('http://127.0.0.1:4173');
  });

  it('unloads captions on every PLAYING event and repeats after three seconds', () => {
    let nextTimer = 1;
    const timers = new Map<number, { callback: () => void; delayMs: number }>();
    const cancelled: number[] = [];
    const suppressor = createYoutubeCaptionSuppressor(
      (callback, delayMs) => {
        const timer = nextTimer++;
        timers.set(timer, { callback, delayMs });
        return timer;
      },
      (timer) => { cancelled.push(timer); timers.delete(timer); },
    );
    const unloadModule = vi.fn();
    const player = { unloadModule };

    suppressor.playing(player as never);
    expect(unloadModule).toHaveBeenNthCalledWith(1, 'captions');
    const firstTimer = timers.get(1)!;
    expect(firstTimer.delayMs).toBe(3_000);

    suppressor.playing(player as never);
    expect(cancelled).toEqual([1]);
    expect(unloadModule).toHaveBeenNthCalledWith(2, 'captions');
    timers.get(2)!.callback();
    expect(unloadModule).toHaveBeenNthCalledWith(3, 'captions');
  });

  it('cancels the delayed retry on player disposal or media change', () => {
    let nextTimer = 1;
    const timers = new Map<number, () => void>();
    const cancelled: number[] = [];
    const suppressor = createYoutubeCaptionSuppressor(
      (callback) => { const timer = nextTimer++; timers.set(timer, callback); return timer; },
      (timer) => { cancelled.push(timer); timers.delete(timer); },
    );
    const unloadModule = vi.fn();

    suppressor.playing({ unloadModule } as never);
    const pending = timers.get(1)!;
    suppressor.dispose();
    pending();

    expect(cancelled).toEqual([1]);
    expect(unloadModule).toHaveBeenCalledTimes(1);
    suppressor.playing({ unloadModule } as never);
    expect(unloadModule).toHaveBeenCalledTimes(1);
  });

  it('swallows unavailable or throwing undocumented commands so the PLAYING handler continues', () => {
    let retry: (() => void) | undefined;
    const suppressor = createYoutubeCaptionSuppressor(
      (callback) => { retry = callback; return 1; },
      () => undefined,
    );

    expect(() => suppressor.playing({} as never)).not.toThrow();
    expect(() => suppressor.playing({ unloadModule: () => { throw new Error('unsupported'); } } as never)).not.toThrow();
    expect(retry).toBeDefined();
    expect(() => retry?.()).not.toThrow();
  });
});
