import { ChevronRight } from "lucide-react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Pressable, Text, View } from "react-native";

import { colors, gradients, spacing, typography } from "@/theme";

import { InfoButton } from "./InfoButton";

/**
 * Section title with an optional "See all" link (48dp tap target) and an optional
 * "i" that explains the section, after a gradient accent bar.
 */
export function SectionHeader({
  title,
  actionLabel,
  onAction,
  actionA11yLabel,
  info,
}: {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
  actionA11yLabel?: string;
  /** Translated explanation shown by the "i". */
  info?: string;
}) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap" }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, flexShrink: 1 }}>
        <LinearGradient
          colors={gradients.button}
          start={{ x: 0, y: 0 }}
          end={{ x: 0, y: 1 }}
          style={{ width: 5, alignSelf: "stretch", minHeight: 22, borderRadius: 3 }}
        />
        <Text accessibilityRole="header" style={[typography.sectionTitle, { color: colors.navy, flexShrink: 1 }]}>
          {title}
        </Text>
        {info ? <InfoButton title={title} body={info} /> : null}
      </View>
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
