import type { ReactNode } from "react";
import { View, type ViewProps } from "react-native";

import { colors, radii, spacing } from "@/theme";

/** White card with a soft border and shadow (design system: Service / Info Card). */
export function Card({ children, style, ...rest }: ViewProps & { children: ReactNode }) {
  return (
    <View
      {...rest}
      style={[
        {
          backgroundColor: colors.background,
          borderRadius: radii.lg,
          borderWidth: 1,
          borderColor: colors.border,
          padding: spacing.md,
          shadowColor: "#0D47A1",
          shadowOpacity: 0.08,
          shadowRadius: 10,
          shadowOffset: { width: 0, height: 3 },
          elevation: 2,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}
