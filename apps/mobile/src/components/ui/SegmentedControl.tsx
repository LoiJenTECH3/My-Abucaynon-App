import { Pressable, Text, View } from "react-native";

import { colors, radii, spacing, typography } from "@/theme";

/** Big two- or three-way switch (e.g. Lost | Found). Tab semantics, 48dp+ tall. */
export function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={label}
      style={{
        flexDirection: "row",
        gap: spacing.xs,
        padding: 4,
        borderRadius: radii.lg,
        backgroundColor: colors.background,
        borderWidth: 1,
        borderColor: colors.border,
      }}
    >
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={option.label}
            onPress={() => onChange(option.value)}
            cssInterop={false}
            style={({ pressed }) => ({
              flex: 1,
              minHeight: 48,
              alignItems: "center",
              justifyContent: "center",
              paddingHorizontal: spacing.sm,
              borderRadius: radii.md,
              backgroundColor: selected ? colors.primary : pressed ? colors["primary-surface"] : "transparent",
            })}
          >
            <Text style={[typography.button, { color: selected ? "#FFFFFF" : colors.navy, textAlign: "center" }]}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
