import { bookingDisplayStatus, type BookingSummary } from "@abucaynon/shared";
import type { TFunction } from "i18next";
import { router } from "expo-router";
import { ChevronRight, Tent } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { IconTile } from "@/components/ui/IconTile";
import { PressableCard } from "@/components/ui/PressableCard";
import { CourtIcon } from "@/components/icons/CourtIcon";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { colors, spacing, typography } from "@/theme";

import { formatBookingWhen } from "../format";

/** "30 chairs, 4 tables". */
export function linesSummary(t: TFunction, lines: BookingSummary["lines"]) {
  return lines.map((l) => t(`bookings.itemCount.${l.itemCode}`, { count: l.qty })).join(", ");
}

/** One row in "My bookings": what, when, status. Opens the booking. */
export function BookingCard({ booking }: { booking: BookingSummary }) {
  const { t } = useTranslation();
  const court = booking.kind === "court";
  const title = t(court ? "bookings.court" : "bookings.equipment");
  const when = formatBookingWhen(booking);
  const items = court ? "" : linesSummary(t, booking.lines);
  const display = bookingDisplayStatus(booking.status, booking.paid);
  const status = t(`status.booking.${display}`);
  const Icon = court ? CourtIcon : Tent;

  return (
    <PressableCard
      accessibilityLabel={[title, when, items, status].filter(Boolean).join(". ")}
      accessibilityHint={t("activeItems.viewDetails")}
      onPress={() => router.push({ pathname: "/services/bookings/[id]", params: { id: booking.id } })}
      style={{ flexDirection: "row", alignItems: "center", gap: spacing.md, padding: spacing.md }}
    >
      <IconTile icon={Icon} color="#00695C" tint="#E0F2F1" size={48} />
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={[typography.label, { color: colors.navy }]}>{title}</Text>
        <Text style={[typography.caption, { color: colors["text-primary"] }]}>{when}</Text>
        {items ? <Text style={[typography.caption, { color: colors["text-secondary"] }]}>{items}</Text> : null}
        <StatusBadge kind="booking" status={display} />
      </View>
      <ChevronRight size={22} color={colors["text-secondary"]} />
    </PressableCard>
  );
}
