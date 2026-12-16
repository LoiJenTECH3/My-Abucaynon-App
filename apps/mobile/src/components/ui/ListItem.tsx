import { ChevronRight, type LucideIcon } from "lucide-react-native";
import type { ReactNode } from "react";
import { View } from "react-native";

import { colors, radii, spacing } from "@/theme";

import { PressableCard } from "./PressableCard";
import { Text } from "./Text";

/**
 * One row in a list that opens something: optional icon, a title, a subtitle,
 * extra content (e.g. a status badge) and a chevron. The whole row is one button
 * (at least 56dp tall), read out as `accessibilityLabel` (title + subtitle by default).
 */
export function ListItem({
  title,
  subtitle,
  icon: Icon,
  children,
  onPress,
  accessibilityLabel,
}: {
  title: string;
  subtitle?: string;
  icon?: LucideIcon;
  children?: ReactNode;
  onPress: () => void;
  accessibilityLabel?: string;
}) {
  return (
    <PressableCard
      accessibilityLabel={accessibilityLabel ?? [title, subtitle].filter(Boolean).join(", ")}
      onPress={onPress}
      style={{ minHeight: 56, flexDirection: "row", alignItems: "center", gap: spacing.md, padding: spacing.md }}
    >
      {Icon ? (
        <View
          style={{
            width: 48,
            height: 48,
            borderRadius: radii.md,
            backgroundColor: colors["primary-surface"],
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icon size={26} color={colors.primary} />
        </View>
      ) : null}
      <View style={{ flex: 1, gap: spacing.xs }}>
        <Text variant="sectionTitle" color="navy">
          {title}
        </Text>
        {subtitle ? <Text color="text-secondary">{subtitle}</Text> : null}
        {children}
      </View>
      <ChevronRight size={24} color={colors.primary} />
    </PressableCard>
  );
}
