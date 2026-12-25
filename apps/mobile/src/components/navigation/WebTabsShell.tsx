import { Image } from "expo-image";
import type { Href } from "expo-router";
import { TabList, TabSlot, TabTrigger, Tabs, type TabTriggerSlotProps } from "expo-router/ui";
import type { LucideIcon } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View, useWindowDimensions } from "react-native";

import { Avatar, initialsFrom } from "@/components/ui/Avatar";
import { RoleBadge } from "@/components/ui/RoleBadge";
import { authImages } from "@/features/auth/assets";
import { useMe } from "@/features/me/api";
import { badgeCount } from "@/lib/format";
import { DESKTOP_WIDTH, SIDEBAR_WIDTH, SidebarWidthContext } from "@/lib/layout";
import { colors, radii, spacing, typography } from "@/theme";

/** Sidebar text on navy: white, and navy on the yellow active row (both AA). */
const SIDEBAR_TEXT = "#FFFFFF";
const SIDEBAR_PRESSED = "rgba(255,255,255,0.12)";

export type WebTab = {
  name: string;
  href: Href;
  icon: LucideIcon;
  label: string;
  /** Shown as a yellow pill on the sidebar ("9+" above nine). */
  count?: number | null;
  /** Screen-reader label when there is a count, e.g. "Requests, 3 waiting". */
  countA11y?: string;
};

// `ref` is left out: expo-router types it as a component, not the Pressable element it really is (it still arrives in `props`).
type TabButtonProps = Omit<TabTriggerSlotProps, "ref"> & { tab: WebTab; wide: boolean };

/** A sidebar row on desktop (navy, yellow when active), a bottom-bar tab below that. Icon + visible label, 48dp+ tall. */
function TabButton({ tab, wide, isFocused, ...props }: TabButtonProps) {
  const { icon: Icon, label } = tab;
  const pill = badgeCount(tab.count ?? 0);
  const color = wide ? (isFocused ? colors.navy : SIDEBAR_TEXT) : isFocused ? colors.primary : "#5F6B7A";
  const active = wide ? colors.accent : colors["primary-surface"];
  const pressedFill = wide ? SIDEBAR_PRESSED : colors.surface;
  return (
    <Pressable
      {...props}
      accessibilityRole="tab"
      accessibilityLabel={pill && tab.countA11y ? tab.countA11y : label}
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
      <View>
        <Icon size={wide ? 24 : 22} color={color} />
        {/* Bottom bar: a small red dot-count on the icon, like a phone tab badge. */}
        {!wide && pill ? (
          <View
            style={{
              position: "absolute",
              top: -6,
              right: -12,
              minWidth: 20,
              paddingHorizontal: 4,
              borderRadius: radii.pill,
              backgroundColor: colors.error,
              alignItems: "center",
            }}
          >
            <Text style={[typography.caption, { fontSize: 12, lineHeight: 18, color: "#FFFFFF" }]}>{pill}</Text>
          </View>
        ) : null}
      </View>
      <Text style={[wide ? typography.button : typography.label, { color, flex: wide ? 1 : undefined }]}>{label}</Text>
      {wide && pill ? (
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
 * Web tab layout (approved exception to the NativeTabs-only rule; phones keep the
 * NativeTabs `_layout.tsx`). Expo Router's headless tabs: a navy left sidebar at
 * ≥1024px with the brand, the tabs, who is signed in and an optional link; a
 * bottom bar below that. Screens beside the sidebar measure their centred column
 * against the space left (SidebarWidthContext), not the whole window.
 */
export function WebTabsShell({
  tabs,
  navLabel,
  subtitle,
  footerLink,
}: {
  tabs: readonly WebTab[];
  navLabel: string;
  subtitle: string;
  footerLink?: { icon: LucideIcon; label: string; onPress: () => void };
}) {
  const { t } = useTranslation();
  const wide = useWindowDimensions().width >= DESKTOP_WIDTH;
  const me = useMe().data;
  const p = me?.profile;
  const fullName = p ? [p.firstName, p.lastName].join(" ") : (me?.email ?? "");
  const FooterIcon = footerLink?.icon;

  return (
    <Tabs style={{ flex: 1, flexDirection: wide ? "row-reverse" : "column", backgroundColor: colors.surface }}>
      <SidebarWidthContext value={wide ? SIDEBAR_WIDTH : 0}>
        <TabSlot style={{ flex: 1 }} />
      </SidebarWidthContext>
      <View
        accessibilityRole="tablist"
        accessibilityLabel={navLabel}
        style={
          wide
            ? { width: SIDEBAR_WIDTH, gap: spacing.xs, padding: spacing.md, backgroundColor: colors.navy }
            : { flexDirection: "row", backgroundColor: colors.background, borderTopWidth: 1, borderTopColor: colors.border }
        }
      >
        {wide ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, padding: spacing.sm, marginBottom: spacing.sm }}>
            <Image source={authImages.logoSmall} style={{ width: 48, height: 48 }} contentFit="contain" accessible={false} />
            <View style={{ flex: 1 }}>
              <Text accessibilityRole="header" style={[typography.sectionTitle, { color: SIDEBAR_TEXT }]}>
                {t("staff.web.brand")}
              </Text>
              <Text style={[typography.caption, { color: colors.accent }]}>{subtitle}</Text>
            </View>
          </View>
        ) : null}
        {tabs.map((tab) => (
          <TabTrigger key={tab.name} name={tab.name} asChild>
            <TabButton tab={tab} wide={wide} />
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
        {wide && footerLink && FooterIcon ? (
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={footerLink.label}
            onPress={footerLink.onPress}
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
            <FooterIcon size={22} color={SIDEBAR_TEXT} />
            <Text style={[typography.label, { color: SIDEBAR_TEXT }]}>{footerLink.label}</Text>
          </Pressable>
        ) : null}
      </View>
      {/* The tab configuration (routes). Hidden: the bar above is what people see and use. */}
      <TabList style={{ display: "none" }}>
        {tabs.map((tab) => (
          <TabTrigger key={tab.name} name={tab.name} href={tab.href} />
        ))}
      </TabList>
    </Tabs>
  );
}
