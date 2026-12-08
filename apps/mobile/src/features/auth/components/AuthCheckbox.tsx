import { Check } from "lucide-react-native";
import { Pressable, Text, View } from "react-native";

import { colors } from "@/theme";

type Props = {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
};

/** Square checkbox with its label; the whole row is the 48dp tap target. */
export function AuthCheckbox({ label, checked, onChange }: Props) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      accessibilityLabel={label}
      onPress={() => onChange(!checked)}
      hitSlop={4}
      className="min-h-[48px] flex-row items-center gap-[10px] pr-2"
    >
      <View
        className="h-[26px] w-[26px] items-center justify-center rounded-[6px]"
        style={{
          backgroundColor: checked ? colors.primary : colors.background,
          borderWidth: checked ? 0 : 2,
          borderColor: colors["field-border"],
        }}
      >
        {checked ? <Check size={19} color="#FFFFFF" strokeWidth={3} /> : null}
      </View>
      <Text className="font-inter-medium text-[17px] leading-[24px] text-ink">{label}</Text>
    </Pressable>
  );
}
