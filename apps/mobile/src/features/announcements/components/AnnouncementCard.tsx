import type { Announcement } from "@abucaynon/shared";
import { router } from "expo-router";
import { Megaphone, Pin, Siren } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View } from "react-native";

import { StatusChip } from "@/components/ui/StatusChip";
import { formatDate } from "@/lib/format";
import { colors, radii, spacing, typography } from "@/theme";

export function AnnouncementCard({ item, compact = false }: { item: Announcement; compact?: boolean }) {
  const { t } = useTranslation();
  const urgent = item.urgent || item.category === "emergency";
  return (
    <Pressable
      accessibilityRole="button"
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
      cssInterop={false}
      style={({ pressed }) => ({
        gap: spacing.sm,
        padding: spacing.md,
        borderRadius: radii.lg,
        backgroundColor: pressed ? colors["primary-surface"] : colors.background,
        borderWidth: urgent ? 2 : 1,
        borderColor: urgent ? colors.error : colors.border,
      })}
    >
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
        {urgent ? <StatusChip tone="error" icon={Siren} label={t("announcements.urgent")} /> : null}
        {item.pinned ? <StatusChip tone="primary" icon={Pin} label={t("announcements.pinned")} /> : null}
        {!urgent && !item.pinned ? (
          <StatusChip tone="neutral" icon={Megaphone} label={t(`announcements.categories.${item.category}`)} />
        ) : null}
      </View>
      <Text style={[typography.sectionTitle, { color: colors.navy }]}>{item.title}</Text>
      {!compact ? (
        <Text style={[typography.body, { color: colors["text-primary"] }]} numberOfLines={3}>
          {item.body}
        </Text>
      ) : null}
      <Text style={[typography.caption, { color: colors["text-secondary"] }]}>{formatDate(item.publishedAt)}</Text>
    </Pressable>
  );
}
