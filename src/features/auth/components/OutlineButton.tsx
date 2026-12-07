import type { ReactNode } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";

import { useResponsive } from "@/lib/responsive";
import { colors, fontFamily } from "@/theme";

import { AUTH_GUTTER } from "./AuthScreen";

type Props = {
  label: string;
  icon: ReactNode;
  onPress?: () => void;
  disabled?: boolean;
  /** Shows a spinner in place of the icon and marks the button busy. */
  loading?: boolean;
};

/** Brand logos are rendered at this height; the loading spinner takes the same box. */
export const OUTLINE_BUTTON_ICON_SIZE = 26;

/** Button width as a share of the content column width. */
const WIDTH_RATIO = 2 / 3;
/** Narrowest the button gets, so "Continue with Google" still fits on small phones. */
const MIN_WIDTH = 260;
/** Same space between the outline and the content on all four sides. */
const INSET = 16;
const GAP = 10;

/**
 * White rounded button with a leading brand icon (Google / Apple).
 *
 * - Width: 2/3 of the content column (at least MIN_WIDTH, never wider than the
 *   column), centered (equal space left and right of the button).
 * - Inside: [logo][gap][label] is one tight group, centered horizontally and
 *   vertically, with at least INSET between the outline and the content on every side.
 * - The label stays on one line (it shrinks slightly on very narrow screens) so the
 *   group never stretches and the left/right spacing always stays equal.
 */
export function OutlineButton({ label, icon, onPress, disabled = false, loading = false }: Props) {
  const inactive = disabled || loading;
  const { contentWidth } = useResponsive();
  const buttonWidth = Math.round(
    Math.min(contentWidth - 2 * AUTH_GUTTER, Math.max(contentWidth * WIDTH_RATIO, MIN_WIDTH)),
  );

  return (
    <View
      style={{
        width: buttonWidth,
        maxWidth: "100%",
        alignSelf: "center",
        borderRadius: 22,
        borderWidth: 2,
        backgroundColor: "#FFFFFF",
        borderColor: colors["field-border"],
        shadowColor: "#2A4D8F",
        shadowOpacity: 0.12,
        shadowRadius: 6,
        shadowOffset: { width: 0, height: 2 },
        elevation: 2,
        opacity: disabled && !loading ? 0.55 : 1,
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled: inactive, busy: loading }}
        disabled={inactive}
        onPress={onPress}
        // NativeWind drops function styles on Pressable; opt out so this style applies.
        cssInterop={false}
        style={({ pressed }) => ({
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          padding: INSET,
          gap: GAP,
          borderRadius: 20,
          opacity: pressed ? 0.7 : 1,
        })}
      >
        <View
          style={{
            minWidth: OUTLINE_BUTTON_ICON_SIZE,
            height: OUTLINE_BUTTON_ICON_SIZE,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {loading ? <ActivityIndicator size="small" color={colors.primary} /> : icon}
        </View>
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.8}
          // No lineHeight on purpose: on iOS a lineHeight larger than the font puts the
          // extra space above the glyphs, pushing the text below the logo's center.
          // The row's alignItems: "center" centers the natural text box against the logo.
          style={{
            flexShrink: 1,
            textAlign: "center",
            fontFamily: fontFamily.interBold,
            fontSize: 17,
            color: colors.ink,
            includeFontPadding: false,
          }}
        >
          {label}
        </Text>
      </Pressable>
    </View>
  );
}
