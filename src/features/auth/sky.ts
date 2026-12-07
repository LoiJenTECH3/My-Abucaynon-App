/** splash-top.png is 1179×1939 (@3x): sky, lake and church ending in a white curve. */
export const SKY_RATIO = 1179 / 1939;
/** Sky colour behind the status bar, sampled from the top row of splash-top.png. */
export const STATUS_BAR_SKY = "#83C8FD";

/**
 * Sizes the full-width splash-top.png box so its white curve (at `curveAt` of the
 * image height) lands no lower than `maxCurveY` below the top of the box.
 *
 * On narrow/tall phones the whole picture fits. On short phones (iPhone SE) and
 * wide screens (foldables, iPad) the picture would push the curve too far down,
 * so the box is shortened and, with `contentFit="cover"` + `contentPosition="bottom"`,
 * only the top of the sky is cropped. The curve and the lake are never cut.
 *
 * Returns the box height and the curve's y position inside the box.
 */
export function fitSky(width: number, curveAt: number, maxCurveY: number) {
  const natural = width / SKY_RATIO;
  const belowCurve = (1 - curveAt) * natural;
  const height = Math.min(natural, Math.max(0, maxCurveY) + belowCurve);
  return { height, curveY: height - belowCurve };
}
