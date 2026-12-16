import { NativeTabs } from "expo-router/native-tabs";
import { useTranslation } from "react-i18next";

const SELECTED = "#1557B0";
const UNSELECTED = "#5F6B7A";

/**
 * Role-gated staff area: its own NativeTabs, never nested inside the resident
 * tabs (the (app) Stack mounts it only for staff-type roles from /v1/me, and
 * every staff API route checks permissions again). The tab set is fixed; each
 * tab has its own native Stack. Web uses `_layout.web.tsx` (sidebar on desktop).
 */
export default function StaffTabsLayout() {
  const { t } = useTranslation();
  return (
    <NativeTabs tintColor={SELECTED} iconColor={UNSELECTED} labelStyle={{ color: UNSELECTED }} disableTransparentOnScrollEdge>
      <NativeTabs.Trigger name="staff">
        <NativeTabs.Trigger.Label selectedStyle={{ color: SELECTED }}>{t("staff.tabs.dashboard")}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf={{ default: "square.grid.2x2", selected: "square.grid.2x2.fill" }}
          md="dashboard"
          selectedColor={SELECTED}
        />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="requests">
        <NativeTabs.Trigger.Label selectedStyle={{ color: SELECTED }}>{t("staff.tabs.requests")}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: "doc.text", selected: "doc.text.fill" }} md="description" selectedColor={SELECTED} />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="bookings">
        <NativeTabs.Trigger.Label selectedStyle={{ color: SELECTED }}>{t("staff.tabs.bookings")}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: "calendar", selected: "calendar.circle.fill" }} md="event" selectedColor={SELECTED} />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="residents">
        <NativeTabs.Trigger.Label selectedStyle={{ color: SELECTED }}>{t("staff.tabs.residents")}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: "person.2", selected: "person.2.fill" }} md="group" selectedColor={SELECTED} />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="manage-announcements">
        <NativeTabs.Trigger.Label selectedStyle={{ color: SELECTED }}>{t("staff.tabs.announcements")}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: "megaphone", selected: "megaphone.fill" }} md="campaign" selectedColor={SELECTED} />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
