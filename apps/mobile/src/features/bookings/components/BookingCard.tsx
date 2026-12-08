import type { BookingSummary } from "@abucaynon/shared";
import type { TFunction } from "i18next";
import { router } from "expo-router";
import { ChevronRight, Tent } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View } from "react-native";

import { CourtIcon } from "@/components/icons/CourtIcon";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { colors, radii, spacing, typography } from "@/theme";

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
  const status = t(`status.booking.${booking.status}`);
  const Icon = court ? CourtIcon : Tent;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[title, when, items, status].filter(Boolean).join(". ")}
      accessibilityHint={t("activeItems.viewDetails")}
      onPress={() => router.push({ pathname: "/services/bookings/[id]", params: { id: booking.id } })}
      cssInterop={false}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.md,
        padding: spacing.md,
        borderRadius: radii.lg,
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: pressed ? colors["primary-surface"] : colors.background,
      })}
    >
      <View
        style={{
          width: 48,
          height: 48,
          borderRadius: 14,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#E0F2F1",
        }}
      >
        <Icon size={26} color="#00695C" strokeWidth={2.25} />
      </View>
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={[typography.label, { color: colors.navy }]}>{title}</Text>
        <Text style={[typography.caption, { color: colors["text-primary"] }]}>{when}</Text>
        {items ? <Text style={[typography.caption, { color: colors["text-secondary"] }]}>{items}</Text> : null}
        <StatusBadge kind="booking" status={booking.status} />
      </View>
      <ChevronRight size={22} color={colors["text-secondary"]} />
    </Pressable>
  );
}
