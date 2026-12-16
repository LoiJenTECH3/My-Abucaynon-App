import { LinearGradient } from "expo-linear-gradient";
import { useState, type ReactNode } from "react";
import { Pressable, type AccessibilityProps, type StyleProp, type ViewStyle } from "react-native";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from "react-native-reanimated";

import { radii } from "@/theme";
import { bevelBorder, cardFace, cardFacePressed, cardShadow, pressedShadow } from "@/theme/elevation";

const SPRING = { damping: 18, stiffness: 320, mass: 0.6 };

/**
 * A raised, beveled card that is one big button. It has a white-to-blue gradient face,
 * a light top edge and a shaded bottom edge, and it springs down a little when pressed
 * (no movement when Reduce Motion is on; the face still darkens).
 * `style` lays out the content; `containerStyle` sizes the card (e.g. `flex: 1` in a grid).
 */
export function PressableCard({
  children,
  onPress,
  style,
  containerStyle,
  disabled,
  ...a11y
}: AccessibilityProps & {
  children: ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  containerStyle?: StyleProp<ViewStyle>;
  disabled?: boolean;
}) {
  const reduceMotion = useReducedMotion();
  const scale = useSharedValue(1);
  const [pressed, setPressed] = useState(false);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));

  return (
    <Pressable
      {...a11y}
      accessibilityRole={a11y.accessibilityRole ?? "button"}
      disabled={disabled}
      onPress={onPress}
      onPressIn={() => {
        setPressed(true);
        if (!reduceMotion) scale.set(withSpring(0.97, SPRING));
      }}
      onPressOut={() => {
        setPressed(false);
        if (!reduceMotion) scale.set(withSpring(1, SPRING));
      }}
      // NativeWind drops some Pressable styles; opt out so this style applies.
      cssInterop={false}
      style={containerStyle}
    >
      <Animated.View style={[{ flexGrow: 1 }, animated]}>
        <LinearGradient
          colors={pressed ? cardFacePressed : cardFace}
          start={{ x: 0, y: 0 }}
          end={{ x: 0, y: 1 }}
          style={[{ flexGrow: 1, borderRadius: radii.lg }, bevelBorder, pressed ? pressedShadow : cardShadow, style]}
        >
          {children}
        </LinearGradient>
      </Animated.View>
    </Pressable>
  );
}
