import { Search, X } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Pressable, TextInput, View } from "react-native";

import { colors, radii, spacing, typography } from "@/theme";

/** Search box with a magnifier icon and a clear button (label kept for screen readers). */
export function SearchBar({
  value,
  onChange,
  label,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
  placeholder?: string;
}) {
  const { t } = useTranslation();
  return (
    <View
      style={{
        minHeight: 56,
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.sm,
        paddingLeft: spacing.md,
        borderRadius: radii.lg,
        borderWidth: 1.5,
        borderColor: colors["field-border"],
        backgroundColor: colors.background,
      }}
    >
      <Search size={22} color={colors.navy} />
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={colors.placeholder}
        returnKeyType="search"
        autoCorrect={false}
        style={[typography.body, { flex: 1, minHeight: 52, color: colors["text-primary"] }]}
      />
      {value ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("common.clearSearch")}
          onPress={() => onChange("")}
          cssInterop={false}
          style={({ pressed }) => ({
            width: 48,
            height: 48,
            alignItems: "center",
            justifyContent: "center",
            opacity: pressed ? 0.6 : 1,
          })}
        >
          <X size={20} color={colors["text-secondary"]} />
        </Pressable>
      ) : null}
    </View>
  );
}
