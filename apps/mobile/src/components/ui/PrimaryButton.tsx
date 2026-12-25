import { LinearGradient } from "expo-linear-gradient";
import type { ReactNode } from "react";
import { ActivityIndicator, Pressable, Text, View, type ViewStyle } from "react-native";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from "react-native-reanimated";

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
  /** For E2E tests (Maestro `id`). */
  testID?: string;
};

const SPRING = { damping: 18, stiffness: 320, mass: 0.6 };

/**
 * Pill button with the blue gradient (design system: Primary). Min 56dp tall.
 * A gloss on the top half and a shaded bottom edge make it look raised; it
 * springs down when pressed (not with Reduce Motion).
 */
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
  testID,
}: Props) {
  const radius = height / 2;
  const inactive = disabled || loading;
  const reduceMotion = useReducedMotion();
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return (
    <View
      className={className}
      style={[
        {
          minHeight: height,
          borderRadius: radius,
          shadowColor: "#0A47D8",
          shadowOpacity: inactive ? 0 : 0.38,
          shadowRadius: 14,
          shadowOffset: { width: 0, height: 7 },
          elevation: inactive ? 0 : 8,
        },
        style,
      ]}
    >
      <Animated.View style={[{ flex: 1, borderRadius: radius }, animated]}>
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityHint={accessibilityHint}
        accessibilityState={{ disabled: inactive, busy: loading }}
        disabled={inactive}
        onPress={onPress}
        onPressIn={() => {
          if (!reduceMotion) scale.set(withSpring(0.96, SPRING));
        }}
        onPressOut={() => {
          if (!reduceMotion) scale.set(withSpring(1, SPRING));
        }}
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
            borderWidth: 1,
            borderTopColor: "rgba(255,255,255,0.45)",
            borderLeftColor: "rgba(255,255,255,0.2)",
            borderRightColor: "rgba(0,0,40,0.15)",
            borderBottomColor: "rgba(0,0,40,0.3)",
            borderBottomWidth: 2,
            overflow: "hidden",
          }}
        >
          {/* Gloss: light falls on the top half of the pill. */}
          <LinearGradient
            pointerEvents="none"
            colors={["rgba(255,255,255,0.32)", "rgba(255,255,255,0.04)"]}
            style={{ position: "absolute", top: 0, left: 0, right: 0, height: "52%" }}
          />
          {loading ? <ActivityIndicator color="#FFFFFF" /> : null}
          <Text style={{ fontFamily: fontFamily.poppinsBold, fontSize, color: "#FFFFFF", textAlign: "center" }}>
            {label}
          </Text>
          {loading ? null : trailingIcon}
        </LinearGradient>
      </Pressable>
      </Animated.View>
    </View>
  );
}

