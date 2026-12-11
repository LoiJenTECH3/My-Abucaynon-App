import { BOOKING_RULES, BOOKING_TERMS_VERSION, type CourtSlot } from "@abucaynon/shared";
import * as Crypto from "expo-crypto";
import { router } from "expo-router";
import { CircleAlert } from "lucide-react-native";
import { useCallback, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { RefreshControl, ScrollView, Text, useWindowDimensions, View } from "react-native";

import { useSideGutters } from "@/lib/layout";
import { ConfirmationDialog } from "@/components/ui/ConfirmationDialog";
import { FloatingFooter } from "@/components/ui/FloatingFooter";
import { DAY_MARK_COLORS, MonthCalendar, type DayMark } from "@/components/ui/MonthCalendar";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { SelectField } from "@/components/ui/SelectField";
import { ErrorState, LoadingState } from "@/components/ui/StateViews";
import { ApiError, errorMessageKey } from "@/lib/api";
import { formatHour, formatTime, manilaDate } from "@/lib/format";
import { useRefreshOnFocus } from "@/lib/useRefreshOnFocus";
import { colors, radii, spacing, typography } from "@/theme";

import { useCourtAvailability, useCourtMonth, useCreateCourtBooking } from "../api";
import { TermsAgreement } from "../components/TermsAgreement";
import { formatDay, formatTimeRange } from "../format";

/** What residents see for each hour: free, someone else's (or a staff block), or theirs. */
type SlotLook = "available" | "booked" | "yours";

const lookOf = (state: CourtSlot["state"]): SlotLook =>
  state === "available" ? "available" : state === "yours" ? "yours" : "booked";

/** Booked is red, Yours is blue; every text color passes AA on its fill. */
const LOOK: Record<SlotLook, { bg: string; fg: string; border: string }> = {
  available: { bg: colors.background, fg: colors.navy, border: colors["field-border"] },
  booked: { bg: "#FFEBEE", fg: "#B71C1C", border: "#E53935" },
  yours: { bg: "#E3F2FD", fg: "#0D47A1", border: "#1E88E5" },
};

/** Gap between the hour boxes. */
const SLOT_GAP = 6;

function CalendarLegend({ mark, label }: { mark: DayMark; label: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
      <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: DAY_MARK_COLORS[mark] }} />
      <Text style={[typography.caption, { color: colors["text-primary"] }]}>{label}</Text>
    </View>
  );
}

function LegendDot({ look, label }: { look: SlotLook; label: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
      <View
        style={{
          width: 16,
          height: 16,
          borderRadius: 8,
          // Booked and Yours dots are filled with their strong color so the key reads at a glance.
          backgroundColor: look === "available" ? LOOK[look].bg : LOOK[look].border,
          borderWidth: 2,
          borderColor: LOOK[look].border,
        }}
      />
      <Text style={[typography.caption, { color: colors["text-primary"] }]}>{label}</Text>
    </View>
  );
}

/**
 * Reserve Covered Court: pick a day on the month calendar, see that day's hours
 * (Available / Booked in red / Yours in blue, 6:00 AM to 12:00 midnight), then choose a start and an end time from the
 * dropdowns. The reservation holds the hours until it is paid and approved.
 */
