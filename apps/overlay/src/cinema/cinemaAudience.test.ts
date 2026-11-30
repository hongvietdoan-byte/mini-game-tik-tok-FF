import { describe, expect, it } from 'vitest';
import {
  CINEMA_AUDIENCE_ROW_DEFINITIONS,
  CINEMA_NAMEPLATE_COUNT,
  cinemaAudienceLayout,
  cinemaAudienceRowCounts,
  truncateCinemaName,
} from './cinemaAudience';

const spriteIds = Array.from({ length: 63 }, (_, index) => `chibi-${String(index + 1).padStart(3, '0')}`);
const slots = (count: number) => Array.from({ length: count }, (_, index) => ({
  slotId: `slot-${index}`,
  playerId: `player-${index}`,
  spriteId: spriteIds[index % spriteIds.length]!,
  name: `Khán giả ${index + 1}`,
  likeCount: index * 17,
}));

describe('cinema five-row audience composition', () => {
  it.each([
    [40, [5, 6, 9, 10, 10]],
    [70, [5, 12, 16, 18, 19]],
    [100, [5, 18, 23, 26, 28]],
  ])('chia %i người đều thành 5 hàng', (count, expectedRows) => {
    expect(cinemaAudienceRowCounts(count)).toEqual(expectedRows);
  });

  it.each([40, 70, 100])('giữ hình học ổn định giữa các trạng thái ở %i slot', (count) => {
    const input = slots(count);
    const first = cinemaAudienceLayout(input, spriteIds);
    const repeated = cinemaAudienceLayout(input, spriteIds);
    expect(first).toEqual(repeated);
    expect(first).toHaveLength(count);

    const expectedCounts = cinemaAudienceRowCounts(count);
    for (let row = 0; row < 5; row += 1) {
      const items = first.filter((item) => item.row === row);
      expect(items).toHaveLength(expectedCounts[row]!);
      if (!items.length) continue;
      expect(items.every((item) => item.height === CINEMA_AUDIENCE_ROW_DEFINITIONS[row]!.height)).toBe(true);
      const step = 1080 / items.length;
      for (const item of items) {
        const expectedFoot = CINEMA_AUDIENCE_ROW_DEFINITIONS[row]!.foot;
        expect(Math.abs(item.y + item.height - expectedFoot)).toBeLessThanOrEqual(4);
        expect(Math.abs(item.jitterX)).toBeLessThanOrEqual(3);
        expect(Math.abs(item.jitterY)).toBeLessThanOrEqual(4);
        const phase = row % 2 === 1 ? step / 2 : 0;
        const safeHalfWidth = item.width / 2 + 1;
        const expectedX = Math.max(safeHalfWidth, Math.min(1080 - safeHalfWidth, (item.column + 0.5) * step + phase + item.jitterX));
        expect(item.x).toBeCloseTo(expectedX, 8);
        expect(item.x - safeHalfWidth).toBeGreaterThanOrEqual(0);
        expect(item.x + safeHalfWidth).toBeLessThanOrEqual(1080);
        expect(item.depth).toBeGreaterThan(0);
      }
      for (let index = 1; index < items.length; index += 1)
        expect(items[index]!.spriteId).not.toBe(items[index - 1]!.spriteId);
    }

    const front = first.filter((item) => item.frontRow);
    expect(front).toHaveLength(5);
    expect(Math.max(...front.map((item) => item.y + item.height))).toBeLessThanOrEqual(1964);
    expect(Math.min(...first.map((item) => item.y + item.height))).toBeGreaterThanOrEqual(1206);
    expect(first.filter((item) => item.nameplate)).toHaveLength(CINEMA_NAMEPLATE_COUNT);
  });

  it('giữ top 12 nameplate không chồng, có số tim và không chạm màn chiếu', () => {
    const layout = cinemaAudienceLayout(slots(70), spriteIds);
    const plates = layout.filter((item) => item.nameplate);
    expect(plates).toHaveLength(12);
    for (const item of plates) {
      expect(item.nameplateText).toBe(item.slot.name);
      expect(item.nameplateHearts).toBe(item.slot.likeCount);
      expect(item.nameplateLeft).toBeGreaterThanOrEqual(0);
      expect(item.nameplateLeft! + item.nameplateWidth!).toBeLessThanOrEqual(1080);
      expect(item.nameplateTop).toBeGreaterThanOrEqual(940);
      expect(item.nameplateTop! + 34).toBeLessThanOrEqual(1400);
    }
    for (let left = 0; left < plates.length; left += 1) {
      for (let right = left + 1; right < plates.length; right += 1) {
        const a = plates[left]!;
        const b = plates[right]!;
        const overlapX = a.nameplateLeft! < b.nameplateLeft! + b.nameplateWidth! && b.nameplateLeft! < a.nameplateLeft! + a.nameplateWidth!;
        const overlapY = a.nameplateTop! < b.nameplateTop! + 34 && b.nameplateTop! < a.nameplateTop! + 34;
        expect(overlapX && overlapY).toBe(false);
      }
    }
  });

  it('chỉ rút gọn tên dài tại ranh giới từ và chặn handle không có khoảng trắng', () => {
    expect(truncateCinemaName('Mai Anh')).toBe('Mai Anh');
    expect(truncateCinemaName('Nguyễn Thị Minh Anh')).toBe('Nguyễn Thị Minh…');
    expect(truncateCinemaName('A'.repeat(30))).toBe(`${'A'.repeat(15)}…`);
    expect(truncateCinemaName('Lê Ánh')).toBe('Lê Ánh');
  });
});
