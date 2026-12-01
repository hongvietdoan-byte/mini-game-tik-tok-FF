import { describe, expect, it } from 'vitest';
import { CINEMA_LAYOUT, CINEMA_SLOT_PRIORITY } from '@quiz/cinema-core';
import { CINEMA_NAMEPLATE_FONT_SIZES, CINEMA_NAMEPLATE_HEIGHTS, cinemaAudienceLayout, measuredCinemaNameplateText, truncateCinemaName } from './cinemaAudience';

function slots(count: number, name = 'Nguyễn Thị Minh Anh vô địch giải đấu Free Fire') {
  return Array.from({ length: count }, (_, index) => ({
    slotId: `cinema-seat-${index + 1}`,
    playerId: `opaque-player-${index + 1}`,
    spriteId: `chibi-${String((index % 12) + 1).padStart(3, '0')}`,
    name,
    likeCount: (count - index) * 17,
    rank: index + 1,
  }));
}

describe('Cinema Seated 50 audience geometry', () => {
  it('uses the exact 50-seat map and maps each server seat ID to its saved geometry', () => {
    const layout = cinemaAudienceLayout(slots(50));
    expect(layout).toHaveLength(50);
    expect(layout.map((item) => item.seat.seatId)).toEqual(CINEMA_LAYOUT.seats.map((seat) => seat.seatId));
    expect(layout.map((item) => item.seatIndex)).toEqual(Array.from({ length: 50 }, (_, index) => index));
    expect(layout.every((item) => item.occupant && item.safeName)).toBe(true);
    expect(CINEMA_SLOT_PRIORITY.A).toHaveLength(50);
  });

  it('renders all seat positions for empty and partial crowds but only occupied seats get heads and labels', () => {
    const empty = cinemaAudienceLayout([]);
    const partial = cinemaAudienceLayout(slots(20));
    expect(empty).toHaveLength(50);
    expect(empty.every((item) => !item.occupant && !item.safeName && item.headLeft === null)).toBe(true);
    expect(partial).toHaveLength(50);
    expect(partial.filter((item) => item.occupant)).toHaveLength(20);
    expect(partial.filter((item) => item.headLeft !== null)).toHaveLength(20);
    expect(partial.filter((item) => item.safeName !== null)).toHaveLength(20);
  });

  it('deduplicates players and keeps each occupied seat bound to a stable player ID', () => {
    const duplicate = { ...slots(1)[0]!, slotId: 'cinema-seat-2', rank: 2 };
    const layout = cinemaAudienceLayout([slots(1)[0]!, duplicate, ...slots(4).slice(1)]);
    const occupants = layout.filter((item) => item.occupant);
    expect(occupants).toHaveLength(4);
    expect(new Set(occupants.map((item) => item.playerId)).size).toBe(4);
    expect(occupants.filter((item) => item.playerId === 'opaque-player-1')).toHaveLength(1);
  });

  it('uses the tier-specific label size from the approved map', () => {
    const layout = cinemaAudienceLayout(slots(50));
    for (let row = 1; row <= 6; row += 1) {
      const rowItems = layout.filter((item) => item.seat.row === row);
      expect(rowItems.every((item) => item.nameplateFontSize === CINEMA_NAMEPLATE_FONT_SIZES[row - 1])).toBe(true);
      expect(rowItems.every((item) => item.nameplateHeight === CINEMA_NAMEPLATE_HEIGHTS[row - 1])).toBe(true);
      expect(rowItems.every((item) => Math.abs(item.chairLeft + item.chairWidth / 2 - item.seat.x) < 1e-8)).toBe(true);
      expect(rowItems.every((item) => item.chairTop + item.chairHeight === item.seat.footY)).toBe(true);
      expect(rowItems.every((item) => item.chairWidth === 150 * item.seat.scale)).toBe(true);
      expect(rowItems.every((item) => item.chairHeight === 120 * item.seat.scale)).toBe(true);
      expect(rowItems.every((item) => item.headWidth === 110 * item.seat.scale)).toBe(true);
      expect(rowItems.every((item) => item.headHeight === 110 * item.seat.scale)).toBe(true);
      expect(rowItems.every((item) => item.headTop !== null && item.headHeight !== null
        && item.headTop === item.chairTop - 0.62 * item.headHeight)).toBe(true);
    }
  });

  it('measures the real rendered name width and adds an ellipsis without reducing font size', () => {
    const measure = (value: string) => Array.from(value).length * 8;
    expect(truncateCinemaName('Nguyễn Ánh', 200, measure)).toBe('Nguyễn Ánh');
    expect(truncateCinemaName('Nguyễn Thị Minh Anh vô địch', 64, measure)).toBe('Nguyễn…');
    expect(truncateCinemaName('Tên', 8, measure)).toBe('…');
    expect(measuredCinemaNameplateText('Nguyễn Thị Minh Anh vô địch', 54, 12)).toContain('…');
  });

  it('replaces a name filtered to empty with the public player fallback', () => {
    const layout = cinemaAudienceLayout([{ ...slots(1)[0]!, name: '\u0000\u0001 ' }]);
    expect(layout.find((item) => item.occupant)?.safeName).toBe('Người chơi 1');
  });
});
