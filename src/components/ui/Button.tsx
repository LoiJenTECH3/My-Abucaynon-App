import type { LucideIcon } from "lucide-react-native";
import { ActivityIndicator, Pressable, Text, View } from "react-native";

import { colors, radii, spacing, typography } from "@/theme";

type Variant = "primary" | "secondary" | "text" | "danger";

type Props = {
  label: string;
  onPress: () => void;
  variant?: Variant;
  icon?: LucideIcon;
  loading?: boolean;
  disabled?: boolean;
};

/** Normal / pressed / disabled colors per variant (design system: Buttons). */
const PALETTE: Record<
  Variant,
  { bg: string; bgPressed: string; border: string; fg: string }
> = {
  primary: {
    bg: colors["primary-light"],
    bgPressed: colors.primary,
    border: colors["primary-light"],
    fg: "#FFFFFF",
  },
  secondary: {
    bg: colors.background,
    bgPressed: colors["primary-surface"],
    border: colors["primary-light"],
    fg: colors.primary,
  },
  text: { bg: "transparent", bgPressed: colors["primary-surface"], border: "transparent", fg: colors.primary },
  danger: {
    bg: colors.background,
    bgPressed: colors["error-surface"],
    border: colors.error,
    fg: colors.error,
  },
};

const DISABLED = { bg: "#C9D1DE", border: "#C9D1DE", fg: "#FFFFFF" };

/**
 * Design-system button: Primary (filled), Secondary (outlined), Text, and Danger
 * (outlined red, for destructive actions such as Log Out). 56dp tall, icon + label.
 */
export function Button({
  label,
  onPress,
  variant = "primary",
  icon: Icon,
  loading = false,
  disabled = false,
}: Props) {
  const p = PALETTE[variant];
  const inactive = disabled || loading;
  const isDisabledLook = disabled && !loading && variant !== "text";

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      // NativeWind drops function styles on Pressable; opt out so this style applies.
      cssInterop={false}
      style={({ pressed }) => ({
        minHeight: 56,
        alignSelf: "stretch",
        borderRadius: radii.md,
        borderWidth: variant === "text" ? 0 : 1.5,
        borderColor: isDisabledLook ? DISABLED.border : p.border,
        backgroundColor: isDisabledLook ? DISABLED.bg : pressed || loading ? p.bgPressed : p.bg,
        paddingHorizontal: spacing.lg,
        alignItems: "center",
        justifyContent: "center",
      })}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm + 2 }}>
        {loading ? (
          <ActivityIndicator size="small" color={p.fg} />
        ) : Icon ? (
          <Icon size={24} color={isDisabledLook ? DISABLED.fg : p.fg} strokeWidth={2.25} />
        ) : null}
        <Text style={[typography.button, { color: isDisabledLook ? DISABLED.fg : p.fg }]}>
          {label}
        </Text>
      </View>
    </Pressable>
  );
}
