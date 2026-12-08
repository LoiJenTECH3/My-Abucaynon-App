import type { Activity } from "@abucaynon/shared";
import { router } from "expo-router";
import { BellRing, CalendarDays, MapPin } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View } from "react-native";

import { StatusChip } from "@/components/ui/StatusChip";
import { formatDateTime } from "@/lib/format";
import { colors, radii, spacing, typography } from "@/theme";

export function ActivityCard({ item }: { item: Activity }) {
  const { t } = useTranslation();
  const when = formatDateTime(item.startsAt);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[item.title, when, item.venue, item.remindMe ? t("activities.reminderOn") : null]
        .filter(Boolean)
        .join(". ")}
      accessibilityHint={t("activities.openHint")}
      onPress={() => router.push({ pathname: "/services/activities/[id]", params: { id: item.id } })}
      cssInterop={false}
      style={({ pressed }) => ({
        gap: spacing.xs + 2,
        padding: spacing.md,
        borderRadius: radii.lg,
        backgroundColor: pressed ? colors["primary-surface"] : colors.background,
        borderWidth: 1,
        borderColor: colors.border,
      })}
    >
      <Text style={[typography.sectionTitle, { color: colors.navy }]}>{item.title}</Text>
      <View style={{ flexDirection: "row", gap: spacing.sm, alignItems: "center" }}>
        <CalendarDays size={20} color={colors.primary} />
        <Text style={[typography.caption, { color: colors["text-primary"], flex: 1 }]}>{when}</Text>
      </View>
      <View style={{ flexDirection: "row", gap: spacing.sm, alignItems: "center" }}>
        <MapPin size={20} color={colors.primary} />
        <Text style={[typography.caption, { color: colors["text-primary"], flex: 1 }]}>{item.venue}</Text>
      </View>
      {item.remindMe ? <StatusChip tone="success" icon={BellRing} label={t("activities.reminderOn")} /> : null}
    </Pressable>
  );
}
