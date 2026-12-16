import { ScrollView, Pressable, Text } from "react-native";

import { colors, radii, spacing, typography } from "@/theme";

/** Horizontal single-select filter (tab-like semantics, 48dp tall). */
export function FilterChips<T extends string>({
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
    <ScrollView
      horizontal
      // A sideways chip row never needs the tab-bar inset; leave it to the page list.
      contentInsetAdjustmentBehavior="never"
      showsHorizontalScrollIndicator={false}
      accessibilityRole="tablist"
      accessibilityLabel={label}
      contentContainerStyle={{ gap: spacing.sm, paddingVertical: 2 }}
    >
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={o.label}
            onPress={() => onChange(o.value)}
            cssInterop={false}
            style={({ pressed }) => ({
              minHeight: 48,
              paddingHorizontal: spacing.md,
              borderRadius: radii.pill,
              justifyContent: "center",
              borderWidth: 1.5,
              borderColor: selected ? colors.primary : colors.border,
              backgroundColor: selected ? colors.primary : pressed ? colors["primary-surface"] : colors.background,
            })}
          >
            <Text style={[typography.label, { color: selected ? "#FFFFFF" : colors.navy }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
