import { describe, expect, it } from 'vitest';
import { CINEMA_LAYOUT, CINEMA_SLOT_PRIORITY } from '@quiz/cinema-core';
import { CINEMA_NAMEPLATE_FONT_SIZES, CINEMA_NAMEPLATE_HEIGHTS, chairOcclusionEdgeBandMaskAtPose, cinemaAudienceLayout, cinemaSpriteSource, cinemaStickExposedHeight, detachedAudienceComponentMask, detachedAudienceSoftFringeMask, filterDetachedAudienceComponentMask, measuredCinemaNameplateText, truncateCinemaName, visibleSpriteMaskAtPose } from './cinemaAudience';

function slots(count: number, name = 'Nguyễn Thị Minh Anh vô địch giải đấu Free Fire') {
  return Array.from({ length: count }, (_, index) => ({
    slotId: `cinema-seat-${index + 1}`,
    playerId: `opaque-player-${index + 1}`,
    spriteId: CINEMA_LAYOUT.seats[index]?.referenceSprite ?? `chibi-${String((index % 12) + 1).padStart(3, '0')}`,
    safeDisplayName: name,
    likeCount: (count - index) * 17,
    rank: index + 1,
    tier: 'audience' as const,
  }));
}

describe('Cinema Seated 50 audience geometry', () => {
  it('keeps the head-connected hair and upper accessories, while removing detached lower islands revealed by any dance pose', () => {
    const width = 12;
    const height = 10;
    const rgba = new Uint8ClampedArray(width * height * 4);
    const put = (x: number, y: number, alpha = 255) => { rgba[(y * width + x) * 4 + 3] = alpha; };
    // Face/head component around the expected center at (6, 2).
    for (let y = 1; y <= 3; y += 1) for (let x = 5; x <= 7; x += 1) put(x, y);
    // Diagonal hair stays connected even when it reaches the frame edge.
    put(4, 4); put(3, 5); put(2, 6); put(1, 7); put(0, 8);
    // A detached accessory above the head center must remain.
    put(1, 0);
    // A hand/fabric island below the head center is hidden in pose zero but
    // visible in the raised pose, so the union mask must still remove it.
    put(10, 8); put(11, 9);
    const atRest = new Uint8Array(width * height).fill(1);
    const raised = new Uint8Array(width * height).fill(1);
    atRest[8 * width + 10] = 0;
    atRest[9 * width + 11] = 0;

    const removed = detachedAudienceComponentMask(rgba, width, height, [atRest, raised], { x: 6, y: 2 });

    expect(removed[8 * width + 10]).toBe(1);
    expect(removed[9 * width + 11]).toBe(1);
    expect(removed[8 * width]).toBe(0);
    expect(removed[0]).toBe(0);
    expect(removed[2 * width + 6]).toBe(0);
  });

  it('excludes chair and arm pixels from the visible-character component mask', () => {
    const visible = visibleSpriteMaskAtPose(
      4, 4,
      new Uint8Array([1, 1, 0, 1]), 2, 2,
      0, 0, 1, 1, 0,
      { translateY: 0, scaleY: 1 },
    );

    expect(visible[1 * 4 + 1]).toBe(0);
    expect(visible[1 * 4 + 2]).toBe(0);
    expect(visible[2 * 4 + 1]).toBe(1);
    expect(visible[2 * 4 + 2]).toBe(0);
    expect(visible[3 * 4 + 3]).toBe(1);
  });

  it('limits detached hair exceptions to the chair edge and trims low-alpha halos without touching kept edges', () => {
    const detached = new Uint8Array([1, 1, 1, 0]);
    const edge = new Uint8Array([0, 1, 0, 1]);
    expect(Array.from(filterDetachedAudienceComponentMask(detached, edge, true))).toEqual([0, 1, 0, 0]);
    expect(Array.from(filterDetachedAudienceComponentMask(detached, edge, false))).toEqual([1, 1, 1, 0]);

    const width = 8;
    const height = 3;
    const rgba = new Uint8ClampedArray(width * height * 4);
    const putAlpha = (x: number, y: number, alpha: number) => { rgba[(y * width + x) * 4 + 3] = alpha; };
    putAlpha(1, 1, 255); // retained head/hair edge
    putAlpha(2, 1, 12);
    putAlpha(3, 1, 12);
    putAlpha(4, 1, 12);
    putAlpha(5, 1, 12);
    const removed = new Uint8Array(width * height);
    removed[1 * width + 6] = 1;
    const fringe = detachedAudienceSoftFringeMask(rgba, width, height, removed, 3);
    expect(fringe[1 * width + 5]).toBe(1);
    expect(fringe[1 * width + 4]).toBe(1);
    expect(fringe[1 * width + 3]).toBe(1);
    expect(fringe[1 * width + 2]).toBe(0);
  });

  it('maps the four-pixel chair edge band at the requested dance pose', () => {
    const edge = new Uint8Array(25);
    edge[2 * 5 + 2] = 1;
    const band = chairOcclusionEdgeBandMaskAtPose(
      5, 5, edge, 5, 5, 0, 0, 0, 0, 0,
      { translateY: 0, scaleY: 1 },
    );
    expect(band[2 * 5 + 2]).toBe(1);
    expect(band[0]).toBe(0);
  });

  it('cuts a high-layer stick at the actual sprite alpha boundary at the stick x coordinate', () => {
    const sprite = { left: 100, top: 200, alphaTopByX: [-1, 6, 9, 12, 8, -1] };
    expect(cinemaStickExposedHeight(sprite, 102, 204, 40)).toBe(5);
    expect(cinemaStickExposedHeight(sprite, 100, 204, 40)).toBe(2);
    expect(cinemaStickExposedHeight(sprite, 140, 204, 40)).toBe(0);
    expect(cinemaStickExposedHeight(sprite, 102, 204, -1)).toBe(0);
  });

  it('maps manifest ids to the matching back/front image filenames without local assets', () => {
    const manifestSample = [
      { id: 'chibi-002-a124-back', file: 'chibi-clean-back/chibi-002-a124.png' },
      { id: 'front-10', file: 'cinema-ffa/front-row/front-10.png' },
    ];
    for (const item of manifestSample) {
      expect(cinemaSpriteSource(item.id)).toBe(`/assets/${item.file}`);
    }
  });

  it('uses the exact 50-seat map and maps each server seat ID to its saved geometry', () => {
    const layout = cinemaAudienceLayout(slots(50));
    expect(layout).toHaveLength(50);
    expect(layout.map((item) => item.seat.seatId)).toEqual(CINEMA_LAYOUT.seats.map((seat) => seat.seatId));
    expect(layout.map((item) => item.seatIndex)).toEqual(Array.from({ length: 50 }, (_, index) => index));
    expect(layout.every((item) => item.occupant && item.safeName)).toBe(true);
    expect(CINEMA_SLOT_PRIORITY.A).toHaveLength(50);
    expect(layout.find((item) => item.seat.seatId === 'R6-01')?.spriteSrc).toBe('/assets/cinema-ffa/front-row/front-10.png');
    expect(layout.find((item) => item.seat.seatId === 'R5-01')?.spriteSrc).toBe('/assets/chibi-clean-back/chibi-056-suzy.png');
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
      expect(rowItems.every((item) => item.chairWidth === Math.round(Math.min(0.97 * item.seat.horizontalStep, 140 * item.seat.scale)))).toBe(true);
      expect(rowItems.every((item) => item.chairHeight === item.seat.footY - item.chairTop)).toBe(true);
      expect(rowItems.every((item) => item.headWidth === 0.68 * item.chairWidth)).toBe(true);
      expect(rowItems.every((item) => item.headTop === Math.round(item.chairTop - 0.60 * item.chairWidth))).toBe(true);
      expect(rowItems.every((item) => item.nameplateTop === item.seat.labelBox[1])).toBe(true);
      expect(rowItems.every((item) => item.nameplateWidth <= item.seat.horizontalStep - 8)).toBe(true);
      expect(rowItems.every((item) => Math.abs(item.nameplateLeft + item.nameplateWidth / 2 - item.seat.x) <= 0.5)).toBe(true);
      expect(rowItems.every((item) => item.nameplateBottom === item.seat.labelBox[3])).toBe(true);
    }
  });

  it('sizes a short R6 name to its measured content and compensates for the inner border', () => {
    const seat = CINEMA_LAYOUT.seats.find((candidate) => candidate.seatId === 'R6-01')!;
    const layout = cinemaAudienceLayout([{ ...slots(1)[0]!, slotId: seat.seatId, safeDisplayName: 'An' }]);
    const item = layout.find((candidate) => candidate.seat.seatId === seat.seatId)!;
    const padding = seat.labelHeight * 0.35;
    const measuredText = Array.from('An').length * seat.labelFontSize * 0.56;

    expect(item.nameplateWidth).toBe(Math.ceil(padding * 2 + measuredText) + 1);
    expect(item.nameplateWidth).not.toBe(seat.labelBox[2] - seat.labelBox[0]);
    expect(Math.abs(item.nameplateLeft + item.nameplateWidth / 2 - seat.x)).toBeLessThanOrEqual(0.5);
    expect(item.nameplatePadding).toBeCloseTo(padding - 2);
    expect(item.nameplateCrownWidth).toBe(0);
    expect(item.nameplateTier).toBe('audience');
    expect(item.nameplateTop).toBe(seat.labelBox[1]);
    expect(item.nameplateBottom).toBe(seat.labelBox[3]);
  });

  it('caps a 30-character R1 name at the horizontal step and subtracts its one-pixel border', () => {
    const seat = CINEMA_LAYOUT.seats.find((candidate) => candidate.seatId === 'R1-01')!;
    const layout = cinemaAudienceLayout([{ ...slots(1)[0]!, slotId: seat.seatId, safeDisplayName: 'A'.repeat(30) }]);
    const item = layout.find((candidate) => candidate.seat.seatId === seat.seatId)!;

    expect(item.nameplateWidth).toBeLessThanOrEqual(seat.horizontalStep - 8);
    expect(item.nameplateText).toMatch(/…$/u);
    expect(item.nameplatePadding).toBeCloseTo(seat.labelHeight * 0.35 - 1);
  });

  it('reclaims crown width for audience names and preserves each nameplate center', () => {
    const seat = CINEMA_LAYOUT.seats.find((candidate) => candidate.seatId === 'R4-01')!;
    const audience = cinemaAudienceLayout([{ ...slots(1)[0]!, slotId: seat.seatId, tier: 'audience' }]).find((item) => item.seat.seatId === seat.seatId)!;
    const vip = cinemaAudienceLayout([{ ...slots(1)[0]!, slotId: seat.seatId, tier: 'vip' }]).find((item) => item.seat.seatId === seat.seatId)!;
    const top = cinemaAudienceLayout([{ ...slots(1)[0]!, slotId: seat.seatId, tier: 'top' }]).find((item) => item.seat.seatId === seat.seatId)!;
    expect(audience.nameplateCrownWidth).toBe(0);
    expect(vip.nameplateCrownWidth).toBe(seat.labelFontSize + 3);
    expect(top.nameplateCrownWidth).toBe(seat.labelFontSize + 3);
    for (const item of [audience, vip, top]) expect(item.nameplateLeft + item.nameplateWidth / 2).toBeCloseTo(seat.x, 0);
  });

  it('measures the real rendered name width and adds an ellipsis without reducing font size', () => {
    const measure = (value: string) => Array.from(value).length * 8;
    expect(truncateCinemaName('Nguyễn Ánh', 200, measure)).toBe('Nguyễn Ánh');
    expect(truncateCinemaName('Nguyễn Thị Minh Anh vô địch', 64, measure)).toBe('Nguyễn…');
    expect(truncateCinemaName('Tên', 8, measure)).toBe('…');
    expect(measuredCinemaNameplateText('Nguyễn Thị Minh Anh vô địch', 54, 12)).toContain('…');
  });

  it('truncates a 30-character Vietnamese name, 120-character question, and 40-character KOL name by grapheme', () => {
    const measure = (value: string) => Array.from(value).length * 16;
    const name30 = Array.from('Nguyễn'.repeat(5)).slice(0, 30).join('');
    const question120 = Array.from('Bạn là fan của KOL nào? Nguyễn? '.repeat(8)).slice(0, 120).join('');
    const kol40 = Array.from('NguyễnVănMinhAnhKOL'.repeat(3)).slice(0, 40).join('');

    expect(Array.from(name30)).toHaveLength(30);
    expect(Array.from(question120)).toHaveLength(120);
    expect(Array.from(kol40)).toHaveLength(40);
    expect(truncateCinemaName(name30, 120, measure).endsWith('…')).toBe(true);
    expect(truncateCinemaName(question120, 700, measure).endsWith('…')).toBe(true);
    expect(truncateCinemaName(kol40, 290, measure).endsWith('…')).toBe(true);
  });

  it('replaces a name filtered to empty with the public player fallback', () => {
    const layout = cinemaAudienceLayout([{ ...slots(1)[0]!, safeDisplayName: '\u0000\u0001 ' }]);
    expect(layout.find((item) => item.occupant)?.safeName).toBe('Khán giả');
    expect(cinemaAudienceLayout([{ ...slots(1)[0]!, safeDisplayName: '👑🔥' }]).find((item) => item.occupant)?.safeName).toBe('Khán giả');
  });
});
