import { bookingDisplayStatus, type StaffBooking, type StaffBorrower, type StaffInventoryItem } from "@abucaynon/shared";
import { router, useLocalSearchParams } from "expo-router";
import { useIsFetching, useQueryClient } from "@tanstack/react-query";
import { CalendarDays, ChevronLeft, ChevronRight, Tent, Users } from "lucide-react-native";
import { useCallback, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View, useWindowDimensions } from "react-native";

import { Card } from "@/components/ui/Card";
import { MonthCalendar, type DayMark } from "@/components/ui/MonthCalendar";
import { PressableCard } from "@/components/ui/PressableCard";
import { SecondaryButton } from "@/components/ui/SecondaryButton";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { Screen } from "@/components/ui/Screen";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/StateViews";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { linesSummary } from "@/features/bookings/components/BookingCard";
import { addDays, formatBookingWhen, formatDay, formatTimeRange, manilaDay } from "@/features/bookings/format";
import { errorMessageKey } from "@/lib/api";
import { useRefreshOnFocus } from "@/lib/useRefreshOnFocus";
import { colors, radii, spacing, typography } from "@/theme";

import { staffKeys, useStaffBorrowers, useStaffCourtDay, useStaffCourtMonth, useStaffInventoryDay } from "../api";
import { DESKTOP_WIDTH } from "./StaffDesktopDashboard";

type View_ = "court" | "rentals";
type RentalsScope = "day" | "all";

/** Previous / next day arrows around the day's name, plus a jump back to today. */
function DayStepper({ date, today, onChange }: { date: string; today: string; onChange: (date: string) => void }) {
  const { t } = useTranslation();
  const arrow = (dir: -1 | 1) => {
    const Icon = dir < 0 ? ChevronLeft : ChevronRight;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t(dir < 0 ? "staff.bookings.prevDay" : "staff.bookings.nextDay")}
        onPress={() => onChange(addDays(date, dir))}
        cssInterop={false}
        style={({ pressed }) => ({
          width: 48,
          height: 48,
          alignItems: "center",
          justifyContent: "center",
          borderRadius: 24,
          backgroundColor: pressed ? colors["primary-surface"] : "transparent",
        })}
      >
        <Icon size={26} color={colors.navy} strokeWidth={2.5} />
      </Pressable>
    );
  };
  return (
    <Card style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingVertical: spacing.sm }}>
      {arrow(-1)}
      <View style={{ flex: 1, alignItems: "center" }} accessible accessibilityRole="header">
        <Text style={[typography.sectionTitle, { color: colors.navy, textAlign: "center" }]}>{formatDay(date)}</Text>
        {date === today ? <Text style={[typography.caption, { color: colors["text-secondary"] }]}>{t("staff.bookings.today")}</Text> : null}
      </View>
      {arrow(1)}
      {date !== today ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("staff.bookings.goToday")}
          onPress={() => onChange(today)}
          cssInterop={false}
          style={({ pressed }) => ({
            minHeight: 48,
            justifyContent: "center",
            paddingHorizontal: spacing.md,
            borderRadius: radii.md,
            backgroundColor: pressed ? colors["primary-surface"] : "transparent",
          })}
        >
          <Text style={[typography.label, { color: colors.primary }]}>{t("staff.bookings.goToday")}</Text>
        </Pressable>
      ) : null}
    </Card>
  );
}

/** One booking: who (or the block's label), when, what, and its status. */
function BookingRow({ booking, when }: { booking: StaffBooking; when: string }) {
  const { t } = useTranslation();
  const blocked = booking.status === "blocked";
  const who = blocked
    ? t("staff.bookings.block", { reason: booking.reason ?? "" })
    : (booking.residentName ?? t("staff.bookings.deletedAccount"));
  const items = booking.kind === "equipment" ? linesSummary(t, booking.lines) : "";
  return (
    <Card style={{ gap: spacing.xs }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, flexWrap: "wrap" }}>
        <Text style={[typography.label, { color: colors.navy, flex: 1, minWidth: 160 }]}>{when}</Text>
        <StatusBadge kind="booking" status={bookingDisplayStatus(booking.status, booking.paid)} />
      </View>
      <Text style={[typography.body, { color: colors["text-primary"] }]}>{who}</Text>
      {items ? <Text style={[typography.caption, { color: colors["text-primary"] }]}>{items}</Text> : null}
      {booking.purpose ? (
        <Text style={[typography.caption, { color: colors["text-secondary"] }]}>{t("staff.bookings.purpose", { purpose: booking.purpose })}</Text>
      ) : null}
    </Card>
  );
}

