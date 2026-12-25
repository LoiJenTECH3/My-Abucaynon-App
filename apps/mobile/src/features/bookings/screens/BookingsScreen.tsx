import type { BookingGroup } from "@abucaynon/shared";
import { router, type Href } from "expo-router";
import { CalendarCheck, CalendarDays, ChevronRight, ScrollText, Tent } from "lucide-react-native";
import { useState, type ComponentType, type ReactElement } from "react";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { IconTile } from "@/components/ui/IconTile";
import { PressableCard } from "@/components/ui/PressableCard";
import { CourtIcon } from "@/components/icons/CourtIcon";
import { ConfirmationDialog } from "@/components/ui/ConfirmationDialog";
import { InfiniteList } from "@/components/ui/InfiniteList";
import { Screen } from "@/components/ui/Screen";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { EmptyState } from "@/components/ui/StateViews";
import { useCan } from "@/features/me/api";
import { OpenAllDayNote } from "@/features/services/components/OpenAllDayNote";
import { useProtectedAction } from "@/features/services/useProtectedAction";
import { useRefreshOnFocus } from "@/lib/useRefreshOnFocus";
import { colors, MINIMAL, spacing, typography } from "@/theme";
import { HeaderInfo } from "@/components/ui/InfoButton";

import { useMyBookings } from "../api";
import { BookingCard } from "../components/BookingCard";

type IconComponent = ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;

function OptionCard({
  icon: Icon,
  title,
  body,
  onPress,
}: {
  icon: IconComponent;
  title: string;
  body: string;
  onPress: () => void;
}) {
  return (
    <PressableCard
      accessibilityLabel={`${title}. ${body}`}
      onPress={onPress}
      style={{ flexDirection: "row", alignItems: "center", gap: spacing.md, padding: spacing.md }}
    >
      <IconTile icon={Icon} color="#00695C" tint="#E0F2F1" size={56} />
      {/* Phones keep just the title; the rules stay in the spoken label and on the next screen. */}
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[typography.sectionTitle, { color: colors.navy }]}>{title}</Text>
        {MINIMAL ? null : <Text style={[typography.caption, { color: colors["text-secondary"] }]}>{body}</Text>}
      </View>
      <ChevronRight size={24} color={colors.primary} />
    </PressableCard>
  );
}

/**
 * Services → Reservations & Rentals: reserve the Covered Court or rent equipment any time, then
 * follow them in two lists: Reservations (pay at the hall, wait for approval) and Booked.
 */
export function BookingsScreen() {
  const { t } = useTranslation();
  const [group, setGroup] = useState<BookingGroup>("reservations");
  const canBook = useCan("bookings.create");
  const guard = useProtectedAction("bookings.create");
  const [forbidden, setForbidden] = useState(false);
  const go = (href: Href) => guard(() => router.push(href), () => setForbidden(true));

  const header = (
    <View style={{ gap: spacing.md }}>
      <HeaderInfo title={t("services.bookings.title")} body={t("services.bookings.intro")} />
      <OpenAllDayNote bodyKey="bookings.openAllDayBody" />
      <SectionHeader title={t("services.bookings.optionsTitle")} />
      <OptionCard
        icon={CourtIcon}
        title={t("bookings.bookCourt")}
        body={t("bookings.courtRules")}
        onPress={() => go("/services/bookings/court")}
      />
      <OptionCard
        icon={Tent}
        title={t("bookings.rentEquipment")}
        body={t("bookings.equipmentRules")}
        onPress={() => go("/services/bookings/equipment")}
      />
      <OptionCard
        icon={ScrollText}
        title={t("bookingTerms.linkTitle")}
        body={t("bookingTerms.linkBody")}
        onPress={() => router.push("/services/bookings/terms")}
      />
      <SectionHeader title={t("bookings.listTitle")} info={t(`bookings.groups.${group}Hint`)} />
      <SegmentedControl
        label={t("bookings.listTitle")}
        value={group}
        onChange={setGroup}
        options={[
          { value: "reservations", label: t("bookings.groups.reservations") },
          { value: "booked", label: t("bookings.groups.booked") },
        ]}
      />
    </View>
  );

  const dialog = (
    <ConfirmationDialog
      visible={forbidden}
      title={t("services.forbiddenTitle")}
      message={t("errors.forbidden")}
      confirmLabel={t("common.ok")}
      cancelLabel={t("common.close")}
      onConfirm={() => setForbidden(false)}
      onCancel={() => setForbidden(false)}
    />
  );

  // Unverified residents can't book, so they have none to list.
  if (!canBook) {
    return (
      <Screen edges={[]} contentStyle={{ gap: spacing.md }}>
        {header}
        <EmptyState icon={CalendarDays} title={t("bookings.emptyTitle")} body={t("bookings.emptyBody")} />
        {dialog}
      </Screen>
    );
  }
  return <BookingsList group={group} header={header} dialog={dialog} />;
}

function BookingsList({ group, header, dialog }: { group: BookingGroup; header: ReactElement; dialog: ReactElement }) {
  const { t } = useTranslation();
  const list = useMyBookings(group);
  useRefreshOnFocus(list.refetch);
  const empty =
    group === "booked" ? (
      <EmptyState icon={CalendarCheck} title={t("bookings.groups.bookedEmptyTitle")} body={t("bookings.groups.bookedEmptyBody")} />
    ) : (
      <EmptyState icon={CalendarDays} title={t("bookings.emptyTitle")} body={t("bookings.emptyBody")} />
    );
  return (
    <>
      <InfiniteList
        query={list}
        header={header}
        renderItem={(booking) => <BookingCard booking={booking} />}
        empty={empty}
      />
      {dialog}
    </>
  );
}
