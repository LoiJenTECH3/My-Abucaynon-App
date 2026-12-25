import { COURT_BLOCK_REASON_MAX, bookingDisplayStatus, courtDaySegments, type CourtSegment, type StaffBooking, type StaffBorrower, type StaffInventoryItem } from "@abucaynon/shared";
import { router, useLocalSearchParams } from "expo-router";
import { useIsFetching, useQueryClient } from "@tanstack/react-query";
import { CalendarDays, ChevronLeft, ChevronRight, CircleAlert, CircleCheck, Lock, LockOpen, PackageCheck, PackageOpen, Tent, Users } from "lucide-react-native";
import { useCallback, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View, useWindowDimensions } from "react-native";

import { Card } from "@/components/ui/Card";
import { MonthCalendar, type DayMark } from "@/components/ui/MonthCalendar";
import { PressableCard } from "@/components/ui/PressableCard";
import { Button } from "@/components/ui/Button";
import { ConfirmationDialog } from "@/components/ui/ConfirmationDialog";
import { FormField } from "@/components/ui/FormField";
import { SecondaryButton } from "@/components/ui/SecondaryButton";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { Screen } from "@/components/ui/Screen";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/StateViews";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { StatusChip } from "@/components/ui/StatusChip";
import { linesSummary } from "@/features/bookings/components/BookingCard";
import { addDays, formatBookingWhen, formatDay, formatTimeRange, manilaDay } from "@/features/bookings/format";
import { formatTime } from "@/lib/format";
import { errorMessageKey } from "@/lib/api";
import { useRefreshOnFocus } from "@/lib/useRefreshOnFocus";
import { colors, radii, spacing, typography } from "@/theme";

import {
  staffKeys,
  useBookingAction,
  useCreateCourtBlock,
  useDeleteCourtBlock,
  useStaffBorrowers,
  useStaffCourtDay,
  useStaffCourtMonth,
  useStaffInventoryDay,
} from "../api";
import { DesktopPageShell } from "@/components/navigation/DesktopPageShell";
import { BookingApprovals } from "./BookingApprovals";
import { DESKTOP_WIDTH } from "./StaffDesktopDashboard";

type View_ = "approvals" | "court" | "rentals";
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

/** Picked up and its last day is over: the items should be back by now. */
function isOverdue(b: Pick<StaffBooking, "status" | "endsAt">): boolean {
  return b.status === "picked_up" && Date.parse(b.endsAt) < Date.now();
}

function OverdueChip() {
  const { t } = useTranslation();
  return <StatusChip tone="error" icon={CircleAlert} label={t("staff.bookings.handover.overdue")} size="sm" />;
}

/**
 * The rental's next handover step at the hall: Booked → "Hand over" (picked up),
 * Picked up → "Mark returned". Asks first. Nothing for other statuses.
 * `compact` is the slim table-cell button; otherwise a full-width button.
 */
