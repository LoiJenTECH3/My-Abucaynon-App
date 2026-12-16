import { LinearGradient } from "expo-linear-gradient";
import type { ComponentType } from "react";
import { View } from "react-native";

import { mixColor } from "@/theme/elevation";

type IconComponent = ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;

/**
 * Raised icon tile: a gradient from the light tint to a deeper shade of the icon
 * color, a bright top edge, a darker bottom edge and a colored shadow.
 */
export function IconTile({
  icon: Icon,
  color,
  tint,
  size = 48,
}: {
  icon: IconComponent;
  /** Glyph color (≥3:1 on the tile). */
  color: string;
  /** Light tile tint. */
  tint: string;
  size?: number;
}) {
  const radius = Math.round(size * 0.3);
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        shadowColor: color,
        shadowOpacity: 0.28,
        shadowRadius: 6,
        shadowOffset: { width: 0, height: 3 },
        elevation: 3,
      }}
    >
      <LinearGradient
        colors={[mixColor(tint, "#FFFFFF", 0.55), tint, mixColor(tint, color, 0.22)]}
        start={{ x: 0.15, y: 0 }}
        end={{ x: 0.85, y: 1 }}
        style={{
          flex: 1,
          borderRadius: radius,
          alignItems: "center",
          justifyContent: "center",
          borderWidth: 1,
          borderTopColor: "rgba(255,255,255,0.95)",
          borderLeftColor: "rgba(255,255,255,0.6)",
          borderRightColor: mixColor(tint, color, 0.25),
          borderBottomColor: mixColor(tint, color, 0.4),
          borderBottomWidth: 2,
        }}
      >
        <Icon size={Math.round(size * 0.55)} color={color} strokeWidth={2.25} />
      </LinearGradient>
    </View>
  );
}
