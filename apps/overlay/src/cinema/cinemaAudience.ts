import type { CinemaSnapshot } from '@quiz/contracts';

export const CINEMA_AUDIENCE_ROW_DEPTHS = [0.4, 0.52, 0.64, 0.76, 0.88, 1] as const;
const COLUMN_ORDER = [0, 16, 8, 4, 12, 2, 6, 10, 14, 1, 3, 5, 7, 9, 11, 13, 15] as const;

export type CinemaAudienceSlot = CinemaSnapshot['audience']['slots'][number];
export type CinemaAudiencePosition = {
  slot: CinemaAudienceSlot;
  index: number;
  row: number;
  column: number;
  x: number;
  y: number;
  depth: number;
  nameplate: boolean;
};

/** Vị trí của mọi slot chỉ phụ thuộc id/thứ tự; nội dung màn chiếu không làm xê dịch khán giả. */
export function cinemaAudienceLayout(slots: readonly CinemaAudienceSlot[]): CinemaAudiencePosition[] {
  let nameplates = 0;
  return slots.slice(0, 100).map((slot, index) => {
    const row = index % CINEMA_AUDIENCE_ROW_DEPTHS.length;
    const column = Math.floor(index / CINEMA_AUDIENCE_ROW_DEPTHS.length);
    const depth = CINEMA_AUDIENCE_ROW_DEPTHS[row]!;
    const x = 24 + (COLUMN_ORDER[column]! / 16) * 1032;
    const y = 986 + row * 137;
    const nameplate = row === 5 && Boolean(slot.name) && nameplates < 12;
    if (nameplate) nameplates += 1;
    return { slot, index, row, column, x, y, depth, nameplate };
  });
}
