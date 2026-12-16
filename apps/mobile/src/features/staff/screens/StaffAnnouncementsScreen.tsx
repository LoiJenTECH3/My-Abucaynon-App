import { router } from "expo-router";
import { Megaphone, Plus } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { InfiniteList } from "@/components/ui/InfiniteList";
import { ListItem } from "@/components/ui/ListItem";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { EmptyState } from "@/components/ui/StateViews";
import { Text } from "@/components/ui/Text";
import { useAnnouncements } from "@/features/announcements/api";
import { formatDate } from "@/lib/format";
import { useRefreshOnFocus } from "@/lib/useRefreshOnFocus";
import { spacing } from "@/theme";

/** Staff → Announcements: every post, newest first; tap one to edit it. */
export function StaffAnnouncementsScreen() {
  const { t } = useTranslation();
  const list = useAnnouncements(null);
  useRefreshOnFocus(list.refetch);

  return (
    <InfiniteList
      query={list}
      header={
        <View style={{ gap: spacing.md }}>
          <Text color="text-secondary">{t("staff.announcements.intro")}</Text>
          <PrimaryButton
            label={t("staff.announcements.new")}
            trailingIcon={<Plus size={22} color="#FFFFFF" />}
            onPress={() => router.push("/manage-announcements/new")}
          />
        </View>
      }
      renderItem={(a) => {
        const tags = [a.urgent ? t("announcements.urgent") : null, a.pinned ? t("announcements.pinned") : null];
        const subtitle = [...tags, formatDate(a.publishedAt)].filter(Boolean).join(" · ");
        return (
          <ListItem
            icon={Megaphone}
            title={a.title}
            subtitle={subtitle}
            accessibilityLabel={t("staff.announcements.itemA11y", { title: a.title, details: subtitle })}
            onPress={() => router.push({ pathname: "/manage-announcements/[id]", params: { id: a.id } })}
          />
        );
      }}
      empty={<EmptyState icon={Megaphone} title={t("announcements.empty")} body={t("staff.announcements.emptyBody")} />}
    />
  );
}
