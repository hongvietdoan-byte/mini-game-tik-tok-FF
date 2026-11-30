import type { CinemaCrowdVariant, CinemaSnapshot } from '@quiz/contracts';
import { CINEMA_CROWD_VARIANTS, CINEMA_SLOT_PRIORITY } from '@quiz/cinema-core';

export const CINEMA_NAMEPLATE_GAP = 6;
export const CINEMA_NAMEPLATE_VERTICAL_GAP = 10;
export const CINEMA_MIN_NAMEPLATE_CLEARANCE = 16;

export type CinemaAudienceSlot = CinemaSnapshot['audience']['slots'][number] & {
  playerKey?: string;
  likeCount?: number;
};

export type CinemaAudiencePosition = {
  slot: CinemaAudienceSlot;
  index: number;
  row: number;
  column: number;
  rowCount: number;
  x: number;
  y: number;
  width: number;
  height: number;
  headLeft: number;
  headTop: number;
  headWidth: number;
  headHeight: number;
  depth: number;
  spriteId: string;
  frontRow: boolean;
  nameplate: boolean;
  nameplateText: string | null;
  nameplateHearts: number;
  rank: number;
  nameplateLeft: number | null;
  nameplateTop: number | null;
  nameplateWidth: number | null;
  nameplateHeight: number | null;
  nameplateFontSize: number;
  nameplateMaxChars: number;
  nameplateGap: number;
  pointerOffset: number;
  jitterX: 0;
  jitterY: 0;
};

export function truncateCinemaName(name: string, maxCharacters = 20) {
  const normalized = name.normalize('NFC').trim().replace(/\s+/gu, ' ');
  const characters = Array.from(normalized);
  const max = Math.max(1, Math.floor(maxCharacters));
  return characters.length <= max ? normalized : `${characters.slice(0, Math.max(1, max - 1)).join('')}…`;
}

export function formatCinemaLikeBadge(likeCount: number) {
  const count = Number.isFinite(likeCount) ? Math.max(0, Math.floor(likeCount)) : 0;
  if (count < 1_000) return `♥ ${count.toLocaleString('vi-VN')}`;
  const divisor = count >= 1_000_000 ? 1_000_000 : 1_000;
  const suffix = count >= 1_000_000 ? 'M' : 'K';
  const compact = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 }).format(Math.round(count / divisor * 10) / 10);
  return `♥ ${compact}${suffix}`;
}

function hash(value: string) {
  let result = 2166136261;
  for (const character of value) {
    result ^= character.codePointAt(0) ?? 0;
    result = Math.imul(result, 16777619);
  }
  return result >>> 0;
}

function identity(slot: CinemaAudienceSlot) {
  return slot.playerKey?.trim() || slot.playerId?.trim() || slot.slotId;
}

function overlaps(a: { left: number; top: number; width: number; height: number }, b: { left: number; top: number; width: number; height: number }) {
  return a.left < b.left + b.width && a.left + a.width > b.left && a.top < b.top + b.height && b.top < a.top + a.height;
}

function spriteAssignments(slots: readonly CinemaAudienceSlot[], ids: readonly string[]) {
  const result = new Map<string, string>();
  if (!ids.length) return result;
  const used = new Set<string>();
  for (const slot of slots) {
    const id = identity(slot);
    const preferred = slot.spriteId?.trim();
    const preferredIndex = preferred ? ids.indexOf(preferred) : -1;
    const start = preferredIndex >= 0 ? preferredIndex : hash(id) % ids.length;
    let selected = ids[start]!;
    for (let attempt = 0; attempt < ids.length; attempt += 1) {
      const candidate = ids[(start + attempt) % ids.length]!;
      if (!used.has(candidate)) { selected = candidate; break; }
    }
    used.add(selected);
    result.set(slot.slotId, selected);
  }
  return result;
}

