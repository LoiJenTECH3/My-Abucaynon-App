import type { AppNotification } from "@abucaynon/shared";
import { router } from "expo-router";
import { Bell, CheckCheck } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "@/components/ui/Button";
import { InfiniteList } from "@/components/ui/InfiniteList";
import { EmptyState } from "@/components/ui/StateViews";
import { formatDateTime } from "@/lib/format";
import { toAppHref } from "@/lib/links";
import { useRefreshOnFocus } from "@/lib/useRefreshOnFocus";
import { colors, radii, spacing, typography } from "@/theme";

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

  const open = (item: AppNotification) => {
    if (item.readAt === null) markRead.mutate(item.id);
    const href = toAppHref(item.url);
    if (href) router.push(href);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surface }} edges={["top"]}>
      <InfiniteList
        query={query}
        header={
          <View style={{ gap: spacing.sm }}>
            <Text accessibilityRole="header" style={[typography.title, { color: colors.navy }]}>
              {t("tabs.notifications")}
            </Text>
            {(unread.data?.count ?? 0) > 0 ? (
              <Button
                variant="secondary"
                icon={CheckCheck}
                label={t("notifications.markAll")}
                loading={markAll.isPending}
                onPress={() => markAll.mutate()}
              />
            ) : null}
          </View>
        }
        renderItem={(item) => <NotificationRow item={item} onPress={() => open(item)} />}
        empty={<EmptyState icon={Bell} title={t("notifications.empty")} body={t("notifications.emptyBody")} />}
      />
    </SafeAreaView>
  );
}
