import { NativeTabs } from "expo-router/native-tabs";
import { useTranslation } from "react-i18next";

import { useUnreadCount } from "@/features/notifications/api";
import { badgeCount } from "@/lib/format";

/**
 * Each tab lights up in its own color from the app's palette when selected
 * (all pass WCAG AA on white); unselected tabs are a neutral grey. `tint` is
 * the Android active-indicator pill behind the selected icon.
 */
const TAB_COLORS = {
  home: { color: "#1557B0", tint: "#E3EEFC" }, // blue: Clearances & Certificates
  services: { color: "#00695C", tint: "#E0F2F1" }, // teal: Reservations & Rentals
  notifications: { color: "#A15C00", tint: "#FFF4DC" }, // amber: alerts
  profile: { color: "#2E7D32", tint: "#E8F5E9" }, // green: verified resident
} as const;
const UNSELECTED = "#5F6B7A";

/**
 * Resident tabs: Home | Services | Notifications | Profile. The set is fixed
 * (never changes with role or verified status) and every tab shows a text label.
 */
export default function TabsLayout() {
  const { t } = useTranslation();
  const unread = useUnreadCount();
  const badge = badgeCount(unread.data?.count ?? 0);

  return (
    <NativeTabs
      tintColor={TAB_COLORS.home.color}
      iconColor={UNSELECTED}
      labelStyle={{ color: UNSELECTED }}
      disableTransparentOnScrollEdge
    >
      <NativeTabs.Trigger name="home" indicatorColor={TAB_COLORS.home.tint}>
        <NativeTabs.Trigger.Label selectedStyle={{ color: TAB_COLORS.home.color }}>{t("tabs.home")}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf={{ default: "house", selected: "house.fill" }}
          md="home"
          selectedColor={TAB_COLORS.home.color}
        />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="services" indicatorColor={TAB_COLORS.services.tint}>
        <NativeTabs.Trigger.Label selectedStyle={{ color: TAB_COLORS.services.color }}>
          {t("tabs.services")}
        </NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf={{ default: "square.grid.2x2", selected: "square.grid.2x2.fill" }}
          md="apps"
          selectedColor={TAB_COLORS.services.color}
        />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="notifications" indicatorColor={TAB_COLORS.notifications.tint}>
        <NativeTabs.Trigger.Label selectedStyle={{ color: TAB_COLORS.notifications.color }}>
          {t("tabs.notifications")}
        </NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf={{ default: "bell", selected: "bell.fill" }}
          md="notifications"
          selectedColor={TAB_COLORS.notifications.color}
        />
        {badge ? <NativeTabs.Trigger.Badge>{badge}</NativeTabs.Trigger.Badge> : null}
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="profile" indicatorColor={TAB_COLORS.profile.tint}>
        <NativeTabs.Trigger.Label selectedStyle={{ color: TAB_COLORS.profile.color }}>
          {t("tabs.profile")}
        </NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf={{ default: "person.crop.circle", selected: "person.crop.circle.fill" }}
          md="person"
          selectedColor={TAB_COLORS.profile.color}
        />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
