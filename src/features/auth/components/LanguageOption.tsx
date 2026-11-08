import { Check } from "lucide-react-native";
import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";

import { colors, fontFamily } from "@/theme";

type Props = {
  label: string;
  flag: ReactNode;
  selected: boolean;
  onPress: () => void;
};

/**
 * Language button from the language-picker mockup: white rounded, outlined button
 * with a round flag and the language name. Selected = blue border + filled blue
 * check on the right; unselected = grey-blue border only (no check, as in the mockup).
 */
export function LanguageOption({ label, flag, selected, onPress }: Props) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      // NativeWind drops function styles on Pressable; opt out so this style applies.
      cssInterop={false}
      style={({ pressed }) => ({
        // Sizes measured from design/Language-picker.png (scaled to a 393pt phone).
        minHeight: 73,
        flexDirection: "row",
        alignItems: "center",
        paddingLeft: 34,
        paddingRight: 24,
        paddingVertical: 12,
        borderRadius: 19,
        // Clearly visible outline on both, so each choice reads as its own button.
        borderWidth: selected ? 2 : 1.5,
        borderColor: selected ? colors["primary-light"] : colors["field-border"],
        backgroundColor: "#FFFFFF",
        shadowColor: "#2A4D8F",
        shadowOpacity: selected ? 0.14 : 0.08,
        shadowRadius: 10,
        shadowOffset: { width: 0, height: 3 },
        elevation: selected ? 3 : 2,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      {flag}
      <Text
        style={{
          flex: 1,
          marginLeft: 32,
          fontFamily: fontFamily.poppinsSemiBold,
          fontSize: 21,
          color: colors.navy,
          includeFontPadding: false,
        }}
      >
        {label}
      </Text>
      {selected ? (
        <View
          style={{
            width: 32,
            height: 32,
            borderRadius: 16,
            backgroundColor: colors["primary-light"],
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Check size={19} color="#FFFFFF" strokeWidth={3} />
        </View>
      ) : null}
    </Pressable>
  );
}
