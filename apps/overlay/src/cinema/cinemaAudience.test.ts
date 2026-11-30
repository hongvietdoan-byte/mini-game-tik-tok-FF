import { describe, expect, it } from 'vitest';
import { CINEMA_COMMENT_REGION, CINEMA_CROWD_VARIANTS, CINEMA_SLOT_PRIORITY } from '@quiz/cinema-core';
import { cinemaAudienceLayout, cinemaAudienceMeasurements, formatCinemaLikeBadge, truncateCinemaName } from './cinemaAudience';

const spriteIds = Array.from({ length: 63 }, (_, index) => `chibi-${String(index + 1).padStart(3, '0')}`);
const names = [
  'Nguyễn Thị Minh Anh', 'Lê Ánh', 'ThanhNguyenVeryLongName20', 'Hà My', 'Phạm Gia Bảo',
  'Mai Phương', 'Trần Quỳnh Như', 'Võ Khánh Linh', 'Hoàng Đức Anh', 'Đặng Hải Yến',
];
const slots = (count: number) => Array.from({ length: count }, (_, index) => ({
  slotId: `slot-${index}`,
  playerId: `opaque-${index}`,
  spriteId: spriteIds[index % spriteIds.length]!,
  name: names[index % names.length]!,
  likeCount: (count - index) * 17,
  rank: index + 1,
}));

const variants = [
  ['A', 30, [5, 7, 8, 10]],
  ['B', 40, [6, 7, 8, 9, 10]],
  ['C', 46, [8, 8, 9, 10, 11]],
] as const;

