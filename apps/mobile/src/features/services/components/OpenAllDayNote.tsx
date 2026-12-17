import { Clock } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { InfoButton } from "@/components/ui/InfoButton";
import { colors, radii, spacing, typography } from "@/theme";

/**
 * "Open 24/7" line for services residents can send at any hour. The "i" opens
 * `bodyKey`: what still follows hall hours (pickup, handover, staff action).
 */
export function OpenAllDayNote({ bodyKey }: { bodyKey: string }) {
  const { t } = useTranslation();
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.sm,
        paddingLeft: spacing.md,
        paddingRight: spacing.xs,
        minHeight: 48,
        borderRadius: radii.md,
        backgroundColor: colors["success-surface"],
      }}
    >
      <Clock size={20} color={colors.success} strokeWidth={2.25} />
      <Text style={[typography.label, { color: colors.navy, flex: 1 }]}>{t("services.openAllDay.title")}</Text>
      <InfoButton title={t("services.openAllDay.title")} body={t(bodyKey)} color={colors.success} />
    </View>
  );
}
