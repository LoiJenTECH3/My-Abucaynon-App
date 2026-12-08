import { Image, type ImageSource } from "expo-image";
import { useEffect } from "react";
import { View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  interpolate,
  interpolateColor,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle, Path } from "react-native-svg";

import { colors } from "@/theme";

/** Philippine-flag / barangay-seal colors from the design system. */
const BLUE = colors["primary-light"] ?? "#1976D2";
const RED = colors.error ?? "#D32F2F";
const YELLOW = colors.accent ?? "#FFC107";
const TRACK = "#E3E8F1";

/** Three arcs, one per color, spaced evenly around the ring (120° apart). */
const ARC_COLORS = [BLUE, RED, YELLOW];
/** Each arc's length; the remaining 20° per third is a gap showing the grey track. */
const ARC_DEGREES = 100;
/** Small pieces per arc that make its fading tail; more = smoother fade. */
const SEGMENTS = 24;
/** Tail strength at its faintest (0 = track grey, 1 = full color). */
const TAIL_MIN = 0.05;

/** One full turn at constant speed. */
const SPIN_MS = 1100;
/** Center dot fades blue → red → yellow → blue once per loop. */
const COLOR_MS = 2400;
const PULSE_MS = 800;

/** The OS "reduce motion" setting would freeze a loader, which looks like a hung app. */
const ALWAYS = ReduceMotion.Never;

type Rgb = [number, number, number];

function hexToRgb(hex: string): Rgb {
  const n = parseInt(hex.replace("#", ""), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/**
 * `color` faded toward the grey track by strength t ∈ [0, 1]. Blending colors
 * (instead of opacity) keeps the slightly overlapping pieces free of dark seams.
 */
function fade(color: string, t: number) {
  const a = hexToRgb(TRACK);
  const b = hexToRgb(color);
  const [R, G, B] = [0, 1, 2].map((k) => Math.round(a[k] + (b[k] - a[k]) * t));
  return `rgb(${R}, ${G}, ${B})`;
}

/** SVG arc on a circle (center c, radius r) from a0 to a1 degrees, 0 = 12 o'clock, clockwise. */
function arcPath(c: number, r: number, a0: number, a1: number) {
  const rad = (a: number) => ((a - 90) * Math.PI) / 180;
  const large = a1 - a0 > 180 ? 1 : 0;
  return `M ${c + r * Math.cos(rad(a0))} ${c + r * Math.sin(rad(a0))} A ${r} ${r} 0 ${large} 1 ${
    c + r * Math.cos(rad(a1))
  } ${c + r * Math.sin(rad(a1))}`;
}

/** The developer logo shown in the middle of the splash spinner (192px). */
export const DEVELOPER_LOGO = require("@/assets/images/auth/loijentech-logo.png") as number;

/**
 * The app's loading spinner (Splash, and every loading state): three arcs (blue, red, yellow) chase each other around
 * the ring at a steady speed, forever. Each arc has a bright rounded head and a
 * tail that fades into the grey track. A center dot fades through the same three
 * colors and gently pulses.
 *
 * The arcs are static SVG; only the View rotation and the dot are animated, which
 * Reanimated runs natively on every device. Decorative; pair it with a visible
 * "Loading..." label (which carries the a11y role).
 * Uses `.get()` / `.set()` on shared values for React Compiler compatibility.
 *
 * Pass `logo` to show a round logo in the middle instead of the dot. The logo
 * stays upright (it sits outside the rotating ring), is clipped to a circle,
 * and leaves a small white gap inside the ring.
 */
export function Spinner({
  size = 52,
  stroke = 6,
  logo,
}: {
  size?: number;
  stroke?: number;
  logo?: ImageSource | number;
}) {
  const spin = useSharedValue(0); // 0 → 1 per turn, linear, forever
  const hue = useSharedValue(0); // 0 → 3 per color loop
  const pulse = useSharedValue(0); // 0 → 1 → 0

  useEffect(() => {
    spin.set(
      withRepeat(
        withTiming(1, { duration: SPIN_MS, easing: Easing.linear, reduceMotion: ALWAYS }),
        -1,
        false,
        undefined,
        ALWAYS,
      ),
    );
    hue.set(
      withRepeat(
        withTiming(3, { duration: COLOR_MS, easing: Easing.linear, reduceMotion: ALWAYS }),
        -1,
        false,
        undefined,
        ALWAYS,
      ),
    );
    pulse.set(
      withRepeat(
        withTiming(1, {
          duration: PULSE_MS / 2,
          easing: Easing.inOut(Easing.quad),
          reduceMotion: ALWAYS,
        }),
        -1,
        true,
        undefined,
        ALWAYS,
      ),
    );
    return () => {
      cancelAnimation(spin);
      cancelAnimation(hue);
      cancelAnimation(pulse);
    };
  }, [spin, hue, pulse]);

  const c = size / 2;
  const r = (size - stroke) / 2;
  const dotSize = Math.round(size * 0.2);
  /** Inside diameter of the ring minus a 4pt gap on each side. */
  const logoSize = Math.max(0, size - stroke * 2 - 8);
  const step = ARC_DEGREES / SEGMENTS;

  const spinStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${spin.get() * 360}deg` }],
  }));

  const dotStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(hue.get(), [0, 1, 2, 3], [BLUE, RED, YELLOW, BLUE]),
    transform: [{ scale: interpolate(pulse.get(), [0, 1], [0.55, 1]) }],
    opacity: interpolate(pulse.get(), [0, 1], [0.7, 1]),
  }));

  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}
    >
      <Animated.View style={[{ position: "absolute", width: size, height: size }, spinStyle]}>
        <Svg width={size} height={size}>
          <Circle cx={c} cy={c} r={r} stroke={TRACK} strokeWidth={stroke} fill="none" />
          {ARC_COLORS.map((color, arc) => {
            const start = arc * 120;
            return Array.from({ length: SEGMENTS }, (_, i) => {
              const p = i / (SEGMENTS - 1); // 0 = tail, 1 = head (clockwise = spin direction)
              const a0 = start + i * step;
              const a1 = start + Math.min((i + 1) * step + 0.8, ARC_DEGREES);
              return (
                <Path
                  key={`${arc}-${i}`}
                  d={arcPath(c, r, a0, a1)}
                  stroke={fade(color, TAIL_MIN + (1 - TAIL_MIN) * p * p)}
                  strokeWidth={stroke}
                  strokeLinecap={i === SEGMENTS - 1 ? "round" : "butt"}
                  fill="none"
                />
              );
            });
          })}
        </Svg>
      </Animated.View>
      {logo != null ? (
        <Image
          source={logo}
          style={{ width: logoSize, height: logoSize, borderRadius: logoSize / 2 }}
          contentFit="cover"
          accessible={false}
        />
      ) : (
        <Animated.View
          style={[{ width: dotSize, height: dotSize, borderRadius: dotSize / 2 }, dotStyle]}
        />
      )}
    </View>
  );
}
