import type { LucideIcon } from "lucide-react-native";
import { Pressable, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useSideGutters } from "@/lib/layout";
import { colors, radii, spacing, typography } from "@/theme";

import { FloatingSurface } from "./FloatingSurface";

/** Space to leave under a list so the floating button never covers its last row. */
export const FAB_CLEARANCE = 88;

/**
 * Floating button (icon + text, never icon-only) at the bottom right,
 * above the native tab bar: the bottom safe area includes it.
 */
export function FloatingActionButton({
  icon: Icon,
  label,
  onPress,
}: {
  icon: LucideIcon;
  label: string;
  onPress: () => void;
}) {
  const { paddingRight } = useSideGutters();
  return (
    <SafeAreaView
      edges={["bottom"]}
      pointerEvents="box-none"
      style={{ position: "absolute", right: paddingRight, bottom: spacing.md }}
    >
      <FloatingSurface style={{ borderRadius: radii.pill }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label}
          onPress={onPress}
          cssInterop={false}
          style={({ pressed }) => ({
            minHeight: 56,
            flexDirection: "row",
            alignItems: "center",
            gap: spacing.sm,
            paddingHorizontal: spacing.lg,
            opacity: pressed ? 0.75 : 1,
          })}
        >
          <Icon size={24} color={colors.primary} strokeWidth={2.75} />
          <Text style={[typography.button, { color: colors.primary }]}>{label}</Text>
        </Pressable>
      </FloatingSurface>
    </SafeAreaView>
  );
}
