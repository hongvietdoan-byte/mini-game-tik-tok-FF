import { describe, expect, it } from 'vitest';
import { cinemaYoutubePlayerVars } from './CinemaYoutubePlayer';

describe('Cinema YouTube captions defaults', () => {
  it('does not request captions or a default caption language', () => {
    const playerVars = cinemaYoutubePlayerVars('http://127.0.0.1:4173');

    expect(playerVars.cc_load_policy).toBe(0);
    expect(playerVars).not.toHaveProperty('cc_lang_pref');
    expect(playerVars.origin).toBe('http://127.0.0.1:4173');
  });
});
