import { Armchair, CalendarDays, Table, Tent } from "lucide-react-native";
import { useTranslation } from "react-i18next";

import { ServiceModule } from "../components/ServiceModule";

export function BookingsScreen() {
  const { t } = useTranslation();
  return (
    <ServiceModule
      intro={t("services.bookings.intro")}
      optionsTitle={t("services.bookings.optionsTitle")}
      options={[
        { key: "court", label: t("bookings.court"), description: t("bookings.courtRules"), icon: CalendarDays },
        { key: "chairs", label: t("bookings.chairs"), description: t("bookings.equipmentRules"), icon: Armchair },
        { key: "tables", label: t("bookings.tables"), description: t("bookings.equipmentRules"), icon: Table },
        { key: "tents", label: t("bookings.tents"), description: t("bookings.equipmentRules"), icon: Tent },
      ]}
      actionLabel={t("services.bookings.action")}
      permission="bookings.create"
      kinds={["court_booking", "equipment_booking"]}
      emptyTitle={t("services.bookings.empty")}
    />
  );
}
