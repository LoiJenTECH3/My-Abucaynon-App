import { ChevronRight } from "lucide-react-native";
import { Pressable, Text, View } from "react-native";

import { colors, spacing, typography } from "@/theme";

/** Section title with an optional "See all" link (48dp tap target). */
export function SectionHeader({
  title,
  actionLabel,
  onAction,
  actionA11yLabel,
}: {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
  actionA11yLabel?: string;
}) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap" }}>
      <Text accessibilityRole="header" style={[typography.sectionTitle, { color: colors.navy, flexShrink: 1 }]}>
        {title}
      </Text>
      {actionLabel && onAction ? (
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={actionA11yLabel ?? actionLabel}
          onPress={onAction}
          hitSlop={8}
          style={{ minHeight: 48, flexDirection: "row", alignItems: "center", gap: spacing.xs, paddingLeft: spacing.sm }}
        >
          <Text style={[typography.label, { color: colors.link }]}>{actionLabel}</Text>
          <ChevronRight size={20} color={colors.link} strokeWidth={2.5} />
        </Pressable>
      ) : null}
    </View>
  );
}
