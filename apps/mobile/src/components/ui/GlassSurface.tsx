import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from "expo-glass-effect";
import { useEffect, useState, type ReactNode } from "react";
import { AccessibilityInfo, Platform, View, type StyleProp, type ViewStyle } from "react-native";

import { colors } from "@/theme";

/** Checked once: the glass API exists (some iOS 26 betas crash without it) and the OS draws Liquid Glass. */
const GLASS_SUPPORTED = Platform.OS === "ios" && isGlassEffectAPIAvailable() && isLiquidGlassAvailable();

/** True when Liquid Glass should be drawn: supported, and the resident hasn't turned on Reduce Transparency. */
export function useLiquidGlass(): boolean {
  const [reduceTransparency, setReduceTransparency] = useState(false);
  useEffect(() => {
    if (!GLASS_SUPPORTED) return;
    let mounted = true;
    void AccessibilityInfo.isReduceTransparencyEnabled().then((on) => {
      if (mounted) setReduceTransparency(on);
    });
    const sub = AccessibilityInfo.addEventListener("reduceTransparencyChanged", setReduceTransparency);
    return () => {
      mounted = false;
      sub.remove();
    };
  }, []);
  return GLASS_SUPPORTED && !reduceTransparency;
}

/**
 * A floating control surface. On iOS 26+ it is Apple's Liquid Glass (content
 * behind it shows through, blurred); elsewhere, and with Reduce Transparency
 * on, it is a solid white card with a border, so text always stays readable.
 * Use it for controls that float above content (bars, pinned panels, floating
 * buttons), not for content cards.
 */
export function GlassSurface({
  children,
  style,
  interactive = false,
  variant = "clear",
  tint,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Glass reacts to touch (for buttons). Fixed at mount. */
  interactive?: boolean;
  /** "clear" is the most see-through Liquid Glass; "regular" is frostier and easier to read on busy content. */
  variant?: "clear" | "regular";
  /** Optional tint over the glass, e.g. a faint white to keep a label readable on photos. */
  tint?: string;
}) {
  const glass = useLiquidGlass();
  if (glass) {
    return (
      <GlassView
        glassEffectStyle={variant}
        isInteractive={interactive}
        tintColor={tint}
        colorScheme="light"
        style={[{ overflow: "hidden" }, style]}
      >
        {children}
      </GlassView>
    );
  }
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
