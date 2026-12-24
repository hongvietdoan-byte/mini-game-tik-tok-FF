import type { CinemaSnapshot } from '@quiz/contracts';
import {
  CINEMA_CHAIR_ASPECT,
  CINEMA_LAYOUT,
  CINEMA_NAMEPLATE_FONT_SIZES as CORE_NAMEPLATE_FONT_SIZES,
  CINEMA_NAMEPLATE_HEIGHTS as CORE_NAMEPLATE_HEIGHTS,
  CINEMA_ROW_DEPTH,
  CINEMA_SLOT_PRIORITY,
  type SeatSlot,
} from '@quiz/cinema-core';

export const CINEMA_NAMEPLATE_GAP = 6;
export const CINEMA_NAMEPLATE_FONT_SIZES = CORE_NAMEPLATE_FONT_SIZES;
export const CINEMA_NAMEPLATE_HEIGHTS = CORE_NAMEPLATE_HEIGHTS;
export const CINEMA_CHARACTER_ASSET_ROOT = '/assets/chibi-clean-back';
export const CINEMA_FRONT_ROW_ASSET_ROOT = '/assets/cinema-ffa/front-row';
export const CINEMA_CHAIR_ASSET = '/assets/cinema-ffa/v2-seated50/seats/chair-back.png';

export type CinemaAudienceSlot = CinemaSnapshot['audience']['slots'][number] & {
  playerKey?: string;
};

export type CinemaAudiencePosition = {
  seat: SeatSlot;
  seatIndex: number;
  slot: CinemaAudienceSlot | null;
  occupant: boolean;
  rank: number | null;
  playerId: string | null;
  safeName: string | null;
  nameplateText: string | null;
  nameplateLeft: number;
  nameplateTop: number;
  nameplateWidth: number;
  nameplateBottom: number;
  nameplateFontSize: number;
  nameplateHeight: number;
  nameplatePadding: number;
  nameplateCrownWidth: number;
  nameplateTier: 'top' | 'vip' | 'audience';
  chairLeft: number;
  chairTop: number;
  chairWidth: number;
  chairHeight: number;
  headLeft: number | null;
  headTop: number | null;
  headWidth: number | null;
  headHeight: number | null;
  depth: number;
  spriteId: string | null;
  spriteSrc: string | null;
};

export type RenderedCinemaChibi = {
  dataUrl: string;
  /** Ảnh đã lọc mảng rời một lần, dùng để đổi ảnh không chớp khi bắt đầu nhún. */
  danceDataUrl?: string;
  /** Giữ ảnh đã giải mã để lúc bắt đầu nhún đổi ảnh không chớp. */
  danceImage?: HTMLImageElement;
  left: number;
  top: number;
  width: number;
  height: number;
  /** First opaque output pixel per cropped x column; used to reveal only the actual protruding stick. */
  alphaTopByX: readonly number[];
};
const renderedChairCache = new Map<string, Promise<string | null>>();
const chairOcclusionMaskCache = new Map<string, Promise<Uint8Array | null>>();
const chairOcclusionEdgeMaskCache = new Map<string, Promise<Uint8Array | null>>();
const loadedImageCache = new Map<string, Promise<HTMLImageElement>>();
// This source has real side locks that are hidden behind the chair and become
// disconnected in the visible mask. Keep the visible locks; trim only their
// pixels inside the chair-edge band below.
const keepDetachedHairSpriteIds = new Set(['chibi-419-yeu-nu-ta-linh-dang-2-back']);

type GraphemeSegment = { segment: string };
type SegmenterLike = { segment(value: string): Iterable<GraphemeSegment> };
type SegmenterConstructor = new (locale?: string | string[], options?: { granularity: 'grapheme' }) => SegmenterLike;

const segmenterConstructor = (Intl as unknown as { Segmenter?: SegmenterConstructor }).Segmenter;
const graphemeSegmenter = segmenterConstructor ? new segmenterConstructor('vi', { granularity: 'grapheme' }) : null;
const emojiGrapheme = /[\p{Extended_Pictographic}\p{Emoji_Presentation}\p{Regional_Indicator}\u20e3]/u;
const safeSpriteId = /^[a-zA-Z0-9_-]{1,80}$/u;
const renderedChibiCache = new Map<string, Promise<RenderedCinemaChibi | null>>();
let nameMeasureContext: CanvasRenderingContext2D | null | undefined;

function graphemes(value: string) {
  return graphemeSegmenter
    ? Array.from(graphemeSegmenter.segment(value), ({ segment }) => segment)
    : Array.from(value);
}

function measureName(value: string, fontSize: number) {
  if (typeof document !== 'undefined') {
    if (nameMeasureContext === undefined) nameMeasureContext = document.createElement('canvas').getContext('2d');
    if (nameMeasureContext) {
      nameMeasureContext.font = `700 ${fontSize}px "Segoe UI", sans-serif`;
      return nameMeasureContext.measureText(value).width;
    }
  }
  return graphemes(value).length * fontSize * 0.56;
}

