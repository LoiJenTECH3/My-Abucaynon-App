import type { ResidentListItem } from "@abucaynon/shared";
import { router, useLocalSearchParams } from "expo-router";
import { Users } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, Text, View } from "react-native";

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
import { formatDate } from "@/lib/format";
import { colors, radii, spacing, typography } from "@/theme";

import { DesktopPageShell, deskPanel, deskPanelColumn, deskPanelColumnContent, deskRow } from "@/components/navigation/DesktopPageShell";
import { useResidents, useStaffSummary } from "../api";
import { useStaffGrid } from "./StaffDesktopDashboard";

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
  const wide = Boolean(useStaffGrid().columns);
  const toVerify = useStaffSummary().data?.residentsToVerify;

  const filters = (
    <View style={{ gap: spacing.sm + 4 }}>
      {wide && typeof toVerify === "number" ? (
        <View
          accessible
          accessibilityLabel={t("staff.countA11y", { label: t("staff.queues.residentsToVerify"), count: toVerify })}
          style={{ padding: spacing.md, borderRadius: radii.lg, backgroundColor: colors["success-surface"], gap: 2 }}
        >
          <Text style={[typography.label, { color: colors["text-secondary"] }]}>{t("staff.queues.residentsToVerify")}</Text>
          <Text style={[typography.title, { color: colors.navy }]}>{toVerify}</Text>
        </View>
      ) : null}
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

  const empty = <EmptyState icon={Users} title={t("staff.residents.emptyTitle")} body={t("staff.residents.emptyBody")} />;

  if (!wide) {
    return <InfiniteList query={residents} header={filters} renderItem={(resident) => <ResidentRow resident={resident} />} empty={empty} />;
  }

  // Hall desktop: filters in a fixed left panel, the directory as a full-width table beside it.
  return (
    <DesktopPageShell clock title={t("staff.residents.title")} subtitle={t("staff.web.pages.residents")}>
      <View style={{ flex: 1, flexDirection: "row" }}>
        <ScrollView style={deskPanelColumn} contentContainerStyle={deskPanelColumnContent} keyboardShouldPersistTaps="handled">
          <View style={deskPanel}>{filters}</View>
        </ScrollView>
        <View style={{ flex: 1 }}>
          <InfiniteList
            query={residents}
            // The panel already narrows this column: no centring gutters.
            maxWidth={Number.MAX_SAFE_INTEGER}
            header={
              <View style={[tableCard, { flexDirection: "row", paddingTop: spacing.md, paddingBottom: spacing.sm }]}>
                {COLUMNS.map((c) => (
                  <Text key={c.key} style={[typography.caption, { flex: c.flex, color: colors["text-secondary"] }]}>
                    {t(c.label)}
                  </Text>
                ))}
              </View>
            }
            renderItem={(resident) => <ResidentTableRow resident={resident} />}
            empty={empty}
          />
        </View>
      </View>
    </DesktopPageShell>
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

const tableCard = deskRow;

/** Desktop table columns: flex weights and their (existing) heading keys. */
const COLUMNS = [
  { key: "name", flex: 2, label: "profile.name" },
  { key: "purok", flex: 1.2, label: "profileForm.purok" },
  { key: "status", flex: 1.2, label: "staff.web.columns.status" },
  { key: "registered", flex: 1.2, label: "staff.residents.registered" },
  { key: "action", flex: 0.8, label: "staff.web.columns.action" },
] as const;

/** One resident as a table row. No contact details; opening the record is audited by the API. */
function ResidentTableRow({ resident }: { resident: ResidentListItem }) {
  const { t } = useTranslation();
  const state = resident.verified ? "verified" : "pending";
  const cell = (i: number) => ({ flex: COLUMNS[i]!.flex, paddingRight: spacing.sm });
  return (
    <View style={[tableCard, { flexDirection: "row", alignItems: "center", minHeight: 56 }]}>
      <Text style={[typography.label, cell(0), { color: colors.navy }]} numberOfLines={1}>
        {resident.name}
      </Text>
      <Text style={[typography.caption, cell(1), { color: colors["text-primary"] }]}>{resident.purokName}</Text>
      <View style={[cell(2), { alignItems: "flex-start" }]}>
        <VerificationBadge state={state} size="sm" />
      </View>
      <Text style={[typography.caption, cell(3), { color: colors["text-secondary"] }]}>{formatDate(resident.createdAt)}</Text>
      <View style={cell(4)}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("staff.residents.itemA11y", { name: resident.name, purok: resident.purokName, status: t(`verification.${state}`) })}
          onPress={() => router.push({ pathname: "/residents/[id]", params: { id: resident.id } })}
          cssInterop={false}
          style={({ pressed }) => ({
            minHeight: 48,
            justifyContent: "center",
            paddingHorizontal: spacing.md,
            borderRadius: radii.md,
            alignSelf: "flex-start",
            backgroundColor: pressed ? colors["primary-surface"] : "transparent",
          })}
        >
          <Text style={[typography.label, { color: colors.primary }]}>{t("staff.web.open")}</Text>
        </Pressable>
      </View>
    </View>
  );
}
