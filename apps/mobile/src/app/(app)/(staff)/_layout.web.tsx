import { Image } from "expo-image";
import { router } from "expo-router";
import { TabList, TabSlot, TabTrigger, Tabs, type TabTriggerSlotProps } from "expo-router/ui";
import { ArrowLeft, CalendarDays, FileText, LayoutDashboard, Megaphone, Users, type LucideIcon } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View, useWindowDimensions } from "react-native";

import { Avatar, initialsFrom } from "@/components/ui/Avatar";
import { RoleBadge } from "@/components/ui/RoleBadge";
import { authImages } from "@/features/auth/assets";
import { useMe } from "@/features/me/api";
import { useStaffSummary } from "@/features/staff/api";
import { DESKTOP_WIDTH } from "@/features/staff/screens/StaffDesktopDashboard";
import { badgeCount } from "@/lib/format";
import { colors, radii, spacing, typography } from "@/theme";

// `ref` is left out: expo-router types it as a component, not the Pressable element it really is (it still arrives in `props`).
type TabButtonProps = Omit<TabTriggerSlotProps, "ref"> & { icon: LucideIcon; wide: boolean; label: string; count?: number | null };

/** Sidebar text on navy: white, and navy on the yellow active row (both AA). */
const SIDEBAR_TEXT = "#FFFFFF";
const SIDEBAR_PRESSED = "rgba(255,255,255,0.12)";

/**
 * A sidebar row on desktop (navy, yellow when active), a bottom-bar tab below that. Icon + visible label, 48dp+ tall.
 * On the sidebar a yellow pill shows how many items wait in that tab's queue.
 */
