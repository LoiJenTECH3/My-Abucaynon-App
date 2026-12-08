import { ChevronLeft, ChevronRight } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View } from "react-native";

import { colors, radii, spacing, typography } from "@/theme";

import { addDays, dayInstant, formatDay, formatMonth, weekday } from "../format";

/**
 * Month title with ‹ › arrows over a Sun–Sat row of big day buttons
 * (design: "Book Court"). Days outside min–max can't be picked.
 */
export function WeekStrip({
  value,
  onChange,
  minDate,
  maxDate,
  bare = false,
}: {
  /** No card background or border (when it sits inside another surface, e.g. glass). */
  bare?: boolean;
  value: string;
  onChange: (date: string) => void;
  minDate: string;
  maxDate: string;
}) {
  const { t, i18n } = useTranslation();
  const [weekStart, setWeekStart] = useState(() => addDays(value, -weekday(value)));
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const canPrev = addDays(weekStart, -1) >= minDate;
  const canNext = addDays(weekStart, 7) <= maxDate;
  const locale = i18n.language === "fil" ? "fil-PH" : "en-PH";

  const arrow = (dir: -1 | 1, enabled: boolean) => {
    const Icon = dir < 0 ? ChevronLeft : ChevronRight;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t(dir < 0 ? "bookings.prevWeek" : "bookings.nextWeek")}
        accessibilityState={{ disabled: !enabled }}
        disabled={!enabled}
        onPress={() => setWeekStart(addDays(weekStart, dir * 7))}
        cssInterop={false}
        style={({ pressed }) => ({
          width: 48,
          height: 48,
          alignItems: "center",
          justifyContent: "center",
          borderRadius: 24,
          opacity: enabled ? 1 : 0.3,
          backgroundColor: pressed ? colors["primary-surface"] : "transparent",
        })}
      >
        <Icon size={26} color={colors.navy} strokeWidth={2.5} />
      </Pressable>
    );
  };

  return (
    <View
      style={
        bare
          ? { gap: spacing.sm }
          : {
              gap: spacing.sm,
              padding: spacing.sm,
              borderRadius: radii.lg,
              borderWidth: 1,
              borderColor: colors.border,
              backgroundColor: colors.background,
            }
      }
    >
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        {arrow(-1, canPrev)}
        <Text accessibilityRole="header" style={[typography.sectionTitle, { flex: 1, textAlign: "center", color: colors.navy }]}>
          {formatMonth(days[3] ?? value)}
        </Text>
        {arrow(1, canNext)}
      </View>
      <View style={{ flexDirection: "row", gap: 4 }}>
        {days.map((day) => {
          const selected = day === value;
          const enabled = day >= minDate && day <= maxDate;
          const instant = dayInstant(day);
          const short = new Intl.DateTimeFormat(locale, { timeZone: "Asia/Manila", weekday: "short" }).format(instant);
          const num = new Intl.DateTimeFormat(locale, { timeZone: "Asia/Manila", day: "numeric" }).format(instant);
          return (
            <Pressable
              key={day}
              accessibilityRole="button"
              accessibilityLabel={formatDay(day)}
              accessibilityState={{ selected, disabled: !enabled }}
              disabled={!enabled}
              onPress={() => onChange(day)}
              cssInterop={false}
              style={({ pressed }) => ({
                flex: 1,
                minHeight: 64,
                alignItems: "center",
                justifyContent: "center",
                gap: 2,
                borderRadius: radii.md,
                backgroundColor: selected ? colors.primary : pressed ? colors["primary-surface"] : "transparent",
              })}
            >
              <Text
                style={[
                  typography.caption,
                  { fontSize: 14, color: selected ? "#FFFFFF" : enabled ? colors.primary : colors["text-secondary"] },
                ]}
              >
                {short}
              </Text>
              <Text
                style={[
                  typography.sectionTitle,
                  {
                    color: selected ? "#FFFFFF" : enabled ? colors.navy : colors["text-secondary"],
                    textDecorationLine: enabled ? "none" : "line-through",
                  },
                ]}
              >
                {num}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
