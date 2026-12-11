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

export type ChipSize = "md" | "sm";

/**
 * Pill with icon + text (design system: Status Chip). Color is never the only signal.
 * size "sm" is for tight rows (e.g. two chips side by side on the Home greeting card):
 * it stays on one line and may shrink, ending in "…" at very large font scales.
 */
export function StatusChip({
  label,
  icon: Icon,
  tone = "success",
  size = "md",
}: {
  label: string;
  icon: LucideIcon;
  tone?: Tone;
  size?: ChipSize;
}) {
  const t = TONES[tone];
  const sm = size === "sm";
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        alignSelf: "flex-start",
        gap: sm ? spacing.xs : spacing.xs + 2,
        backgroundColor: t.bg,
        borderRadius: radii.pill,
        paddingVertical: sm ? spacing.xs : spacing.xs + 2,
        paddingHorizontal: sm ? spacing.sm : spacing.md - 4,
        maxWidth: "100%",
        flexShrink: sm ? 1 : undefined,
      }}
    >
      <Icon size={sm ? 14 : 18} color={t.fg} strokeWidth={2.5} />
      <Text
        numberOfLines={sm ? 1 : undefined}
        style={[typography.label, sm && { fontSize: 12, lineHeight: 16 }, { color: t.fg, flexShrink: 1 }]}
      >
        {label}
      </Text>
    </View>
  );
}
