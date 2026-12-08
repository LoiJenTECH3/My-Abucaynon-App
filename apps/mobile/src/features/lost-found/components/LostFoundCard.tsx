import type { LostFoundItem, LostFoundStatus } from "@abucaynon/shared";
import { Image } from "expo-image";
import { router } from "expo-router";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View } from "react-native";

import { formatDate } from "@/lib/format";
import { colors, radii, spacing, typography } from "@/theme";

import { LOST_FOUND_ICONS, lostFoundCategory } from "../categoryIcons";

/** "2026-12-08" (a Manila calendar date) shown as "Dec 8, 2026". */
export function formatHappenedOn(date: string): string {
  return formatDate(`${date}T00:00:00+08:00`);
}

function Pill({ text, tone }: { text: string; tone: "success" | "warning" | "info" | "neutral" }) {
  const look = {
    success: { bg: colors["success-surface"], fg: colors.success },
    warning: { bg: colors["warning-surface"], fg: colors.warning },
    info: { bg: colors["info-surface"], fg: colors.primary },
    neutral: { bg: colors.border, fg: colors["text-primary"] },
  }[tone];
  return (
    <View style={{ paddingHorizontal: spacing.sm, paddingVertical: 2, borderRadius: radii.pill, backgroundColor: look.bg }}>
      <Text style={[typography.caption, { color: look.fg, fontWeight: "600" }]}>{text}</Text>
    </View>
  );
}

/**
 * One post as a grid card (two per row): photo on top, then what, where and
 * when, with Lost/Found and status pills. Opens the post.
 */
export function LostFoundCard({ item, status = "open" }: { item: LostFoundItem; status?: LostFoundStatus }) {
  const { t } = useTranslation();
  const typeLabel = t(`lostFound.${item.type}`);
  const statusLabel = t(`lostFound.statuses.${status}`);
  const date = formatHappenedOn(item.happenedOn);
  const Icon = LOST_FOUND_ICONS[lostFoundCategory(item.category)];
  const found = item.type === "found";

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[typeLabel, item.title, statusLabel, item.locationText, date].join(". ")}
      accessibilityHint={t("lostFound.openHint")}
      onPress={() => router.push({ pathname: "/services/lost-found/[id]", params: { id: item.id } })}
      cssInterop={false}
      style={({ pressed }) => ({
        flex: 1,
        maxWidth: "48.5%",
        overflow: "hidden",
        borderRadius: radii.lg,
        borderWidth: 1,
        borderColor: pressed ? colors.primary : colors.border,
        backgroundColor: colors.background,
      })}
    >
      {item.thumbUrl ? (
        <Image
          source={{ uri: item.thumbUrl }}
          contentFit="cover"
          transition={150}
          accessibilityIgnoresInvertColors
          style={{ width: "100%", aspectRatio: 1, backgroundColor: colors.border }}
        />
      ) : (
        <View
          style={{
            width: "100%",
            aspectRatio: 1,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: found ? colors["success-surface"] : colors["warning-surface"],
          }}
        >
          <Icon size={48} color={found ? colors.success : colors.warning} strokeWidth={1.75} />
        </View>
      )}
      <View style={{ padding: spacing.sm, gap: 4 }}>
        <Text numberOfLines={2} style={[typography.label, { color: colors.navy }]}>
          {item.title}
        </Text>
        <Text numberOfLines={2} style={[typography.caption, { color: colors.primary }]}>
          {item.locationText}
        </Text>
        <Text style={[typography.caption, { color: colors["text-secondary"] }]}>{date}</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs, marginTop: 2 }}>
          <Pill text={typeLabel} tone={found ? "success" : "warning"} />
          <Pill text={statusLabel} tone={status === "open" ? "info" : "neutral"} />
        </View>
      </View>
    </Pressable>
  );
}