function HandoverAction({ booking, compact = false }: { booking: StaffBooking; compact?: boolean }) {
  const { t } = useTranslation();
  const act = useBookingAction();
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const action = booking.kind !== "equipment" ? null : booking.status === "approved" ? "pick_up" : booking.status === "picked_up" ? "return" : null;
  if (!action) return null;
  const label = t(`staff.bookings.handover.${action}`);
  const name = booking.residentName ?? t("staff.bookings.deletedAccount");
  const items = linesSummary(t, booking.lines);
  const Icon = action === "pick_up" ? PackageOpen : PackageCheck;
  const confirm = () => {
    setError(null);
    act.mutate(
      { id: booking.id, input: { action, reason: undefined } },
      { onSuccess: () => setAsking(false), onError: (e) => setError(errorMessageKey(e)) },
    );
  };
  return (
    <>
      {compact ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("staff.bookings.handover.a11y", { action: label, name, items })}
          onPress={() => {
            setError(null);
            setAsking(true);
          }}
          cssInterop={false}
          style={({ pressed }) => ({
            minHeight: 44,
            flexDirection: "row",
            alignItems: "center",
            gap: spacing.xs,
            paddingHorizontal: spacing.md,
            borderRadius: radii.md,
            alignSelf: "flex-start",
            backgroundColor: pressed ? colors.primary : colors["primary-light"],
          })}
        >
          <Icon size={18} color="#FFFFFF" />
          <Text style={[typography.label, { color: "#FFFFFF" }]}>{label}</Text>
        </Pressable>
      ) : (
        <Button
          icon={Icon}
          label={label}
          onPress={() => {
            setError(null);
            setAsking(true);
          }}
        />
      )}
      <ConfirmationDialog
        visible={asking}
        title={t(`staff.bookings.handover.${action}Title`)}
        message={t(`staff.bookings.handover.${action}Body`, { name, items })}
        confirmLabel={label}
        cancelLabel={t("common.cancel")}
        loading={act.isPending}
        onConfirm={confirm}
        onCancel={() => setAsking(false)}
      >
        {error ? <Text style={[typography.caption, { color: colors.error }]}>{t(error)}</Text> : null}
      </ConfirmationDialog>
    </>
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
        {isOverdue(booking) ? <OverdueChip /> : null}
      </View>
      <Text style={[typography.body, { color: colors["text-primary"] }]}>{who}</Text>
      {items ? <Text style={[typography.caption, { color: colors["text-primary"] }]}>{items}</Text> : null}
      {booking.purpose ? (
        <Text style={[typography.caption, { color: colors["text-secondary"] }]}>{t("staff.bookings.purpose", { purpose: booking.purpose })}</Text>
      ) : null}
      <HandoverAction booking={booking} />
    </Card>
  );
}

/** One stretch of the day: free hours (green, dashed) or what holds them. Taller for longer stretches. */
function TimelineRow({
  segment,
  onCloseHours,
  onReopen,
}: {
  segment: CourtSegment<StaffBooking>;
  /** Free stretch on an editable day: offer "Close hours". */
  onCloseHours?: () => void;
  /** Block on an editable day: offer "Reopen". */
  onReopen?: () => void;
}) {
  const { t } = useTranslation();
  const b = segment.booking;
  const range = formatTimeRange(segment.startsAt, segment.endsAt);
  const minHeight = 52 + (segment.hours - 1) * 20;
  if (!b) {
    return (
      <View
        accessible
        accessibilityLabel={t("staff.bookings.timeline.freeA11y", { range, count: segment.hours })}
        style={{
          minHeight,
          flexDirection: "row",
          alignItems: "center",
          gap: spacing.md,
          paddingHorizontal: spacing.md,
          borderRadius: radii.md,
          borderWidth: 1.5,
          borderStyle: "dashed",
          borderColor: "#9CCFA0",
          backgroundColor: colors["success-surface"],
        }}
      >
        <CircleCheck size={18} color={colors.success} />
        <Text style={[typography.label, { color: colors.navy, width: 190 }]}>{range}</Text>
        <Text style={[typography.label, { color: colors.success, flex: 1 }]}>
          {t("staff.bookings.timeline.free", { count: segment.hours })}
        </Text>
        {onCloseHours ? (
          <View style={{ width: 170, paddingVertical: spacing.xs }}>
            <Button variant="secondary" icon={Lock} label={t("staff.bookings.blocks.close")} onPress={onCloseHours} />
          </View>
        ) : null}
      </View>
    );
  }
  const blocked = b.status === "blocked";
  const who = blocked ? t("staff.bookings.block", { reason: b.reason ?? "" }) : (b.residentName ?? t("staff.bookings.deletedAccount"));
  return (
    <Card style={{ minHeight, justifyContent: "center", gap: 2, paddingVertical: spacing.sm }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md, flexWrap: "wrap" }}>
        {blocked ? <Lock size={18} color={colors["text-secondary"]} /> : <CalendarDays size={18} color={colors.primary} />}
        <Text style={[typography.label, { color: colors.navy, width: 190 }]}>{range}</Text>
        <Text numberOfLines={1} style={[typography.body, { color: colors["text-primary"], flex: 1, minWidth: 120 }]}>
          {who}
        </Text>
        <StatusBadge kind="booking" status={bookingDisplayStatus(b.status, b.paid)} />
        {blocked && onReopen ? (
          <View style={{ width: 150 }}>
            <Button variant="secondary" icon={LockOpen} label={t("staff.bookings.blocks.reopen")} onPress={onReopen} />
          </View>
        ) : null}
      </View>
      {b.purpose ? (
        <Text numberOfLines={1} style={[typography.caption, { color: colors["text-secondary"], marginLeft: 18 + spacing.md }]}>
          {t("staff.bookings.purpose", { purpose: b.purpose })}
        </Text>
      ) : null}
    </Card>
  );
}

