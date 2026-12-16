import { Minus, Plus } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View } from "react-native";

import { colors, radii, spacing, typography } from "@/theme";

/** − value + with 48dp buttons. `label` names what is counted, for screen readers. */
export function Stepper({
  label,
  value,
  onChange,
  min = 0,
  max,
  step = 1,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max: number;
  step?: number;
}) {
  const { t } = useTranslation();
  const button = (dir: -1 | 1) => {
    const enabled = dir < 0 ? value > min : value < max;
    const Icon = dir < 0 ? Minus : Plus;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t(dir < 0 ? "bookings.decrease" : "bookings.increase", { item: label })}
        accessibilityState={{ disabled: !enabled }}
        disabled={!enabled}
        onPress={() => onChange(Math.min(max, Math.max(min, value + dir * step)))}
        cssInterop={false}
        style={({ pressed }) => ({
          width: 48,
          height: 48,
          alignItems: "center",
          justifyContent: "center",
          borderRadius: radii.md,
          borderWidth: 1.5,
          borderColor: enabled ? colors.primary : colors.border,
          backgroundColor: pressed ? colors["primary-surface"] : colors.background,
          opacity: enabled ? 1 : 0.5,
        })}
      >
        <Icon size={22} color={enabled ? colors.primary : colors["text-secondary"]} strokeWidth={2.5} />
      </Pressable>
    );
  };
  return (
    <View
      accessible={false}
      style={{ flexDirection: "row", alignItems: "center", gap: spacing.xs }}
    >
      {button(-1)}
      <Text
        accessibilityLabel={t("bookings.countLabel", { item: label, value })}
        accessibilityLiveRegion="polite"
        style={[typography.sectionTitle, { minWidth: 44, textAlign: "center", color: colors.navy }]}
      >
        {value}
      </Text>
      {button(1)}
    </View>
  );
}
