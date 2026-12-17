import { CircleAlert } from "lucide-react-native";
import { useState, type ComponentRef, type Ref } from "react";
import { Text, TextInput, View, type TextInputProps } from "react-native";

import { colors, fontFamily, radii, spacing, typography } from "@/theme";

import { InfoButton } from "./InfoButton";

type Props = Omit<TextInputProps, "placeholderTextColor"> & {
  label: string;
  /** Already-translated error text. */
  error?: string;
  hint?: string;
  optionalLabel?: string;
  ref?: Ref<ComponentRef<typeof TextInput>>;
};

/**
 * Labelled text input: the label stays visible above the field (not a placeholder).
 * A `hint` sits behind an "i" next to the label; errors always show under the field.
 */
export function FormField({ label, error, hint, optionalLabel, style, ref, ...input }: Props) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: spacing.xs }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.xs, minHeight: hint ? 40 : undefined }}>
        <Text style={[typography.label, { color: colors.ink, flexShrink: 1 }]}>
          {label}
          {optionalLabel ? <Text style={{ color: colors["text-secondary"] }}>{` (${optionalLabel})`}</Text> : null}
        </Text>
        {hint ? <InfoButton title={label} body={hint} /> : null}
      </View>
      <TextInput
        ref={ref}
        accessibilityLabel={label}
        accessibilityHint={error ?? hint}
        placeholderTextColor={colors.placeholder}
        onFocus={(e) => {
          setFocused(true);
          input.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          input.onBlur?.(e);
        }}
        style={[
          {
            minHeight: 56,
            borderRadius: radii.md,
            borderWidth: 2,
            borderColor: error ? colors.error : focused ? colors["primary-light"] : colors["field-border"],
            backgroundColor: colors.background,
            paddingHorizontal: spacing.md,
            fontFamily: fontFamily.interMedium,
            fontSize: 18,
            color: colors.ink,
          },
          style,
        ]}
        {...input}
      />
      {error ? (
        <View accessibilityRole="alert" style={{ flexDirection: "row", gap: spacing.xs, alignItems: "flex-start" }}>
          <CircleAlert size={18} color={colors.error} strokeWidth={2.5} style={{ marginTop: 2 }} />
          <Text style={[typography.caption, { color: colors.error, flex: 1 }]}>{error}</Text>
        </View>
      ) : null}
    </View>
  );
}
