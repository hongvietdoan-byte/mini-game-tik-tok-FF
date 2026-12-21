export const CINEMA_SCREEN_SURFACE_BOX = {
  left: 28,
  top: 352,
  width: 1024,
  height: 576,
} as const;

// Measured on master-hall-fit-2160.png at its 1080×1920 display size:
// the inner aperture spans x=23..1055 and y=338..943. The chamfer trims the
// four clipped frame corners while retaining one source of truth for media.
export const CINEMA_SCREEN_MEDIA_BOX = {
  left: 23,
  top: 338,
  width: 1032,
  height: 605,
  chamfer: 16,
} as const;

export const CINEMA_SCREEN_MEDIA_CLIP_PATH = `polygon(${CINEMA_SCREEN_MEDIA_BOX.chamfer}px 0, calc(100% - ${CINEMA_SCREEN_MEDIA_BOX.chamfer}px) 0, 100% ${CINEMA_SCREEN_MEDIA_BOX.chamfer}px, 100% calc(100% - ${CINEMA_SCREEN_MEDIA_BOX.chamfer}px), calc(100% - ${CINEMA_SCREEN_MEDIA_BOX.chamfer}px) 100%, ${CINEMA_SCREEN_MEDIA_BOX.chamfer}px 100%, 0 calc(100% - ${CINEMA_SCREEN_MEDIA_BOX.chamfer}px), 0 ${CINEMA_SCREEN_MEDIA_BOX.chamfer}px)`;

export const CINEMA_SCREEN_MEDIA_CSS = {
  '--cinema-screen-media-left': `${CINEMA_SCREEN_MEDIA_BOX.left}px`,
  '--cinema-screen-media-top': `${CINEMA_SCREEN_MEDIA_BOX.top}px`,
  '--cinema-screen-media-width': `${CINEMA_SCREEN_MEDIA_BOX.width}px`,
  '--cinema-screen-media-height': `${CINEMA_SCREEN_MEDIA_BOX.height}px`,
  '--cinema-screen-media-surface-left': `${CINEMA_SCREEN_MEDIA_BOX.left - CINEMA_SCREEN_SURFACE_BOX.left}px`,
  '--cinema-screen-media-surface-top': `${CINEMA_SCREEN_MEDIA_BOX.top - CINEMA_SCREEN_SURFACE_BOX.top}px`,
  '--cinema-screen-media-iframe-width': `${Math.ceil(CINEMA_SCREEN_MEDIA_BOX.height * 16 / 9)}px`,
  '--cinema-screen-media-clip': CINEMA_SCREEN_MEDIA_CLIP_PATH,
} as const;
