import { bookingDisplayStatus, type BookingAction, type StaffBorrower } from "@abucaynon/shared";
import { CalendarCheck } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ConfirmationDialog } from "@/components/ui/ConfirmationDialog";
import { FormField } from "@/components/ui/FormField";
import { SecondaryButton } from "@/components/ui/SecondaryButton";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/StateViews";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { linesSummary } from "@/features/bookings/components/BookingCard";
import { formatBookingWhen } from "@/features/bookings/format";
import { errorMessageKey } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { useRefreshOnFocus } from "@/lib/useRefreshOnFocus";
import { colors, spacing, typography } from "@/theme";

import { useBookingAction, useStaffPendingBookings } from "../api";

const REASON_MAX = 300;

/** One Pending reservation with the next decision: Mark as paid (unpaid) or Approve (paid), and Reject. */
function ApprovalCard({ booking, wide, onAction }: { booking: StaffBorrower; wide: boolean; onAction: (a: BookingAction) => void }) {
  const { t } = useTranslation();
  const name = booking.residentName ?? t("staff.bookings.deletedAccount");
  const kind = t(`bookings.${booking.kind}`);
  const when = formatBookingWhen(booking);
  const status = bookingDisplayStatus(booking.status, booking.paid);
  const items = booking.kind === "equipment" ? linesSummary(t, booking.lines) : "";
  return (
    <Card style={{ gap: spacing.sm, ...(wide ? { flexBasis: "48%", flexGrow: 1 } : null) }}>
      <View
        accessible
        accessibilityLabel={t("staff.bookings.approvals.cardA11y", { name, kind, when, status: t(`status.booking.${status}`) })}
        style={{ gap: spacing.xs }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, flexWrap: "wrap" }}>
          <Text style={[typography.sectionTitle, { color: colors.navy, flex: 1, minWidth: 160 }]}>{name}</Text>
          <StatusBadge kind="booking" status={status} />
        </View>
        {booking.purokName ? <Text style={[typography.caption, { color: colors["text-secondary"] }]}>{booking.purokName}</Text> : null}
        <Text style={[typography.label, { color: colors.primary }]}>{kind}</Text>
        <Text style={[typography.body, { color: colors["text-primary"] }]}>{when}</Text>
        {items ? <Text style={[typography.caption, { color: colors["text-primary"] }]}>{items}</Text> : null}
        {booking.purpose ? (
          <Text style={[typography.caption, { color: colors["text-secondary"] }]}>{t("staff.bookings.purpose", { purpose: booking.purpose })}</Text>
        ) : null}
        <Text style={[typography.caption, { color: colors["text-secondary"] }]}>
          {t("staff.bookings.approvals.submitted", { date: formatDate(booking.createdAt) })}
        </Text>
      </View>
      <View style={{ flexDirection: "row", gap: spacing.sm, flexWrap: "wrap" }}>
        <View style={{ flex: 1, minWidth: 160 }}>
          {booking.paid ? (
            <Button label={t("staff.bookings.approvals.approve")} onPress={() => onAction("approve")} />
          ) : (
            <Button label={t("staff.bookings.approvals.markPaid")} onPress={() => onAction("mark_paid")} />
          )}
        </View>
        <View style={{ flex: 1, minWidth: 160 }}>
          <Button label={t("staff.bookings.approvals.reject")} variant="danger" onPress={() => onAction("reject")} />
        </View>
      </View>
    </Card>
  );
}

/** Dashboard variant: one table row per reservation with its next decision inline. */
function ApprovalRow({ booking, first, onAction }: { booking: StaffBorrower; first: boolean; onAction: (a: BookingAction) => void }) {
  const { t } = useTranslation();
  const name = booking.residentName ?? t("staff.bookings.deletedAccount");
  const kind = t(`bookings.${booking.kind}`);
  const when = formatBookingWhen(booking);
  const status = bookingDisplayStatus(booking.status, booking.paid);
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.md,
        paddingVertical: spacing.sm,
        borderTopWidth: first ? 0 : 1,
        borderTopColor: colors.border,
      }}
    >
      <View
        accessible
        accessibilityLabel={t("staff.bookings.approvals.cardA11y", { name, kind, when, status: t(`status.booking.${status}`) })}
        style={{ flex: 1, minWidth: 0, gap: 2 }}
      >
        <Text numberOfLines={1} style={[typography.label, { color: colors.navy }]}>
          {name}
        </Text>
        <Text numberOfLines={1} style={[typography.caption, { color: colors["text-secondary"] }]}>
          {`${kind} · ${when}`}
        </Text>
      </View>
      <StatusBadge kind="booking" status={status} />
      <View style={{ width: 150 }}>
        {booking.paid ? (
          <Button label={t("staff.bookings.approvals.approve")} onPress={() => onAction("approve")} />
        ) : (
          <Button label={t("staff.bookings.approvals.markPaid")} onPress={() => onAction("mark_paid")} />
        )}
      </View>
      <View style={{ width: 120 }}>
        <Button label={t("staff.bookings.approvals.reject")} variant="danger" onPress={() => onAction("reject")} />
      </View>
    </View>
  );
}

