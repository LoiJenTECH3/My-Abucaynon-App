import { bookingDisplayStatus, type BookingDetail } from "@abucaynon/shared";
import { useLocalSearchParams } from "expo-router";
import { Building2, CircleAlert, CircleCheck, Hourglass, Tent, Wallet } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { IconTile } from "@/components/ui/IconTile";
import { CourtIcon } from "@/components/icons/CourtIcon";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ConfirmationDialog } from "@/components/ui/ConfirmationDialog";
import { Screen } from "@/components/ui/Screen";
import { ErrorState, LoadingState } from "@/components/ui/StateViews";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { errorMessageKey } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { useRefreshOnFocus } from "@/lib/useRefreshOnFocus";
import { colors, radii, spacing, typography } from "@/theme";

import { useBooking, useCancelBooking } from "../api";
import { formatBookingWhen } from "../format";

function Note({
  tone,
  icon: Icon,
  text,
}: {
  tone: "success" | "warning" | "error" | "primary" | "info";
  icon: typeof CircleCheck;
  text: string;
}) {
  const color = tone === "primary" ? colors.primary : colors[tone];
  return (
    <View
      accessibilityRole={tone === "error" ? "alert" : undefined}
      style={{
        flexDirection: "row",
        gap: spacing.sm,
        padding: spacing.md,
        borderRadius: radii.md,
        backgroundColor: colors[`${tone}-surface`],
      }}
    >
      <Icon size={22} color={color} />
      <Text style={[typography.body, { color: colors["text-primary"], flex: 1 }]}>{text}</Text>
    </View>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ gap: 2 }}>
      <Text style={[typography.label, { color: colors["text-secondary"] }]}>{label}</Text>
      <Text style={[typography.body, { color: colors["text-primary"] }]}>{value}</Text>
    </View>
  );
}

/** One of the resident's bookings: what and when, status, hold time, where to go, and Cancel. */
export function BookingDetailScreen() {
  const { id, sent } = useLocalSearchParams<{ id: string; sent?: string }>();
  const booking = useBooking(id);
  useRefreshOnFocus(booking.refetch);

  if (booking.isPending) return <LoadingState fullScreen />;
  if (booking.isError) {
    return <ErrorState fullScreen messageKey={errorMessageKey(booking.error)} onRetry={() => void booking.refetch()} />;
  }
  return (
    <BookingDetailView
      booking={booking.data}
      sent={sent === "1"}
      refreshing={booking.isRefetching}
      onRefresh={() => void booking.refetch()}
    />
  );
}

function BookingDetailView({
  booking,
  sent,
  refreshing,
  onRefresh,
}: {
  booking: BookingDetail;
  sent: boolean;
  refreshing: boolean;
  onRefresh: () => void;
}) {
  const { t } = useTranslation();
  const cancel = useCancelBooking();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const court = booking.kind === "court";
  const Icon = court ? CourtIcon : Tent;
  const display = bookingDisplayStatus(booking.status, booking.paid);
  const unpaid = display === "pending";

  const doCancel = async () => {
    setError(null);
    try {
      await cancel.mutateAsync(booking.id);
    } catch (err) {
      setError(errorMessageKey(err));
    }
    setConfirming(false);
  };

  return (
    <Screen edges={[]} onRefresh={onRefresh} refreshing={refreshing} contentStyle={{ gap: spacing.lg }}>
      {sent && unpaid ? <Note tone="success" icon={CircleCheck} text={t("bookings.detail.sent")} /> : null}

      <Card style={{ gap: spacing.sm }}>
        <View style={{ flexDirection: "row", gap: spacing.md, alignItems: "center" }}>
          <IconTile icon={Icon} color="#00695C" tint="#E0F2F1" size={56} />
          <View style={{ flex: 1, gap: 4 }}>
            <Text accessibilityRole="header" style={[typography.sectionTitle, { color: colors.navy }]}>
              {t(court ? "bookings.court" : "bookings.equipment")}
            </Text>
            <StatusBadge kind="booking" status={display} />
          </View>
        </View>
        <Text style={[typography.body, { color: colors.navy, fontWeight: "600" }]}>{formatBookingWhen(booking)}</Text>
      </Card>

      {unpaid && booking.holdExpiresAt ? (
        <Note
          tone="warning"
          icon={Hourglass}
          text={t("bookings.detail.pendingNote", { date: formatDateTime(booking.holdExpiresAt) })}
        />
      ) : null}
      {display === "paid" ? <Note tone="info" icon={Wallet} text={t("bookings.detail.paidNote")} /> : null}
      {booking.status === "approved" ? <Note tone="success" icon={CircleCheck} text={t("bookings.detail.approvedNote")} /> : null}
      {booking.status === "rejected" ? (
        <Note
          tone="error"
          icon={CircleAlert}
          text={booking.reason ? t("bookings.detail.rejectedReason", { reason: booking.reason }) : t("bookings.detail.rejected")}
        />
      ) : null}
      {booking.status === "expired" ? <Note tone="error" icon={CircleAlert} text={t("bookings.detail.expired")} /> : null}

      <Card style={{ gap: spacing.md }}>
        {!court
          ? booking.lines.map((line) => (
              <Field key={line.itemCode} label={t(`bookings.${line.itemCode}`)} value={String(line.qty)} />
            ))
          : null}
        {booking.purpose ? <Field label={t("bookings.equipmentForm.purpose")} value={booking.purpose} /> : null}
        <Field label={t("bookings.detail.sentOn")} value={formatDateTime(booking.createdAt)} />
      </Card>

      <Note
        tone="primary"
        icon={Building2}
        text={t(court ? "bookings.detail.courtNote" : "bookings.equipmentForm.pickupNote")}
      />

      {error ? <Note tone="error" icon={CircleAlert} text={t(error)} /> : null}

      {booking.canCancel ? (
        <View style={{ gap: spacing.xs }}>
          <Button variant="danger" label={t("bookings.detail.cancel")} onPress={() => setConfirming(true)} />
          <Text style={[typography.caption, { color: colors["text-secondary"], textAlign: "center" }]}>
            {t("bookings.detail.cancelBy", { date: formatDateTime(booking.cancelBy) })}
          </Text>
        </View>
      ) : unpaid ? (
        <Text style={[typography.caption, { color: colors["text-secondary"], textAlign: "center" }]}>
          {t("bookings.detail.cancelClosed")}
        </Text>
      ) : display === "paid" || display === "approved" ? (
        <Text style={[typography.caption, { color: colors["text-secondary"], textAlign: "center" }]}>
          {t("bookings.detail.cancelAtHall")}
        </Text>
      ) : null}

      <ConfirmationDialog
        visible={confirming}
        destructive
        title={t("bookings.detail.cancelTitle")}
        message={t("bookings.detail.cancelBody")}
        confirmLabel={t("bookings.detail.cancelConfirm")}
        cancelLabel={t("bookings.detail.keep")}
        loading={cancel.isPending}
        onConfirm={() => void doCancel()}
        onCancel={() => setConfirming(false)}
      />
    </Screen>
  );
}
