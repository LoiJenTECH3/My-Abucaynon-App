import { LinearGradient } from "expo-linear-gradient";
import type { ReactNode } from "react";
import { ActivityIndicator, Pressable, Text, View, type ViewStyle } from "react-native";

import { fontFamily, gradients } from "@/theme";

type Props = {
  label: string;
  onPress?: () => void;
  height?: number;
  trailingIcon?: ReactNode;
  className?: string;
  style?: ViewStyle;
  loading?: boolean;
  disabled?: boolean;
  /** Font size of the label; auth screens use the larger mockup size. */
  fontSize?: number;
  accessibilityHint?: string;
};

/** Pill button with the blue gradient (design system: Primary). Min 56dp tall. */
export function PrimaryButton({
  label,
  onPress,
  height = 58,
  trailingIcon,
  className,
  style,
  loading = false,
  disabled = false,
  fontSize = 19,
  accessibilityHint,
}: Props) {
  const radius = height / 2;
  const inactive = disabled || loading;
  return (
    <View
      className={className}
      style={[
        {
          minHeight: height,
          borderRadius: radius,
          shadowColor: "#0A47D8",
          shadowOpacity: inactive ? 0 : 0.3,
          shadowRadius: 10,
          shadowOffset: { width: 0, height: 5 },
          elevation: inactive ? 0 : 6,
        },
        style,
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityHint={accessibilityHint}
        accessibilityState={{ disabled: inactive, busy: loading }}
        disabled={inactive}
        onPress={onPress}
        // NativeWind drops function styles on Pressable; opt out so this style applies.
        cssInterop={false}
        style={({ pressed }) => ({ flex: 1, borderRadius: radius, opacity: pressed ? 0.88 : 1 })}
      >
        <LinearGradient
          colors={disabled && !loading ? ["#9DB0CF", "#8FA3C5"] : gradients.button}
          start={{ x: 0, y: 0.3 }}
          end={{ x: 1, y: 0.7 }}
          style={{
            flex: 1,
            minHeight: height,
            borderRadius: radius,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 12,
            paddingHorizontal: 20,
          }}
        >
          {loading ? <ActivityIndicator color="#FFFFFF" /> : null}
          <Text style={{ fontFamily: fontFamily.poppinsBold, fontSize, color: "#FFFFFF", textAlign: "center" }}>
            {label}
          </Text>
          {loading ? null : trailingIcon}
        </LinearGradient>
      </Pressable>
    </View>
  );
}

