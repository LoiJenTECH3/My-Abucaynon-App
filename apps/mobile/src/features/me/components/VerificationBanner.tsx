import { router } from "expo-router";
import { Landmark } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View } from "react-native";

import { colors, radii, spacing, typography } from "@/theme";

/** Home banner for unverified residents: explains the hall visit and opens the details. */
export function VerificationBanner() {
  const { t } = useTranslation();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${t("verifyHall.bannerTitle")}. ${t("verifyHall.bannerBody")}`}
      onPress={() => router.push("/verify-at-hall")}
      cssInterop={false}
      style={({ pressed }) => ({
        flexDirection: "row",
        gap: spacing.md,
        alignItems: "flex-start",
        padding: spacing.md,
        borderRadius: radii.lg,
        backgroundColor: pressed ? "#FFE9B8" : colors["warning-surface"],
        borderWidth: 1,
        borderColor: "#F3C969",
      })}
    >
      <View
        style={{
          width: 44,
          height: 44,
          borderRadius: 22,
          backgroundColor: colors.background,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Landmark size={24} color={colors.warning} strokeWidth={2.25} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[typography.label, { color: colors.warning, fontSize: 16 }]}>{t("verifyHall.bannerTitle")}</Text>
        <Text style={[typography.caption, { color: colors["text-primary"] }]}>{t("verifyHall.bannerBody")}</Text>
        <Text style={[typography.label, { color: colors.link, marginTop: spacing.xs }]}>{t("verifyHall.seeHours")}</Text>
      </View>
    </Pressable>
  );
}
