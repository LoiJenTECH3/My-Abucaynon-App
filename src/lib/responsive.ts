import { useWindowDimensions } from "react-native";

/** The mockups are drawn for a 393×852pt phone (iPhone 15/16/17). */
export const DESIGN_WIDTH = 393;
export const DESIGN_HEIGHT = 852;

/**
 * Widest the single-column phone layout grows. On wide screens (foldable inner
 * displays, iPad, web) content stays in a centered column of this width instead
 * of stretching, so forms and buttons keep a comfortable reading width.
 */
export const MAX_CONTENT_WIDTH = 480;

/** Smallest the layout shrinks to (iPhone SE 667pt tall, or 320pt wide with Display Zoom). */
const MIN_SCALE = 0.75;

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/**
 * Screen-size helpers so every iPhone gets the same layout, from the SE
 * (375×667, or 320×568 with Display Zoom) to Pro Max and foldables.
 *
 * - `contentWidth`: width of the centered content column (screen width, capped).
 * - `scale`: 0.75–1. Shrinks decorative sizes (illustrations, logos, big gaps) on
 *   short or narrow phones. Never grows them, and is never applied to text, tap
 *   targets or input heights, which stay large for seniors.
 * - `ms(n)`: `n` multiplied by `scale`, rounded.
 *
 * Values update when the window changes (folding/unfolding, iPad split view).
 */
export function useResponsive() {
  const { width, height } = useWindowDimensions();
  const contentWidth = Math.min(width, MAX_CONTENT_WIDTH);
  const widthScale = clamp(contentWidth / DESIGN_WIDTH, MIN_SCALE, 1);
  const heightScale = clamp(height / DESIGN_HEIGHT, MIN_SCALE, 1);
  const scale = Math.min(widthScale, heightScale);

  return {
    width,
    height,
    contentWidth,
    heightScale,
    scale,
    ms: (n: number) => Math.round(n * scale),
  };
}
