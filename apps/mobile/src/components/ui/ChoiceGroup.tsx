import { Check } from "lucide-react-native";
import { Pressable, Text, View } from "react-native";

import { colors, radii, spacing, typography } from "@/theme";

type Option<T extends string | number> = { value: T; label: string };

/**
 * Big, tappable single-choice buttons (radio semantics). Easier for seniors
 * than a dropdown. `columns` sets how many sit on one row.
 */
export function ChoiceGroup<T extends string | number>({
  label,
  options,
  value,
  onChange,
  error,
  columns = 2,
}: {
  label: string;
  options: Option<T>[];
  value: T | undefined;
  onChange: (value: T) => void;
  error?: string;
  columns?: number;
}) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ gap: spacing.xs }}>
      <Text style={[typography.label, { color: colors.ink }]}>{label}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
        {options.map((o) => {
          const selected = o.value === value;
          return (
            <Pressable
              key={String(o.value)}
              accessibilityRole="radio"
              accessibilityLabel={o.label}
              accessibilityState={{ checked: selected }}
              onPress={() => onChange(o.value)}
              cssInterop={false}
              style={({ pressed }) => ({
                flexGrow: 1,
                flexBasis: `${Math.floor(100 / columns) - 4}%`,
                minHeight: 52,
                borderRadius: radii.md,
                borderWidth: 2,
                borderColor: selected ? colors["primary-light"] : error ? colors.error : colors["field-border"],
                backgroundColor: selected ? colors["primary-surface"] : pressed ? colors.surface : colors.background,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                gap: spacing.xs,
                paddingHorizontal: spacing.sm,
              })}
            >
              {selected ? <Check size={20} color={colors.primary} strokeWidth={3} /> : null}
              <Text style={[typography.label, { color: selected ? colors.primary : colors.ink, textAlign: "center" }]}>
                {o.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {error ? (
        <Text accessibilityRole="alert" style={[typography.caption, { color: colors.error }]}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}
