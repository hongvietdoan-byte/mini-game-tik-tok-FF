import { describe, expect, it } from 'vitest';
import {
  CINEMA_DECORATIVE_CROWD_COUNT,
  CINEMA_FRONT_ROW_COUNT,
  CINEMA_MIDDLE_AREA,
  cinemaAudienceLayout,
  cinemaDecorativeCrowdLayout,
  cinemaFrontRowLayout,
  truncateCinemaName,
} from './cinemaAudience';

const spriteIds = Array.from({ length: 62 }, (_, index) => `back-${String(index + 1).padStart(2, '0')}`);
const slots = (count: number) => Array.from({ length: count }, (_, index) => ({
  slotId: `slot-${index}`,
  playerId: `player-${index}`,
  spriteId: `fallback-${index % 12}`,
  name: `Khán giả ${index + 1}`,
}));

describe('cinema audience crowd composition', () => {
  it.each([70, 100])('giữ vị trí ổn định giữa các trạng thái cho %i người xem', (count) => {
    const source = slots(count);
    const waiting = cinemaAudienceLayout(source, spriteIds);
    const playing = cinemaAudienceLayout(source, spriteIds);
    const result = cinemaAudienceLayout(source, spriteIds);
    const signature = (layout: typeof waiting) => layout.map(({ slot, row, column, x, y, width, height, spriteId }) => [slot.playerId, row, column, x, y, width, height, spriteId]);
    expect(signature(playing)).toEqual(signature(waiting));
    expect(signature(result)).toEqual(signature(waiting));
    expect(waiting).toHaveLength(count);
    expect([...new Set(waiting.map((item) => item.row))].sort()).toEqual([0, 1, 2, 3]);

    for (const item of waiting) {
      expect(item.x - item.width / 2).toBeGreaterThanOrEqual(8);
      expect(item.x + item.width / 2).toBeLessThanOrEqual(1072);
      expect(item.y).toBeGreaterThanOrEqual(CINEMA_MIDDLE_AREA.top);
      expect(item.y).toBeLessThanOrEqual(CINEMA_MIDDLE_AREA.bottom);
      expect(item.height).toBeGreaterThanOrEqual(CINEMA_MIDDLE_AREA.minHeight);
      expect(item.height).toBeLessThanOrEqual(CINEMA_MIDDLE_AREA.maxHeight);
      expect(item.depth).toBeCloseTo(0.56 + (item.y - CINEMA_MIDDLE_AREA.top) / 300 * 0.44);
      expect(item.width).toBeCloseTo(item.height * 0.48);
      expect(item.spriteId).toMatch(/^back-/u);
    }

    // Seeded positions break rows/columns; nearby people still overlap to form a standing crowd.
    for (let row = 0; row < 4; row += 1) {
      const layer = waiting.filter((item) => item.row === row);
      expect(new Set(layer.map((item) => item.y)).size).toBeGreaterThan(layer.length * 0.9);
      expect(new Set(layer.map((item) => item.jitterX.toFixed(2))).size).toBeGreaterThan(layer.length * 0.9);
    }
    const overlaps: number[] = [];
    for (let left = 0; left < waiting.length; left += 1) {
      for (let right = left + 1; right < waiting.length; right += 1) {
        const a = waiting[left]!;
        const b = waiting[right]!;
        const overlapX = Math.min(a.x + a.width / 2, b.x + b.width / 2) - Math.max(a.x - a.width / 2, b.x - b.width / 2);
        const overlapY = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
        if (overlapX > 0 && overlapY > 0) overlaps.push(overlapY / Math.min(a.height, b.height));
      }
    }
    expect(overlaps.length).toBeGreaterThan(count);
    const meanOverlap = overlaps.reduce((sum, overlap) => sum + overlap, 0) / overlaps.length;
    expect(meanOverlap).toBeGreaterThan(0.2);
    expect(meanOverlap).toBeLessThan(0.85);
  });

  it('hashes the full back-facing theme sprite bank by stable playerId', () => {
    const layout = cinemaAudienceLayout(slots(100), spriteIds);
    expect(layout.every((item) => spriteIds.includes(item.spriteId))).toBe(true);
    expect(cinemaAudienceLayout(slots(100), spriteIds).map((item) => item.spriteId)).toEqual(layout.map((item) => item.spriteId));
    expect(cinemaAudienceLayout(slots(100).map((slot) => ({ ...slot, playerId: `other-${slot.playerId}` })), spriteIds)
      .map((item) => item.spriteId)).not.toEqual(layout.map((item) => item.spriteId));
  });

  it('tạo biển đầu người xa dày, ổn định và giữ trong lớp đường chân trời', () => {
    const first = cinemaDecorativeCrowdLayout();
    const second = cinemaDecorativeCrowdLayout();
    expect(first).toHaveLength(CINEMA_DECORATIVE_CROWD_COUNT);
    expect(first).toEqual(second);
    expect(Math.min(...first.map((head) => head.y))).toBeGreaterThanOrEqual(1050);
    expect(Math.max(...first.map((head) => head.y + head.height))).toBeLessThanOrEqual(1275);
    expect(Math.max(...first.map((head) => head.width))).toBeLessThan(70);
    expect(first.some((head, index) => first.slice(index + 1).some((other) => Math.abs(head.x - other.x) < (head.width + other.width) / 2))).toBe(true);
  });

  it('tạo 4–6 bóng lưng hàng trước lớn và cho phép cắt ở cạnh/đáy', () => {
    const figures = cinemaFrontRowLayout();
    expect(figures).toHaveLength(CINEMA_FRONT_ROW_COUNT);
    expect(cinemaFrontRowLayout(4)).toHaveLength(4);
    expect(cinemaFrontRowLayout(6)).toHaveLength(6);
    for (const item of figures) {
      expect(item.height).toBeGreaterThanOrEqual(500);
      expect(item.height).toBeLessThanOrEqual(620);
      expect(item.y).toBeGreaterThanOrEqual(1298);
    }
    expect(figures.some((item) => item.y + item.height >= 1920)).toBe(true);
    expect(figures.some((item) => item.x - item.width / 2 < 0 || item.x + item.width / 2 > 1080)).toBe(true);
    expect(cinemaFrontRowLayout()).toEqual(figures);
  });

  it('chỉ đặt tối đa 12 nameplate giữa đám đông, đủ tên ngắn, không chạm mép hoặc chồng nhau', () => {
    const layout = cinemaAudienceLayout(slots(100).map((slot, index) => ({ ...slot, name: index % 2 ? `Mai ${index}` : 'Lê Ánh' })), spriteIds);
    const plates = layout.filter((item) => item.nameplate);
    expect(plates.length).toBeLessThanOrEqual(12);
    expect(plates.length).toBeGreaterThanOrEqual(8);
    for (const item of plates) {
      expect(item.row).toBeLessThanOrEqual(1);
      expect(item.nameplateText).toBe(item.slot.name);
      expect(item.nameplateText).not.toContain('…');
      expect(item.nameplateLeft).toBeGreaterThanOrEqual(0);
      expect(item.nameplateLeft! + item.nameplateWidth!).toBeLessThanOrEqual(1080);
      expect(item.nameplateTop).toBeGreaterThanOrEqual(1030);
      expect(item.nameplateTop! + 34).toBeLessThanOrEqual(1260);
    }
    for (let left = 0; left < plates.length; left += 1) {
      for (let right = left + 1; right < plates.length; right += 1) {
        const a = plates[left]!;
        const b = plates[right]!;
        const separated = a.nameplateLeft! + a.nameplateWidth! <= b.nameplateLeft!
          || b.nameplateLeft! + b.nameplateWidth! <= a.nameplateLeft!
          || a.nameplateTop! + 34 <= b.nameplateTop!
          || b.nameplateTop! + 34 <= a.nameplateTop!;
        expect(separated).toBe(true);
      }
    }
  });

  it('chỉ rút gọn tên dài ở ranh giới từ, vẫn chặn một handle dài không có khoảng trắng', () => {
    expect(truncateCinemaName('Mai Anh')).toBe('Mai Anh');
    expect(truncateCinemaName('Nguyễn Thị Minh Anh')).toBe('Nguyễn Thị Minh…');
    expect(truncateCinemaName('A'.repeat(30))).toBe(`${'A'.repeat(15)}…`);
    expect(truncateCinemaName('Lê Ánh')).toBe('Lê Ánh');
  });
});
