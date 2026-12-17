import { createContext, useContext } from "react";
import { Platform, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { spacing } from "@/theme";

/** At this width (the hall desktop) web gets a left sidebar instead of the bottom tab bar. */
export const DESKTOP_WIDTH = 1024;

/** True on the web at desktop width, where the sidebar layouts apply. */
export function useWebDesktop(): boolean {
  const { width } = useWindowDimensions();
  return Platform.OS === "web" && width >= DESKTOP_WIDTH;
}

/** Sidebar width on the web desktop. */
export const SIDEBAR_WIDTH = 260;

/** Widest a column of content gets (landscape, tablets): long lines are hard to read. */
export const MAX_CONTENT_WIDTH = 720;

/**
 * Width taken by a web sidebar beside the screens (0 when there is none). The web
 * tab layouts provide it, so a centred column is measured against the space left
 * beside the sidebar, not the whole window.
 */
export const SidebarWidthContext = createContext(0);

/**
 * Left/right padding for a screen's content in any orientation:
 * - at least `base` (16dp) plus the side safe area, so in landscape nothing sits
 *   under the notch, the camera or the rounded corners;
 * - on wide screens, enough to centre a column of `maxWidth` (MAX_CONTENT_WIDTH by default).
 * Updates on rotation (useWindowDimensions / safe-area insets re-render).
 */
export function useSideGutters(base: number = spacing.screenX, maxWidth: number = MAX_CONTENT_WIDTH) {
  const width = useWindowDimensions().width - useContext(SidebarWidthContext);
  const insets = useSafeAreaInsets();
  const centre = (width - maxWidth) / 2;
  return {
    paddingLeft: Math.max(base + insets.left, centre),
    paddingRight: Math.max(base + insets.right, centre),
  };
}
