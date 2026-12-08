import { router, type Href } from "expo-router";
import { CalendarDays, ChevronRight, Tent } from "lucide-react-native";
import { useState, type ComponentType, type ReactElement } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View } from "react-native";

import { CourtIcon } from "@/components/icons/CourtIcon";
import { ConfirmationDialog } from "@/components/ui/ConfirmationDialog";
import { InfiniteList } from "@/components/ui/InfiniteList";
import { Screen } from "@/components/ui/Screen";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { EmptyState } from "@/components/ui/StateViews";
import { useCan } from "@/features/me/api";
import { OpenAllDayNote } from "@/features/services/components/OpenAllDayNote";
import { useProtectedAction } from "@/features/services/useProtectedAction";
import { useRefreshOnFocus } from "@/lib/useRefreshOnFocus";
import { colors, radii, spacing, typography } from "@/theme";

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
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${body}`}
      onPress={onPress}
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
          width: 56,
          height: 56,
          borderRadius: 16,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#E0F2F1",
        }}
      >
        <Icon size={30} color="#00695C" strokeWidth={2.25} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[typography.sectionTitle, { color: colors.navy }]}>{title}</Text>
        <Text style={[typography.caption, { color: colors["text-secondary"] }]}>{body}</Text>
      </View>
      <ChevronRight size={24} color={colors.primary} />
    </Pressable>
  );
}

/** Services → Book Facilities: book the court or rent equipment any time, and follow bookings already sent. */
export function BookingsScreen() {
  const { t } = useTranslation();
  const canBook = useCan("bookings.create");
  const guard = useProtectedAction("bookings.create");
  const [forbidden, setForbidden] = useState(false);
  const go = (href: Href) => guard(() => router.push(href), () => setForbidden(true));

  const header = (
    <View style={{ gap: spacing.md }}>
      <Text style={[typography.body, { color: colors["text-primary"] }]}>{t("services.bookings.intro")}</Text>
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
      <SectionHeader title={t("bookings.listTitle")} />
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
  return <BookingsList header={header} dialog={dialog} />;
}

function BookingsList({ header, dialog }: { header: ReactElement; dialog: ReactElement }) {
  const { t } = useTranslation();
  const list = useMyBookings();
  useRefreshOnFocus(list.refetch);
  return (
    <>
      <InfiniteList
        query={list}
        header={header}
        renderItem={(booking) => <BookingCard booking={booking} />}
        empty={<EmptyState icon={CalendarDays} title={t("bookings.emptyTitle")} body={t("bookings.emptyBody")} />}
      />
      {dialog}
    </>
  );
}
