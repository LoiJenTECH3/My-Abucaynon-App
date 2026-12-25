import { REPORT_CATEGORY_CODES, type ReportCategoryCode } from "@abucaynon/shared";
import { CircleAlert } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View } from "react-native";

import { colors, radii, spacing, typography } from "@/theme";

import { CATEGORY_COLORS, CATEGORY_ICONS } from "../categoryIcons";

/** Icon + text tiles, four per row (2 rows of 4), each icon on a beveled, shadowed tile (radio semantics). */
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
          const tone = selected ? colors.primary : look.color;
          const text = t(`reports.categories.${code}`);
          return (
            <Pressable
              key={code}
              testID={`report-category-${code}`}
              accessibilityRole="radio"
              accessibilityState={{ selected, checked: selected }}
              accessibilityLabel={text}
              onPress={() => onChange(code)}
              cssInterop={false}
              style={({ pressed }) => ({
                flexBasis: "22%",
                flexGrow: 1,
                minHeight: 96,
                paddingVertical: spacing.sm,
                paddingHorizontal: spacing.xs,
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
                  width: 44,
                  height: 44,
                  borderRadius: 13,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: selected ? colors.background : look.tint,
                  borderWidth: 1,
                  borderColor: `${tone}33`,
                  // Bevel: light top edge + darker bottom edge (inset), then a soft tinted drop shadow.
                  boxShadow: `inset 0 1.5px 0 rgba(255,255,255,0.95), inset 0 -2.5px 0 ${tone}29, 0 3px 6px ${tone}38`,
                }}
              >
                <Icon size={25} color={tone} strokeWidth={2.4} />
              </View>
              <Text
                style={[
                  typography.label,
                  // Smaller than the theme label so 4 tiles fit per row; still grows with system font size.
                  { fontSize: 13, lineHeight: 17, color: selected ? colors.primary : colors.navy, textAlign: "center" },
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
