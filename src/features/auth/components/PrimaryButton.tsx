import { LinearGradient } from "expo-linear-gradient";
import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";

import { gradients } from "@/theme";

type Props = {
  label: string;
  onPress?: () => void;
  height?: number;
  trailingIcon?: ReactNode;
  className?: string;
};

/** Pill button with the blue left-to-right gradient used across the auth flow. */
export function PrimaryButton({ label, onPress, height = 66, trailingIcon, className }: Props) {
  const radius = height / 2;
  return (
    <View
      className={className}
      style={{
        height,
        borderRadius: radius,
        shadowColor: "#0A47D8",
        shadowOpacity: 0.3,
        shadowRadius: 10,
        shadowOffset: { width: 0, height: 5 },
        elevation: 6,
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={onPress}
        // NativeWind drops function styles on Pressable; opt out so this style applies.
        cssInterop={false}
        style={({ pressed }) => ({ flex: 1, borderRadius: radius, opacity: pressed ? 0.88 : 1 })}
      >
        <LinearGradient
          colors={gradients.button}
          locations={[0, 0.5, 1]}
          start={{ x: 0, y: 0.3 }}
          end={{ x: 1, y: 0.7 }}
          style={{
            flex: 1,
            borderRadius: radius,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 14,
          }}
        >
          <Text className="font-poppins-bold text-[24.5px] text-white">{label}</Text>
          {trailingIcon}
        </LinearGradient>
      </Pressable>
    </View>
  );
}
