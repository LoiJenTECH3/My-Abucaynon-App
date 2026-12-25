import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import type { ReactNode } from "react";
import { View } from "react-native";

import { HeaderClock } from "@/components/ui/HeaderClock";
import { AppHeader } from "@/features/home/components/AppHeader";
import { useUnreadCount } from "@/features/notifications/api";
import { useWebDesktop } from "@/lib/layout";
import { colors, gradients, radii, spacing } from "@/theme";
import { bevelBorder, cardShadow, pressedShadow } from "@/theme/elevation";

/** The deep-blue seal banner with this page's title (bell opens Notifications). Phones put it at the top of the tab page. */
export function PageBanner({
  title,
  subtitle,
  right,
  slim = false,
}: {
  title: string;
  subtitle: string;
  right?: ReactNode;
  slim?: boolean;
}) {
  const unread = useUnreadCount();
  return (
    <AppHeader
      title={title}
      subtitle={subtitle}
      right={right}
      slim={slim}
      unread={unread.data?.count ?? 0}
      onBellPress={() => router.push("/notifications")}
    />
  );
}

/**
 * A page on the web desktop (resident tabs and staff tabs alike), in Home's look: the sky
 * gradient behind, the deep-blue seal banner on top (this page's title and a
 * short line about it), the page's own content below. On phones and narrow
 * windows it renders only `children` (the native header already names the screen).
 */
export function DesktopPageShell({
  title,
  subtitle,
  right,
  clock = false,
  children,
}: {
  title: string;
  subtitle: string;
  right?: ReactNode;
  /** Show the live Manila clock in the banner (the staff pages). */
  clock?: boolean;
  children: ReactNode;
}) {
  const wide = useWebDesktop();
  if (!wide) return <>{children}</>;
  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <LinearGradient
        pointerEvents="none"
        colors={gradients.sky}
        locations={[0, 0.18, 0.32, 0.45, 1]}
        style={{ position: "absolute", top: 0, left: 0, right: 0, height: 420 }}
      />
      <View style={{ paddingHorizontal: spacing.xl, paddingTop: spacing.lg, paddingBottom: spacing.sm }}>
        <PageBanner
          title={title}
          subtitle={subtitle}
          right={
            clock ? (
              <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.lg }}>
                {right}
                <HeaderClock />
              </View>
            ) : (
              right
            )
          }
        />
      </View>
      <View style={{ flex: 1 }}>{children}</View>
    </View>
  );
}

/** Desktop filter panel: a white raised card floating on the gradient, like Home's cards. */
export const deskPanel = {
  backgroundColor: colors.background,
  borderRadius: radii.lg,
  padding: spacing.lg,
  ...bevelBorder,
  ...cardShadow,
} as const;

/** Desktop table rows and headings: white, rounded, a lighter shadow (rows stack closely). */
export const deskRow = {
  backgroundColor: colors.background,
  borderRadius: radii.lg,
  paddingHorizontal: spacing.lg,
  ...bevelBorder,
  ...pressedShadow,
} as const;

/** The left column that holds `deskPanel`, beside the table. */
export const deskPanelColumn = { width: 360, flexGrow: 0 } as const;
export const deskPanelColumnContent = { paddingLeft: spacing.xl, paddingTop: spacing.md, paddingBottom: spacing.xl } as const;
