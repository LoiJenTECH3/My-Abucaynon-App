import { Text as RNText, type TextProps } from "react-native";

import { colors, typography } from "@/theme";

/**
 * Text in one of the design-system type roles. It always follows the phone's
 * font-size setting (never turn `allowFontScaling` off: seniors rely on it).
 */
export function Text({
  variant = "body",
  color = "text-primary",
  style,
  ...rest
}: TextProps & {
  variant?: keyof typeof typography;
  /** A theme colour token (e.g. "navy", "text-secondary"), or any colour value. */
  color?: string;
}) {
  return <RNText {...rest} allowFontScaling style={[typography[variant], { color: colors[color] ?? color }, style]} />;
}
