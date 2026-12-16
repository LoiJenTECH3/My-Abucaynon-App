import { TIMEZONE } from "@abucaynon/shared";
import { ChevronLeft, ChevronRight } from "lucide-react-native";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View } from "react-native";

import {
  addDays,
  addMonths,
  calendarLocale,
  dayInstant,
  daysInMonth,
  formatDay,
  formatMonth,
  monthStart,
  weekday,
} from "@/lib/calendar";
import { manilaDate } from "@/lib/format";
import { colors, radii, spacing, typography } from "@/theme";

/** Sun … Sat, from a known Sunday (2026-01-04). */
const WEEK = Array.from({ length: 7 }, (_, i) => addDays("2026-01-04", i));
/** Day box height: phone size, and the larger desktop size (staff web). */
const CELL_HEIGHT = { regular: 48, large: 84 } as const;

/** Translucent box fill behind a marked day: red "full", gold "partial". The day's a11y label also names it. */
export const DAY_MARK_FILLS = { full: "rgba(229, 57, 53, 0.22)", partial: "rgba(255, 179, 0, 0.32)" } as const;
export type DayMark = keyof typeof DAY_MARK_FILLS;

/** Ring around today's date (Asia/Manila). */
const TODAY_RING = colors["primary-light"];

/**
 * Full month calendar: month title with ‹ › arrows, Sun–Sat header and a grid of
 * big day buttons. Days outside min–max can't be picked. `rangeEnd` shades the
 * days from `value` to `rangeEnd` (e.g. a multi-day equipment rental). `marks`
 * fills a day's box: red "full" (fully booked), gold "partial" (some hours free); `legend`
 * explains them in the key under the grid.
 * Today (Asia/Manila) always has a blue ring, even when it can't be picked.
 * `size="large"` (desktop) gives taller boxes, bigger numbers and short weekday names.
 */
export function MonthCalendar({
  value,
  onChange,
  minDate,
  maxDate,
  rangeEnd,
  marks,
  legend,
  onMonthChange,
  size = "regular",
}: {
  /** Selected "YYYY-MM-DD", or "" for none. */
  value: string;
  onChange: (date: string) => void;
  minDate: string;
  maxDate: string;
  rangeEnd?: string;
  /** "YYYY-MM-DD" → marker. */
  marks?: Record<string, DayMark>;
  /** Labels for the marks, shown in the key with "Today". */
  legend?: { mark: DayMark; label: string }[];
  /** Called with the shown month's first day ("YYYY-MM-01") on mount and when it changes. */
  onMonthChange?: (monthStart: string) => void;
  size?: "regular" | "large";
}) {
  const large = size === "large";
  const cellHeight = CELL_HEIGHT[size];
  const { t } = useTranslation();
  const [month, setMonth] = useState(() => monthStart(value || maxDate));
  useEffect(() => {
    onMonthChange?.(month);
  }, [month, onMonthChange]);
  const today = manilaDate(0);
  const canPrev = addDays(month, -1) >= minDate;
  const canNext = addMonths(month, 1) <= maxDate;
  const leading = weekday(month);
  const count = daysInMonth(month);
  const cells: (string | null)[] = [
    ...Array.from({ length: leading }, () => null),
    ...Array.from({ length: count }, (_, i) => addDays(month, i)),
  ];
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks = Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
  const locale = calendarLocale();
  const fmt = (opts: Intl.DateTimeFormatOptions, day: string) =>
    new Intl.DateTimeFormat(locale, { timeZone: TIMEZONE, ...opts }).format(dayInstant(day));

  const arrow = (dir: -1 | 1, enabled: boolean) => {
    const Icon = dir < 0 ? ChevronLeft : ChevronRight;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t(dir < 0 ? "calendar.prevMonth" : "calendar.nextMonth")}
        accessibilityState={{ disabled: !enabled }}
        disabled={!enabled}
        onPress={() => setMonth(addMonths(month, dir))}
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
      style={{
        gap: spacing.xs,
        padding: spacing.sm,
        borderRadius: radii.lg,
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.background,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        {arrow(-1, canPrev)}
        <Text accessibilityRole="header" style={[large ? typography.title : typography.sectionTitle, { flex: 1, textAlign: "center", color: colors.navy }]}>
          {formatMonth(month)}
        </Text>
        {arrow(1, canNext)}
      </View>

      <View style={{ flexDirection: "row" }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {WEEK.map((day) => (
          <Text
            key={day}
            style={[typography.caption, { flex: 1, textAlign: "center", fontSize: large ? 15 : 13, color: colors["text-secondary"] }]}
          >
            {fmt({ weekday: large ? "short" : "narrow" }, day)}
          </Text>
        ))}
      </View>

      {weeks.map((week, w) => (
        <View key={w} style={{ flexDirection: "row", gap: large ? 6 : 2 }}>
          {week.map((day, d) => {
            if (!day) return <View key={`e${d}`} style={{ flex: 1, height: cellHeight }} />;
            const selected = day === value;
            const inRange = Boolean(rangeEnd && value && day > value && day <= rangeEnd);
            const enabled = day >= minDate && day <= maxDate;
            const mark = marks?.[day];
            const isToday = day === today;
            const a11yParts = [formatDay(day), isToday ? t("calendar.today") : null, mark ? t(`calendar.mark.${mark}`) : null];
            return (
              <Pressable
                key={day}
                accessibilityRole="button"
                accessibilityLabel={a11yParts.filter(Boolean).join(", ")}
                accessibilityState={{ selected: selected || inRange, disabled: !enabled }}
                disabled={!enabled}
                onPress={() => onChange(day)}
                cssInterop={false}
                style={({ pressed }) => ({
                  flex: 1,
                  height: cellHeight,
                  alignItems: "center",
                  justifyContent: "center",
                  borderRadius: radii.md,
                  borderWidth: isToday ? 2 : 0,
                  borderColor: selected ? "#FFFFFF" : TODAY_RING,
                  backgroundColor: selected
                    ? colors.primary
                    : mark
                      ? DAY_MARK_FILLS[mark]
                      : inRange
                      ? colors["primary-surface"]
                      : pressed
                        ? colors["primary-surface"]
                        : "transparent",
                })}
              >
                <Text
                  style={[
                    large ? typography.sectionTitle : typography.body,
                    {
                      fontWeight: selected || isToday ? "700" : "500",
                      color: selected ? "#FFFFFF" : isToday ? colors.primary : enabled ? colors.navy : colors["text-secondary"],
                      opacity: enabled || isToday ? 1 : 0.45,
                    },
                  ]}
                >
                  {fmt({ day: "numeric" }, day)}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ))}
      {/* Key: today ring, then the marks. Hidden from screen readers: each day's label already says it. */}
      <View
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          alignItems: "center",
          columnGap: spacing.md,
          rowGap: 4,
          paddingHorizontal: spacing.xs,
          paddingTop: spacing.xs,
          borderTopWidth: 1,
          borderTopColor: colors.border,
        }}
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <View style={{ width: 16, height: 16, borderRadius: 4, borderWidth: 2, borderColor: TODAY_RING }} />
          <Text style={[typography.caption, { color: colors["text-primary"] }]}>{t("calendar.today")}</Text>
        </View>
        {legend?.map((item) => (
          <View key={item.mark} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <View style={{ width: 16, height: 16, borderRadius: 4, backgroundColor: DAY_MARK_FILLS[item.mark] }} />
            <Text style={[typography.caption, { color: colors["text-primary"] }]}>{item.label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}
