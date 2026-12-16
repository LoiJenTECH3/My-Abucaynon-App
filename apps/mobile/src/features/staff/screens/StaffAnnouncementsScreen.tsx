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

import { gridCell, useStaffGrid } from "./StaffDesktopDashboard";

/** Staff → Announcements: every post, newest first; tap one to edit it. */
export function StaffAnnouncementsScreen() {
  const { t } = useTranslation();
  const list = useAnnouncements(null);
  useRefreshOnFocus(list.refetch);
  const grid = useStaffGrid();

  return (
    <InfiniteList
      query={list}
      {...grid}
      header={
        <View style={{ gap: spacing.md }}>
          <Text color="text-secondary">{t("staff.announcements.intro")}</Text>
          {/* On the desktop the button keeps a button's width instead of spanning the page. */}
          <View style={grid.columns ? { alignSelf: "flex-start", minWidth: 320 } : undefined}>
            <PrimaryButton
              label={t("staff.announcements.new")}
              trailingIcon={<Plus size={22} color="#FFFFFF" />}
              onPress={() => router.push("/manage-announcements/new")}
            />
          </View>
        </View>
      }
      renderItem={(a) => {
        const tags = [a.urgent ? t("announcements.urgent") : null, a.pinned ? t("announcements.pinned") : null];
        const subtitle = [...tags, formatDate(a.publishedAt)].filter(Boolean).join(" · ");
        return (
          <View style={grid.columns ? gridCell : undefined}>
            <ListItem
              icon={Megaphone}
              title={a.title}
              subtitle={subtitle}
              accessibilityLabel={t("staff.announcements.itemA11y", { title: a.title, details: subtitle })}
              onPress={() => router.push({ pathname: "/manage-announcements/[id]", params: { id: a.id } })}
            />
          </View>
        );
      }}
      empty={<EmptyState icon={Megaphone} title={t("announcements.empty")} body={t("staff.announcements.emptyBody")} />}
    />
  );
}
