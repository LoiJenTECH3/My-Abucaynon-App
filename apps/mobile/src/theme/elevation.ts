import type { ViewStyle } from "react-native";

/*
 * Depth tokens: layered shadows and a bevel (light top edge, darker bottom edge,
 * white-to-blue face gradient) so cards and tiles read as raised, tappable objects.
 */

/** Shadow for resting cards and tiles. */
export const cardShadow: ViewStyle = {
  shadowColor: "#0B2A6B",
  shadowOpacity: 0.2,
  shadowRadius: 16,
  shadowOffset: { width: 0, height: 8 },
  elevation: 7,
};

/** Smaller shadow while a card is pressed down. */
export const pressedShadow: ViewStyle = {
  shadowColor: "#0B2A6B",
  shadowOpacity: 0.1,
  shadowRadius: 6,
  shadowOffset: { width: 0, height: 2 },
  elevation: 2,
};

/** Face of a raised card: white at the top, a soft blue at the bottom. */
export const cardFace: [string, string] = ["#FFFFFF", "#E2ECFC"];
/** Face while pressed: a little bluer, like it was pushed in. */
export const cardFacePressed: [string, string] = ["#E2ECFC", "#CCDDF8"];

/** Bevel edges: light catches the top, the bottom edge sits in shade. */
export const bevelBorder: ViewStyle = {
  borderWidth: 1,
  borderTopColor: "#FFFFFF",
  borderLeftColor: "#E3EAF6",
  borderRightColor: "#E3EAF6",
  borderBottomColor: "#B3C5E6",
  borderBottomWidth: 2.5,
};

/**
 * Screen backdrop: a sky-blue wash, deeper at the top, fading to the page color (colors.surface).
 * Dark enough that white cards and text fields stand out; every text color keeps AA contrast on it.
 */
export const screenBackdrop: [string, string, string] = ["#7FB9E9", "#A6D0F1", "#CDE6F8"];

function channels(hex: string): [number, number, number] {
  const n = parseInt(hex.replace("#", ""), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Mix two #RRGGBB colors: `amount` 0 → a, 1 → b. */
export function mixColor(a: string, b: string, amount: number): string {
  const ca = channels(a);
  const cb = channels(b);
  const out = ca.map((v, i) => Math.round(v + ((cb[i] ?? v) - v) * amount));
  return `#${out.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}