function normalizePublicName(value: string | null | undefined) {
  const normalized = typeof value === 'string'
    ? value.normalize('NFC').replace(/[\u0000-\u001f\u007f]/gu, '').trim().replace(/\s+/gu, ' ')
    : '';
  const filtered = graphemes(normalized).filter((part) => !emojiGrapheme.test(part)).join('').trim();
  return filtered || 'Khán giả';
}

function nameplateFor(seat: SeatSlot, name: string, tier: 'top' | 'vip' | 'audience') {
  const [, top, , bottom] = seat.labelBox;
  const height = bottom - top;
  const fontSize = seat.labelFontSize;
  const border = seat.row >= 5 ? 2 : 1;
  const padding = height * 0.35;
  // Audience labels have no crown and reclaim its space; VIP/Top retain the
  // badge width. Both measurement and truncation use the same tier width.
  const crownWidth = tier === 'audience' ? 0 : fontSize + 3;
  const maxWidth = seat.horizontalStep - 8;
  const measure = (value: string) => measureName(value, fontSize);
  const text = truncateCinemaName(name, maxWidth - padding * 2 - crownWidth, measure) || '…';
  const width = Math.min(maxWidth, Math.ceil(padding * 2 + crownWidth + measure(text)) + 1);
  return {
    text,
    width,
    left: seat.x - width / 2,
    top,
    bottom,
    height,
    fontSize,
    padding: padding - border,
    crownWidth,
  };
}

function stableIdentity(slot: CinemaAudienceSlot) {
  return slot.playerId?.trim() ?? '';
}

function slotSeatIndex(slot: CinemaAudienceSlot, rankIndex: number) {
  const explicitSeat = /^R([1-6])-([0-9]{2})$/u.exec(slot.slotId);
  if (explicitSeat) {
    const found = CINEMA_LAYOUT.seats.findIndex((seat) => seat.seatId === slot.slotId);
    if (found >= 0) return found;
  }
  const serverSeat = /^cinema-seat-([1-9][0-9]*)$/u.exec(slot.slotId);
  if (serverSeat) {
    const index = Number(serverSeat[1]) - 1;
    if (index >= 0 && index < CINEMA_LAYOUT.seats.length) return index;
  }
  return CINEMA_SLOT_PRIORITY.A[rankIndex] ?? -1;
}

function normalizedSpriteId(slot: CinemaAudienceSlot, seat: SeatSlot) {
  const raw = slot.spriteId.replace(/\.png$/iu, '');
  const id = safeSpriteId.test(raw) && !raw.startsWith('front-placeholder-') ? raw : seat.referenceSprite;
  return id && safeSpriteId.test(id) ? id : null;
}

export function cinemaSpriteSource(spriteId: string) {
  const isFrontRowSprite = spriteId.startsWith('front-');
  const root = isFrontRowSprite ? CINEMA_FRONT_ROW_ASSET_ROOT : CINEMA_CHARACTER_ASSET_ROOT;
  const fileId = !isFrontRowSprite && spriteId.endsWith('-back') ? spriteId.slice(0, -'-back'.length) : spriteId;
  return `${root}/${encodeURIComponent(fileId)}.png`;
}

function rounded(value: number) {
  return Math.round(value);
}

export function truncateCinemaName(name: string, maxWidth: number, measure: (value: string) => number) {
  const normalized = graphemes(name.normalize('NFC').trim().replace(/\s+/gu, ' '))
    .filter((part) => !emojiGrapheme.test(part))
    .join('');
  if (measure(normalized) <= maxWidth) return normalized;
  const ellipsis = '…';
  if (measure(ellipsis) > maxWidth) return '';
  const parts = graphemes(normalized);
  while (parts.length && /^\s+$/u.test(parts[parts.length - 1]!)) parts.pop();
  while (parts.length && measure(`${parts.join('')}…`) > maxWidth) parts.pop();
  while (parts.length && /^\s+$/u.test(parts[parts.length - 1]!)) parts.pop();
  return parts.length ? `${parts.join('')}…` : ellipsis;
}

