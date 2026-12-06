import Svg, { Defs, LinearGradient, Path, Stop } from "react-native-svg";

export const SPLASH_WAVES_HEIGHT = 200;

/**
 * Yellow + blue ribbons at the bottom of the Splash screen. Curves traced from
 * design/Authentication-Flow.png; viewBox is 393×200 (bottom 200pt of the screen).
 */
export function SplashWaves({
  height = SPLASH_WAVES_HEIGHT,
  width = "100%",
}: {
  height?: number;
  /** Pass the screen width when the parent has side padding, so the waves reach both edges. */
  width?: number | `${number}%`;
}) {
  return (
    <Svg
      width={width}
      height={height}
      viewBox="0 0 393 200"
      preserveAspectRatio="none"
      style={{ position: "absolute", left: 0, right: 0, bottom: 0 }}
    >
      <Defs>
        <LinearGradient id="yellow" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#F9B300" />
          <Stop offset="0.45" stopColor="#FCAC09" />
          <Stop offset="0.8" stopColor="#FFC20E" />
          <Stop offset="1" stopColor="#F8AE00" />
        </LinearGradient>
        <LinearGradient id="blue" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#0839E8" />
          <Stop offset="1" stopColor="#0058F2" />
        </LinearGradient>
      </Defs>
      <Path
        d="M0 96 C 50 100 100 138 150 140 C 225 142 300 72 393 64 L393 200 L0 200 Z"
        fill="url(#yellow)"
      />
      <Path
        d="M0 130 C 40 124 140 138 230 156 C 300 160 345 128 393 125 L393 200 L0 200 Z"
        fill="url(#blue)"
      />
      {/* darker folds in the ribbon */}
      <Path d="M0 130 C 40 124 90 132 150 142 L 110 200 L0 200 Z" fill="#0026B0" opacity={0.55} />
      <Path d="M150 142 C 190 150 210 154 230 156 L 300 200 L 170 200 Z" fill="#0028C8" opacity={0.35} />
    </Svg>
  );
}