function TabButton({ icon: Icon, wide, isFocused, label, count, ...props }: TabButtonProps) {
  const { t } = useTranslation();
  const pill = wide ? badgeCount(count ?? 0) : null;
  const color = wide ? (isFocused ? colors.navy : SIDEBAR_TEXT) : isFocused ? colors.primary : "#5F6B7A";
  const active = wide ? colors.accent : colors["primary-surface"];
  const pressedFill = wide ? SIDEBAR_PRESSED : colors.surface;
  return (
    <Pressable
      {...props}
      accessibilityRole="tab"
      accessibilityLabel={pill ? t("staff.web.navCountA11y", { label, count }) : label}
      accessibilityState={{ selected: Boolean(isFocused) }}
      cssInterop={false}
      style={({ pressed }) => ({
        minHeight: 56,
        flex: wide ? undefined : 1,
        flexDirection: wide ? "row" : "column",
        alignItems: "center",
        justifyContent: wide ? "flex-start" : "center",
        gap: wide ? spacing.sm : 2,
        paddingHorizontal: spacing.md,
        borderRadius: wide ? radii.md : 0,
        backgroundColor: isFocused ? active : pressed ? pressedFill : "transparent",
      })}
    >
      <Icon size={wide ? 24 : 22} color={color} />
      <Text style={[wide ? typography.button : typography.label, { color, flex: wide ? 1 : undefined }]}>{label}</Text>
      {pill ? (
        <View
          style={{
            minWidth: 28,
            paddingHorizontal: 8,
            borderRadius: radii.pill,
            backgroundColor: isFocused ? colors.navy : colors.accent,
            alignItems: "center",
          }}
        >
          <Text style={[typography.label, { color: isFocused ? SIDEBAR_TEXT : colors.navy }]}>{pill}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

/**
 * Staff area on web (the hall desktop). Same tabs as the phone NativeTabs, built
 * with Expo Router's headless tabs: a left sidebar at ≥1024px, a bottom bar below.
 * Approved exception to the NativeTabs-only rule; phones keep `_layout.tsx`.
 */
export default function StaffWebLayout() {
  const { t } = useTranslation();
  const wide = useWindowDimensions().width >= DESKTOP_WIDTH;
  const summary = useStaffSummary().data;
  const me = useMe().data;
  const p = me?.profile;
  const fullName = p ? [p.firstName, p.lastName].join(" ") : (me?.email ?? "");

  const triggers = [
    { name: "staff", href: "/staff", icon: LayoutDashboard, label: t("staff.tabs.dashboard") },
    { name: "requests", href: "/requests", icon: FileText, label: t("staff.tabs.requests"), count: summary?.requestsPending },
    { name: "bookings", href: "/bookings", icon: CalendarDays, label: t("staff.tabs.bookings"), count: summary?.bookingsPending },
    { name: "residents", href: "/residents", icon: Users, label: t("staff.tabs.residents"), count: summary?.residentsToVerify },
    { name: "manage-announcements", href: "/manage-announcements", icon: Megaphone, label: t("staff.tabs.announcements") },
  ] as const;

  return (
    <Tabs style={{ flex: 1, flexDirection: wide ? "row-reverse" : "column", backgroundColor: colors.surface }}>
      <TabSlot style={{ flex: 1 }} />
      <View
        accessibilityRole="tablist"
        accessibilityLabel={t("staff.navLabel")}
        style={
          wide
            ? {
                width: 260,
                gap: spacing.xs,
                padding: spacing.md,
                backgroundColor: colors.navy,
              }
            : {
                flexDirection: "row",
                backgroundColor: colors.background,
                borderTopWidth: 1,
                borderTopColor: colors.border,
              }
        }
      >
        {wide ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, padding: spacing.sm, marginBottom: spacing.sm }}>
            <Image source={authImages.logoSmall} style={{ width: 48, height: 48 }} contentFit="contain" accessible={false} />
            <View style={{ flex: 1 }}>
              <Text accessibilityRole="header" style={[typography.sectionTitle, { color: SIDEBAR_TEXT }]}>
                {t("staff.web.brand")}
              </Text>
              <Text style={[typography.caption, { color: colors.accent }]}>{t("staff.title")}</Text>
            </View>
          </View>
        ) : null}
        {triggers.map((tab) => (
          <TabTrigger key={tab.name} name={tab.name} asChild>
            <TabButton icon={tab.icon} wide={wide} label={tab.label} count={"count" in tab ? tab.count : null} />
          </TabTrigger>
        ))}
        {wide && me ? (
          <View
            accessible
            accessibilityLabel={t("staff.web.signedInAs", { name: fullName })}
            style={{
              marginTop: "auto",
              flexDirection: "row",
              alignItems: "center",
              gap: spacing.sm,
              padding: spacing.sm,
              borderRadius: radii.md,
              backgroundColor: colors["navy-soft"],
            }}
          >
            <Avatar initials={initialsFrom(fullName, me.email ?? "")} size={44} />
            <View style={{ flex: 1, gap: 4, alignItems: "flex-start" }}>
              <Text style={[typography.label, { color: SIDEBAR_TEXT }]} numberOfLines={1}>
                {fullName}
              </Text>
              <RoleBadge role={me.role} size="sm" />
            </View>
          </View>
        ) : null}
        {wide ? (
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={t("staff.backToApp")}
            onPress={() => router.replace("/home")}
            cssInterop={false}
            style={({ pressed }) => ({
              marginTop: me ? 0 : "auto",
              minHeight: 48,
              flexDirection: "row",
              alignItems: "center",
              gap: spacing.sm,
              paddingHorizontal: spacing.md,
              borderRadius: radii.md,
              backgroundColor: pressed ? SIDEBAR_PRESSED : "transparent",
            })}
          >
            <ArrowLeft size={22} color={SIDEBAR_TEXT} />
            <Text style={[typography.label, { color: SIDEBAR_TEXT }]}>{t("staff.backToApp")}</Text>
          </Pressable>
        ) : null}
      </View>
      {/* The tab configuration (routes). Hidden: the bar above is what people see and use. */}
      <TabList style={{ display: "none" }}>
        {triggers.map((tab) => (
          <TabTrigger key={tab.name} name={tab.name} href={tab.href} />
        ))}
      </TabList>
    </Tabs>
  );
}