export function cinemaAudienceLayout(inputSlots: readonly CinemaAudienceSlot[]): CinemaAudiencePosition[] {
  const ranked = [...inputSlots]
    .sort((a, b) => (a.rank ?? Number.MAX_SAFE_INTEGER) - (b.rank ?? Number.MAX_SAFE_INTEGER))
    .slice(0, CINEMA_LAYOUT.seats.length);
  const usedPlayers = new Set<string>();
  const usedSeats = new Set<number>();
  const occupantBySeat = new Map<number, { slot: CinemaAudienceSlot; rank: number }>();

  ranked.forEach((slot, rankIndex) => {
    const playerId = stableIdentity(slot);
    const seatIndex = slotSeatIndex(slot, rankIndex);
    if (!playerId || usedPlayers.has(playerId) || seatIndex < 0 || usedSeats.has(seatIndex)) return;
    const rank = Number.isInteger(slot.rank) && (slot.rank ?? 0) > 0 ? slot.rank! : rankIndex + 1;
    usedPlayers.add(playerId);
    usedSeats.add(seatIndex);
    occupantBySeat.set(seatIndex, { slot, rank });
  });

  return CINEMA_LAYOUT.seats.map((seat, seatIndex) => {
    const occupant = occupantBySeat.get(seatIndex);
    const chairWidth = rounded(Math.min(seat.horizontalStep * 0.97, 140 * seat.scale));
    const chairHeight = rounded(chairWidth * CINEMA_CHAIR_ASPECT);
    const chairTop = seat.footY - chairHeight;
    const headWidth = chairWidth * 0.68;
    const headTop = rounded(chairTop - 0.60 * chairWidth);
    const rank = occupant?.rank ?? null;
    const safeName = occupant ? normalizePublicName(occupant.slot.safeDisplayName) : null;
    const tier = occupant?.slot.tier ?? 'audience';
    const plate = safeName ? nameplateFor(seat, safeName, tier) : null;
    const spriteId = occupant ? normalizedSpriteId(occupant.slot, seat) : null;
    return {
      seat,
      seatIndex,
      slot: occupant?.slot ?? null,
      occupant: Boolean(occupant),
      rank,
      playerId: occupant ? stableIdentity(occupant.slot) : null,
      safeName,
      nameplateText: plate?.text ?? null,
      nameplateLeft: plate?.left ?? seat.x,
      nameplateTop: plate?.top ?? seat.nameAnchorY - seat.labelHeight,
      nameplateWidth: plate?.width ?? 0,
      nameplateBottom: plate?.bottom ?? seat.nameAnchorY,
      nameplateFontSize: plate?.fontSize ?? seat.labelFontSize,
      nameplateHeight: plate?.height ?? seat.labelHeight,
      nameplatePadding: plate?.padding ?? seat.labelHeight * 0.35,
      nameplateCrownWidth: plate?.crownWidth ?? seat.labelFontSize + 3,
      nameplateTier: tier,
      chairLeft: seat.x - chairWidth / 2,
      chairTop,
      chairWidth,
      chairHeight,
      headLeft: occupant ? seat.x - headWidth / 2 : null,
      headTop: occupant ? headTop : null,
      headWidth: occupant ? headWidth : null,
      headHeight: null,
      depth: CINEMA_ROW_DEPTH[seat.row - 1]!,
      spriteId,
      spriteSrc: spriteId ? cinemaSpriteSource(spriteId) : null,
    };
  });
}

