import Svg, { Path } from "react-native-svg";

/**
 * A folding table (furniture), drawn in lucide's style: 24×24 grid, round caps
 * and joins, stroke only. Lucide has no furniture table (its `Table` is a grid).
 */
export function TableIcon({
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
      {/* Tabletop (seen slightly from the front), its edge, then two splayed legs. */}
      <Path d="M3 8h18l-2-3H5z" />
      <Path d="M3 8v2h18V8" />
      <Path d="M6 10 4.5 19" />
      <Path d="M18 10l1.5 9" />
      <Path d="M8 10l1 5" />
      <Path d="M16 10l-1 5" />
    </Svg>
  );
}
