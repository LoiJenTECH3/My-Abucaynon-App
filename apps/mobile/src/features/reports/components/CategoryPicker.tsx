import { REPORT_CATEGORY_CODES, type ReportCategoryCode } from "@abucaynon/shared";
import { CircleAlert } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View } from "react-native";

import { colors, radii, spacing, typography } from "@/theme";

import { CATEGORY_COLORS, CATEGORY_ICONS } from "../categoryIcons";

/** Big icon + text tiles, three per row, each icon on a soft colored circle (radio semantics). */
export function CategoryPicker({
  value,
  onChange,
  error,
}: {
  value: ReportCategoryCode | undefined;
  onChange: (value: ReportCategoryCode) => void;
  error?: string;
}) {
  const { t } = useTranslation();
  const label = t("reports.form.category");
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ gap: spacing.xs }}>
      <Text style={[typography.label, { color: colors.ink }]}>{label}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
        {REPORT_CATEGORY_CODES.map((code) => {
          const selected = code === value;
          const Icon = CATEGORY_ICONS[code];
          const look = CATEGORY_COLORS[code];
          const text = t(`reports.categories.${code}`);
          return (
            <Pressable
              key={code}
              accessibilityRole="radio"
              accessibilityState={{ selected, checked: selected }}
              accessibilityLabel={text}
              onPress={() => onChange(code)}
              cssInterop={false}
              style={({ pressed }) => ({
                flexBasis: "30%",
                flexGrow: 1,
                minHeight: 104,
                padding: spacing.sm,
                gap: spacing.xs,
                alignItems: "center",
                justifyContent: "center",
                borderRadius: radii.lg,
                borderWidth: 2,
                borderColor: selected ? colors.primary : error ? colors.error : colors.border,
                backgroundColor: selected ? colors["primary-surface"] : pressed ? colors.surface : colors.background,
              })}
            >
              <View
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 24,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: selected ? colors.background : look.tint,
                }}
              >
                <Icon size={26} color={selected ? colors.primary : look.color} strokeWidth={2.25} />
              </View>
              <Text
                style={[
                  typography.label,
                  { color: selected ? colors.primary : colors.navy, textAlign: "center" },
                ]}
              >
                {text}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {error ? (
        <View accessibilityRole="alert" style={{ flexDirection: "row", gap: spacing.xs, alignItems: "flex-start" }}>
          <CircleAlert size={18} color={colors.error} strokeWidth={2.5} style={{ marginTop: 2 }} />
          <Text style={[typography.caption, { color: colors.error, flex: 1 }]}>{error}</Text>
        </View>
      ) : null}
    </View>
  );
}