export function CourtBookingScreen() {
  const { t } = useTranslation();
  const gutters = useSideGutters();
  const { fontScale } = useWindowDimensions();
  // Six small boxes per row; four when system text is large so "11 PM" still fits.
  const slotColumns = fontScale >= 1.3 ? 4 : 6;
  const [gridWidth, setGridWidth] = useState(0);
  const slotWidth = gridWidth > 0 ? Math.floor((gridWidth - SLOT_GAP * (slotColumns - 1)) / slotColumns) : 0;
  const minDate = manilaDate(-BOOKING_RULES.minDaysAhead);
  const maxDate = manilaDate(-BOOKING_RULES.maxDaysAhead);
  const [date, setDate] = useState(minDate);
  const [start, setStart] = useState<number | undefined>(undefined);
  const [end, setEnd] = useState<number | undefined>(undefined);
  const [footerHeight, setFooterHeight] = useState(0);
  const [agreed, setAgreed] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState(() => Crypto.randomUUID());
  const availability = useCourtAvailability(date);
  // Month shown on the calendar ("YYYY-MM"), for the fully booked / some-hours-free dots.
  const [shownMonth, setShownMonth] = useState(() => minDate.slice(0, 7));
  const onMonthChange = useCallback((start: string) => setShownMonth(start.slice(0, 7)), []);
  const monthQuery = useCourtMonth(shownMonth);
  const marks = useMemo(
    () => Object.fromEntries((monthQuery.data?.days ?? []).map((d) => [d.date, d.state])) as Record<string, DayMark>,
    [monthQuery.data],
  );
  const create = useCreateCourtBooking();
  useRefreshOnFocus(availability.refetch);
  useRefreshOnFocus(monthQuery.refetch);

  const slots = useMemo(() => availability.data?.slots ?? [], [availability.data]);
  const slotAt = (hour: number) => slots.find((s) => s.hour === hour);

  // Start: any free hour. End: the end of each free hour that follows the start without a gap.
  const startOptions = slots
    .filter((s) => s.state === "available")
    .map((s) => ({ value: s.hour, label: formatTime(s.startsAt) }));
  const endOptions: { value: number; label: string }[] = [];
  if (start !== undefined) {
    for (let hour = start; slotAt(hour)?.state === "available"; hour++) {
      const slot = slotAt(hour);
      if (slot) endOptions.push({ value: hour + 1, label: formatTime(slot.endsAt) });
    }
  }

  const first = start !== undefined ? slotAt(start) : undefined;
  const last = end !== undefined ? slotAt(end - 1) : undefined;
  const rangeLabel = first && last ? formatTimeRange(first.startsAt, last.endsAt) : null;
  const ready = start !== undefined && end !== undefined && end > start;

  const resetChoice = () => {
    setError(null);
    setIdempotencyKey(Crypto.randomUUID());
  };

  const changeDate = (next: string) => {
    setDate(next);
    setStart(undefined);
    setEnd(undefined);
    resetChoice();
  };

  const changeStart = (hour: number) => {
    setStart(hour);
    setEnd(hour + 1);
    resetChoice();
  };

  const changeEnd = (hour: number) => {
    setEnd(hour);
    resetChoice();
  };

  const book = async () => {
    if (!ready) return;
    try {
      const booking = await create.mutateAsync({
        input: { date, startHour: start, hours: end - start, purpose: undefined, termsVersion: BOOKING_TERMS_VERSION },
        idempotencyKey,
      });
      setConfirming(false);
      router.replace({ pathname: "/services/bookings/[id]", params: { id: booking.id, sent: "1" } });
    } catch (err) {
      setConfirming(false);
      setError(errorMessageKey(err));
      if (err instanceof ApiError && err.code === "BOOKING_CONFLICT") {
        setStart(undefined);
        setEnd(undefined);
        void availability.refetch();
      }
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingTop: spacing.screenX, ...gutters, paddingBottom: footerHeight + spacing.md, gap: spacing.md }}
        scrollIndicatorInsets={{ bottom: footerHeight }}
        refreshControl={
          <RefreshControl
            refreshing={availability.isRefetching}
            onRefresh={() => {
              void availability.refetch();
              void monthQuery.refetch();
            }}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        <Text style={[typography.caption, { color: colors["text-secondary"] }]}>{t("bookings.courtForm.pickHint")}</Text>

        <MonthCalendar
          value={date}
          onChange={changeDate}
          minDate={minDate}
          maxDate={maxDate}
          marks={marks}
          onMonthChange={onMonthChange}
        />
        <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: spacing.md, rowGap: 4, marginTop: -spacing.xs }}>
          <CalendarLegend mark="full" label={t("calendar.legend.full")} />
          <CalendarLegend mark="partial" label={t("calendar.legend.partial")} />
        </View>

        <SectionHeader title={t("bookings.courtForm.scheduleTitle", { day: formatDay(date) })} />
        <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: spacing.md, rowGap: 4 }}>
          <LegendDot look="available" label={t("bookings.slot.available")} />
          <LegendDot look="booked" label={t("bookings.slot.booked")} />
          <LegendDot look="yours" label={t("bookings.slot.yours")} />
        </View>

        {availability.isPending ? (
          <LoadingState />
        ) : availability.isError ? (
          <ErrorState messageKey={errorMessageKey(availability.error)} onRetry={() => void availability.refetch()} />
        ) : (
          <>
            <View
              accessibilityRole="list"
              onLayout={(e) => setGridWidth(e.nativeEvent.layout.width)}
              style={{ flexDirection: "row", flexWrap: "wrap", gap: SLOT_GAP }}
            >
              {slots.map((slot) => {
                const look = lookOf(slot.state);
                const chosen = start !== undefined && end !== undefined && slot.hour >= start && slot.hour < end;
                const time = formatHour(slot.startsAt);
                const label = t(chosen ? "bookings.slot.selected" : `bookings.slot.${look}`);
                return (
                  <View
                    key={slot.hour}
                    accessible
                    accessibilityLabel={`${formatTimeRange(slot.startsAt, slot.endsAt)}. ${label}`}
                    style={{
                      width: slotWidth || "15%",
                      minHeight: 36,
                      paddingVertical: 4,
                      alignItems: "center",
                      justifyContent: "center",
                      borderRadius: radii.sm,
                      borderWidth: 1.5,
                      borderColor: chosen ? colors.primary : LOOK[look].border,
                      backgroundColor: chosen ? colors.primary : LOOK[look].bg,
                    }}
                  >
                    <Text
                      numberOfLines={1}
                      style={[
                        typography.caption,
                        { fontSize: 13, lineHeight: 17, fontWeight: "700", color: chosen ? "#FFFFFF" : LOOK[look].fg },
                      ]}
                    >
                      {time}
                    </Text>
                  </View>
                );
              })}
            </View>

            {startOptions.length === 0 ? (
              <Text style={[typography.body, { color: colors["text-secondary"] }]}>{t("bookings.courtForm.noFreeHours")}</Text>
            ) : (
              <View style={{ gap: spacing.md }}>
                <SelectField
                  label={t("bookings.courtForm.startTime")}
                  placeholder={t("bookings.courtForm.chooseStart")}
                  options={startOptions}
                  value={start}
                  onChange={changeStart}
                />
                {start !== undefined ? (
                  <SelectField
                    label={t("bookings.courtForm.endTime")}
                    placeholder={t("bookings.courtForm.chooseEnd")}
                    options={endOptions}
                    value={end}
                    onChange={changeEnd}
                  />
                ) : null}
              </View>
            )}
          </>
        )}

        <TermsAgreement agreed={agreed} onChange={setAgreed} />

        {error ? (
          <View
            accessibilityRole="alert"
            style={{
              flexDirection: "row",
              gap: spacing.sm,
              padding: spacing.md,
              borderRadius: radii.md,
              backgroundColor: colors["error-surface"],
            }}
          >
            <CircleAlert size={20} color={colors.error} />
            <Text style={[typography.caption, { color: colors["text-primary"], flex: 1 }]}>{t(error)}</Text>
          </View>
        ) : null}
      </ScrollView>

      <FloatingFooter onHeight={setFooterHeight}>
        <PrimaryButton
          label={rangeLabel ? t("bookings.courtForm.bookRange", { range: rangeLabel }) : t("bookings.courtForm.pickSlots")}
          disabled={!ready || !agreed}
          onPress={() => setConfirming(true)}
        />
      </FloatingFooter>

      <ConfirmationDialog
        visible={confirming}
        title={t("bookings.courtForm.confirmTitle")}
        message={t("bookings.courtForm.confirmBody", { day: formatDay(date), range: rangeLabel ?? "" })}
        confirmLabel={t("bookings.courtForm.confirm")}
        cancelLabel={t("common.cancel")}
        loading={create.isPending}
        onConfirm={() => void book()}
        onCancel={() => setConfirming(false)}
      />
    </View>
  );
}
