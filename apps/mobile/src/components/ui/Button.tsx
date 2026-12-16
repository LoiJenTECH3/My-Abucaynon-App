import type { LucideIcon } from "lucide-react-native";
import { ActivityIndicator, Pressable, Text, View } from "react-native";

import { colors, radii, spacing, typography } from "@/theme";
import { mixColor } from "@/theme/elevation";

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
 * Raised look: a thick shaded bottom edge and a shadow; pressing pushes it down
 * (the button moves 2dp and the edge and shadow shrink), like a real key.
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
  const raised = variant !== "text" && !isDisabledLook;
  const edge = mixColor(isDisabledLook ? DISABLED.border : p.border, "#0B1468", 0.35);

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
        borderBottomWidth: variant === "text" ? 0 : pressed ? 1.5 : 4,
        borderBottomColor: variant === "text" ? "transparent" : edge,
        transform: [{ translateY: raised && pressed ? 2.5 : 0 }],
        shadowColor: variant === "danger" ? colors.error : "#0B2A6B",
        shadowOpacity: raised ? (pressed ? 0.08 : 0.18) : 0,
        shadowRadius: pressed ? 3 : 8,
        shadowOffset: { width: 0, height: pressed ? 1 : 4 },
        elevation: raised ? (pressed ? 1 : 4) : 0,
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
