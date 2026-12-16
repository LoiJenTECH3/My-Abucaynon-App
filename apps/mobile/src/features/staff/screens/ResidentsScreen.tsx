import type { ResidentListItem } from "@abucaynon/shared";
import { router, useLocalSearchParams } from "expo-router";
import { Users } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { FilterChips } from "@/components/ui/FilterChips";
import { InfiniteList } from "@/components/ui/InfiniteList";
import { ListItem } from "@/components/ui/ListItem";
import { SearchBar } from "@/components/ui/SearchBar";
import { SelectField } from "@/components/ui/SelectField";
import { EmptyState } from "@/components/ui/StateViews";
import { VerificationBadge } from "@/components/ui/VerificationBadge";
import { usePuroks } from "@/features/me/api";
import { useDebounced } from "@/lib/useDebounced";
import { useRefreshOnFocus } from "@/lib/useRefreshOnFocus";
import { spacing } from "@/theme";

import { useResidents } from "../api";
import { gridCell, useStaffGrid } from "./StaffDesktopDashboard";

type Status = "all" | "unverified" | "verified";
const ALL_PUROKS = 0;

/**
 * Staff → Residents: find a resident by name, purok or verification status.
 * Rows show no contact details; opening one is audited by the API.
 * `?verified=false` (from the dashboard tile) opens on the "Not verified" filter.
 */
export function ResidentsScreen() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ verified?: string }>();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<Status>(params.verified === "false" ? "unverified" : "all");
  const [purokId, setPurokId] = useState(ALL_PUROKS);
  const q = useDebounced(search);
  const puroks = usePuroks();

  const residents = useResidents({
    q,
    purokId: purokId || undefined,
    verified: status === "all" ? undefined : status === "verified",
  });
  useRefreshOnFocus(residents.refetch);
  const grid = useStaffGrid();

  const header = (
    <View style={{ gap: spacing.sm + 4 }}>
      <SearchBar
        value={search}
        onChange={setSearch}
        label={t("staff.residents.searchLabel")}
        placeholder={t("staff.residents.searchPlaceholder")}
      />
      <FilterChips
        label={t("staff.residents.statusLabel")}
        options={(["all", "unverified", "verified"] as const).map((value) => ({
          value,
          label: t(`staff.residents.statuses.${value}`),
        }))}
        value={status}
        onChange={setStatus}
      />
      <SelectField
        label={t("staff.residents.purokLabel")}
        searchable
        options={[
          { value: ALL_PUROKS, label: t("staff.residents.allPuroks") },
          ...(puroks.data?.items ?? []).map((p) => ({ value: p.id, label: p.name })),
        ]}
        value={purokId}
        onChange={setPurokId}
      />
    </View>
  );

  return (
    <InfiniteList
      query={residents}
      header={header}
      {...grid}
      renderItem={(resident) => (
        <View style={grid.columns ? gridCell : undefined}>
          <ResidentRow resident={resident} />
        </View>
      )}
      empty={<EmptyState icon={Users} title={t("staff.residents.emptyTitle")} body={t("staff.residents.emptyBody")} />}
    />
  );
}

function ResidentRow({ resident }: { resident: ResidentListItem }) {
  const { t } = useTranslation();
  // Everyone listed has a profile, so "not verified" means waiting for the hall visit.
  const state = resident.verified ? "verified" : "pending";
  return (
    <ListItem
      title={resident.name}
      subtitle={resident.purokName}
      accessibilityLabel={t("staff.residents.itemA11y", {
        name: resident.name,
        purok: resident.purokName,
        status: t(`verification.${state}`),
      })}
      onPress={() => router.push({ pathname: "/residents/[id]", params: { id: resident.id } })}
    >
      <View style={{ alignSelf: "flex-start" }}>
        <VerificationBadge state={state} size="sm" />
      </View>
    </ListItem>
  );
}
