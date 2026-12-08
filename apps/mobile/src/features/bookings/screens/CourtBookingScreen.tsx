import { BOOKING_RULES, type CourtSlot } from "@abucaynon/shared";
import * as Crypto from "expo-crypto";
import { router } from "expo-router";
import { CircleAlert } from "lucide-react-native";
import { useMemo, useRef, useState, type ComponentRef } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, RefreshControl, ScrollView, Text, View } from "react-native";

import { ConfirmationDialog } from "@/components/ui/ConfirmationDialog";
import { FloatingFooter } from "@/components/ui/FloatingFooter";
import { GlassSurface } from "@/components/ui/GlassSurface";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { ErrorState, LoadingState } from "@/components/ui/StateViews";
import { ApiError, errorMessageKey } from "@/lib/api";
import { manilaDate } from "@/lib/format";
import { useRefreshOnFocus } from "@/lib/useRefreshOnFocus";
import { colors, radii, spacing, typography } from "@/theme";

import { useCourtAvailability, useCreateCourtBooking } from "../api";
import { WeekStrip } from "../components/WeekStrip";
import { formatDay, formatTimeRange } from "../format";

type Selection = { start: number; end: number } | null;

const LOOK: Record<CourtSlot["state"] | "selected", { bg: string; fg: string; border: string }> = {
  available: { bg: colors.background, fg: colors.navy, border: colors.border },
  taken: { bg: "#ECEFF1", fg: "#455A64", border: "#ECEFF1" },
  blocked: { bg: colors["warning-surface"], fg: colors.warning, border: colors["warning-surface"] },
  yours: { bg: colors["primary-surface"], fg: colors.primary, border: colors.primary },
  closed: { bg: colors.surface, fg: colors["text-secondary"], border: colors.border },
  selected: { bg: colors.primary, fg: "#FFFFFF", border: colors.primary },
};

function LegendDot({ color, border, label }: { color: string; border: string; label: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
      <View style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: color, borderWidth: 2, borderColor: border }} />
      <Text style={[typography.caption, { color: colors["text-primary"] }]}>{label}</Text>
    </View>
  );
}

/**
 * Book Court (design: "Book Court"): pick a day on the week strip, tap one or
 * more consecutive free hours, then book. The booking holds the slots as
 * Pending until staff approve it.
 */
