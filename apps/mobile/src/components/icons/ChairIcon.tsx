import Svg, { Path } from "react-native-svg";

/**
 * A plastic monobloc chair (front view), drawn in lucide's style: 24×24 grid,
 * round caps and joins, stroke only. Lucide's `Armchair` looks like a sofa.
 */
export function ChairIcon({
  size = 24,
  color = "currentColor",
  strokeWidth = 2,
}: {
  size?: number;
  color?: string;
  strokeWidth?: number;
}) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {/* Rounded backrest with its two slots. */}
      <Path d="M7 12V6a3 3 0 0 1 3-3h4a3 3 0 0 1 3 3v6" />
      <Path d="M10.5 6v2.5" />
      <Path d="M13.5 6v2.5" />
      {/* Armrests. */}
      <Path d="M7 9.5H5.5a1 1 0 0 0-1 1V12" />
      <Path d="M17 9.5h1.5a1 1 0 0 1 1 1V12" />
      {/* Seat, then splayed front and back legs. */}
      <Path d="M3.5 12h17l-1.5 2.5H5z" />
      <Path d="M6 14.5 4.5 21" />
      <Path d="M18 14.5l1.5 6.5" />
      <Path d="M9.5 14.5 9 18.5" />
      <Path d="M14.5 14.5l.5 4" />
    </Svg>
  );
}
