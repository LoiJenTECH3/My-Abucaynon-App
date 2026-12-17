import { router } from "expo-router";
import { Bell, BriefcaseBusiness, House, LayoutGrid, UserRound } from "lucide-react-native";
import { useTranslation } from "react-i18next";

import { WebTabsShell, type WebTab } from "@/components/navigation/WebTabsShell";
import { useMe } from "@/features/me/api";
import { useUnreadCount } from "@/features/notifications/api";

/**
 * Resident app on web: the same four tabs as the phone NativeTabs in `_layout.tsx`
 * (keep both sets identical), as a left sidebar at ≥1024px and a bottom bar below.
 * Staff also get a Staff Tools link at the foot of the sidebar.
 * Approved exception (2026-12-16), see AGENTS.md.
 */
export default function ResidentWebLayout() {
  const { t } = useTranslation();
  const unread = useUnreadCount().data?.count ?? 0;
  const isStaff = Boolean(useMe().data?.isStaff);

  const tabs: WebTab[] = [
    { name: "home", href: "/home", icon: House, label: t("tabs.home") },
    { name: "services", href: "/services", icon: LayoutGrid, label: t("tabs.services") },
    {
      name: "notifications",
      href: "/notifications",
      icon: Bell,
      label: t("tabs.notifications"),
      count: unread,
      countA11y: t("tabs.unreadA11y", { label: t("tabs.notifications"), count: unread }),
    },
    { name: "profile", href: "/profile", icon: UserRound, label: t("tabs.profile") },
  ];

  return (
    <WebTabsShell
      tabs={tabs}
      navLabel={t("tabs.navLabel")}
      subtitle={t("home.tagline")}
      footerLink={isStaff ? { icon: BriefcaseBusiness, label: t("staff.open"), onPress: () => router.push("/staff") } : undefined}
    />
  );
}
