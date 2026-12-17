import type { Announcement } from "@abucaynon/shared";
import { router } from "expo-router";
import { ChevronRight, Megaphone, Pin, Siren } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { IconTile } from "@/components/ui/IconTile";
import { PressableCard } from "@/components/ui/PressableCard";
import { StatusChip } from "@/components/ui/StatusChip";
import { formatDate } from "@/lib/format";
import { colors, spacing, typography } from "@/theme";

/**
 * An announcement as a tappable card. `compact` (Home) is one short row: icon,
 * the title (up to 2 lines), then a small chip and the date. The full card
 * (Announcements list) adds the opening lines of the text.
 */
export function AnnouncementCard({ item, compact = false }: { item: Announcement; compact?: boolean }) {
  const { t } = useTranslation();
  const urgent = item.urgent || item.category === "emergency";
  const chip = urgent
    ? { tone: "error" as const, icon: Siren, label: t("announcements.urgent") }
    : item.pinned
      ? { tone: "primary" as const, icon: Pin, label: t("announcements.pinned") }
      : { tone: "neutral" as const, icon: Megaphone, label: t(`announcements.categories.${item.category}`) };
  return (
    <PressableCard
      accessibilityLabel={[
        urgent ? t("announcements.urgent") : null,
        item.pinned ? t("announcements.pinned") : null,
        item.title,
        formatDate(item.publishedAt),
      ]
        .filter(Boolean)
        .join(". ")}
      accessibilityHint={t("announcements.openHint")}
      onPress={() => router.push({ pathname: "/services/announcements/[id]", params: { id: item.id } })}
      style={[
        compact
          ? { flexDirection: "row", alignItems: "center", gap: spacing.sm + 4, paddingVertical: spacing.sm + 2, paddingHorizontal: spacing.md }
          : { gap: spacing.sm, padding: spacing.md },
        urgent
          ? {
              borderWidth: 2,
              borderTopColor: colors.error,
              borderLeftColor: colors.error,
              borderRightColor: colors.error,
              borderBottomColor: colors.error,
            }
          : null,
      ]}
    >
      {compact ? (
        <>
          <IconTile
            icon={chip.icon}
            color={urgent ? colors.error : item.pinned ? colors.primary : "#B93C0B"}
            tint={urgent ? colors["error-surface"] : item.pinned ? colors["primary-surface"] : "#FFEDD5"}
            size={44}
          />
          <View style={{ flex: 1, minWidth: 0, gap: spacing.xs }}>
            <Text numberOfLines={2} style={[typography.label, { fontSize: 16, lineHeight: 21, color: colors.navy }]}>
              {item.title}
            </Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
              <View style={{ flexShrink: 1 }}>
                <StatusChip tone={chip.tone} icon={chip.icon} label={chip.label} size="sm" />
              </View>
              <Text numberOfLines={1} style={[typography.caption, { fontSize: 13, lineHeight: 18, color: colors["text-secondary"] }]}>
                {formatDate(item.publishedAt)}
              </Text>
            </View>
          </View>
          <ChevronRight size={22} color={colors.primary} />
        </>
      ) : (
        <>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
            {urgent ? <StatusChip tone="error" icon={Siren} label={t("announcements.urgent")} /> : null}
            {item.pinned ? <StatusChip tone="primary" icon={Pin} label={t("announcements.pinned")} /> : null}
            {!urgent && !item.pinned ? (
              <StatusChip tone="neutral" icon={Megaphone} label={t(`announcements.categories.${item.category}`)} />
            ) : null}
          </View>
          <Text style={[typography.sectionTitle, { color: colors.navy }]}>{item.title}</Text>
          <Text style={[typography.body, { color: colors["text-primary"] }]} numberOfLines={3}>
            {item.body}
          </Text>
          <Text style={[typography.caption, { color: colors["text-secondary"] }]}>{formatDate(item.publishedAt)}</Text>
        </>
      )}
    </PressableCard>
  );
}
