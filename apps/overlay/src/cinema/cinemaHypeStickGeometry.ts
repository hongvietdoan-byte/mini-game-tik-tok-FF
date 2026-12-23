import { cinemaStickExposedHeight, type CinemaAudiencePosition, type RenderedCinemaChibi } from './cinemaAudience';

export type CinemaHypeStickGeometry = {
  frameLeft: number;
  frameTop: number;
  frameWidth: number;
  frameHeight: number;
  pivotX: number;
  pivotY: number;
  stickTop: number;
  stickHeight: number;
  stickNameplateExposedHeight: number;
  stickHeadWidth: number;
  stickWidth: number;
  stickPivotX: number;
  stickPivotY: number;
  stickSide: number;
  stickGroup: 'a' | 'b';
  stickExposedHeight: number;
  blur: number;
  hopHeight: number;
};

/** Sample A keeps the glowing tip visibly above each audience nameplate. */
export const CINEMA_HYPE_STICK_NAMEPLATE_PROTRUSION_RATIO = 0.55;

export function cinemaHypeStickGeometry(
  item: CinemaAudiencePosition,
  rendered: RenderedCinemaChibi | null,
): CinemaHypeStickGeometry {
  const fallbackWidth = item.headWidth ?? item.chairWidth * 0.68;
  const fallbackHeight = Math.round(item.chairWidth * 0.72);
  const frameLeft = rendered?.left ?? item.headLeft ?? item.seat.x - fallbackWidth / 2;
  const frameTop = rendered?.top ?? item.headTop ?? item.chairTop - fallbackHeight;
  const frameWidth = rendered?.width ?? fallbackWidth;
  const frameHeight = rendered?.height ?? fallbackHeight;
  const headLeft = item.headLeft ?? frameLeft;
  const headTop = item.headTop ?? frameTop;
  const headWidth = item.headWidth ?? frameWidth;
  const headHeight = item.headHeight ?? headWidth;
  const pivotX = headLeft + headWidth / 2;
  const pivotY = item.chairTop + headHeight * 0.45;
  const stickAnchorX = headLeft + headWidth * (item.seat.row % 2 === 1 ? 0.22 : 0.78);
  const stickAnchorY = headTop + headHeight * 0.42;
  const blur = headWidth * 0.1;
  const stickWidth = Math.max(8, headWidth * 0.12);
  const hopHeight = item.headHeight ?? item.headWidth ?? frameHeight;
  const hopAllowance = hopHeight * 0.13;
  // The whole glow must stay below the 987px energy-bar edge, even at the
  // dancer's highest hop; the sample-A tip still clears the label by 55% of
  // the character-head width wherever the bar safety margin permits it.
  const minimumStickTop = 987 + blur + hopAllowance + 10;
  const desiredNameplateTop = item.nameplateTop - headWidth * CINEMA_HYPE_STICK_NAMEPLATE_PROTRUSION_RATIO;
  const stickTop = Math.max(994, minimumStickTop,
    Math.min(headTop - headHeight * 0.4, desiredNameplateTop));
  const stickHeight = Math.max(1, stickAnchorY - stickTop);
  const stickSide = item.seat.row % 2 === 1 ? -1 : 1;
  const angles = [stickSide * 10 - 5, stickSide * 10 + 5].map((degrees) => degrees * Math.PI / 180);
  const leftReach = Math.max(...angles.map((angle) => Math.max(0, -Math.sin(angle) * stickHeight) + Math.cos(angle) * stickWidth / 2 + blur));
  const rightReach = Math.max(...angles.map((angle) => Math.max(0, Math.sin(angle) * stickHeight) + Math.cos(angle) * stickWidth / 2 + blur));
  const minimumPivotX = item.chairLeft + leftReach;
  const maximumPivotX = item.chairLeft + item.chairWidth - rightReach;
  const stickPivotX = minimumPivotX <= maximumPivotX
    ? Math.max(minimumPivotX, Math.min(maximumPivotX, stickAnchorX))
    : item.chairLeft + item.chairWidth / 2;
  const stickExposedHeight = rendered
    ? cinemaStickExposedHeight(rendered, stickPivotX, stickTop, stickHeight) : 0;
  const stickNameplateExposedHeight = Math.max(0, Math.min(stickExposedHeight, item.nameplateTop - stickTop));
  return {
    frameLeft, frameTop, frameWidth, frameHeight, pivotX, pivotY, stickTop, stickHeight,
    stickNameplateExposedHeight, stickHeadWidth: headWidth, stickWidth,
    stickPivotX, stickPivotY: stickAnchorY, stickSide,
    stickGroup: (item.seat.row + item.seat.column) % 2 === 0 ? 'a' : 'b',
    stickExposedHeight,
    blur, hopHeight,
  };
}
