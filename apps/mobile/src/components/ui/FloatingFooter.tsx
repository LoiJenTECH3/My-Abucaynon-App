import type { ReactNode } from "react";
import { View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useSideGutters } from "@/lib/layout";
import { radii, spacing } from "@/theme";

import { FloatingSurface } from "./FloatingSurface";

/**
 * A solid action bar floating at the bottom of the screen, above the native
 * tab bar (the bottom safe area includes it). Content scrolls behind it, so
 * give the scroll view `paddingBottom` of the reported height.
 */
export function FloatingFooter({ children, onHeight }: { children: ReactNode; onHeight: (height: number) => void }) {
  const gutters = useSideGutters();
  return (
    <SafeAreaView
      edges={["bottom"]}
      pointerEvents="box-none"
      style={{ position: "absolute", left: 0, right: 0, bottom: 0 }}
      onLayout={(e) => onHeight(e.nativeEvent.layout.height)}
    >
      <View pointerEvents="box-none" style={{ ...gutters, paddingBottom: spacing.sm }}>
        <FloatingSurface style={{ borderRadius: radii.lg + 8, padding: spacing.sm }}>{children}</FloatingSurface>
      </View>
    </SafeAreaView>
  );
}
