import type { CinemaSnapshot } from '@quiz/contracts';

export const CINEMA_AUDIENCE_ROW_DEFINITIONS = [
  { count: 5, height: 560, foot: 1960 },
  { count: 12, height: 360, foot: 1700 },
  { count: 16, height: 270, foot: 1500 },
  { count: 18, height: 205, foot: 1340 },
  { count: 19, height: 160, foot: 1210 },
] as const;

export const CINEMA_FRONT_ROW_COUNT = CINEMA_AUDIENCE_ROW_DEFINITIONS[0].count;
export const CINEMA_NAMEPLATE_COUNT = 12;

export type CinemaAudienceSlot = CinemaSnapshot['audience']['slots'][number] & {
  playerId?: string;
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
  depth: number;
  spriteId: string;
  frontRow: boolean;
  nameplate: boolean;
  nameplateText: string | null;
  nameplateHearts: number;
  nameplateLeft: number | null;
  nameplateTop: number | null;
  nameplateWidth: number | null;
  jitterX: number;
  jitterY: number;
};

const ROW_WEIGHTS = CINEMA_AUDIENCE_ROW_DEFINITIONS.slice(1).map((row) => row.count);
const ROW_WEIGHT_TOTAL = ROW_WEIGHTS.reduce((sum, value) => sum + value, 0);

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

/** Distribute a 40–100 viewer lobby across five perspective rows while keeping five in front. */
export function cinemaAudienceRowCounts(total: number): number[] {
  const count = Math.max(0, Math.min(100, Math.floor(total)));
  if (count <= CINEMA_FRONT_ROW_COUNT) return [count, 0, 0, 0, 0];
  const rows = [CINEMA_FRONT_ROW_COUNT, 0, 0, 0, 0];
  const remainder = count - CINEMA_FRONT_ROW_COUNT;
  const quotas = ROW_WEIGHTS.map((weight) => remainder * weight / ROW_WEIGHT_TOTAL);
  const floors = quotas.map(Math.floor);
  for (let index = 0; index < floors.length; index += 1) rows[index + 1] = floors[index]!;
  let left = remainder - floors.reduce((sum, value) => sum + value, 0);
  const priority = quotas.map((quota, index) => ({ index, fraction: quota - floors[index]! }))
    .sort((a, b) => b.fraction - a.fraction || a.index - b.index);
  for (let index = 0; left > 0; index += 1, left -= 1) rows[priority[index]!.index + 1]! += 1;
  return rows;
}

function pickSprite(slot: CinemaAudienceSlot, ids: readonly string[]) {
  if (!ids.length) return slot.spriteId;
  // Quiz already assigned a character to this person; reuse that character in the back-facing bank.
  if (ids.includes(slot.spriteId)) return slot.spriteId;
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
  return result ? `${result}…` : `${Array.from(words[0]!).slice(0, 15).join('')}…`;
}

function plateWidth(text: string) {
  return Math.min(236, Math.max(116, 58 + Array.from(text).length * 10));
}

function overlaps(a: { x: number; y: number; width: number; height: number }, b: { x: number; y: number; width: number; height: number }) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

function chooseNameplates(positions: CinemaAudiencePosition[]) {
  const accepted: Array<{ x: number; y: number; width: number; height: number }> = [];
  for (const item of positions.filter((candidate) => candidate.index < CINEMA_NAMEPLATE_COUNT && candidate.slot.name?.trim())) {
    const text = truncateCinemaName(item.slot.name ?? '');
    const width = plateWidth(text);
    const xBase = Math.max(4, Math.min(1076 - width, item.x - width / 2));
    const topBase = Math.max(940, item.y - 42);
    const xCandidates = [0, -32, 32, -64, 64, -96, 96].map((offset) => Math.max(4, Math.min(1076 - width, xBase + offset)));
    let candidate: { x: number; y: number; width: number; height: number } | undefined;
    for (let lift = 0; lift <= 7 && !candidate; lift += 1) {
      const y = topBase - lift * 36;
      if (y < 940) continue;
      for (const x of xCandidates) {
        const box = { x, y, width, height: 34 };
        if (!accepted.some((other) => overlaps(box, other))) { candidate = box; break; }
      }
    }
    if (!candidate) continue;
    accepted.push(candidate);
    item.nameplate = true;
    item.nameplateText = text;
    item.nameplateHearts = Math.max(0, Math.floor(item.slot.likeCount ?? 0));
    item.nameplateLeft = candidate.x;
    item.nameplateTop = candidate.y;
    item.nameplateWidth = candidate.width;
  }
}

function interleaveAdjacentSprites(slots: readonly CinemaAudienceSlot[], spriteIds: readonly string[]) {
  const remaining = new Map<string, CinemaAudienceSlot[]>();
  for (const slot of slots) {
    const sprite = pickSprite(slot, spriteIds);
    const bucket = remaining.get(sprite) ?? [];
    bucket.push(slot);
    remaining.set(sprite, bucket);
  }
  const result: CinemaAudienceSlot[] = [];
  let previous = '';
  while (result.length < slots.length) {
    const candidates = [...remaining.entries()].filter(([sprite, bucket]) => bucket.length > 0 && sprite !== previous);
    const selected = candidates.sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))[0]
      ?? [...remaining.entries()].find(([, bucket]) => bucket.length > 0);
    if (!selected) break;
    const [sprite, bucket] = selected;
    result.push(bucket.shift()!);
    previous = sprite;
  }
  return result;
}

/** Five evenly spaced audience rows; rank bands stay in their row and player geometry is deterministic. */
export function cinemaAudienceLayout(slots: readonly CinemaAudienceSlot[], spriteIds: readonly string[] = []): CinemaAudiencePosition[] {
  const visible = slots.slice(0, 100);
  const counts = cinemaAudienceRowCounts(visible.length);
  const positions: CinemaAudiencePosition[] = [];
  let cursor = 0;
  for (let row = 0; row < counts.length; row += 1) {
    const rowCount = counts[row]!;
    if (!rowCount) continue;
    const rowDefinition = CINEMA_AUDIENCE_ROW_DEFINITIONS[row]!;
    const rowSlots = interleaveAdjacentSprites(visible.slice(cursor, cursor + rowCount), spriteIds);
    const step = 1080 / rowCount;
    const phase = row % 2 === 1 ? step / 2 : 0;
    for (let column = 0; column < rowSlots.length; column += 1) {
      const slot = rowSlots[column]!;
      const id = playerId(slot);
      const jitterX = jitter(`${id}:cinema-x`, 3);
      const jitterY = jitter(`${id}:cinema-y`, 4);
      const height = rowDefinition.height;
      const width = height * (row === 0 ? 0.52 : 0.39);
      const safeHalfWidth = width / 2 + 1;
      const x = Math.max(safeHalfWidth, Math.min(1080 - safeHalfWidth, (column + 0.5) * step + phase + jitterX));
      const y = rowDefinition.foot - height + jitterY;
      positions.push({
        slot, index: cursor + column, row, column, rowCount, x, y, width, height,
        depth: 0.56 + row * 0.11, spriteId: pickSprite(slot, spriteIds), frontRow: row === 0,
        nameplate: false, nameplateText: null, nameplateHearts: Math.max(0, Math.floor(slot.likeCount ?? 0)),
        nameplateLeft: null, nameplateTop: null, nameplateWidth: null, jitterX, jitterY,
      });
    }
    cursor += rowCount;
  }
  chooseNameplates(positions);
  return positions.sort((a, b) => a.row - b.row || a.column - b.column);
}
