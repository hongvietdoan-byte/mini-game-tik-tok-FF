import type { CinemaSnapshot } from '@quiz/contracts';

export const CINEMA_MIDDLE_AREA = { top: 1150, bottom: 1450, minHeight: 150, maxHeight: 260 } as const;

export const CINEMA_DECORATIVE_CROWD_COUNT = 220;
export const CINEMA_FRONT_ROW_COUNT = 5;

export type CinemaAudienceSlot = CinemaSnapshot['audience']['slots'][number] & { playerId?: string };

export type CinemaAudiencePosition = {
  slot: CinemaAudienceSlot;
  index: number;
  row: number;
  column: number;
  x: number;
  y: number;
  width: number;
  height: number;
  depth: number;
  spriteId: string;
  nameplate: boolean;
  nameplateText: string | null;
  nameplateLeft: number | null;
  nameplateTop: number | null;
  nameplateWidth: number | null;
  jitterX: number;
  jitterY: number;
};

export type CinemaCrowdHead = {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  depth: number;
  tone: number;
};

export type CinemaFrontFigure = {
  id: string;
  index: number;
  x: number;
  y: number;
  width: number;
  height: number;
  depth: number;
  tone: number;
};

function hash(value: string) {
  let result = 2166136261;
  for (const character of value) {
    result ^= character.codePointAt(0) ?? 0;
    result = Math.imul(result, 16777619);
  }
  return result >>> 0;
}

function unit(seed: string) {
  return hash(seed) / 0xffffffff;
}

function playerId(slot: CinemaAudienceSlot) {
  return slot.playerId?.trim() || slot.slotId;
}

function jitter(seed: string, radius: number) {
  return (unit(seed) * 2 - 1) * radius;
}

function pickSprite(slot: CinemaAudienceSlot, ids: readonly string[]) {
  if (!ids.length) return slot.spriteId;
  return ids[hash(playerId(slot)) % ids.length]!;
}

export function truncateCinemaName(name: string) {
  const normalized = name.normalize('NFC').trim().replace(/\s+/gu, ' ');
  if (normalized.length <= 16) return normalized;
  const words = normalized.split(' ');
  let result = '';
  for (const word of words) {
    const next = result ? `${result} ${word}` : word;
    if (next.length > 15) break;
    result = next;
  }
  // For a single long handle there is no word boundary; retain a bounded, readable fallback.
  return result ? `${result}…` : `${Array.from(words[0]!).slice(0, 15).join('')}…`;
}

function plateWidth(text: string) {
  return Math.min(236, Math.max(116, 58 + Array.from(text).length * 10));
}

function intersects(a: { x: number; y: number; width: number; height: number }, b: { x: number; y: number; width: number; height: number }) {
  return a.x < b.x + b.width && a.x + a.width > b.x
    && a.y < b.y + b.height && a.y + a.height > b.y;
}

function chooseNameplates(positions: CinemaAudiencePosition[]) {
  const accepted: Array<{ x: number; y: number; width: number; height: number }> = [];
  for (const item of [...positions].sort((a, b) => a.row - b.row || a.y - b.y || a.x - b.x)) {
    if (item.row > 1 || !item.slot.name?.trim() || accepted.length >= 12) continue;
    const nameplateText = truncateCinemaName(item.slot.name);
    const width = plateWidth(nameplateText);
    const left = Math.max(8, Math.min(1072 - width, item.x - width / 2));
    const top = Math.max(1030, Math.min(1226, item.y - item.height * 0.43 - 41));
    const box = { x: left, y: top, width, height: 34 };
    if (accepted.some((other) => intersects(box, other))) continue;
    accepted.push(box);
    item.nameplate = true;
    item.nameplateText = nameplateText;
    item.nameplateLeft = left;
    item.nameplateTop = top;
    item.nameplateWidth = width;
  }
}