function CourtDay({ date }: { date: string }) {
  const { t } = useTranslation();
  const day = useStaffCourtDay(date);
  useRefreshOnFocus(day.refetch);
  if (day.isPending) return <LoadingState />;
  if (day.isError) return <ErrorState messageKey={errorMessageKey(day.error)} onRetry={() => void day.refetch()} />;
  if (day.data.bookings.length === 0) return <EmptyState icon={CalendarDays} title={t("staff.bookings.courtEmpty")} />;
  return (
    <>
      {day.data.bookings.map((b) => (
        <BookingRow key={b.id} booking={b} when={formatTimeRange(b.startsAt, b.endsAt)} />
      ))}
    </>
  );
}

/**
 * Court Schedule: a month calendar (red = fully held, gold = some hours held)
 * and the picked day's bookings. On a desktop-wide screen the calendar is the
 * large size and the day's list sits beside it.
 */
function CourtSchedule({ date, today, wide, onChange }: { date: string; today: string; wide: boolean; onChange: (date: string) => void }) {
  const { t } = useTranslation();
  const [month, setMonth] = useState(() => date.slice(0, 7));
  const onMonthChange = useCallback((start: string) => setMonth(start.slice(0, 7)), []);
  const monthQuery = useStaffCourtMonth(month);
  useRefreshOnFocus(monthQuery.refetch);
  const marks = useMemo(
    () => Object.fromEntries((monthQuery.data?.days ?? []).map((d) => [d.date, d.state])) as Record<string, DayMark>,
    [monthQuery.data],
  );

  const calendar = (
    <MonthCalendar
      size={wide ? "large" : "regular"}
      value={date}
      onChange={onChange}
      // Staff look back a year and as far ahead as anyone can book (60 days) and beyond.
      minDate={addDays(today, -365)}
      maxDate={addDays(today, 180)}
      marks={marks}
      legend={[
        { mark: "full", label: t("calendar.legend.full") },
        { mark: "partial", label: t("calendar.legend.partial") },
      ]}
      onMonthChange={onMonthChange}
    />
  );
  const list = (
    <View style={{ gap: spacing.md }}>
      <Text accessibilityRole="header" style={[typography.sectionTitle, { color: colors.navy }]}>
        {date === today ? t("staff.bookings.dayToday", { day: formatDay(date) }) : formatDay(date)}
      </Text>
      <CourtDay date={date} />
    </View>
  );
  return wide ? (
    <View style={{ flexDirection: "row", alignItems: "flex-start", gap: spacing.lg }}>
      <View style={{ flex: 3 }}>{calendar}</View>
      <View style={{ flex: 2 }}>{list}</View>
    </View>
  ) : (
    <>
      {calendar}
      {list}
    </>
  );
}

function StockCard({ item }: { item: StaffInventoryItem }) {
  const { t } = useTranslation();
  const name = t(`bookings.${item.code}`);
  const detail = t("staff.bookings.stockDetail", { reserved: item.reserved, out: item.out, total: item.totalOwned });
  return (
    <Card
      accessible
      accessibilityLabel={`${name}: ${t("staff.bookings.availableOf", { available: item.available, total: item.totalOwned })}. ${detail}`}
      style={{ flex: 1, minWidth: 180, gap: spacing.xs }}
    >
      <Text style={[typography.label, { color: colors["text-secondary"] }]}>{name}</Text>
      <Text style={[typography.title, { color: item.available === 0 ? colors.error : colors.navy }]}>
        {t("staff.bookings.availableOf", { available: item.available, total: item.totalOwned })}
      </Text>
      <Text style={[typography.caption, { color: colors["text-secondary"] }]}>{detail}</Text>
    </Card>
  );
}

function RentalsDay({ date }: { date: string }) {
  const { t } = useTranslation();
  const day = useStaffInventoryDay(date);
  useRefreshOnFocus(day.refetch);
  if (day.isPending) return <LoadingState />;
  if (day.isError) return <ErrorState messageKey={errorMessageKey(day.error)} onRetry={() => void day.refetch()} />;
  return (
    <>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.md }}>
        {day.data.items.map((i) => (
          <StockCard key={i.code} item={i} />
        ))}
      </View>
      <Text accessibilityRole="header" style={[typography.sectionTitle, { color: colors.navy }]}>
        {t("staff.bookings.rentalsTitle")}
      </Text>
      {day.data.rentals.length === 0 ? (
        <EmptyState icon={Tent} title={t("staff.bookings.rentalsEmpty")} />
      ) : (
        day.data.rentals.map((r) => <BookingRow key={r.id} booking={r} when={formatBookingWhen(r)} />)
      )}
    </>
  );
}

