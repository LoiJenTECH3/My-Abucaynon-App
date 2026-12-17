import type { AppNotification } from "@abucaynon/shared";
import { router } from "expo-router";
import { Bell, CheckCheck } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";

import { DesktopPageShell, PageBanner } from "@/components/navigation/DesktopPageShell";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { InfiniteList } from "@/components/ui/InfiniteList";
import { EmptyState } from "@/components/ui/StateViews";
import { formatDateTime } from "@/lib/format";
import { useWebDesktop } from "@/lib/layout";
import { toAppHref } from "@/lib/links";
import { useRefreshOnFocus } from "@/lib/useRefreshOnFocus";
import { colors, gradients, radii, spacing, typography } from "@/theme";

import { useMarkAllRead, useMarkRead, useNotifications, useUnreadCount } from "../api";

function NotificationRow({ item, onPress }: { item: AppNotification; onPress: () => void }) {
  const { t } = useTranslation();
  const unread = item.readAt === null;
  const title = t(item.titleKey, { ...item.params, defaultValue: t("notifications.fallbackTitle") });
  const body = t(item.bodyKey, { ...item.params, defaultValue: "" });
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[unread ? t("notifications.unread") : null, title, body, formatDateTime(item.createdAt)]
        .filter(Boolean)
        .join(". ")}
      onPress={onPress}
      cssInterop={false}
      style={({ pressed }) => ({
        flexDirection: "row",
        gap: spacing.md,
        padding: spacing.md,
        borderRadius: radii.lg,
        backgroundColor: pressed ? colors["primary-surface"] : unread ? "#F0F6FF" : colors.background,
        borderWidth: 1,
        borderColor: unread ? colors["primary-light"] : colors.border,
      })}
    >
      <View
        style={{
          width: 44,
          height: 44,
          borderRadius: 22,
          backgroundColor: colors["primary-surface"],
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Bell size={22} color={colors.primary} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[typography.label, { color: colors.navy, fontSize: 16 }]}>{title}</Text>
        {body ? <Text style={[typography.caption, { color: colors["text-primary"] }]}>{body}</Text> : null}
        <Text style={[typography.caption, { fontSize: 13, color: colors["text-secondary"] }]}>
          {formatDateTime(item.createdAt)}
        </Text>
      </View>
      {unread ? (
        <View
          accessible={false}
          style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: colors.error, marginTop: 6 }}
        />
      ) : null}
    </Pressable>
  );
}

/** Inbox. Tapping marks a notification read and opens the related screen. */
export function NotificationsScreen() {
  const { t } = useTranslation();
  const query = useNotifications();
  const unread = useUnreadCount();
  const markRead = useMarkRead();
  const markAll = useMarkAllRead();
  useRefreshOnFocus(query.refetch);
  const desktop = useWebDesktop();
  const unreadCount = unread.data?.count ?? 0;
  const summary = unreadCount > 0 ? t("notifications.unreadSummary", { count: unreadCount }) : t("notifications.allRead");

  const open = (item: AppNotification) => {
    if (item.readAt === null) markRead.mutate(item.id);
    const href = toAppHref(item.url);
    if (href) router.push(href);
  };

  const markAllButton =
    unreadCount > 0 ? (
      <Button
        variant="secondary"
        icon={CheckCheck}
        label={t("notifications.markAll")}
        loading={markAll.isPending}
        onPress={() => markAll.mutate()}
      />
    ) : null;
  const rows = (item: AppNotification) => <NotificationRow item={item} onPress={() => open(item)} />;
  const empty = <EmptyState icon={Bell} title={t("notifications.empty")} body={t("notifications.emptyBody")} />;

  if (desktop) {
    // Web desktop: the inbox on the left; the unread count, Mark all and what this page is for beside it.
    return (
      <DesktopPageShell
        title={t("tabs.notifications")}
        subtitle={summary}
      >
        <View style={{ flex: 1, flexDirection: "row", width: "100%", maxWidth: 1280 + 2 * spacing.xl, alignSelf: "center" }}>
          <View style={{ flex: 1 }}>
            {/* The side card narrows this column: no centring gutters. */}
            <InfiniteList query={query} maxWidth={Number.MAX_SAFE_INTEGER} renderItem={rows} empty={empty} />
          </View>
          <View style={{ width: 360, paddingTop: spacing.screenX, paddingRight: spacing.xl }}>
            <Card style={{ gap: spacing.md }}>
              <View style={{ gap: 2 }}>
                <Text style={[typography.label, { color: colors["text-secondary"] }]}>{t("notifications.unread")}</Text>
                <Text style={[typography.title, { color: colors.navy }]}>{unreadCount}</Text>
              </View>
              {markAllButton}
              <Text style={[typography.caption, { color: colors["text-secondary"] }]}>{t("notifications.panelHint")}</Text>
            </Card>
          </View>
        </View>
      </DesktopPageShell>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surface }} edges={["top"]}>
      <LinearGradient
        pointerEvents="none"
        colors={gradients.sky}
        locations={[0, 0.18, 0.32, 0.45, 1]}
        style={{ position: "absolute", top: 0, left: 0, right: 0, height: 420 }}
      />
      <InfiniteList
        query={query}
        header={
          <View style={{ gap: spacing.sm }}>
            <PageBanner slim title={t("tabs.notifications")} subtitle={summary} />
            {markAllButton}
          </View>
        }
        renderItem={rows}
        empty={empty}
      />
    </SafeAreaView>
  );
}
