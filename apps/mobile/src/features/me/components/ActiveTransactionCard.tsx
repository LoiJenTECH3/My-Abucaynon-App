import { bookingDisplayStatus, type ActiveItem } from "@abucaynon/shared";
import { router } from "expo-router";
import { ChevronRight, FileText, Tent, TriangleAlert } from "lucide-react-native";
import type { ComponentType } from "react";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { IconTile } from "@/components/ui/IconTile";
import { PressableCard } from "@/components/ui/PressableCard";
import { CourtIcon } from "@/components/icons/CourtIcon";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatDate } from "@/lib/format";
import { colors, spacing, typography } from "@/theme";

type IconComponent = ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;

const ICON: Record<ActiveItem["kind"], { icon: IconComponent; color: string; tint: string }> = {
  request: { icon: FileText, color: "#1557B0", tint: "#E8F0FC" },
  report: { icon: TriangleAlert, color: "#A15C00", tint: "#FFF4DC" },
  court_booking: { icon: CourtIcon, color: "#00695C", tint: "#E0F2F1" },
  equipment_booking: { icon: Tent, color: "#00695C", tint: "#E0F2F1" },
};

/** Translated title for an active item ("Barangay Clearance", "Drainage / flooding", ...). */
export function activeItemTitle(t: (key: string) => string, item: ActiveItem): string {
  if (item.kind === "request") return t(`documents.${item.subject}`);
  if (item.kind === "report") return t(`reports.categories.${item.subject}`);
  return t(item.kind === "court_booking" ? "bookings.court" : "bookings.equipment");
}

export function ActiveTransactionCard({ item }: { item: ActiveItem }) {
  const { t } = useTranslation();
  const look = ICON[item.kind];
  const Icon = look.icon;
  const title = activeItemTitle(t, item);
  const dateLabel = t(item.kind.endsWith("booking") ? "activeItems.bookedFor" : "activeItems.submittedOn", {
    date: formatDate(item.date),
  });
  const status =
    item.kind === "court_booking" || item.kind === "equipment_booking"
      ? t(`status.booking.${bookingDisplayStatus(item.status, item.paid)}`)
      : t(`status.${item.kind}.${item.status}`);

  return (
    <PressableCard
      accessibilityLabel={[title, item.referenceNo, dateLabel, status].filter(Boolean).join(". ")}
      accessibilityHint={t("activeItems.viewDetails")}
      onPress={() =>
        item.kind === "report"
          ? router.push({ pathname: "/services/reports/[id]", params: { id: item.id } })
          : item.kind === "request"
            ? router.push({ pathname: "/services/requests/[id]", params: { id: item.id } })
            : router.push({ pathname: "/services/bookings/[id]", params: { id: item.id } })
      }
      style={{ flexDirection: "row", alignItems: "center", gap: spacing.md, padding: spacing.md }}
    >
      <IconTile icon={Icon} color={look.color} tint={look.tint} size={48} />
      <View style={{ flex: 1, gap: 4 }}>
        {item.referenceNo ? (
          <Text style={[typography.label, { color: colors.navy }]}>{item.referenceNo}</Text>
        ) : null}
        <Text style={[typography.body, { color: colors["text-primary"] }]}>{title}</Text>
        <Text style={[typography.caption, { color: colors["text-secondary"] }]}>{dateLabel}</Text>
        {item.kind === "request" ? (
          <StatusBadge kind="request" status={item.status} />
        ) : item.kind === "report" ? (
          <StatusBadge kind="report" status={item.status} />
        ) : (
          <StatusBadge kind="booking" status={bookingDisplayStatus(item.status, item.paid)} />
        )}
        <View style={{ flexDirection: "row", alignItems: "center", gap: 2, marginTop: 2 }}>
          <Text style={[typography.label, { color: colors.primary }]}>{t("activeItems.viewDetails")}</Text>
          <ChevronRight size={20} color={colors.primary} />
        </View>
      </View>
    </PressableCard>
  );
}
