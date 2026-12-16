import { LinearGradient } from "expo-linear-gradient";
import type { ReactNode } from "react";
import type { ViewProps } from "react-native";

import { radii, spacing } from "@/theme";
import { bevelBorder, cardFace, cardShadow } from "@/theme/elevation";

/** Raised card (design system: Service / Info Card): white-to-blue face, beveled edges, soft shadow. */
export function Card({ children, style, ...rest }: ViewProps & { children: ReactNode }) {
  return (
    <LinearGradient
      {...rest}
      colors={cardFace}
      start={{ x: 0, y: 0 }}
      end={{ x: 0, y: 1 }}
      style={[{ borderRadius: radii.lg, padding: spacing.md }, bevelBorder, cardShadow, style]}
    >
      {children}
    </LinearGradient>
  );
}