export function CourtBookingScreen() {
  const { t } = useTranslation();
  const minDate = manilaDate(-BOOKING_RULES.minDaysAhead);
  const maxDate = manilaDate(-BOOKING_RULES.maxDaysAhead);
  const [date, setDate] = useState(minDate);
  const [selection, setSelection] = useState<Selection>(null);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState(() => Crypto.randomUUID());
  const availability = useCourtAvailability(date);
  const create = useCreateCourtBooking();
  useRefreshOnFocus(availability.refetch);

  const slots = useMemo(() => availability.data?.slots ?? [], [availability.data]);
  const free = (hour: number) => slots.find((s) => s.hour === hour)?.state === "available";

  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  // Heights of the floating glass panel and action bar, so slots scroll clear of both.
  const [headerHeight, setHeaderHeight] = useState(0);
  const [footerHeight, setFooterHeight] = useState(0);

  const changeDate = (next: string) => {
    setDate(next);
    // A new day starts at the first slot (6:00 AM).
    scrollRef.current?.scrollTo({ y: 0, animated: false });
    setSelection(null);
    setError(null);
  };

  const tap = (hour: number) => {
    setError(null);
    setIdempotencyKey(Crypto.randomUUID());
    setSelection((sel) => {
      if (!sel) return { start: hour, end: hour + 1 };
      if (hour === sel.end && free(hour)) return { start: sel.start, end: hour + 1 };
      if (hour === sel.start - 1 && free(hour)) return { start: hour, end: sel.end };
      if (hour === sel.start && sel.end - sel.start > 1) return { start: hour + 1, end: sel.end };
      if (hour === sel.end - 1 && sel.end - sel.start > 1) return { start: sel.start, end: hour };
      if (hour === sel.start && sel.end - sel.start === 1) return null;
      return { start: hour, end: hour + 1 };
    });
  };

  const selectedSlots = selection ? slots.filter((s) => s.hour >= selection.start && s.hour < selection.end) : [];
  const first = selectedSlots[0];
  const last = selectedSlots.at(-1);
  const rangeLabel = first && last ? formatTimeRange(first.startsAt, last.endsAt) : null;

  const book = async () => {
    if (!selection) return;
    try {
      const booking = await create.mutateAsync({
        input: { date, startHour: selection.start, hours: selection.end - selection.start, purpose: undefined },
        idempotencyKey,
      });
      setConfirming(false);
      router.replace({ pathname: "/services/bookings/[id]", params: { id: booking.id, sent: "1" } });
    } catch (err) {
      setConfirming(false);
      setError(errorMessageKey(err));
      if (err instanceof ApiError && err.code === "BOOKING_CONFLICT") {
        setSelection(null);
        void availability.refetch();
      }
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      {/* Floating glass panel (design: "Book Court"): the week and legend stay on top while the slots scroll under it. */}
      <View
        pointerEvents="box-none"
        onLayout={(e) => setHeaderHeight(e.nativeEvent.layout.height)}
        style={{ position: "absolute", top: 0, left: 0, right: 0, zIndex: 1, padding: spacing.sm }}
      >
        <GlassSurface style={{ borderRadius: radii.lg + 8, padding: spacing.sm, gap: spacing.sm }}>
          <WeekStrip bare value={date} onChange={changeDate} minDate={minDate} maxDate={maxDate} />
          <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: spacing.md, rowGap: 4, justifyContent: "center" }}>
            <LegendDot color={LOOK.available.bg} border={colors["field-border"]} label={t("bookings.slot.available")} />
            <LegendDot color={LOOK.taken.bg} border="#B0BEC5" label={t("bookings.slot.taken")} />
            <LegendDot color={colors.warning} border={colors.warning} label={t("bookings.slot.blocked")} />
            <LegendDot color={colors.primary} border={colors.primary} label={t("bookings.slot.yours")} />
          </View>
        </GlassSurface>
      </View>

      <ScrollView
        ref={scrollRef}
        style={{ flex: 1 }}
        contentContainerStyle={{
          paddingHorizontal: spacing.screenX,
          paddingTop: headerHeight + spacing.sm,
          paddingBottom: footerHeight + spacing.md,
          gap: spacing.md,
        }}
        scrollIndicatorInsets={{ top: headerHeight, bottom: footerHeight }}
        refreshControl={
          <RefreshControl
            progressViewOffset={headerHeight}
            refreshing={availability.isRefetching}
            onRefresh={() => void availability.refetch()}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        <Text style={[typography.caption, { color: colors["text-secondary"], textAlign: "center" }]}>
          {t("bookings.courtForm.tapHint")}
        </Text>

        {availability.isPending ? (
          <LoadingState />
        ) : availability.isError ? (
          <ErrorState messageKey={errorMessageKey(availability.error)} onRetry={() => void availability.refetch()} />
        ) : (
          <View accessibilityRole="list" style={{ gap: spacing.xs + 2 }}>
            {slots.map((slot) => {
              const selected = Boolean(selection && slot.hour >= selection.start && slot.hour < selection.end);
              const look = LOOK[selected ? "selected" : slot.state];
              const stateLabel = t(selected ? "bookings.slot.selected" : `bookings.slot.${slot.state}`);
              const time = formatTimeRange(slot.startsAt, slot.endsAt);
              const tappable = slot.state === "available";
              return (
                <Pressable
                  key={slot.hour}
                  accessibilityRole="checkbox"
                  accessibilityLabel={`${time}. ${stateLabel}`}
                  accessibilityState={{ checked: selected, disabled: !tappable }}
                  disabled={!tappable}
                  onPress={() => tap(slot.hour)}
                  cssInterop={false}
                  style={({ pressed }) => ({
                    minHeight: 56,
                    flexDirection: "row",
                    alignItems: "center",
                    paddingHorizontal: spacing.md,
                    borderRadius: radii.md,
                    borderWidth: 1.5,
                    borderColor: look.border,
                    backgroundColor: pressed && !selected ? colors["primary-surface"] : look.bg,
                  })}
                >
                  <Text style={[typography.body, { flex: 1, color: look.fg, fontWeight: "600" }]}>{time}</Text>
                  <Text style={[typography.label, { color: look.fg }]}>{stateLabel}</Text>
                </Pressable>
              );
            })}
          </View>
        )}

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
          disabled={!selection}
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
