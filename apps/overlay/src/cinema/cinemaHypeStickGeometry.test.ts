import { describe, expect, it } from 'vitest';
import { CINEMA_LAYOUT } from '@quiz/cinema-core';
import { cinemaAudienceLayout } from './cinemaAudience';
import { cinemaHypeStickGeometry } from './cinemaHypeStickGeometry';

const slots = Array.from({ length: 50 }, (_, index) => ({
  slotId: `cinema-seat-${index + 1}`,
  playerId: `opaque-player-${index + 1}`,
  spriteId: CINEMA_LAYOUT.seats[index]?.referenceSprite ?? `chibi-${String((index % 12) + 1).padStart(3, '0')}`,
  safeDisplayName: `Khán giả ${index + 1}`,
  likeCount: 500 - index,
  rank: index + 1,
  tier: 'audience' as const,
}));

describe('Cinema hype stick geometry', () => {
  it('keeps row one below the hype bar and exposes only the sprite alpha overlap', () => {
    const item = cinemaAudienceLayout(slots).find((candidate) => candidate.seat.row === 1 && candidate.occupant)!;
    const rendered = {
      dataUrl: '', left: item.seat.x - 44, top: item.headTop!, width: 88, height: 130,
      alphaTopByX: Array.from({ length: 88 }, () => 8),
    };
    const geometry = cinemaHypeStickGeometry(item, rendered);
    expect(geometry.stickTop).toBeGreaterThanOrEqual(994);
    expect(geometry.stickExposedHeight).toBeGreaterThan(0);
    expect(geometry.stickExposedHeight).toBeLessThanOrEqual(geometry.stickHeight);
    expect(geometry.stickSide).toBe(-1);
    expect(geometry.stickPivotY).toBeGreaterThan(geometry.stickTop);
  });

  it('uses a flat-bottom exposed height and does not expose a stick without a rendered person', () => {
    const item = cinemaAudienceLayout(slots).find((candidate) => candidate.occupant)!;
    const geometry = cinemaHypeStickGeometry(item, null);
    expect(geometry.stickHeight).toBeGreaterThan(0);
    expect(geometry.stickExposedHeight).toBe(0);
    expect(geometry.stickTop).toBeGreaterThanOrEqual(994);
    expect(geometry.hopHeight).toBe(item.headHeight ?? item.headWidth ?? geometry.frameHeight);
  });

  it('uses the same hop height for the fallback frame and its rendered sprite', () => {
    const item = cinemaAudienceLayout(slots).find((candidate) => candidate.occupant)!;
    const fallback = cinemaHypeStickGeometry(item, null);
    const rendered = cinemaHypeStickGeometry(item, {
      dataUrl: '', left: fallback.frameLeft, top: fallback.frameTop,
      width: fallback.frameWidth, height: fallback.frameHeight * 2,
      alphaTopByX: Array.from({ length: fallback.frameWidth }, () => 0),
    });
    expect(rendered.frameHeight).toBe(fallback.frameHeight * 2);
    expect(rendered.hopHeight).toBe(fallback.hopHeight);
  });
});
