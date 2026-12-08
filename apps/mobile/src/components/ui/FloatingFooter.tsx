import type { ReactNode } from "react";
import { View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { radii, spacing } from "@/theme";

import { GlassSurface } from "./GlassSurface";

/**
 * A glass action bar floating at the bottom of the screen, above the native
 * tab bar (the bottom safe area includes it). Content scrolls behind it, so
 * give the scroll view `paddingBottom` of the reported height.
 */
export function FloatingFooter({ children, onHeight }: { children: ReactNode; onHeight: (height: number) => void }) {
  return (
    <SafeAreaView
      edges={["bottom"]}
      pointerEvents="box-none"
      style={{ position: "absolute", left: 0, right: 0, bottom: 0 }}
      onLayout={(e) => onHeight(e.nativeEvent.layout.height)}
    >
      <View pointerEvents="box-none" style={{ paddingHorizontal: spacing.screenX, paddingBottom: spacing.sm }}>
        <GlassSurface style={{ borderRadius: radii.lg + 8, padding: spacing.sm }}>{children}</GlassSurface>
      </View>
    </SafeAreaView>
  );
}