const HOUR_MS = 3_600_000;

/** "Earlier / Later" stepper for one hour of the day (48dp buttons). */
function HourStepper({
  label,
  value,
  min,
  max,
  hourLabel,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  hourLabel: (hour: number) => string;
  onChange: (hour: number) => void;
}) {
  const { t } = useTranslation();
  const step = (d: number) => onChange(Math.min(max, Math.max(min, value + d)));
  const arrow = (d: number, Icon: typeof ChevronLeft, a11y: string) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y}
      accessibilityState={{ disabled: d < 0 ? value <= min : value >= max }}
      disabled={d < 0 ? value <= min : value >= max}
      onPress={() => step(d)}
      cssInterop={false}
      style={({ pressed }) => ({
        width: 48,
        height: 48,
        borderRadius: radii.md,
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 1.5,
        borderColor: colors["field-border"],
        backgroundColor: pressed ? colors["primary-surface"] : colors.background,
        opacity: (d < 0 ? value <= min : value >= max) ? 0.4 : 1,
      })}
    >
      <Icon size={22} color={colors.primary} />
    </Pressable>
  );
  return (
    <View style={{ gap: spacing.xs }}>
      <Text style={[typography.label, { color: colors.ink }]}>{label}</Text>
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
        {arrow(-1, ChevronLeft, t("staff.bookings.blocks.earlier", { label }))}
        <Text accessibilityLiveRegion="polite" style={[typography.sectionTitle, { color: colors.navy, flex: 1, textAlign: "center" }]}>
          {hourLabel(value)}
        </Text>
        {arrow(1, ChevronRight, t("staff.bookings.blocks.later", { label }))}
      </View>
    </View>
  );
}

/**
 * The picked day hour by hour, 7:00 AM to 1:00 AM: free stretches and what holds
 * the rest, with a one-line count on top, so staff can answer "Is 6 PM free?" at a glance.
 * From today on, a free stretch can be closed (events, repairs) and a block reopened.
 */
