import { TIMEZONE, type Activity } from "@abucaynon/shared";
import { router } from "expo-router";
import { BellRing, CalendarDays, ChevronRight, MapPin } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { PressableCard } from "@/components/ui/PressableCard";
import { StatusChip } from "@/components/ui/StatusChip";
import { formatDateTime, formatTime } from "@/lib/format";
import { colors, spacing, typography } from "@/theme";

/** Calendar badge for the compact row: "DEC" over "18" (Asia/Manila). */
function DateBadge({ iso, locale }: { iso: string; locale: string }) {
  const d = new Date(iso);
  const month = new Intl.DateTimeFormat(locale, { timeZone: TIMEZONE, month: "short" }).format(d).replace(".", "");
  const day = new Intl.DateTimeFormat(locale, { timeZone: TIMEZONE, day: "numeric" }).format(d);
  return (
    <View
      style={{
        width: 48,
        paddingVertical: spacing.xs,
        borderRadius: 14,
        alignItems: "center",
        backgroundColor: "#EDE9FE",
        borderWidth: 1,
        borderTopColor: "#FFFFFF",
        borderLeftColor: "#DDD6FE",
        borderRightColor: "#DDD6FE",
        borderBottomColor: "#C4B5FD",
        borderBottomWidth: 2,
      }}
    >
      <Text style={[typography.label, { fontSize: 11, lineHeight: 14, color: "#6D28D9", textTransform: "uppercase" }]}>{month}</Text>
      <Text style={[typography.sectionTitle, { fontSize: 20, lineHeight: 24, color: "#4C1D95" }]}>{day}</Text>
    </View>
  );
}

/**
 * An activity as a tappable card. `compact` (Home) is one short row: a date badge,
 * the title, then the time and venue on one line. The full card (Activities list)
 * shows date, time and venue on their own lines.
 */
export function ActivityCard({ item, compact = false }: { item: Activity; compact?: boolean }) {
  const { t, i18n } = useTranslation();
  const when = formatDateTime(item.startsAt);
  if (compact) {
    return (
      <PressableCard
        accessibilityLabel={[item.title, when, item.venue, item.remindMe ? t("activities.reminderOn") : null]
          .filter(Boolean)
          .join(". ")}
        accessibilityHint={t("activities.openHint")}
        onPress={() => router.push({ pathname: "/services/activities/[id]", params: { id: item.id } })}
        style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm + 4, paddingVertical: spacing.sm + 2, paddingHorizontal: spacing.md }}
      >
        <DateBadge iso={item.startsAt} locale={i18n.language === "fil" ? "fil-PH" : "en-PH"} />
        <View style={{ flex: 1, minWidth: 0, gap: spacing.xs }}>
          <Text numberOfLines={2} style={[typography.label, { fontSize: 16, lineHeight: 21, color: colors.navy }]}>
            {item.title}
          </Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.xs }}>
            {item.remindMe ? <BellRing size={15} color={colors.success} /> : null}
            <Text numberOfLines={1} style={[typography.caption, { fontSize: 13, lineHeight: 18, color: colors["text-secondary"], flex: 1 }]}>
              {`${formatTime(item.startsAt)} · ${item.venue}`}
            </Text>
          </View>
        </View>
        <ChevronRight size={22} color={colors.primary} />
      </PressableCard>
    );
  }
  return (
    <PressableCard
      accessibilityLabel={[item.title, when, item.venue, item.remindMe ? t("activities.reminderOn") : null]
        .filter(Boolean)
        .join(". ")}
      accessibilityHint={t("activities.openHint")}
      onPress={() => router.push({ pathname: "/services/activities/[id]", params: { id: item.id } })}
      style={{ gap: spacing.xs + 2, padding: spacing.md }}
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
    </PressableCard>
  );
}
