// Typed re-export of the shared design tokens.
import { Platform } from "react-native";

// eslint-disable-next-line @typescript-eslint/no-require-imports
const tokens = require("./tokens.js") as {
  colors: Record<string, string>;
  fonts: Record<string, string[]>;
  gradients: Record<"button" | "screen" | "sky", [string, string, ...string[]]>;
  spacing: Record<"xs" | "sm" | "md" | "lg" | "xl" | "xxl" | "gutter" | "screenX", number>;
  radii: Record<"sm" | "md" | "lg" | "pill", number>;
};

/** Phones: the shorter, less-text layouts (no tile descriptions, two-column services). Same look as the web. */
export const MINIMAL = Platform.OS !== "web";

export const colors = tokens.colors;
export const gradients = tokens.gradients;
export const spacing = tokens.spacing;
export const radii = tokens.radii;

export const fontFamily = {
  poppinsBold: "Poppins_700Bold",
  poppinsSemiBold: "Poppins_600SemiBold",
  poppinsMedium: "Poppins_500Medium",
  inter: "Inter_400Regular",
  interMedium: "Inter_500Medium",
  interSemiBold: "Inter_600SemiBold",
  interBold: "Inter_700Bold",
} as const;

/**
 * Typography roles from the design system (sizes bumped for seniors: body ≥ 17).
 * Poppins Bold: headings/titles · Poppins SemiBold: section titles ·
 * Poppins Medium: buttons/labels · Inter Regular: body/descriptions/captions.
 */
export const typography = {
  title: { fontFamily: fontFamily.poppinsBold, fontSize: 26, lineHeight: 34 },
  sectionTitle: { fontFamily: fontFamily.poppinsSemiBold, fontSize: 18, lineHeight: 26 },
  button: { fontFamily: fontFamily.poppinsMedium, fontSize: 18, lineHeight: 24 },
  label: { fontFamily: fontFamily.poppinsMedium, fontSize: 15, lineHeight: 20 },
  body: { fontFamily: fontFamily.inter, fontSize: 17, lineHeight: 25 },
  caption: { fontFamily: fontFamily.inter, fontSize: 15, lineHeight: 21 },
} as const;