/** One borrower: name and purok, items, the days, status. Opens the resident's record (an audited view). */
function BorrowerRow({ borrower }: { borrower: StaffBorrower }) {
  const { t } = useTranslation();
  const name = borrower.residentName ?? t("staff.bookings.deletedAccount");
  const items = linesSummary(t, borrower.lines);
  const when = formatBookingWhen(borrower);
  const status = bookingDisplayStatus(borrower.status, borrower.paid);
  const body = (
    <>
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, flexWrap: "wrap" }}>
        <Text style={[typography.label, { color: colors.navy, flex: 1, minWidth: 160 }]}>{name}</Text>
        <StatusBadge kind="booking" status={status} />
      </View>
      {borrower.purokName ? <Text style={[typography.caption, { color: colors["text-secondary"] }]}>{borrower.purokName}</Text> : null}
      <Text style={[typography.body, { color: colors["text-primary"] }]}>{items}</Text>
      <Text style={[typography.caption, { color: colors["text-secondary"] }]}>{when}</Text>
    </>
  );
  const userId = borrower.userId;
  return userId ? (
    <PressableCard
      accessibilityLabel={t("staff.bookings.borrowerA11y", { name, items, when, status: t(`status.booking.${status}`) })}
      onPress={() => router.push({ pathname: "/residents/[id]", params: { id: userId } })}
      style={{ gap: spacing.xs, padding: spacing.md }}
    >
      {body}
    </PressableCard>
  ) : (
    <Card style={{ gap: spacing.xs }}>{body}</Card>
  );
}

function Borrowers() {
  const { t } = useTranslation();
  const list = useStaffBorrowers();
  useRefreshOnFocus(list.refetch);
  if (list.isPending) return <LoadingState />;
  if (list.isError) return <ErrorState messageKey={errorMessageKey(list.error)} onRetry={() => void list.refetch()} />;
  const rows = list.data.pages.flatMap((p) => p.items);
  if (rows.length === 0) return <EmptyState icon={Users} title={t("staff.bookings.borrowersEmpty")} />;
  return (
    <>
      <Text style={[typography.caption, { color: colors["text-secondary"] }]}>{t("staff.bookings.borrowersHint")}</Text>
      {rows.map((b) => (
        <BorrowerRow key={b.id} borrower={b} />
      ))}
      {list.hasNextPage ? (
        <SecondaryButton
          label={t("staff.bookings.showMore")}
          loading={list.isFetchingNextPage}
          onPress={() => void list.fetchNextPage()}
        />
      ) : null}
    </>
  );
}

/**
 * Staff → Bookings: what is on for one day. Court Schedule lists every court
 * booking and block; Rentals Inventory shows stock left per item and who has it,
 * for one day or as the list of everyone borrowing now.
 * View only: marking paid, approving and returns come with the Sprint 9 tools.
 */
export function StaffBookingsScreen() {
  const { t } = useTranslation();
  const today = manilaDay(new Date());
  // `?view=rentals` (from the dashboard's stock panel) opens on Rentals Inventory.
  const params = useLocalSearchParams<{ view?: string }>();
  const [view, setView] = useState<View_>(params.view === "rentals" ? "rentals" : "court");
  const [date, setDate] = useState(today);
  const [scope, setScope] = useState<RentalsScope>("day");
  const qc = useQueryClient();
  const fetching = useIsFetching({ queryKey: staffKeys.bookings }) > 0;
  const wide = useWindowDimensions().width >= DESKTOP_WIDTH;

  return (
    <Screen
      edges={[]}
      onRefresh={() => void qc.invalidateQueries({ queryKey: staffKeys.bookings })}
      refreshing={fetching}
      // Desktop: use the full width (the phone column is capped at 720) so the calendar can be large.
      contentStyle={wide ? { paddingLeft: spacing.xl, paddingRight: spacing.xl } : undefined}
    >
      <SegmentedControl<View_>
        label={t("staff.bookings.viewLabel")}
        options={[
          { value: "court", label: t("staff.bookings.court") },
          { value: "rentals", label: t("staff.bookings.rentals") },
        ]}
        value={view}
        onChange={setView}
      />
      {view === "rentals" ? (
        <SegmentedControl<RentalsScope>
          label={t("staff.bookings.scopeLabel")}
          options={[
            { value: "day", label: t("staff.bookings.scopeDay") },
            { value: "all", label: t("staff.bookings.scopeAll") },
          ]}
          value={scope}
          onChange={setScope}
        />
      ) : null}
      {view === "court" ? (
        <CourtSchedule date={date} today={today} wide={wide} onChange={setDate} />
      ) : scope === "all" ? (
        <Borrowers />
      ) : (
        <>
          <DayStepper date={date} today={today} onChange={setDate} />
          <RentalsDay date={date} />
        </>
      )}
    </Screen>
  );
}
