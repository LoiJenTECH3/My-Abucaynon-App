import { router } from "expo-router";
import { Plus, Search } from "lucide-react-native";
import { useState, type ReactElement } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { ConfirmationDialog } from "@/components/ui/ConfirmationDialog";
import { FilterChips } from "@/components/ui/FilterChips";
import { InfiniteList } from "@/components/ui/InfiniteList";
import { SearchBar } from "@/components/ui/SearchBar";
import { FAB_CLEARANCE, FloatingActionButton } from "@/components/ui/FloatingActionButton";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { EmptyState } from "@/components/ui/StateViews";
import { useCan } from "@/features/me/api";
import { OpenAllDayNote } from "@/features/services/components/OpenAllDayNote";
import { useProtectedAction } from "@/features/services/useProtectedAction";
import { useDebounced } from "@/lib/useDebounced";
import { useRefreshOnFocus } from "@/lib/useRefreshOnFocus";
import { colors, spacing } from "@/theme";

import { useLostFound, useMyLostFound } from "../api";
import { LostFoundCard } from "../components/LostFoundCard";

type Filter = "all" | "lost" | "found" | "mine";


/**
 * Lost & Found board. Browsing is open to every resident; verified residents
 * can post 24/7. Items are always handed over at the hall, so no contact
 * details are ever shown here.
 */
export function LostFoundScreen() {
  const { t } = useTranslation();
  const canPost = useCan("lostfound.post");
  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");
  const q = useDebounced(search);
  const postGuard = useProtectedAction("lostfound.post");
  const [forbidden, setForbidden] = useState(false);

  const header = (
    <View style={{ gap: spacing.sm + 4 }}>
      <SegmentedControl
        label={t("lostFound.filterLabel")}
        value={filter === "mine" ? "all" : filter}
        onChange={setFilter}
        options={[
          { value: "all", label: t("common.all") },
          { value: "lost", label: t("lostFound.lost") },
          { value: "found", label: t("lostFound.found") },
        ]}
      />
      {filter !== "mine" ? <SearchBar
          value={search}
          onChange={setSearch}
          label={t("lostFound.searchLabel")}
          placeholder={t("lostFound.searchPlaceholder")}
        /> : null}
      {canPost ? (
        <FilterChips
          label={t("lostFound.showLabel")}
          value={filter === "mine" ? "mine" : "board"}
          onChange={(next) => setFilter(next === "mine" ? "mine" : "all")}
          options={[
            { value: "board", label: t("lostFound.board") },
            { value: "mine", label: t("lostFound.mine") },
          ]}
        />
      ) : null}
      <OpenAllDayNote bodyKey="lostFound.openAllDayBody" />
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      {filter === "mine" ? (
        <MineList header={header} />
      ) : (
        <BoardList header={header} type={filter === "all" ? null : filter} q={q} />
      )}
      <FloatingActionButton
        icon={Plus}
        label={t("lostFound.postShort")}
        onPress={() => postGuard(() => router.push("/services/lost-found/new"), () => setForbidden(true))}
      />
      <ConfirmationDialog
        visible={forbidden}
        title={t("services.forbiddenTitle")}
        message={t("errors.forbidden")}
        confirmLabel={t("common.ok")}
        cancelLabel={t("common.close")}
        onConfirm={() => setForbidden(false)}
        onCancel={() => setForbidden(false)}
      />
    </View>
  );
}

function BoardList({ header, type, q }: { header: ReactElement; type: "lost" | "found" | null; q: string }) {
  const { t } = useTranslation();
  const query = useLostFound(type, q);
  useRefreshOnFocus(query.refetch);
  return (
    <InfiniteList
      query={query}
      header={header}
      columns={2}
      bottomInset={FAB_CLEARANCE}
      renderItem={(item) => <LostFoundCard item={item} />}
      empty={<EmptyState icon={Search} title={q ? t("lostFound.noMatches") : t("lostFound.empty")} />}
    />
  );
}

function MineList({ header }: { header: ReactElement }) {
  const { t } = useTranslation();
  const query = useMyLostFound(true);
  useRefreshOnFocus(query.refetch);
  return (
    <InfiniteList
      query={query}
      header={header}
      columns={2}
      bottomInset={FAB_CLEARANCE}
      renderItem={(item) => <LostFoundCard item={item} status={item.status} />}
      empty={<EmptyState icon={Search} title={t("lostFound.mineEmpty")} body={t("lostFound.mineEmptyBody")} />}
    />
  );
}
