import { REPORT_CATEGORY_CODES, REPORT_STATUSES, type ReportCategoryCode, type StaffReportItem } from "@abucaynon/shared";
import { router, useLocalSearchParams } from "expo-router";
import { TriangleAlert, UserRound } from "lucide-react-native";
import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, Text, View } from "react-native";

import { DesktopPageShell, deskPanel, deskPanelColumn, deskPanelColumnContent, deskRow } from "@/components/navigation/DesktopPageShell";
import { FilterChips } from "@/components/ui/FilterChips";
import { InfiniteList } from "@/components/ui/InfiniteList";
import { ListItem } from "@/components/ui/ListItem";
import { SelectField } from "@/components/ui/SelectField";
import { EmptyState } from "@/components/ui/StateViews";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useCan, usePuroks } from "@/features/me/api";
import { CATEGORY_ICONS } from "@/features/reports/categoryIcons";
import { useRefreshOnFocus } from "@/lib/useRefreshOnFocus";
import { colors, spacing, typography } from "@/theme";

import { useStaffReports } from "../api";
import { useStaffGrid } from "./StaffDesktopDashboard";
import { useWaitingLabel } from "./StaffRequestsScreen";

const STATUS_FILTERS = ["open", ...REPORT_STATUSES] as const;
type StatusFilter = (typeof STATUS_FILTERS)[number];
const ALL = "all";
const ALL_PUROKS = 0;

/**
 * Staff → Requests → Reports: residents' "Report a Problem" submissions, oldest
 * first. Staff see every report; officials and Tanod only those assigned to them
 * (the API scopes it). `switcher` is the Documents | Reports control, if shown.
 */
export function StaffReportsQueue({ switcher }: { switcher: ReactNode }) {
  const { t } = useTranslation();
  // `?status=received` (from the dashboard's "not yet assigned" tile) opens on that filter.
  const params = useLocalSearchParams<{ status?: string }>();
  const [status, setStatus] = useState<StatusFilter>(
    STATUS_FILTERS.find((s) => s === params.status) ?? "open",
  );
  const [categoryCode, setCategoryCode] = useState<ReportCategoryCode | typeof ALL>(ALL);
  const [purokId, setPurokId] = useState(ALL_PUROKS);
  const puroks = usePuroks();
  const seesAll = useCan("reports.view_all");

  const reports = useStaffReports({
    status,
    categoryCode: categoryCode === ALL ? undefined : categoryCode,
    purokId: purokId || undefined,
  });
  useRefreshOnFocus(reports.refetch);
  const wide = Boolean(useStaffGrid().columns);

  const filters = (
    <View style={{ gap: spacing.sm + 4 }}>
      {switcher}
      {seesAll ? null : (
        <Text style={[typography.caption, { color: colors["text-secondary"] }]}>{t("staff.reports.mineOnly")}</Text>
      )}
      <FilterChips
        label={t("staff.reports.statusLabel")}
        options={STATUS_FILTERS.map((value) => ({
          value,
          label: value === "open" ? t("staff.reports.allOpen") : t(`status.report.${value}`),
        }))}
        value={status}
        onChange={setStatus}
      />
      <SelectField
        label={t("staff.reports.categoryLabel")}
        options={[
          { value: ALL, label: t("staff.reports.allCategories") },
          ...REPORT_CATEGORY_CODES.map((code) => ({ value: code, label: t(`reports.categories.${code}`) })),
        ]}
        value={categoryCode}
        onChange={setCategoryCode}
      />
      <SelectField
        label={t("staff.residents.purokLabel")}
        options={[
          { value: ALL_PUROKS, label: t("staff.residents.allPuroks") },
          ...(puroks.data?.items ?? []).map((p) => ({ value: p.id, label: p.name })),
        ]}
        value={purokId}
        onChange={setPurokId}
      />
    </View>
  );

  const empty = <EmptyState icon={TriangleAlert} title={t("staff.reports.emptyTitle")} body={t("staff.reports.emptyBody")} />;

  if (!wide) {
    return <InfiniteList query={reports} header={filters} renderItem={(report) => <ReportRow report={report} />} empty={empty} />;
  }

  // Hall desktop: the same split as the documents queue (filters left, the list beside them).
  return (
    <DesktopPageShell clock title={t("staff.requests.title")} subtitle={t("staff.reports.pageSubtitle")}>
      <View style={{ flex: 1, flexDirection: "row" }}>
        <ScrollView style={deskPanelColumn} contentContainerStyle={deskPanelColumnContent} keyboardShouldPersistTaps="handled">
          <View style={deskPanel}>{filters}</View>
        </ScrollView>
        <View style={{ flex: 1 }}>
          <InfiniteList
            query={reports}
            maxWidth={Number.MAX_SAFE_INTEGER}
            renderItem={(report) => (
              <View style={deskRow}>
                <ReportRow report={report} />
              </View>
            )}
            empty={empty}
          />
        </View>
      </View>
    </DesktopPageShell>
  );
}

function ReportRow({ report }: { report: StaffReportItem }) {
  const { t } = useTranslation();
  const waiting = useWaitingLabel()(report.createdAt);
  const category = t(`reports.categories.${report.categoryCode}`);
  const assignee = report.assigneeName ?? t("staff.reports.unassigned");
  return (
    <ListItem
      title={category}
      subtitle={report.purokName}
      icon={CATEGORY_ICONS[report.categoryCode]}
      accessibilityLabel={t("staff.reports.itemA11y", {
        category,
        purok: report.purokName,
        status: t(`status.report.${report.status}`),
        assignee,
        age: waiting,
      })}
      onPress={() => router.push({ pathname: "/requests/report/[id]", params: { id: report.id } })}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, flexWrap: "wrap" }}>
        <StatusBadge kind="report" status={report.status} />
        <Text style={[typography.caption, { color: colors["text-secondary"] }]}>{waiting}</Text>
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
        <UserRound size={16} color={colors["text-secondary"]} />
        <Text style={[typography.caption, { color: colors["text-secondary"] }]}>{assignee}</Text>
      </View>
    </ListItem>
  );
}
