import type { Activity } from "@abucaynon/shared";
import { CalendarDays } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { FlatList, RefreshControl, Text, View } from "react-native";

import { useSideGutters } from "@/lib/layout";
import { FilterChips } from "@/components/ui/FilterChips";
import { InfiniteList } from "@/components/ui/InfiniteList";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/StateViews";
import { errorMessageKey } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { useRefreshOnFocus } from "@/lib/useRefreshOnFocus";
import { colors, radii, spacing, typography } from "@/theme";

import { useActivities } from "../api";
import { ActivityCard } from "../components/ActivityCard";

type ViewMode = "list" | "calendar";

/** Groups activities by their Manila date for the calendar (agenda) view. */
function byDay(items: Activity[]) {
  const groups = new Map<string, Activity[]>();
  for (const a of items) {
    const day = formatDate(a.startsAt);
    groups.set(day, [...(groups.get(day) ?? []), a]);
  }
  return [...groups.entries()].map(([day, list]) => ({ id: day, day, list }));
}

export function ActivitiesScreen() {
  const { t } = useTranslation();
  const gutters = useSideGutters();
  const [view, setView] = useState<ViewMode>("list");
  const query = useActivities();
  useRefreshOnFocus(query.refetch);

  const toggle = (
    <FilterChips
      label={t("activities.viewLabel")}
      value={view}
      onChange={setView}
      options={[
        { value: "list", label: t("activities.listView") },
        { value: "calendar", label: t("activities.calendarView") },
      ]}
    />
  );
  const empty = <EmptyState icon={CalendarDays} title={t("activities.empty")} />;

  if (view === "list") {
    return (
      <View style={{ flex: 1, backgroundColor: colors.surface }}>
        <InfiniteList query={query} header={toggle} renderItem={(item) => <ActivityCard item={item} />} empty={empty} />
      </View>
    );
  }

  const days = byDay(query.data?.pages.flatMap((p) => p.items) ?? []);
  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <FlatList
        // iOS: inset the content above the floating native tab bar so the last rows
        // can scroll clear of it (Android already lays out content above the bar).
        contentInsetAdjustmentBehavior="automatic"
        data={days}
        keyExtractor={(d) => d.id}
        contentContainerStyle={{ paddingTop: spacing.screenX, ...gutters, gap: spacing.md, paddingBottom: spacing.xl }}
        ListHeaderComponent={toggle}
        ListEmptyComponent={
          query.isPending ? (
            <LoadingState />
          ) : query.isError ? (
            <ErrorState messageKey={errorMessageKey(query.error)} onRetry={() => void query.refetch()} />
          ) : (
            empty
          )
        }
        renderItem={({ item }) => (
          <View style={{ gap: spacing.sm }}>
            <View
              accessibilityRole="header"
              style={{
                alignSelf: "flex-start",
                backgroundColor: colors["primary-surface"],
                borderRadius: radii.sm,
                paddingHorizontal: spacing.sm,
                paddingVertical: 4,
              }}
            >
              <Text style={[typography.label, { color: colors.primary }]}>{item.day}</Text>
            </View>
            {item.list.map((a) => (
              <ActivityCard key={a.id} item={a} />
            ))}
          </View>
        )}
        onEndReached={() => {
          if (query.hasNextPage && !query.isFetchingNextPage) void query.fetchNextPage();
        }}
        refreshControl={
          <RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} tintColor={colors.primary} />
        }
      />
    </View>
  );
}
