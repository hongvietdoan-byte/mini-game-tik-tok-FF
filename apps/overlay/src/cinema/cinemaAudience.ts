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
  /** Ảnh đã cắt sẵn phần hai bên ghế, dùng khi nhún: 50 mặt nạ clip-path cùng lúc làm MV rớt khung. */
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
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Không tải được chibi Cinema: ${src}`));
    image.src = src;
  });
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
  const armMaskTop = Math.max(0, item.chairTop - item.headTop - 18);
  const armMaskSide = Math.max(0, rounded((spriteWidth - item.chairWidth * 0.8) / 2));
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
      if (y >= armMaskTop && armMaskSide > 0 && (x < armMaskSide || x >= spriteWidth - armMaskSide)) data[offset + 3] = 0;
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
  return {
    dataUrl: cropped.toDataURL('image/png'),
    ...await danceChibiImage(cropped, item, left, top),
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
  const left = Math.max(0, Math.min(frame.width, item.chairLeft + item.chairWidth * 0.14 - frame.left));
  const right = Math.max(left, Math.min(frame.width, item.chairLeft + item.chairWidth * 0.86 - frame.left));
  return { top, left, right };
}

async function danceChibiImage(source: HTMLCanvasElement, item: CinemaAudiencePosition, left: number, top: number) {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = source.width;
    canvas.height = source.height;
    const context = canvas.getContext('2d');
    if (!context) return {};
    const clip = cinemaDanceClip(item, { left, top, width: source.width, height: source.height });
    context.drawImage(source, 0, 0);
    context.clearRect(0, clip.top, clip.left, source.height - clip.top);
    context.clearRect(clip.right, clip.top, source.width - clip.right, source.height - clip.top);
    const danceDataUrl = canvas.toDataURL('image/png');
    const danceImage = await loadImage(danceDataUrl);
    await danceImage.decode();
    return { danceDataUrl, danceImage };
  } catch {
    return {}; // Không cắt sẵn được thì nhân vật vẫn dùng clip-path như cũ.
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
