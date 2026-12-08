import Svg, { Circle, ClipPath, Defs, G, Polygon, Rect } from "react-native-svg";

/**
 * Round flag badges for the language picker (simplified for small sizes).
 * Each flag is clipped to a circle with a thin light ring, as in the mockup.
 */

export function UsFlagIcon({ size = 36 }: { size?: number }) {
  const stripe = 36 / 13;
  return (
    <Svg width={size} height={size} viewBox="0 0 36 36" accessible={false}>
      <Defs>
        <ClipPath id="us-circle">
          <Circle cx="18" cy="18" r="18" />
        </ClipPath>
      </Defs>
      <G clipPath="url(#us-circle)">
        <Rect width="36" height="36" fill="#FFFFFF" />
        {Array.from({ length: 7 }, (_, i) => (
          <Rect key={i} y={i * 2 * stripe} width="36" height={stripe} fill="#D22F27" />
        ))}
        <Rect width="18" height={stripe * 7} fill="#1E3A8A" />
        {[4, 9, 14].map((x) =>
          [4, 9.5, 15].map((y) => <Circle key={`${x}-${y}`} cx={x} cy={y} r="1.1" fill="#FFFFFF" />),
        )}
      </G>
      <Circle cx="18" cy="18" r="17.5" fill="none" stroke="#E0E6F2" strokeWidth="1" />
    </Svg>
  );
}

export function PhFlagIcon({ size = 36 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 36 36" accessible={false}>
      <Defs>
        <ClipPath id="ph-circle">
          <Circle cx="18" cy="18" r="18" />
        </ClipPath>
      </Defs>
      <G clipPath="url(#ph-circle)">
        <Rect width="36" height="18" fill="#0038A8" />
        <Rect y="18" width="36" height="18" fill="#CE1126" />
        <Polygon points="0,0 22,18 0,36" fill="#FFFFFF" />
        {/* sun and three stars */}
        <Circle cx="7.5" cy="18" r="3.4" fill="#FCD116" />
        <Circle cx="2.6" cy="5.2" r="1.2" fill="#FCD116" />
        <Circle cx="2.6" cy="30.8" r="1.2" fill="#FCD116" />
        <Circle cx="17.6" cy="18" r="1.2" fill="#FCD116" />
      </G>
      <Circle cx="18" cy="18" r="17.5" fill="none" stroke="#E0E6F2" strokeWidth="1" />
    </Svg>
  );
}
