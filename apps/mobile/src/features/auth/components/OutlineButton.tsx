import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Pressable, Text, useWindowDimensions, View } from "react-native";

import { colors, fontFamily } from "@/theme";

type Props = {
  label: string;
  icon: ReactNode;
  onPress?: () => void;
  disabled?: boolean;
  /** Shows a spinner in place of the icon and marks the button busy. */
  loading?: boolean;
  /** Shows a "Recent" tag: this is the button last used to sign in on this device. */
  recent?: boolean;
};

/** Brand logos are rendered at this height; the loading spinner takes the same box. */
export const OUTLINE_BUTTON_ICON_SIZE = 26;

/** Button width as a share of the screen width. */
const WIDTH_RATIO = 2 / 3;
/** Same space between the outline and the content on all four sides. */
const INSET = 16;
const GAP = 10;

/**
 * White rounded button with a leading brand icon (Apple / Google / Facebook),
 * optionally tagged "Recent" on its top-right edge.
 *
 * - Width: 2/3 of the screen, centered (equal space left and right of the button).
 * - Inside: [logo][gap][label] is one tight group, centered horizontally and
 *   vertically, with at least INSET between the outline and the content on every side.
 * - The label stays on one line (it shrinks slightly on very narrow screens) so the
 *   group never stretches and the left/right spacing always stays equal.
 */
export function OutlineButton({ label, icon, onPress, disabled = false, loading = false, recent = false }: Props) {
  const { t } = useTranslation();
  const inactive = disabled || loading;
  const { width: screenWidth } = useWindowDimensions();
  const buttonWidth = Math.round(screenWidth * WIDTH_RATIO);

  return (
    <View
      style={{
        width: buttonWidth,
        maxWidth: "100%",
        alignSelf: "center",
        borderRadius: 22,
        borderWidth: 2,
        backgroundColor: "#FFFFFF",
        // The recently used button gets the brand-blue outline to match its tag.
        borderColor: recent ? colors.primary : colors["field-border"],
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
        accessibilityLabel={recent ? `${label}, ${t("signIn.recentA11y")}` : label}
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
      {recent ? (
        <View
          pointerEvents="none"
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
          style={{
            position: "absolute",
            top: -11,
            right: 14,
            paddingHorizontal: 10,
            paddingVertical: 2,
            borderRadius: 999,
            backgroundColor: colors.primary,
          }}
        >
          <Text style={{ fontFamily: fontFamily.interBold, fontSize: 13, color: "#FFFFFF", includeFontPadding: false }}>
            {t("signIn.recent")}
          </Text>
        </View>
      ) : null}
    </View>
  );
}
