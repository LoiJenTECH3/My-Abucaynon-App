import { Check, ChevronDown, CircleAlert, X } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { FlatList, Modal, Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { colors, radii, spacing, typography } from "@/theme";

/**
 * Dropdown-style field: shows the choice like a text field; tapping opens a
 * full-screen list of big options (easier than a native picker wheel).
 */
export function SelectField<T extends string | number>({
  label,
  options,
  value,
  onChange,
  placeholder,
  error,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T | undefined;
  onChange: (value: T) => void;
  placeholder?: string;
  error?: string;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const current = options.find((o) => o.value === value);

  return (
    <View style={{ gap: spacing.xs }}>
      <Text style={[typography.label, { color: colors.ink }]}>{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${current?.label ?? placeholder ?? ""}`}
        accessibilityHint={error ?? t("select.hint")}
        onPress={() => setOpen(true)}
        cssInterop={false}
        style={({ pressed }) => ({
          minHeight: 56,
          flexDirection: "row",
          alignItems: "center",
          gap: spacing.sm,
          paddingHorizontal: spacing.md,
          borderRadius: radii.md,
          borderWidth: 1.5,
          borderColor: error ? colors.error : colors["field-border"],
          backgroundColor: pressed ? colors.surface : colors.background,
        })}
      >
        <Text style={[typography.body, { flex: 1, color: current ? colors["text-primary"] : colors.placeholder }]}>
          {current?.label ?? placeholder}
        </Text>
        <ChevronDown size={22} color={colors.primary} />
      </Pressable>
      {error ? (
        <View accessibilityRole="alert" style={{ flexDirection: "row", gap: spacing.xs, alignItems: "flex-start" }}>
          <CircleAlert size={18} color={colors.error} strokeWidth={2.5} style={{ marginTop: 2 }} />
          <Text style={[typography.caption, { color: colors.error, flex: 1 }]}>{error}</Text>
        </View>
      ) : null}

      <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setOpen(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.surface }} edges={["top", "bottom", "left", "right"]}>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: spacing.sm,
              paddingHorizontal: spacing.screenX,
              paddingVertical: spacing.sm,
            }}
          >
            <Text accessibilityRole="header" style={[typography.sectionTitle, { color: colors.navy, flex: 1 }]}>
              {label}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("common.close")}
              onPress={() => setOpen(false)}
              cssInterop={false}
              style={({ pressed }) => ({
                minHeight: 48,
                flexDirection: "row",
                alignItems: "center",
                gap: spacing.xs,
                paddingHorizontal: spacing.md,
                borderRadius: radii.pill,
                backgroundColor: pressed ? colors["primary-surface"] : colors.background,
              })}
            >
              <X size={20} color={colors.primary} />
              <Text style={[typography.label, { color: colors.primary }]}>{t("common.close")}</Text>
            </Pressable>
          </View>
          <FlatList
            data={options}
            keyExtractor={(o) => String(o.value)}
            contentContainerStyle={{ padding: spacing.screenX, gap: spacing.sm }}
            renderItem={({ item }) => {
              const selected = item.value === value;
              return (
                <Pressable
                  accessibilityRole="radio"
                  accessibilityState={{ selected, checked: selected }}
                  accessibilityLabel={item.label}
                  onPress={() => {
                    onChange(item.value);
                    setOpen(false);
                  }}
                  cssInterop={false}
                  style={({ pressed }) => ({
                    minHeight: 56,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: spacing.sm,
                    paddingHorizontal: spacing.md,
                    borderRadius: radii.md,
                    borderWidth: 2,
                    borderColor: selected ? colors.primary : colors.border,
                    backgroundColor: selected ? colors["primary-surface"] : pressed ? colors.surface : colors.background,
                  })}
                >
                  <Text style={[typography.body, { flex: 1, color: selected ? colors.primary : colors["text-primary"] }]}>
                    {item.label}
                  </Text>
                  {selected ? <Check size={22} color={colors.primary} strokeWidth={2.5} /> : null}
                </Pressable>
              );
            }}
          />
        </SafeAreaView>
      </Modal>
    </View>
  );
}