/** Stable standing crowd positions: randomized per identity, spread in depth bands, never seat columns. */
export function cinemaAudienceLayout(slots: readonly CinemaAudienceSlot[], spriteIds: readonly string[] = []): CinemaAudiencePosition[] {
  const visible = slots.slice(0, 100);
  const positions = visible.map((slot, index): CinemaAudiencePosition => {
    const id = playerId(slot);
    const rawY = CINEMA_MIDDLE_AREA.top + unit(`${id}:middle-depth`) * (CINEMA_MIDDLE_AREA.bottom - CINEMA_MIDDLE_AREA.top);
    const depth = 0.56 + (rawY - CINEMA_MIDDLE_AREA.top) / (CINEMA_MIDDLE_AREA.bottom - CINEMA_MIDDLE_AREA.top) * 0.44;
    const height = CINEMA_MIDDLE_AREA.minHeight + (rawY - CINEMA_MIDDLE_AREA.top) / (CINEMA_MIDDLE_AREA.bottom - CINEMA_MIDDLE_AREA.top)
      * (CINEMA_MIDDLE_AREA.maxHeight - CINEMA_MIDDLE_AREA.minHeight);
    const width = height * 0.48;
    const jitterX = jitter(`${id}:middle-x`, 540);
    const jitterY = rawY - (CINEMA_MIDDLE_AREA.top + (CINEMA_MIDDLE_AREA.bottom - CINEMA_MIDDLE_AREA.top) / 2);
    const rawX = 540 + jitterX;
    const x = Math.max(width / 2 + 8, Math.min(1072 - width / 2, rawX));
    const y = rawY;
    const row = Math.min(3, Math.floor((y - CINEMA_MIDDLE_AREA.top) / ((CINEMA_MIDDLE_AREA.bottom - CINEMA_MIDDLE_AREA.top) / 4)));
    const column = index;
    return {
      slot, index, row, column, x, y, width, height, depth,
      spriteId: pickSprite(slot, spriteIds), nameplate: false, nameplateText: null,
      nameplateLeft: null, nameplateTop: null, nameplateWidth: null, jitterX, jitterY,
    };
  });
  chooseNameplates(positions);
  return positions;
}

/** Dense distant heads make the fixed floor horizon read as a large audience, independent of player count. */
export function cinemaDecorativeCrowdLayout(count = CINEMA_DECORATIVE_CROWD_COUNT): CinemaCrowdHead[] {
  const safeCount = Math.max(0, Math.min(400, Math.floor(count)));
  const bands = 11;
  const perBand = Math.ceil(safeCount / bands);
  return Array.from({ length: safeCount }, (_, index) => {
    const row = Math.floor(index / perBand);
    const column = index % perBand;
    const rowCount = Math.min(perBand, safeCount - row * perBand);
    const depth = rowCount <= 1 ? 1 : column / (rowCount - 1);
    const maxWidth = 18 + row * 2.7;
    const width = maxWidth * (0.78 + unit(`decor:${index}:w`) * 0.44);
    const height = width * (0.88 + unit(`decor:${index}:h`) * 0.2);
    const x = 540 + (column - (rowCount - 1) / 2) * (1080 / rowCount) + jitter(`decor:${index}:x`, 21);
    const y = 1055 + row * 15 + jitter(`decor:${index}:y`, 5);
    return { id: `distant-${index}`, x, y, width, height, depth, tone: hash(`decor:${index}:tone`) % 4 };
  }).sort((a, b) => a.y - b.y || a.x - b.x);
}

/** Decorative 4–6 person front row, intentionally allowed to crop at canvas edges and bottom. */
export function cinemaFrontRowLayout(count = CINEMA_FRONT_ROW_COUNT): CinemaFrontFigure[] {
  const safeCount = Math.max(4, Math.min(6, Math.floor(count)));
  const widthStep = 1080 / (safeCount - 1);
  return Array.from({ length: safeCount }, (_, index) => {
    const depth = 0.82 + unit(`front:${index}:depth`) * 0.18;
    const height = 500 + unit(`front:${index}:height`) * 120;
    const width = height * (0.45 + unit(`front:${index}:width`) * 0.06);
    const x = index * widthStep + jitter(`front:${index}:x`, 56) - (index === 0 ? 34 : index === safeCount - 1 ? -34 : 0);
    const y = 1400 + jitter(`front:${index}:y`, 42);
    return { id: `front-${index + 1}`, index, x, y, width, height, depth, tone: hash(`front:${index}:tone`) % 4 };
  }).sort((a, b) => a.y - b.y || a.x - b.x);
}
