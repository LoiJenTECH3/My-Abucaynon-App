import { useEffect } from "react";
import { View } from "react-native";
import Animated, {
  Easing,
  interpolate,
  interpolateColor,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle } from "react-native-svg";

import { colors } from "@/theme";

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/** Philippine-flag / barangay-seal colors from the design system. */
const BLUE = colors["primary-light"] ?? "#1976D2";
const RED = colors.error ?? "#D32F2F";
const YELLOW = colors.accent ?? "#FFC107";
const TRACK = "#E3E8F1";

/**
 * One "beat": the arc grows then shrinks. Each beat shows one color, so a full
 * blue → red → yellow cycle (3 beats = 2.4s) fits inside the 2.5s splash.
 */
const BEAT_MS = 800;
const SPIN_MS = 1000;

/** Hold each color for most of a beat, then blend into the next while the arc shrinks. */
const COLOR_STOPS = [0, 0.6, 1, 1.6, 2, 2.6, 3];
const COLOR_VALUES = [BLUE, BLUE, RED, RED, YELLOW, YELLOW, BLUE];

/** Shortest and longest visible arc, as a share of the circle. */
const MIN_ARC = 0.1;
const MAX_ARC = 0.72;

/**
 * Splash loading spinner: a rounded arc that spins, "breathes" (grows and shrinks),
 * and cycles blue → red → yellow, with a matching center dot that pulses on each beat.
 * Decorative; pair it with a visible "Loading..." label (which carries the a11y role).
 * Uses `.get()` / `.set()` on shared values for React Compiler compatibility.
 */
export function Spinner({ size = 52, stroke = 6 }: { size?: number; stroke?: number }) {
  const spin = useSharedValue(0); // 0 → 1 per revolution
  const beat = useSharedValue(0); // 0 → 1 → 0 per beat (arc length + dot pulse)
  const hue = useSharedValue(0); // 0 → 3 across three beats (blue, red, yellow)

  useEffect(() => {
    spin.set(withRepeat(withTiming(1, { duration: SPIN_MS, easing: Easing.linear }), -1, false));
    beat.set(
      withRepeat(
        withTiming(1, { duration: BEAT_MS / 2, easing: Easing.inOut(Easing.cubic) }),
        -1,
        true,
      ),
    );
    hue.set(withRepeat(withTiming(3, { duration: BEAT_MS * 3, easing: Easing.linear }), -1, false));
  }, [spin, beat, hue]);

  const r = (size - stroke) / 2;
  const circumference = 2 * Math.PI * r;
  const dotSize = Math.round(size * 0.2);

  const spinStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${spin.get() * 360}deg` }],
  }));

  const arcProps = useAnimatedProps(() => {
    const visible = interpolate(beat.get(), [0, 1], [MIN_ARC, MAX_ARC]);
    return {
      strokeDashoffset: circumference * (1 - visible),
      stroke: interpolateColor(hue.get(), COLOR_STOPS, COLOR_VALUES),
    };
  });

  const dotStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(hue.get(), COLOR_STOPS, COLOR_VALUES),
    transform: [{ scale: interpolate(beat.get(), [0, 1], [0.55, 1]) }],
    opacity: interpolate(beat.get(), [0, 1], [0.6, 1]),
  }));

  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}
    >
      <Animated.View style={[{ position: "absolute", width: size, height: size }, spinStyle]}>
        <Svg width={size} height={size}>
          <Circle cx={size / 2} cy={size / 2} r={r} stroke={TRACK} strokeWidth={stroke} fill="none" />
          <AnimatedCircle
            cx={size / 2}
            cy={size / 2}
            r={r}
            strokeWidth={stroke}
            strokeLinecap="round"
            fill="none"
            strokeDasharray={`${circumference} ${circumference}`}
            animatedProps={arcProps}
          />
        </Svg>
      </Animated.View>
      <Animated.View
        style={[{ width: dotSize, height: dotSize, borderRadius: dotSize / 2 }, dotStyle]}
      />
    </View>
  );
}
