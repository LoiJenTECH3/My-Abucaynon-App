import type { ReportLocation } from "@abucaynon/shared";
import { MapPin } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { colors, radii, spacing, typography } from "@/theme";

/** The pin as coordinates, where no map can be shown (web, or Android without a Maps key). */
export function CoordinatesCard({ location }: { location: ReportLocation }) {
  const { t } = useTranslation();
  const coords = t("reports.location.coordinates", {
    lat: location.latitude.toFixed(5),
    lng: location.longitude.toFixed(5),
  });
  return (
    <View
      accessible
      accessibilityLabel={`${t("reports.location.noMap")} ${coords}`}
      style={{
        flexDirection: "row",
        gap: spacing.sm,
        padding: spacing.md,
        borderRadius: radii.md,
        backgroundColor: colors["primary-surface"],
      }}
    >
      <MapPin size={22} color={colors.primary} strokeWidth={2.25} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[typography.label, { color: colors.navy }]}>{coords}</Text>
        <Text style={[typography.caption, { color: colors["text-secondary"] }]}>{t("reports.location.noMap")}</Text>
      </View>
    </View>
  );
}
