import type { LucideIcon } from "lucide-react-native";
import { Pressable, Switch, Text } from "react-native";

import { colors, radii, spacing, typography } from "@/theme";

import { InfoButton } from "./InfoButton";

/** An on/off setting: the whole row is one switch (48dp+), with icon and label; the hint sits behind an "i". */
export function SwitchRow({
  icon: Icon,
  label,
  hint,
  value,
  onChange,
}: {
  icon: LucideIcon;
  label: string;
  hint?: string;
  value: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      accessibilityLabel={label}
      accessibilityHint={hint}
      onPress={() => onChange(!value)}
      cssInterop={false}
      style={({ pressed }) => ({
        minHeight: 56,
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.md,
        padding: spacing.md,
        borderRadius: radii.md,
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: pressed ? colors.surface : colors.background,
      })}
    >
      <Icon size={24} color={colors.primary} />
      <Text style={[typography.label, { color: colors.navy, flex: 1 }]}>{label}</Text>
      {hint ? <InfoButton title={label} body={hint} /> : null}
      <Switch
        value={value}
        onValueChange={onChange}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        trackColor={{ true: colors["primary-light"], false: colors["field-border"] }}
      />
    </Pressable>
  );
}