function CourtDay({ date, today }: { date: string; today: string }) {
  const { t } = useTranslation();
  const day = useStaffCourtDay(date);
  useRefreshOnFocus(day.refetch);
  const create = useCreateCourtBlock();
  const remove = useDeleteCourtBlock();
  const [closing, setClosing] = useState<{ from: number; to: number; min: number; max: number } | null>(null);
  const [reason, setReason] = useState("");
  const [reopening, setReopening] = useState<StaffBooking | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (day.isPending) return <LoadingState />;
  if (day.isError) return <ErrorState messageKey={errorMessageKey(day.error)} onRetry={() => void day.refetch()} />;
  // shortcut: uses the default court hours (7:00 AM–1:00 AM); pass the settings' hours once staff can edit them.
  const segments = courtDaySegments(date, day.data.bookings);
  const total = segments.reduce((n, s) => n + s.hours, 0);
  const free = segments.filter((s) => !s.booking).reduce((n, s) => n + s.hours, 0);
  const editable = date >= today;
  const midnight = Date.parse(`${date}T00:00:00+08:00`);
  const hourOf = (iso: string) => Math.round((Date.parse(iso) - midnight) / HOUR_MS);
  const hourLabel = (h: number) => formatTime(new Date(midnight + h * HOUR_MS).toISOString());

  const openClose = (s: CourtSegment<StaffBooking>) => {
    const from = hourOf(s.startsAt);
    const to = hourOf(s.endsAt);
    setClosing({ from, to, min: from, max: to });
    setReason("");
    setError(null);
  };
  const confirmClose = () => {
    if (!closing) return;
    setError(null);
    create.mutate(
      { date, startHour: closing.from, hours: closing.to - closing.from, reason: reason.trim() },
      { onSuccess: () => setClosing(null), onError: (e) => setError(errorMessageKey(e)) },
    );
  };
  const confirmReopen = () => {
    if (!reopening) return;
    setError(null);
    remove.mutate(reopening.id, { onSuccess: () => setReopening(null), onError: (e) => setError(errorMessageKey(e)) });
  };

  return (
    <View style={{ gap: spacing.sm }}>
      <Text style={[typography.label, { color: colors["text-secondary"] }]}>
        {t("staff.bookings.timeline.summary", { free, total })}
      </Text>
      {segments.map((s) => (
        <TimelineRow
          key={s.startsAt}
          segment={s}
          onCloseHours={editable && !s.booking ? () => openClose(s) : undefined}
          onReopen={editable && s.booking?.status === "blocked" ? () => {
            setReopening(s.booking);
            setError(null);
          } : undefined}
        />
      ))}

      <ConfirmationDialog
        visible={closing !== null}
        title={t("staff.bookings.blocks.title")}
        message={t("staff.bookings.blocks.message")}
        confirmLabel={t("staff.bookings.blocks.confirm")}
        cancelLabel={t("common.cancel")}
        loading={create.isPending}
        confirmDisabled={reason.trim() === ""}
        onConfirm={confirmClose}
        onCancel={() => setClosing(null)}
      >
        {closing ? (
          <>
            <HourStepper
              label={t("staff.bookings.blocks.from")}
              value={closing.from}
              min={closing.min}
              max={closing.to - 1}
              hourLabel={hourLabel}
              onChange={(from) => setClosing({ ...closing, from })}
            />
            <HourStepper
              label={t("staff.bookings.blocks.to")}
              value={closing.to}
              min={closing.from + 1}
              max={closing.max}
              hourLabel={hourLabel}
              onChange={(to) => setClosing({ ...closing, to })}
            />
            <FormField
              label={t("staff.bookings.blocks.reasonLabel")}
              placeholder={t("staff.bookings.blocks.reasonPlaceholder")}
              value={reason}
              onChangeText={setReason}
              maxLength={COURT_BLOCK_REASON_MAX}
            />
            {error ? <Text style={[typography.caption, { color: colors.error }]}>{t(error)}</Text> : null}
          </>
        ) : null}
      </ConfirmationDialog>

      <ConfirmationDialog
        visible={reopening !== null}
        title={t("staff.bookings.blocks.reopenTitle")}
        message={
          reopening
            ? t("staff.bookings.blocks.reopenBody", { range: formatTimeRange(reopening.startsAt, reopening.endsAt), reason: reopening.reason ?? "" })
            : ""
        }
        confirmLabel={t("staff.bookings.blocks.reopen")}
        cancelLabel={t("common.cancel")}
        loading={remove.isPending}
        onConfirm={confirmReopen}
        onCancel={() => setReopening(null)}
      >
        {error && reopening ? <Text style={[typography.caption, { color: colors.error }]}>{t(error)}</Text> : null}
      </ConfirmationDialog>
    </View>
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
      <CourtDay date={date} today={today} />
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

function RentalsDay({ date, wide }: { date: string; wide: boolean }) {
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
      ) : wide ? (
        <RentalsTable rows={day.data.rentals} />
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
        {isOverdue(borrower) ? <OverdueChip /> : null}
      </View>
      {borrower.purokName ? <Text style={[typography.caption, { color: colors["text-secondary"] }]}>{borrower.purokName}</Text> : null}
      <Text style={[typography.body, { color: colors["text-primary"] }]}>{items}</Text>
      <Text style={[typography.caption, { color: colors["text-secondary"] }]}>{when}</Text>
    </>
  );
  const userId = borrower.userId;
  return (
    <View style={{ gap: spacing.sm }}>
      {userId ? (
        <PressableCard
          accessibilityLabel={t("staff.bookings.borrowerA11y", { name, items, when, status: t(`status.booking.${status}`) })}
          onPress={() => router.push({ pathname: "/residents/[id]", params: { id: userId } })}
          style={{ gap: spacing.xs, padding: spacing.md }}
        >
          {body}
        </PressableCard>
      ) : (
        <Card style={{ gap: spacing.xs }}>{body}</Card>
      )}
      <HandoverAction booking={borrower} />
    </View>
  );
}

function Borrowers({ wide }: { wide: boolean }) {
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
      {wide ? <RentalsTable rows={rows} /> : rows.map((b) => <BorrowerRow key={b.id} borrower={b} />)}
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

/** Desktop table columns for rentals: flex weights and heading keys. */
const RENTAL_COLUMNS = [
  { key: "resident", flex: 2, label: "staff.web.columns.resident" },
  { key: "purok", flex: 1, label: "profileForm.purok" },
  { key: "items", flex: 2.2, label: "staff.bookings.columns.items" },
  { key: "days", flex: 2, label: "staff.bookings.columns.days" },
  { key: "status", flex: 1.4, label: "staff.web.columns.status" },
  { key: "action", flex: 2, label: "staff.web.columns.action" },
] as const;

/**
 * Rentals as one table (desktop): who, purok, items, days, status, and Open for the
 * resident's record (an audited view) when the row has one.
 */
function RentalsTable({ rows }: { rows: (StaffBooking & Partial<Pick<StaffBorrower, "userId" | "purokName">>)[] }) {
  const { t } = useTranslation();
  const cell = (i: number) => ({ flex: RENTAL_COLUMNS[i]!.flex, paddingRight: spacing.sm });
  return (
    <Card style={{ paddingVertical: spacing.sm }}>
      <View style={{ flexDirection: "row", paddingBottom: spacing.sm }}>
        {RENTAL_COLUMNS.map((c) => (
          <Text key={c.key} style={[typography.caption, { flex: c.flex, color: colors["text-secondary"] }]}>
            {t(c.label)}
          </Text>
        ))}
      </View>
      {rows.map((r) => {
        const name = r.residentName ?? t("staff.bookings.deletedAccount");
        const userId = r.userId;
        return (
          <View key={r.id} style={{ flexDirection: "row", alignItems: "center", minHeight: 56, borderTopWidth: 1, borderTopColor: colors.border }}>
            <Text style={[typography.label, cell(0), { color: colors.navy }]} numberOfLines={1}>
              {name}
            </Text>
            <Text style={[typography.caption, cell(1), { color: colors["text-secondary"] }]}>{r.purokName ?? "—"}</Text>
            <Text style={[typography.caption, cell(2), { color: colors["text-primary"] }]}>{linesSummary(t, r.lines)}</Text>
            <Text style={[typography.caption, cell(3), { color: colors["text-primary"] }]}>{formatBookingWhen(r)}</Text>
            <View style={[cell(4), { alignItems: "flex-start", gap: spacing.xs }]}>
              <StatusBadge kind="booking" status={bookingDisplayStatus(r.status, r.paid)} />
              {isOverdue(r) ? <OverdueChip /> : null}
            </View>
            <View style={[cell(5), { flexDirection: "row", alignItems: "center", gap: spacing.xs, flexWrap: "wrap", paddingVertical: spacing.xs }]}>
              <HandoverAction booking={r} compact />
              {userId ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t("staff.bookings.openResidentA11y", { name })}
                  onPress={() => router.push({ pathname: "/residents/[id]", params: { id: userId } })}
                  cssInterop={false}
                  style={({ pressed }) => ({
                    minHeight: 48,
                    justifyContent: "center",
                    paddingHorizontal: spacing.md,
                    borderRadius: radii.md,
                    alignSelf: "flex-start",
                    backgroundColor: pressed ? colors["primary-surface"] : "transparent",
                  })}
                >
                  <Text style={[typography.label, { color: colors.primary }]}>{t("staff.web.open")}</Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        );
      })}
    </Card>
  );
}

/**
 * Staff → Bookings: what is on for one day. Court Schedule lists every court
 * booking and block; Rentals Inventory shows stock left per item and who has it,
 * for one day or as the list of everyone borrowing now.
 * Approvals lists every Pending reservation to mark paid, approve or reject.
 * Rentals hand items over (picked up) and take them back (returned); overdue ones are flagged.
 */
export function StaffBookingsScreen() {
  const { t } = useTranslation();
  const today = manilaDay(new Date());
  // `?view=rentals|approvals` (from the dashboard) opens on that view.
  const params = useLocalSearchParams<{ view?: string }>();
  const [view, setView] = useState<View_>(params.view === "rentals" || params.view === "approvals" ? params.view : "court");
  const [date, setDate] = useState(today);
  const [scope, setScope] = useState<RentalsScope>("day");
  const qc = useQueryClient();
  const fetching = useIsFetching({ queryKey: staffKeys.bookings }) > 0;
  const wide = useWindowDimensions().width >= DESKTOP_WIDTH;

  return (
    <DesktopPageShell clock title={t("staff.bookings.title")} subtitle={t("staff.web.pages.bookings")}>
      <Screen
        edges={[]}
        // Desktop: the shell's sky gradient shows through.
        background={wide ? "transparent" : undefined}
        onRefresh={() => void qc.invalidateQueries({ queryKey: staffKeys.bookings })}
        refreshing={fetching}
        // Desktop: use the full width (the phone column is capped at 720) so the calendar can be large.
        contentStyle={wide ? { paddingLeft: spacing.xl, paddingRight: spacing.xl } : undefined}
      >
        {/* Desktop: both switches on one toolbar row instead of two full-width bars. */}
        <View style={wide ? { flexDirection: "row", gap: spacing.lg, alignItems: "flex-end" } : { gap: spacing.md }}>
          <View style={wide ? { flex: 3 } : undefined}>
            <SegmentedControl<View_>
              label={t("staff.bookings.viewLabel")}
              options={[
                { value: "approvals", label: t("staff.bookings.approvalsTab") },
                { value: "court", label: t("staff.bookings.court") },
                { value: "rentals", label: t("staff.bookings.rentals") },
              ]}
              value={view}
              onChange={setView}
            />
          </View>
          {view === "rentals" ? (
            <View style={wide ? { flex: 2 } : undefined}>
              <SegmentedControl<RentalsScope>
                label={t("staff.bookings.scopeLabel")}
                options={[
                  { value: "day", label: t("staff.bookings.scopeDay") },
                  { value: "all", label: t("staff.bookings.scopeAll") },
                ]}
                value={scope}
                onChange={setScope}
              />
            </View>
          ) : null}
        </View>
        {view === "approvals" ? (
          <BookingApprovals wide={wide} />
        ) : view === "court" ? (
          <CourtSchedule date={date} today={today} wide={wide} onChange={setDate} />
        ) : scope === "all" ? (
          <Borrowers wide={wide} />
        ) : wide ? (
          // Desktop: pick the day on the left (stepper + calendar), the day's stock and renters on the right.
          <View style={{ flexDirection: "row", alignItems: "flex-start", gap: spacing.lg }}>
            <View style={{ width: 380, gap: spacing.md }}>
              <DayStepper date={date} today={today} onChange={setDate} />
              {/* Keyed by month: the stepper can cross into another month, and the calendar follows. */}
              <MonthCalendar key={date.slice(0, 7)} value={date} onChange={setDate} minDate={addDays(today, -365)} maxDate={addDays(today, 180)} />
            </View>
            <View style={{ flex: 1, gap: spacing.md }}>
              <RentalsDay date={date} wide />
            </View>
          </View>
        ) : (
          <>
            <DayStepper date={date} today={today} onChange={setDate} />
            <RentalsDay date={date} wide={false} />
          </>
        )}
      </Screen>
    </DesktopPageShell>
  );
}
