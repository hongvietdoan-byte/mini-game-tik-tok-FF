import { describe, expect, it } from 'vitest';
import { cinemaAudienceLayout, CINEMA_AUDIENCE_ROW_DEPTHS } from './cinemaAudience';

describe('cinemaAudienceLayout', () => {
  it('giữ nguyên tọa độ và tỉ lệ theo slot giữa các trạng thái Cinema', () => {
    const slots = Array.from({ length: 100 }, (_, index) => ({ slotId: `slot-${index}`, spriteId: `chibi-${index}`, name: index % 6 === 5 ? `Khán giả ${index}` : null }));
    const before = cinemaAudienceLayout(slots);
    const after = cinemaAudienceLayout(slots);
    expect(after.map(({ slot, x, y, depth }) => [slot.slotId, x, y, depth])).toEqual(before.map(({ slot, x, y, depth }) => [slot.slotId, x, y, depth]));
    expect(before).toHaveLength(100);
    expect(new Set(before.map((item) => item.row))).toEqual(new Set([0, 1, 2, 3, 4, 5]));
    expect([...new Set(before.map((item) => item.depth))]).toEqual([...CINEMA_AUDIENCE_ROW_DEPTHS]);
    expect(Math.max(...before.filter((item) => item.nameplate).map((item) => item.y))).toBeLessThan(1800);
  });

  it('giới hạn tối đa 12 nameplate và bố trí chúng không chồng ngang', () => {
    const slots = Array.from({ length: 100 }, (_, index) => ({ slotId: `slot-${index}`, spriteId: 'chibi', name: `Khán giả ${index}` }));
    const labels = cinemaAudienceLayout(slots).filter((item) => item.nameplate).sort((a, b) => a.x - b.x);
    expect(labels.length).toBe(12);
    for (let index = 1; index < labels.length; index += 1)
      expect(labels[index]!.x - labels[index - 1]!.x).toBeGreaterThanOrEqual(54);
  });
});
