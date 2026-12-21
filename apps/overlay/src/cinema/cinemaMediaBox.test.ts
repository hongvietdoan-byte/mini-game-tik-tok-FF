import { describe, expect, it } from 'vitest';
import {
  CINEMA_SCREEN_MEDIA_BOX,
  CINEMA_SCREEN_MEDIA_CLIP_PATH,
  CINEMA_SCREEN_MEDIA_CSS,
  CINEMA_SCREEN_SURFACE_BOX,
} from './cinemaMediaBox';

describe('Cinema screen media aperture', () => {
  it('keeps the measured global media box and surface-relative offsets in sync', () => {
    expect(CINEMA_SCREEN_MEDIA_BOX).toMatchObject({ left: 23, top: 338, width: 1032, height: 605, chamfer: 16 });
    expect(CINEMA_SCREEN_MEDIA_BOX.left + CINEMA_SCREEN_MEDIA_BOX.width).toBe(1055);
    expect(CINEMA_SCREEN_MEDIA_BOX.top + CINEMA_SCREEN_MEDIA_BOX.height).toBe(943);
    expect(CINEMA_SCREEN_MEDIA_CSS['--cinema-screen-media-surface-left']).toBe(`${23 - CINEMA_SCREEN_SURFACE_BOX.left}px`);
    expect(CINEMA_SCREEN_MEDIA_CSS['--cinema-screen-media-surface-top']).toBe(`${338 - CINEMA_SCREEN_SURFACE_BOX.top}px`);
    expect(CINEMA_SCREEN_MEDIA_CSS['--cinema-screen-media-iframe-width']).toBe('1076px');
  });

  it('clips each aperture corner with a 16px chamfer', () => {
    expect(CINEMA_SCREEN_MEDIA_CLIP_PATH).toContain('polygon(16px 0');
    expect(CINEMA_SCREEN_MEDIA_CLIP_PATH).toContain('100% 16px');
  });
});
