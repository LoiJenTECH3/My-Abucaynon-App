import type { ReactNode } from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";

import { colors } from "@/theme";

/**
 * A solid white surface with a border and a soft shadow, for controls that float
 * above scrolling content (bottom bars, pinned panels, floating buttons). Opaque
 * on purpose: text on it always stays readable.
 */
export function FloatingSurface({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View
      style={[
        {
          backgroundColor: colors.background,
          borderWidth: 1,
          borderColor: colors.border,
          shadowColor: "#0B1468",
          shadowOpacity: 0.12,
          shadowRadius: 12,
          shadowOffset: { width: 0, height: 4 },
          elevation: 6,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}
