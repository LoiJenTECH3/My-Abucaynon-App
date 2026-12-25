import { router } from "expo-router";
import { ArrowLeft, CalendarDays, FileText, LayoutDashboard, Megaphone, Users } from "lucide-react-native";
import { useTranslation } from "react-i18next";

import { WebTabsShell, type WebTab } from "@/components/navigation/WebTabsShell";
import { useStaffSummary } from "@/features/staff/api";

/**
 * Staff area on web (the hall desktop): the same tabs as the phone NativeTabs in
 * `_layout.tsx` (keep both sets identical), as a left sidebar at ≥1024px with each
 * queue's waiting count. Approved exception (2026-12-15), see AGENTS.md.
 */
export default function StaffWebLayout() {
  const { t } = useTranslation();
  const summary = useStaffSummary().data;
  const waiting = (label: string, count: number | null | undefined) => ({
    label,
    count,
    countA11y: t("staff.web.navCountA11y", { label, count }),
  });

  const tabs: WebTab[] = [
    { name: "staff", href: "/staff", icon: LayoutDashboard, label: t("staff.tabs.dashboard") },
    { name: "requests", href: "/requests", icon: FileText, ...waiting(t("staff.tabs.requests"), summary?.requestsPending) },
    { name: "bookings", href: "/bookings", icon: CalendarDays, ...waiting(t("staff.tabs.bookings"), summary?.bookingsPending) },
    { name: "residents", href: "/residents", icon: Users, ...waiting(t("staff.tabs.residents"), summary?.residentsToVerify) },
    { name: "manage-announcements", href: "/manage-announcements", icon: Megaphone, label: t("staff.tabs.announcements") },
  ];

  return (
    <WebTabsShell
      tabs={tabs}
      navLabel={t("staff.navLabel")}
      subtitle={t("staff.title")}
      footerLink={{ icon: ArrowLeft, label: t("staff.backToApp"), onPress: () => router.replace("/home") }}
    />
  );
}