/** Deterministic 30/40/46-person rows; no jitter and rank-to-seat mapping is entirely config-driven. */
export function cinemaAudienceLayout(
  inputSlots: readonly CinemaAudienceSlot[], spriteIds: readonly string[] = [], variant: CinemaCrowdVariant = 'A',
): CinemaAudiencePosition[] {
  const config = CINEMA_CROWD_VARIANTS[variant];
  const seats: Omit<CinemaAudiencePosition, 'slot' | 'spriteId' | 'nameplate' | 'nameplateText' | 'nameplateHearts' | 'rank'>[] = [];
  let index = 0;
  config.rows.forEach((rowCount, row) => {
    const height = config.heights[row]!;
    const width = height * (row === 0 ? 0.52 : 0.39);
    const safeHalfWidth = width / 2;
    const centerSpan = 1080 - 48 - width;
    const step = centerSpan / (row % 2 === 1 ? rowCount : Math.max(1, rowCount - 1));
    const font = row === 0 ? 18 : row === 1 ? 16 : 14;
    const plateHeight = font + 12;
    // A1/A2 sit beside the lower-left comment region, so retain the wider gap there.
    const plateGap = variant === 'A' && row === 0 ? 30 : 24;
    const plateWidth = Math.max(1, step - plateGap);
    for (let column = 0; column < rowCount; column += 1) {
      // Odd rows shift half a step on the same even-row grid. Their step is
      // reduced so the shifted edge seats keep the required body margins.
      const x = row % 2 === 1
        ? 24 + safeHalfWidth + (column + 1) * step
        : 24 + safeHalfWidth + column * step;
      const y = config.feet[row]! - height;
      const headWidth = width * 0.42;
      const headHeight = height * 0.2;
      const headLeft = x - headWidth / 2;
      const headTop = y + height * 0.08;
      const nameplateTop = headTop - plateHeight - 16;
      seats.push({
        index: index++, row, column, rowCount, x, y, width, height,
        headLeft, headTop, headWidth, headHeight, depth: [1, 0.85, 0.72, 0.62, 0.55][row] ?? 0.55,
      frontRow: row === 0, nameplateFontSize: font, nameplateMaxChars: Math.max(1, Math.floor((plateWidth - 12) / (font * 0.72))),
        nameplateGap: CINEMA_NAMEPLATE_GAP, pointerOffset: 6,
        nameplateLeft: x - plateWidth / 2, nameplateTop, nameplateWidth: plateWidth, nameplateHeight: plateHeight,
        jitterX: 0, jitterY: 0,
      });
    }
  });

  const sortedSlots = [...inputSlots].slice(0, config.people).sort((a, b) => (a.rank ?? Number.MAX_SAFE_INTEGER) - (b.rank ?? Number.MAX_SAFE_INTEGER));
  const spriteBySlot = spriteAssignments(sortedSlots, spriteIds);
  const positions: CinemaAudiencePosition[] = [];
  sortedSlots.forEach((slot, rankIndex) => {
    const seatIndex = CINEMA_SLOT_PRIORITY[variant][rankIndex];
    const seat = seats[seatIndex ?? rankIndex];
    if (!seat) return;
    const rank = slot.rank ?? rankIndex + 1;
    const text = slot.name?.trim() ? truncateCinemaName(slot.name, seat.nameplateMaxChars) : `Khán giả ${String(rank).padStart(2, '0')}`;
    positions.push({
      ...seat,
      slot,
      index: rankIndex,
      frontRow: seat.row === 0 || rank <= 5,
      spriteId: spriteBySlot.get(slot.slotId) ?? slot.spriteId,
      nameplate: true,
      nameplateText: text,
      nameplateHearts: Math.max(0, Math.floor(slot.likeCount ?? 0)),
      rank,
    });
  });

  const used = new Set(positions.map((item) => item.index));
  for (let rankIndex = 0; rankIndex < config.people; rankIndex += 1) {
    if (used.has(rankIndex)) continue;
    const seatIndex = CINEMA_SLOT_PRIORITY[variant][rankIndex];
    if (seatIndex === undefined) continue;
    const seat = seats[seatIndex];
    if (!seat) continue;
    const rank = rankIndex + 1;
    positions.push({
      ...seat, index: rankIndex,
      frontRow: seat.row === 0 || rank <= 5,
      slot: { slotId: `placeholder-${variant}-${rank}`, spriteId: `front-placeholder-${String((rankIndex % 12) + 1).padStart(2, '0')}`, name: `Khán giả ${String(rank).padStart(2, '0')}`, likeCount: 0, rank },
      spriteId: `front-placeholder-${String((rankIndex % 12) + 1).padStart(2, '0')}`,
      nameplate: true, nameplateText: `Khán giả ${String(rank).padStart(2, '0')}`, nameplateHearts: 0, rank,
    });
  }

  return positions.sort((a, b) => a.row - b.row || a.column - b.column);
}

