import type { LucideIcon } from "lucide-react-native";
import { Text, View } from "react-native";

import { colors, radii, spacing, typography } from "@/theme";

export type Tone = "success" | "info" | "error" | "primary" | "warning" | "neutral";

const TONES: Record<Tone, { bg: string; fg: string }> = {
  success: { bg: colors["success-surface"], fg: colors.success },
  info: { bg: colors["info-surface"], fg: colors.info },
  error: { bg: colors["error-surface"], fg: colors.error },
  primary: { bg: colors["primary-surface"], fg: colors.primary },
  warning: { bg: colors["warning-surface"], fg: colors.warning },
  neutral: { bg: "#EEF1F6", fg: "#475467" },
};

/** Pill with icon + text (design system: Status Chip). Color is never the only signal. */
export function StatusChip({ label, icon: Icon, tone = "success" }: { label: string; icon: LucideIcon; tone?: Tone }) {
  const t = TONES[tone];
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        alignSelf: "flex-start",
        gap: spacing.xs + 2,
        backgroundColor: t.bg,
        borderRadius: radii.pill,
        paddingVertical: spacing.xs + 2,
        paddingHorizontal: spacing.md - 4,
        maxWidth: "100%",
      }}
    >
      <Icon size={18} color={t.fg} strokeWidth={2.5} />
      <Text style={[typography.label, { color: t.fg, flexShrink: 1 }]}>{label}</Text>
    </View>
  );
}
