import type { ActiveItem } from "@abucaynon/shared";
import { ClipboardList } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { FilterChips } from "@/components/ui/FilterChips";
import { Screen } from "@/components/ui/Screen";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/StateViews";
import { errorMessageKey } from "@/lib/api";
import { useRefreshOnFocus } from "@/lib/useRefreshOnFocus";
import { spacing } from "@/theme";

import { useActiveItems } from "../api";
import { ActiveTransactionCard } from "../components/ActiveTransactionCard";

type Filter = "all" | "requests" | "reports" | "bookings";

const KINDS: Record<Exclude<Filter, "all">, ActiveItem["kind"][]> = {
  requests: ["request"],
  reports: ["report"],
  bookings: ["court_booking", "equipment_booking"],
};

/** Every open request, report and booking of the signed-in resident (Home "See all"). */
export function ActiveItemsScreen() {
  const { t } = useTranslation();
  const [filter, setFilter] = useState<Filter>("all");
  const query = useActiveItems();
  useRefreshOnFocus(query.refetch);

  const items = query.data?.items.filter((i) => filter === "all" || KINDS[filter].includes(i.kind)) ?? [];

  return (
    <Screen edges={[]} onRefresh={() => void query.refetch()} refreshing={query.isRefetching}>
      <FilterChips
        label={t("activeItems.filterLabel")}
        value={filter}
        onChange={setFilter}
        options={[
          { value: "all", label: t("common.all") },
          { value: "requests", label: t("activeItems.filters.requests") },
          { value: "reports", label: t("activeItems.filters.reports") },
          { value: "bookings", label: t("activeItems.filters.bookings") },
        ]}
      />
      <View style={{ gap: spacing.sm }}>
        {query.isPending ? (
          <LoadingState />
        ) : query.isError ? (
          <ErrorState messageKey={errorMessageKey(query.error)} onRetry={() => void query.refetch()} />
        ) : items.length === 0 ? (
          <EmptyState icon={ClipboardList} title={t("home.activeEmptyTitle")} body={t("home.activeEmptyBody")} />
        ) : (
          items.map((item) => <ActiveTransactionCard key={item.id} item={item} />)
        )}
      </View>
    </Screen>
  );
}
