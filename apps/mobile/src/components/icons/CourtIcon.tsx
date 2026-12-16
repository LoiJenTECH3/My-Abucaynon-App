import Svg, { Circle, Path, Rect } from "react-native-svg";

/**
 * A basketball court seen from above, drawn in lucide's style: 24×24 grid,
 * round caps and joins, stroke only. The curved three-point lines tell it
 * apart from a soccer pitch.
 */
export function CourtIcon({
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
      <Rect x={2} y={5} width={20} height={14} rx={2} />
      {/* Half-court line and center circle. */}
      <Path d="M12 5v14" />
      <Circle cx={12} cy={12} r={2.5} />
      {/* Three-point arcs at each end. */}
      <Path d="M2 7.5a4.5 4.5 0 0 1 0 9" />
      <Path d="M22 7.5a4.5 4.5 0 0 0 0 9" />
    </Svg>
  );
}