describe('Cinema A/B/C audience nameplate geometry', () => {
  it.each(variants)('keeps %s exact rows, equal steps, margins and readable plates', (variant, total, rowCounts) => {
    const input = slots(total);
    const layout = cinemaAudienceLayout(input, spriteIds, variant);
    expect(cinemaAudienceLayout(input, spriteIds, variant)).toEqual(layout);
    expect(layout).toHaveLength(total);
    expect(layout.filter((item) => item.nameplate)).toHaveLength(total);
    const measurements = cinemaAudienceMeasurements(layout);
    expect(measurements.minPlateGapPx).toBeGreaterThanOrEqual(16);
    expect(measurements.maxHeadOcclusionPercent).toBeLessThanOrEqual(15);
    expect(measurements.maxMarginViolationPx).toBeLessThanOrEqual(0.01);
    expect(measurements.maxAlignmentErrorPx).toBeLessThanOrEqual(4);

    for (let row = 0; row < rowCounts.length; row += 1) {
      const people = layout.filter((item) => item.row === row).sort((a, b) => a.column - b.column);
      expect(people).toHaveLength(rowCounts[row]!);
      expect(people.every((item) => item.nameplateFontSize >= 14)).toBe(true);
      expect(people.every((item) => item.depth === [1, 0.85, 0.72, 0.62, 0.55][row])).toBe(true);
      expect(people.every((item) => item.jitterX === 0 && item.jitterY === 0)).toBe(true);
      expect(people.every((item) => item.nameplateText!.length <= item.nameplateMaxChars)).toBe(true);
      expect(Math.min(...people.map((item) => item.nameplateMaxChars))).toBeGreaterThanOrEqual(6);
      expect(people.every((item) => item.nameplateGap >= 6 && item.nameplateGap <= 10)).toBe(true);
      const rowHeight = CINEMA_CROWD_VARIANTS[variant].heights[row]!;
      const rowWidth = rowHeight * (row === 0 ? 0.52 : 0.39);
      const leftCenter = 24 + rowWidth / 2;
      const expectedStep = (1080 - 48 - rowWidth) / (row % 2 ? people.length : people.length - 1);
      expect(people[0]!.x).toBeCloseTo(leftCenter + (row % 2 ? expectedStep : 0), 5);
      const steps = people.slice(1).map((item, index) => item.x - people[index]!.x);
      if (steps.length) {
        const mean = steps.reduce((sum, value) => sum + value, 0) / steps.length;
        const deviation = Math.sqrt(steps.reduce((sum, value) => sum + (value - mean) ** 2, 0) / steps.length);
        expect(deviation).toBeLessThan(1);
        expect(people.every((item) => item.nameplateWidth! <= expectedStep - 24 + 0.01)).toBe(true);
      }
      for (let index = 1; index < people.length; index += 1) {
        const left = people[index - 1]!;
        const right = people[index]!;
        expect(left.nameplateWidth!).toBeLessThanOrEqual(right.x - left.x - 24 + 0.01);
        const gap = right.nameplateLeft! - (left.nameplateLeft! + left.nameplateWidth!);
        expect(gap).toBeGreaterThanOrEqual(16);
        expect(right.x - left.x).toBeGreaterThan(0);
      }
    }

    for (const plate of layout) {
      for (const other of layout) {
        if (plate.slot.slotId === other.slot.slotId) continue;
        const intersects = plate.nameplateLeft! < other.headLeft + other.headWidth
          && plate.nameplateLeft! + plate.nameplateWidth! > other.headLeft
          && plate.nameplateTop! < other.headTop + other.headHeight
          && plate.nameplateTop! + plate.nameplateHeight! > other.headTop;
        expect(intersects).toBe(false);
      }
    }
  });

  it('uses the approved A seat table as data, and keeps every variant top three clear of comments', () => {
    const aExpected = [3, 4, 8, 7, 9, 6, 10, 2, 1, 0, 15, 16, 14, 17, 5, 11, 13, 18, 24, 25, 23, 26, 12, 19, 22, 27, 21, 28, 20, 29];
    expect(CINEMA_SLOT_PRIORITY.A).toEqual(aExpected);
    for (const variant of ['A', 'B', 'C'] as const) {
      const layout = cinemaAudienceLayout(slots(CINEMA_CROWD_VARIANTS[variant].people), spriteIds, variant);
      for (const item of layout.filter((seat) => seat.rank <= 3)) {
        const left = item.nameplateLeft!;
        const right = left + item.nameplateWidth!;
        const top = item.nameplateTop!;
        const bottom = top + item.nameplateHeight! + 6;
        const overlapsComments = left < CINEMA_COMMENT_REGION.right && right > CINEMA_COMMENT_REGION.left
          && top < CINEMA_COMMENT_REGION.bottom && bottom > CINEMA_COMMENT_REGION.top;
        expect(overlapsComments, `${variant} top${item.rank} keeps clear of comment region`).toBe(false);
      }
    }
  });

  it('normalizes Vietnamese and truncates long names by code point with an ellipsis', () => {
    expect(truncateCinemaName('Lê Ánh', 8)).toBe('Lê Ánh');
    expect(truncateCinemaName('ThanhNguyenVeryLongName20', 8)).toBe('ThanhNg…');
  });

  it.each(variants)('keeps top-three name capacity independent from the like badge in %s', (variant, total) => {
    const long = 'ThanhNguyenVeryLongName20';
    const layout = cinemaAudienceLayout(slots(total).map((slot) => ({ ...slot, name: long })), spriteIds, variant);
    const topThree = layout.filter((item) => item.rank <= 3);
    expect(topThree).toHaveLength(3);
    for (const item of topThree) expect(Array.from(item.nameplateText ?? '')).toHaveLength(item.nameplateMaxChars);
    expect(formatCinemaLikeBadge(18_830)).toBe('♥ 18,8K');
    expect(formatCinemaLikeBadge(20_000)).toBe('♥ 20K');
  });

  it('uses an existing Quiz sprite assignment when the Cinema theme contains that character', () => {
    const expected = spriteIds[17]!;
    const layout = cinemaAudienceLayout([{ ...slots(1)[0]!, spriteId: expected }], spriteIds, 'A');
    expect(layout.find((item) => item.rank === 1)!.spriteId).toBe(expected);
  });

  it('keeps the assigned back character while that sprite is available in the Cinema theme', () => {
    const assigned = 'chibi-002-a124';
    const layout = cinemaAudienceLayout([{ ...slots(1)[0]!, playerId: 'TIKTOK:privacy-safe-key', spriteId: assigned }], [assigned, 'chibi-004-alvaro'], 'A');
    expect(layout.find((item) => item.rank === 1)!.spriteId).toBe(assigned);
  });

  it('uses stable player hash when no Quiz assignment exists or its back asset is unavailable', () => {
    const available = spriteIds.slice(0, 8);
    const players = Array.from({ length: 8 }, (_, index) => ({
      ...slots(8)[index]!, spriteId: index === 0 ? '' : 'character-without-back-asset',
    }));
    const first = cinemaAudienceLayout(players, available, 'A');
    const second = cinemaAudienceLayout(players, available, 'A');
    expect(first.map((item) => item.spriteId)).toEqual(second.map((item) => item.spriteId));
    expect(first.filter((item) => item.slot.playerId).every((item) => available.includes(item.spriteId))).toBe(true);
    for (const row of new Set(first.map((item) => item.row))) {
      const people = first.filter((item) => item.row === row).sort((a, b) => a.column - b.column);
      for (let index = 1; index < people.length; index += 1)
        expect(people[index]!.spriteId).not.toBe(people[index - 1]!.spriteId);
    }
  });

  it('falls back to the stable player hash when an assigned character has no back asset', () => {
    const available = spriteIds.slice(0, 12);
    const playerId = 'player-with-missing-back-image';
    const assignedCharacter = cinemaAudienceLayout([{ ...slots(1)[0]!, playerId, spriteId: 'character-not-in-back-manifest' }], available, 'A').find((item) => item.rank === 1)!.spriteId;
    const hashedFallback = cinemaAudienceLayout([{ ...slots(1)[0]!, playerId, spriteId: '' }], available, 'A').find((item) => item.rank === 1)!.spriteId;
    expect(assignedCharacter).toBe(hashedFallback);
    expect(available).toContain(assignedCharacter);
  });
});