function loadImage(src: string) {
  const cached = loadedImageCache.get(src);
  if (cached) return cached;
  const pending = new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Không tải được chibi Cinema: ${src}`));
    image.src = src;
  });
  loadedImageCache.set(src, pending);
  void pending.catch(() => {
    if (loadedImageCache.get(src) === pending) loadedImageCache.delete(src);
  });
  return pending;
}

function alphaBounds(data: Uint8ClampedArray, width: number, height: number) {
  let left = width;
  let top = height;
  let right = -1;
  let bottom = -1;
  for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) {
    if (data[(y * width + x) * 4 + 3]! <= 0) continue;
    left = Math.min(left, x);
    top = Math.min(top, y);
    right = Math.max(right, x + 1);
    bottom = Math.max(bottom, y + 1);
  }
  return right < 0 ? null : { left, top, right, bottom };
}

function cinemaChairOcclusionMask(width: number, height: number) {
  const cacheKey = `${CINEMA_CHAIR_ASSET}|${width}|${height}`;
  const cached = chairOcclusionMaskCache.get(cacheKey);
  if (cached) return cached;
  const pending = (async () => {
    const image = await loadImage(CINEMA_CHAIR_ASSET);
    const source = document.createElement('canvas');
    source.width = image.naturalWidth;
    source.height = image.naturalHeight;
    const sourceContext = source.getContext('2d', { willReadFrequently: true });
    if (!sourceContext) return null;
    sourceContext.drawImage(image, 0, 0);
    const sourcePixels = sourceContext.getImageData(0, 0, source.width, source.height);
    const bounds = alphaBounds(sourcePixels.data, source.width, source.height);
    if (!bounds) return null;
    const scaled = document.createElement('canvas');
    scaled.width = width;
    scaled.height = height;
    const scaledContext = scaled.getContext('2d', { willReadFrequently: true });
    if (!scaledContext) return null;
    scaledContext.imageSmoothingEnabled = true;
    scaledContext.imageSmoothingQuality = 'high';
    scaledContext.drawImage(image, bounds.left, bounds.top, bounds.right - bounds.left, bounds.bottom - bounds.top,
      0, 0, width, height);
    const alpha = scaledContext.getImageData(0, 0, width, height).data;
    const mask = new Uint8Array(width * height);
    for (let pixel = 0; pixel < mask.length; pixel += 1) mask[pixel] = alpha[pixel * 4 + 3]! > 24 ? 1 : 0;
    return mask;
  })().catch(() => null);
  chairOcclusionMaskCache.set(cacheKey, pending);
  return pending;
}

async function cinemaChairOcclusionEdgeMask(width: number, height: number) {
  const cacheKey = `${CINEMA_CHAIR_ASSET}|${width}|${height}|edge4`;
  const cached = chairOcclusionEdgeMaskCache.get(cacheKey);
  if (cached) return cached;
  const pending = (async () => {
    const mask = await cinemaChairOcclusionMask(width, height);
    if (!mask) return null;
    const edge = new Uint8Array(mask.length);
    for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) {
      const pixel = y * width + x;
      if (!mask[pixel]) continue;
      let nearEdge = false;
      for (let dy = -4; dy <= 4 && !nearEdge; dy += 1) for (let dx = -4; dx <= 4; dx += 1) {
        if (dx === 0 && dy === 0) continue;
        const nextX = x + dx;
        const nextY = y + dy;
        if (nextX < 0 || nextX >= width || nextY < 0 || nextY >= height
          || !mask[nextY * width + nextX]) { nearEdge = true; break; }
      }
      if (nearEdge) edge[pixel] = 1;
    }
    return edge;
  })().catch(() => null);
  chairOcclusionEdgeMaskCache.set(cacheKey, pending);
  return pending;
}

type DanceOcclusionPose = { translateY: number; scaleY: number };

export function visibleSpriteMaskAtPose(
  width: number,
  height: number,
  chairMask: Uint8Array,
  chairWidth: number,
  chairHeight: number,
  spriteLeft: number,
  spriteTop: number,
  chairLeft: number,
  chairTop: number,
  pivotY: number,
  pose: DanceOcclusionPose,
) {
  const visible = new Uint8Array(width * height);
  for (let y = 0; y < height; y += 1) {
    const screenY = pivotY + (spriteTop + y + 0.5 - pivotY) * pose.scaleY + pose.translateY;
    const chairY = Math.floor(screenY - chairTop);
    for (let x = 0; x < width; x += 1) {
      const screenX = spriteLeft + x + 0.5;
      const chairX = Math.floor(screenX - chairLeft);
      const pixel = y * width + x;
      visible[pixel] = chairX < 0 || chairX >= chairWidth || chairY < 0 || chairY >= chairHeight
        || chairMask[chairY * chairWidth + chairX] === 0 ? 1 : 0;
    }
  }
  return visible;
}

export function chairOcclusionEdgeBandMaskAtPose(
  width: number,
  height: number,
  chairEdgeMask: Uint8Array,
  chairWidth: number,
  chairHeight: number,
  spriteLeft: number,
  spriteTop: number,
  chairLeft: number,
  chairTop: number,
  pivotY: number,
  pose: DanceOcclusionPose,
) {
  const band = new Uint8Array(width * height);
  for (let y = 0; y < height; y += 1) {
    const screenY = pivotY + (spriteTop + y + 0.5 - pivotY) * pose.scaleY + pose.translateY;
    const chairY = Math.floor(screenY - chairTop);
    if (chairY < 0 || chairY >= chairHeight) continue;
    for (let x = 0; x < width; x += 1) {
      const chairX = Math.floor(spriteLeft + x + 0.5 - chairLeft);
      if (chairX >= 0 && chairX < chairWidth && chairEdgeMask[chairY * chairWidth + chairX]) {
        band[y * width + x] = 1;
      }
    }
  }
  return band;
}

export function filterDetachedAudienceComponentMask(
  detached: Uint8Array,
  chairEdgeBand: Uint8Array,
  keepDetachedHair: boolean,
) {
  const filtered = new Uint8Array(detached.length);
  for (let pixel = 0; pixel < detached.length; pixel += 1) {
    if (detached[pixel] && (!keepDetachedHair || chairEdgeBand[pixel])) filtered[pixel] = 1;
  }
  return filtered;
}

export function detachedAudienceSoftFringeMask(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  removed: Uint8Array,
  maxDistance = 3,
) {
  const fringe = new Uint8Array(removed.length);
  const distance = new Int8Array(removed.length).fill(-1);
  const queue = new Int32Array(removed.length);
  let read = 0;
  let write = 0;
  const retainedHigh = new Uint8Array(removed.length);
  for (let pixel = 0; pixel < removed.length; pixel += 1) {
    retainedHigh[pixel] = rgba[pixel * 4 + 3]! > 24 && !removed[pixel] ? 1 : 0;
    if (removed[pixel]) { distance[pixel] = 0; queue[write++] = pixel; }
  }
  const nearRetainedHigh = (x: number, y: number) => {
    for (let dy = -1; dy <= 1; dy += 1) for (let dx = -1; dx <= 1; dx += 1) {
      if (dx === 0 && dy === 0) continue;
      const nextX = x + dx;
      const nextY = y + dy;
      if (nextX >= 0 && nextX < width && nextY >= 0 && nextY < height
        && retainedHigh[nextY * width + nextX]) return true;
    }
    return false;
  };
  while (read < write) {
    const pixel = queue[read++]!;
    const depth = distance[pixel]!;
    if (depth >= maxDistance) continue;
    const x = pixel % width;
    const y = Math.floor(pixel / width);
    for (let dy = -1; dy <= 1; dy += 1) for (let dx = -1; dx <= 1; dx += 1) {
      if (dx === 0 && dy === 0) continue;
      const nextX = x + dx;
      const nextY = y + dy;
      if (nextX < 0 || nextX >= width || nextY < 0 || nextY >= height) continue;
      const next = nextY * width + nextX;
      const alpha = rgba[next * 4 + 3]!;
      if (distance[next]! >= 0 || alpha < 1 || alpha > 24 || nearRetainedHigh(nextX, nextY)) continue;
      distance[next] = depth + 1;
      fringe[next] = 1;
      queue[write++] = next;
    }
  }
  return fringe;
}

/** Returns only disconnected visible islands that begin below the head center. */
export function detachedAudienceComponentMask(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  visibleByPose: readonly Uint8Array[],
  headCenter: { x: number; y: number },
) {
  const pixelCount = width * height;
  const removed = new Uint8Array(pixelCount);
  const visited = new Uint8Array(pixelCount);
  const queue = new Int32Array(pixelCount);
  const centerX = Math.round(headCenter.x);
  const headCenterY = headCenter.y;
  const searchX = Math.max(2, Math.round(width * 0.18));
  const searchY = Math.max(2, Math.round(height * 0.08));

  for (const visible of visibleByPose) {
    visited.fill(0);
    let headSeed = -1;
    let headDistance = Number.POSITIVE_INFINITY;
    const findSeed = (left: number, right: number, top: number, bottom: number) => {
      for (let y = Math.max(0, top); y <= Math.min(height - 1, bottom); y += 1) {
        for (let x = Math.max(0, left); x <= Math.min(width - 1, right); x += 1) {
          const pixel = y * width + x;
          if (!visible[pixel] || rgba[pixel * 4 + 3]! <= 24) continue;
          const dx = x - centerX;
          const dy = y - headCenterY;
          const distance = dx * dx + dy * dy;
          if (distance < headDistance) { headDistance = distance; headSeed = pixel; }
        }
      }
    };
    findSeed(centerX - searchX, centerX + searchX, headCenterY - searchY, headCenterY + searchY);
    // Some heads are asymmetrical or have a transparent pixel at their center.
    // Fall back within the upper head band rather than misclassifying the body.
    if (headSeed < 0) findSeed(0, width - 1, 0, Math.round(height * 0.34));

    for (let start = 0; start < pixelCount; start += 1) {
      if (visited[start] || !visible[start] || rgba[start * 4 + 3]! <= 24) continue;
      let read = 0;
      let write = 0;
      let componentTop = height;
      let containsHead = false;
      queue[write++] = start;
      visited[start] = 1;
      while (read < write) {
        const pixel = queue[read++]!;
        const x = pixel % width;
        const y = Math.floor(pixel / width);
        componentTop = Math.min(componentTop, y);
        if (pixel === headSeed) containsHead = true;
        for (let dy = -1; dy <= 1; dy += 1) {
          const nextY = y + dy;
          if (nextY < 0 || nextY >= height) continue;
          for (let dx = -1; dx <= 1; dx += 1) {
            if (dx === 0 && dy === 0) continue;
            const nextX = x + dx;
            if (nextX < 0 || nextX >= width) continue;
            const nextPixel = nextY * width + nextX;
            if (visited[nextPixel] || !visible[nextPixel] || rgba[nextPixel * 4 + 3]! <= 24) continue;
            visited[nextPixel] = 1;
            queue[write++] = nextPixel;
          }
        }
      }
      if (!containsHead && componentTop > headCenterY) {
        for (let index = 0; index < write; index += 1) removed[queue[index]!] = 1;
      }
    }
  }
  return removed;
}

export function headConnectedAudienceComponentMask(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  visibleByPose: readonly Uint8Array[],
  headCenter: { x: number; y: number },
) {
  const connected = new Uint8Array(width * height);
  const queue = new Int32Array(width * height);
  const centerX = Math.round(headCenter.x);
  const searchX = Math.max(2, Math.round(width * 0.18));
  const searchY = Math.max(2, Math.round(height * 0.08));
  for (const visible of visibleByPose) {
    let seed = -1;
    let bestDistance = Number.POSITIVE_INFINITY;
    const findSeed = (left: number, right: number, top: number, bottom: number) => {
      for (let y = Math.max(0, top); y <= Math.min(height - 1, bottom); y += 1) {
        for (let x = Math.max(0, left); x <= Math.min(width - 1, right); x += 1) {
          const pixel = y * width + x;
          if (!visible[pixel] || rgba[pixel * 4 + 3]! <= 24) continue;
          const dx = x - centerX;
          const dy = y - headCenter.y;
          const distance = dx * dx + dy * dy;
          if (distance < bestDistance) { seed = pixel; bestDistance = distance; }
        }
      }
    };
    findSeed(centerX - searchX, centerX + searchX, headCenter.y - searchY, headCenter.y + searchY);
    if (seed < 0) findSeed(0, width - 1, 0, Math.round(height * 0.34));
    if (seed < 0) continue;
    let read = 0;
    let write = 0;
    const visited = new Uint8Array(width * height);
    queue[write++] = seed;
    visited[seed] = 1;
    while (read < write) {
      const pixel = queue[read++]!;
      connected[pixel] = 1;
      const x = pixel % width;
      const y = Math.floor(pixel / width);
      for (let dy = -1; dy <= 1; dy += 1) for (let dx = -1; dx <= 1; dx += 1) {
        if (dx === 0 && dy === 0) continue;
        const nextX = x + dx;
        const nextY = y + dy;
        if (nextX < 0 || nextX >= width || nextY < 0 || nextY >= height) continue;
        const next = nextY * width + nextX;
        if (visited[next] || !visible[next] || rgba[next * 4 + 3]! <= 24) continue;
        visited[next] = 1;
        queue[write++] = next;
      }
    }
  }
  return connected;
}

export function renderCinemaChair(item: CinemaAudiencePosition) {
  const cacheKey = `${CINEMA_CHAIR_ASSET}|${item.chairWidth}|${item.chairHeight}|${item.depth}`;
  const cached = renderedChairCache.get(cacheKey);
  if (cached) return cached;
  const pending = (async () => {
    const image = await loadImage(CINEMA_CHAIR_ASSET);
    const source = document.createElement('canvas');
    source.width = image.naturalWidth;
    source.height = image.naturalHeight;
    const sourceContext = source.getContext('2d', { willReadFrequently: true });
    if (!sourceContext) return null;
    sourceContext.drawImage(image, 0, 0);
    const pixels = sourceContext.getImageData(0, 0, source.width, source.height);
    const bounds = alphaBounds(pixels.data, source.width, source.height);
    if (!bounds) return null;
    const output = document.createElement('canvas');
    output.width = item.chairWidth;
    output.height = item.chairHeight;
    const outputContext = output.getContext('2d', { willReadFrequently: true });
    if (!outputContext) return null;
    outputContext.imageSmoothingEnabled = true;
    outputContext.imageSmoothingQuality = 'high';
    outputContext.drawImage(image, bounds.left, bounds.top, bounds.right - bounds.left, bounds.bottom - bounds.top,
      0, 0, output.width, output.height);
    const outputPixels = outputContext.getImageData(0, 0, output.width, output.height);
    for (let offset = 0; offset < outputPixels.data.length; offset += 4) {
      outputPixels.data[offset] = Math.round(outputPixels.data[offset]! * item.depth);
      outputPixels.data[offset + 1] = Math.round(outputPixels.data[offset + 1]! * item.depth);
      outputPixels.data[offset + 2] = Math.round(outputPixels.data[offset + 2]! * item.depth);
    }
    outputContext.putImageData(outputPixels, 0, 0);
    return output.toDataURL('image/png');
  })().catch(() => null);
  renderedChairCache.set(cacheKey, pending);
  return pending;
}

async function renderChibi(src: string, item: CinemaAudiencePosition): Promise<RenderedCinemaChibi | null> {
  if (!item.occupant || item.headTop === null || item.headWidth === null) return null;
  const image = await loadImage(src);
  const source = document.createElement('canvas');
  source.width = image.naturalWidth;
  source.height = image.naturalHeight;
  const sourceContext = source.getContext('2d', { willReadFrequently: true });
  if (!sourceContext) return null;
  sourceContext.drawImage(image, 0, 0);
  const sourceData = sourceContext.getImageData(0, 0, source.width, source.height);
  const bounds = alphaBounds(sourceData.data, source.width, source.height);
  if (!bounds) return null;

  const sourceWidth = bounds.right - bounds.left;
  const sourceHeight = bounds.bottom - bounds.top;
  const headRowY = Math.min(sourceHeight - 1, rounded(sourceHeight * 0.16));
  let headAlphaWidth = 0;
  for (let x = bounds.left; x < bounds.right; x += 1) {
    if (sourceData.data[((bounds.top + headRowY) * source.width + x) * 4 + 3]! > 40) headAlphaWidth += 1;
  }
  const spriteWidth = Math.max(1, rounded(sourceWidth * item.headWidth / Math.max(1, headAlphaWidth)));
  const spriteHeight = Math.max(1, rounded(sourceHeight * spriteWidth / sourceWidth));
  const scaled = document.createElement('canvas');
  scaled.width = spriteWidth;
  scaled.height = spriteHeight;
  const scaledContext = scaled.getContext('2d', { willReadFrequently: true });
  if (!scaledContext) return null;
  scaledContext.imageSmoothingEnabled = true;
  scaledContext.imageSmoothingQuality = 'high';
  scaledContext.drawImage(image, bounds.left, bounds.top, sourceWidth, sourceHeight, 0, 0, spriteWidth, spriteHeight);

  const visibleHeight = Math.max(1, Math.min(spriteHeight, item.seat.footY - item.headTop - 4));
  const output = document.createElement('canvas');
  output.width = spriteWidth;
  output.height = visibleHeight;
  const outputContext = output.getContext('2d', { willReadFrequently: true });
  if (!outputContext) return null;
  outputContext.drawImage(scaled, 0, 0, spriteWidth, visibleHeight, 0, 0, spriteWidth, visibleHeight);
  const pixels = outputContext.getImageData(0, 0, spriteWidth, visibleHeight);
  const { data } = pixels;
  const rowScale = item.seat.scale;
  const depth = item.depth;
  const tint = [0.85, 0.92, 1.15].map((channel) => channel * (1 - depth) + depth);
  const shadowOffset = Math.max(1, rounded(2 * rowScale));
  for (let y = 0; y < visibleHeight; y += 1) {
    const rimFade = visibleHeight <= 1 ? 0 : (1 - y / (visibleHeight - 1)) ** 1.5;
    for (let x = 0; x < spriteWidth; x += 1) {
      const offset = (y * spriteWidth + x) * 4;
      const alpha = data[offset + 3]! / 255;
      if (!alpha) continue;
      const shadowAlpha = y >= shadowOffset ? data[((y - shadowOffset) * spriteWidth + x) * 4 + 3]! / 255 : 0;
      const rim = Math.max(0, Math.min(1, alpha - shadowAlpha)) * 0.75 * rimFade;
      for (let channel = 0; channel < 3; channel += 1) {
        const shaded = data[offset + channel]! * depth * tint[channel]!;
        const rimColor = [165, 140, 255][channel]!;
        data[offset + channel] = Math.max(0, Math.min(255, shaded * (1 - rim) + rimColor * rim));
      }
    }
  }

  // The chair is above the character in the scene. Use its exact scaled alpha
  // silhouette to find components that are actually visible around its back
  // and arms, including the three sampled dance heights. This avoids guessing
  // by skin color and keeps connected hair/accessories intact.
  const chairMask = await cinemaChairOcclusionMask(item.chairWidth, item.chairHeight);
  if (chairMask) {
    const spriteLeft = rounded(item.seat.x - spriteWidth / 2);
    const headHeight = item.headHeight ?? item.headWidth ?? spriteHeight;
    const pivotY = item.chairTop + headHeight * 0.45;
    const hop = headHeight * 0.13;
    const visibleByPose = [
      { translateY: 0, scaleY: 1 },
      { translateY: -hop / 2, scaleY: 1.025 },
      { translateY: -hop, scaleY: 1.05 },
    ].map((pose) => visibleSpriteMaskAtPose(spriteWidth, visibleHeight, chairMask,
      item.chairWidth, item.chairHeight, spriteLeft, item.headTop!, item.chairLeft, item.chairTop,
      pivotY, pose));
    const headCenter = { x: spriteWidth / 2, y: rounded(spriteHeight * 0.16) };
    const chairEdgeMask = await cinemaChairOcclusionEdgeMask(item.chairWidth, item.chairHeight);
    const chairEdgeBand = new Uint8Array(spriteWidth * visibleHeight);
    if (chairEdgeMask) {
      for (const pose of [
        { translateY: 0, scaleY: 1 },
        { translateY: -hop / 2, scaleY: 1.025 },
        { translateY: -hop, scaleY: 1.05 },
      ]) {
        const atPose = chairOcclusionEdgeBandMaskAtPose(spriteWidth, visibleHeight, chairEdgeMask,
          item.chairWidth, item.chairHeight, spriteLeft, item.headTop!, item.chairLeft, item.chairTop,
          pivotY, pose);
        for (let pixel = 0; pixel < chairEdgeBand.length; pixel += 1) {
          if (atPose[pixel]) chairEdgeBand[pixel] = 1;
        }
      }
    }
    const headConnected = headConnectedAudienceComponentMask(data, spriteWidth, visibleHeight, visibleByPose, headCenter);
    const keepDetachedHair = keepDetachedHairSpriteIds.has(item.spriteId ?? '');
    const removedMask = new Uint8Array(spriteWidth * visibleHeight);
    // Removing one lower island can expose another island that was connected
    // through it in the prior pass. Iterate to a stable mask so no newly
    // detached hand/finger pixels survive in a dance pose.
    while (true) {
      const detached = detachedAudienceComponentMask(data, spriteWidth, visibleHeight, visibleByPose, headCenter);
      const toRemove = filterDetachedAudienceComponentMask(detached, chairEdgeBand, keepDetachedHair);
      const seedMask = removedMask.map((value, pixel) => value || toRemove[pixel] ? 1 : 0);
      for (let y = 0; y < visibleHeight; y += 1) for (let x = 0; x < spriteWidth; x += 1) {
        const pixel = y * spriteWidth + x;
        if (!chairEdgeBand[pixel] || y <= headCenter.y || headConnected[pixel] || data[pixel * 4 + 3]! <= 24) continue;
        let adjacentToRemoved = false;
        for (let dy = -1; dy <= 1 && !adjacentToRemoved; dy += 1) for (let dx = -1; dx <= 1; dx += 1) {
          if (dx === 0 && dy === 0) continue;
          const nextX = x + dx;
          const nextY = y + dy;
          if (nextX >= 0 && nextX < spriteWidth && nextY >= 0 && nextY < visibleHeight
            && seedMask[nextY * spriteWidth + nextX]) { adjacentToRemoved = true; break; }
        }
        if (adjacentToRemoved) toRemove[pixel] = 1;
      }
      let removedAny = false;
      for (let pixel = 0; pixel < toRemove.length; pixel += 1) {
        if (toRemove[pixel] && data[pixel * 4 + 3]! > 24) {
          data[pixel * 4 + 3] = 0;
          removedMask[pixel] = 1;
          removedAny = true;
        }
      }
      if (!removedAny) break;
    }
    const softFringe = detachedAudienceSoftFringeMask(data, spriteWidth, visibleHeight, removedMask, 3);
    for (let pixel = 0; pixel < softFringe.length; pixel += 1) {
      if (softFringe[pixel]) data[pixel * 4 + 3] = 0;
    }
  }
  outputContext.putImageData(pixels, 0, 0);
  const visibleBounds = alphaBounds(data, spriteWidth, visibleHeight);
  if (!visibleBounds) return null;
  const cropped = document.createElement('canvas');
  cropped.width = visibleBounds.right - visibleBounds.left;
  cropped.height = visibleBounds.bottom - visibleBounds.top;
  const croppedContext = cropped.getContext('2d');
  if (!croppedContext) return null;
  croppedContext.drawImage(output, visibleBounds.left, visibleBounds.top, cropped.width, cropped.height, 0, 0, cropped.width, cropped.height);
  const alphaTopByX = Array.from({ length: cropped.width }, (_, croppedX) => {
    const sourceX = visibleBounds.left + croppedX;
    for (let y = visibleBounds.top; y < visibleBounds.bottom; y += 1) {
      if (data[(y * spriteWidth + sourceX) * 4 + 3]! > 0) return y - visibleBounds.top;
    }
    return -1;
  });
  const left = rounded(item.seat.x - spriteWidth / 2) + visibleBounds.left;
  const top = item.headTop + visibleBounds.top;
  const dataUrl = cropped.toDataURL('image/png');
  return {
    dataUrl,
    ...await danceChibiImage(dataUrl),
    left,
    top,
    width: cropped.width,
    height: cropped.height,
    alphaTopByX,
  };
}

/** Vùng thân được hiện khi nhún, tính theo khung nhân vật: đủ ngang ở trên lưng ghế, hẹp lại ở dưới. */
export function cinemaDanceClip(
  item: Pick<CinemaAudiencePosition, 'chairLeft' | 'chairTop' | 'chairWidth'>,
  frame: { left: number; top: number; width: number; height: number },
) {
  const top = Math.max(0, Math.min(frame.height, item.chairTop - frame.top));
  // Side clipping used to truncate long hair. Detached below-head islands are
  // now removed from the cached image, so the fallback clip must not cut sides.
  return { top, left: 0, right: frame.width };
}

async function danceChibiImage(dataUrl: string) {
  try {
    const danceImage = await loadImage(dataUrl);
    await danceImage.decode();
    return { danceDataUrl: dataUrl, danceImage };
  } catch {
    return {}; // Ảnh thường vẫn giữ nguyên; fallback clip-path cũng không cắt hai bên.
  }
}

export function cinemaStickExposedHeight(
  sprite: Pick<RenderedCinemaChibi, 'left' | 'top' | 'alphaTopByX'>,
  stickPivotX: number,
  stickTop: number,
  stickHeight: number,
) {
  if (![stickPivotX, stickTop, stickHeight].every(Number.isFinite) || stickHeight <= 0) return 0;
  const center = Math.round(stickPivotX - sprite.left);
  let alphaTop = sprite.alphaTopByX[center] ?? -1;
  if (alphaTop < 0) {
    for (let distance = 1; distance <= 4 && alphaTop < 0; distance += 1) {
      alphaTop = sprite.alphaTopByX[center - distance] ?? -1;
      if (alphaTop < 0) alphaTop = sprite.alphaTopByX[center + distance] ?? -1;
    }
  }
  if (alphaTop < 0) return 0;
  return Math.max(0, Math.min(stickHeight, sprite.top + alphaTop - stickTop));
}

export function renderCinemaChibi(item: CinemaAudiencePosition) {
  if (!item.spriteSrc || !item.occupant) return Promise.resolve(null);
  const cacheKey = [item.spriteSrc, item.seat.seatId, item.seat.scale, item.chairWidth, item.chairHeight].join('|');
  const cached = renderedChibiCache.get(cacheKey);
  if (cached) return cached;
  const pending = renderChibi(item.spriteSrc, item).catch(() => null);
  renderedChibiCache.set(cacheKey, pending);
  return pending;
}

export function measuredCinemaNameplateText(name: string, maxWidth: number, fontSize: number) {
  return truncateCinemaName(name, maxWidth, (value) => measureName(value, fontSize));
}
