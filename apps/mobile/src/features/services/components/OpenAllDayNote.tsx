import { Clock } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { colors, radii, spacing, typography } from "@/theme";

/**
 * "Open 24/7" note for services residents can send at any hour. `bodyKey`
 * says what still follows hall hours (pickup, handover, staff action).
 */
export function OpenAllDayNote({ bodyKey }: { bodyKey: string }) {
  const { t } = useTranslation();
  return (
    <View
      accessible
      accessibilityLabel={`${t("services.openAllDay.title")}. ${t(bodyKey)}`}
      style={{
        flexDirection: "row",
        gap: spacing.sm,
        padding: spacing.md,
        borderRadius: radii.md,
        backgroundColor: colors["success-surface"],
      }}
    >
      <Clock size={22} color={colors.success} strokeWidth={2.25} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[typography.label, { color: colors.navy }]}>{t("services.openAllDay.title")}</Text>
        <Text style={[typography.caption, { color: colors["text-primary"] }]}>{t(bodyKey)}</Text>
      </View>
    </View>
  );
}
