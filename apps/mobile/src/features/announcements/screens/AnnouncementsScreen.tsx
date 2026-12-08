import { ANNOUNCEMENT_CATEGORIES, type AnnouncementCategory } from "@abucaynon/shared";
import { Megaphone } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { FilterChips } from "@/components/ui/FilterChips";
import { InfiniteList } from "@/components/ui/InfiniteList";
import { EmptyState } from "@/components/ui/StateViews";
import { useRefreshOnFocus } from "@/lib/useRefreshOnFocus";
import { colors } from "@/theme";

import { useAnnouncements } from "../api";
import { AnnouncementCard } from "../components/AnnouncementCard";

type Filter = AnnouncementCategory | "all";

export function AnnouncementsScreen() {
  const { t } = useTranslation();
  const [filter, setFilter] = useState<Filter>("all");
  const query = useAnnouncements(filter === "all" ? null : filter);
  useRefreshOnFocus(query.refetch);

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <InfiniteList
        query={query}
        header={
          <FilterChips
            label={t("announcements.filterLabel")}
            value={filter}
            onChange={setFilter}
            options={[
              { value: "all", label: t("common.all") },
              ...ANNOUNCEMENT_CATEGORIES.map((c) => ({ value: c, label: t(`announcements.categories.${c}`) })),
            ]}
          />
        }
        renderItem={(item) => <AnnouncementCard item={item} />}
        empty={<EmptyState icon={Megaphone} title={t("announcements.empty")} />}
      />
    </View>
  );
}
