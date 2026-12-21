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

const mediaRight = CINEMA_SCREEN_MEDIA_BOX.left + CINEMA_SCREEN_MEDIA_BOX.width;
const mediaBottom = CINEMA_SCREEN_MEDIA_BOX.top + CINEMA_SCREEN_MEDIA_BOX.height;
const mediaChamfer = CINEMA_SCREEN_MEDIA_BOX.chamfer;
export const CINEMA_SCREEN_MEDIA_HOUSE_DIM_CLIP_PATH = `path(evenodd, 'M0 0H1080V1920H0Z M${CINEMA_SCREEN_MEDIA_BOX.left + mediaChamfer} ${CINEMA_SCREEN_MEDIA_BOX.top}H${mediaRight - mediaChamfer}L${mediaRight} ${CINEMA_SCREEN_MEDIA_BOX.top + mediaChamfer}V${mediaBottom - mediaChamfer}L${mediaRight - mediaChamfer} ${mediaBottom}H${CINEMA_SCREEN_MEDIA_BOX.left + mediaChamfer}L${CINEMA_SCREEN_MEDIA_BOX.left} ${mediaBottom - mediaChamfer}V${CINEMA_SCREEN_MEDIA_BOX.top + mediaChamfer}Z')`;

export const CINEMA_SCREEN_MEDIA_CSS = {
  '--cinema-screen-media-left': `${CINEMA_SCREEN_MEDIA_BOX.left}px`,
  '--cinema-screen-media-top': `${CINEMA_SCREEN_MEDIA_BOX.top}px`,
  '--cinema-screen-media-width': `${CINEMA_SCREEN_MEDIA_BOX.width}px`,
  '--cinema-screen-media-height': `${CINEMA_SCREEN_MEDIA_BOX.height}px`,
  '--cinema-screen-media-surface-left': `${CINEMA_SCREEN_MEDIA_BOX.left - CINEMA_SCREEN_SURFACE_BOX.left}px`,
  '--cinema-screen-media-surface-top': `${CINEMA_SCREEN_MEDIA_BOX.top - CINEMA_SCREEN_SURFACE_BOX.top}px`,
  '--cinema-screen-media-iframe-width': `${Math.ceil(CINEMA_SCREEN_MEDIA_BOX.height * 16 / 9)}px`,
  '--cinema-screen-media-clip': CINEMA_SCREEN_MEDIA_CLIP_PATH,
  '--cinema-screen-media-house-dim-clip': CINEMA_SCREEN_MEDIA_HOUSE_DIM_CLIP_PATH,
} as const;
