import { useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { spacing } from "@/theme";

/** Widest a column of content gets (landscape, tablets): long lines are hard to read. */
export const MAX_CONTENT_WIDTH = 720;

/**
 * Left/right padding for a screen's content in any orientation:
 * - at least `base` (16dp) plus the side safe area, so in landscape nothing sits
 *   under the notch, the camera or the rounded corners;
 * - on wide screens, enough to centre a column of `maxWidth` (MAX_CONTENT_WIDTH by default).
 * Updates on rotation (useWindowDimensions / safe-area insets re-render).
 */
export function useSideGutters(base: number = spacing.screenX, maxWidth: number = MAX_CONTENT_WIDTH) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const centre = (width - maxWidth) / 2;
  return {
    paddingLeft: Math.max(base + insets.left, centre),
    paddingRight: Math.max(base + insets.right, centre),
  };
}