export function cinemaAudienceMeasurements(layout: readonly CinemaAudiencePosition[]) {
  const plates = layout.filter((item) => item.nameplate && item.nameplateLeft !== null && item.nameplateTop !== null);
  let minPlateGap = Number.POSITIVE_INFINITY;
  let maxHeadOcclusionPercent = 0;
  let maxMarginViolation = 0;
  let maxAlignmentError = 0;
  for (const item of layout) {
    maxMarginViolation = Math.max(maxMarginViolation, 24 - (item.x - item.width / 2), item.x + item.width / 2 - 1056, 0);
    if (item.nameplateLeft !== null && item.nameplateWidth !== null) {
      maxAlignmentError = Math.max(maxAlignmentError, Math.abs(item.nameplateLeft + item.nameplateWidth / 2 - item.x));
    }
  }
  for (let leftIndex = 0; leftIndex < plates.length; leftIndex += 1) {
    const a = plates[leftIndex]!;
    const aBox = { left: a.nameplateLeft!, top: a.nameplateTop!, width: a.nameplateWidth!, height: a.nameplateHeight! };
    for (let rightIndex = leftIndex + 1; rightIndex < plates.length; rightIndex += 1) {
      const b = plates[rightIndex]!;
      const bBox = { left: b.nameplateLeft!, top: b.nameplateTop!, width: b.nameplateWidth!, height: b.nameplateHeight! };
      if (a.row === b.row) minPlateGap = Math.min(minPlateGap, Math.max(0, Math.max(aBox.left, bBox.left) - Math.min(aBox.left + aBox.width, bBox.left + bBox.width)));
      if (overlaps(aBox, bBox)) minPlateGap = Math.min(minPlateGap, -1);
      if (a.row !== b.row && aBox.left < bBox.left + bBox.width && bBox.left < aBox.left + aBox.width) {
        const aBottom = aBox.top + aBox.height + 6;
        const bBottom = bBox.top + bBox.height + 6;
        const gap = aBox.top >= bBottom ? aBox.top - bBottom : bBox.top >= aBottom ? bBox.top - aBottom : 0;
        minPlateGap = Math.min(minPlateGap, gap);
      }
      if (overlaps(aBox, { left: b.headLeft, top: b.headTop, width: b.headWidth, height: b.headHeight })) minPlateGap = Math.min(minPlateGap, -2);
      if (overlaps(bBox, { left: a.headLeft, top: a.headTop, width: a.headWidth, height: a.headHeight })) minPlateGap = Math.min(minPlateGap, -2);
    }
  }
  for (const head of layout) {
    const headBox = { left: head.headLeft, top: head.headTop, width: head.headWidth, height: head.headHeight };
    let occluded = 0;
    for (const person of layout) {
      if (person.row >= head.row) continue;
      const body = { left: person.x - person.width * 0.42, top: person.y + person.height * 0.32, width: person.width * 0.84, height: person.height * 0.68 };
      const left = Math.max(headBox.left, body.left);
      const top = Math.max(headBox.top, body.top);
      const right = Math.min(headBox.left + headBox.width, body.left + body.width);
      const bottom = Math.min(headBox.top + headBox.height, body.top + body.height);
      if (right > left && bottom > top) occluded += (right - left) * (bottom - top);
    }
    maxHeadOcclusionPercent = Math.max(maxHeadOcclusionPercent, Math.min(100, occluded / (headBox.width * headBox.height) * 100));
  }
  return {
    minPlateGapPx: Number.isFinite(minPlateGap) ? minPlateGap : 0,
    maxHeadOcclusionPercent,
    maxMarginViolationPx: maxMarginViolation,
    maxAlignmentErrorPx: maxAlignmentError,
    maxCharactersByRow: [...new Set(layout.map((item) => item.row))].map((row) => ({
      row: row + 1,
      maxCharacters: Math.max(0, ...layout.filter((item) => item.row === row).map((item) => item.nameplateMaxChars)),
    })),
  };
}

export function cinemaCrowdRowCounts(variant: CinemaCrowdVariant) {
  return [...CINEMA_CROWD_VARIANTS[variant].rows];
}
