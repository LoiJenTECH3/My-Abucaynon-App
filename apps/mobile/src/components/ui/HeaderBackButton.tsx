import { router, type Href } from "expo-router";
import { ChevronLeft } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Pressable, Text } from "react-native";

import { colors, radii, typography } from "@/theme";

/**
 * Header back button with a chevron and a text label (icons are always paired with
 * text). Goes back; with no history (e.g. opened from a link), goes to `fallback`.
 */
export function HeaderBackButton({ fallback }: { fallback: Href }) {
  const { t } = useTranslation();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t("common.back")}
      hitSlop={8}
      onPress={() => (router.canGoBack() ? router.back() : router.replace(fallback))}
      cssInterop={false}
      style={({ pressed }) => ({
        minHeight: 48,
        minWidth: 48,
        flexDirection: "row",
        alignItems: "center",
        gap: 2,
        paddingRight: 10,
        marginLeft: -6,
        borderRadius: radii.pill,
        backgroundColor: pressed ? colors["primary-surface"] : "transparent",
      })}
    >
      <ChevronLeft size={28} color={colors.primary} strokeWidth={2.5} />
      <Text style={[typography.label, { color: colors.primary }]}>{t("common.backShort")}</Text>
    </Pressable>
  );
}