/**
 * Staff → Bookings → Approvals: every Pending court booking and rental, soonest
 * first. Staff (and Super Admin, who holds every permission) mark a reservation
 * paid at the hall, approve it once paid, or reject it with a reason.
 * `limit` (the desktop dashboard) shows only the first few as compact rows.
 */
export function BookingApprovals({ wide, limit }: { wide: boolean; limit?: number }) {
  const { t } = useTranslation();
  const list = useStaffPendingBookings();
  useRefreshOnFocus(list.refetch);
  const act = useBookingAction();
  const [pending, setPending] = useState<{ booking: StaffBorrower; action: BookingAction } | null>(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  if (list.isPending) return <LoadingState />;
  if (list.isError) return <ErrorState messageKey={errorMessageKey(list.error)} onRetry={() => void list.refetch()} />;
  const all = list.data.pages.flatMap((p) => p.items);
  const rows = limit ? all.slice(0, limit) : all;

  const open = (booking: StaffBorrower, action: BookingAction) => {
    setPending({ booking, action });
    setReason("");
    setError(null);
  };
  const confirm = () => {
    if (!pending) return;
    setError(null);
    act.mutate(
      { id: pending.booking.id, input: { action: pending.action, reason: pending.action === "reject" ? reason.trim() : undefined } },
      { onSuccess: () => setPending(null), onError: (e) => setError(errorMessageKey(e)) },
    );
  };
  const label = pending ? t(`staff.bookings.approvals.${pending.action === "mark_paid" ? "markPaid" : pending.action}`) : "";

  return (
    <>
      {limit ? null : (
        <Text style={[typography.caption, { color: colors["text-secondary"] }]}>{t("staff.bookings.approvals.hint")}</Text>
      )}
      {rows.length === 0 ? (
        <EmptyState icon={CalendarCheck} title={t("staff.bookings.approvals.empty")} />
      ) : limit ? (
        <View>
          {rows.map((b, i) => (
            <ApprovalRow key={b.id} booking={b} first={i === 0} onAction={(a) => open(b, a)} />
          ))}
        </View>
      ) : (
        <View style={wide ? { flexDirection: "row", flexWrap: "wrap", gap: spacing.md } : { gap: spacing.md }}>
          {rows.map((b) => (
            <ApprovalCard key={b.id} booking={b} wide={wide} onAction={(a) => open(b, a)} />
          ))}
        </View>
      )}
      {!limit && list.hasNextPage ? (
        <SecondaryButton label={t("staff.bookings.showMore")} loading={list.isFetchingNextPage} onPress={() => void list.fetchNextPage()} />
      ) : null}

      <ConfirmationDialog
        visible={pending !== null}
        title={label}
        message={pending ? t(`staff.bookings.approvals.confirm.${pending.action}`) : ""}
        confirmLabel={label}
        cancelLabel={t("common.cancel")}
        destructive={pending?.action === "reject"}
        loading={act.isPending}
        confirmDisabled={pending?.action === "reject" && reason.trim() === ""}
        onConfirm={confirm}
        onCancel={() => setPending(null)}
      >
        {pending?.action === "reject" ? (
          <FormField
            label={t("staff.bookings.approvals.reasonLabel")}
            placeholder={t("staff.bookings.approvals.reasonPlaceholder")}
            value={reason}
            onChangeText={setReason}
            multiline
            maxLength={REASON_MAX}
            textAlignVertical="top"
            style={{ minHeight: 96, paddingTop: spacing.sm + 4, paddingBottom: spacing.sm + 4 }}
          />
        ) : null}
        {error ? (
          <Text accessibilityRole="alert" style={[typography.caption, { color: colors.error }]}>
            {t(error)}
          </Text>
        ) : null}
      </ConfirmationDialog>
    </>
  );
}
