import { DOCUMENT_TYPE_CODES, REQUEST_OPEN_STATUSES, type DocumentTypeCode, type StaffRequestItem } from "@abucaynon/shared";
import { router, useLocalSearchParams } from "expo-router";
import { FileText } from "lucide-react-native";
import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, Text, View } from "react-native";

import { FilterChips } from "@/components/ui/FilterChips";
import { InfiniteList } from "@/components/ui/InfiniteList";
import { ListItem } from "@/components/ui/ListItem";
import { SearchBar } from "@/components/ui/SearchBar";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { SelectField } from "@/components/ui/SelectField";
import { EmptyState } from "@/components/ui/StateViews";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useCan } from "@/features/me/api";
import { useDebounced } from "@/lib/useDebounced";
import { useRefreshOnFocus } from "@/lib/useRefreshOnFocus";
import { colors, radii, spacing, typography } from "@/theme";

import { DesktopPageShell, deskPanel, deskPanelColumn, deskPanelColumnContent, deskRow } from "@/components/navigation/DesktopPageShell";
import { useStaffRequests, useStaffSummary } from "../api";
import { QueueRow, TableHeader, useStaffGrid } from "./StaffDesktopDashboard";
import { StaffReportsQueue } from "./StaffReportsScreen";

const STATUS_FILTERS = ["open", ...REQUEST_OPEN_STATUSES, "released", "rejected"] as const;
type StatusFilter = (typeof STATUS_FILTERS)[number];
const ALL_DOCUMENTS = "all";
const DAY_MS = 86_400_000;

/** "Sent today" / "Waiting 3 days": how long the resident has waited (the queue's SLA age). */
export function useWaitingLabel() {
  const { t } = useTranslation();
  return (createdAt: string) => {
    const days = Math.floor((Date.now() - Date.parse(createdAt)) / DAY_MS);
    return days < 1 ? t("staff.requests.waitingToday") : t("staff.requests.waitingDays", { count: days });
  };
}

type QueueView = "documents" | "reports";

/**
 * Staff → Requests tab: document requests and residents' reports ("Report a
 * Problem"), switched at the top. Officials and Tanod (no requests.process) get
 * only their assigned reports. `?view=reports` opens on reports.
 */
export function StaffRequestsScreen() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ view?: string }>();
  const canDocuments = useCan("requests.process");
  const canAllReports = useCan("reports.view_all");
  const canMyReports = useCan("reports.handle_assigned");
  const canReports = canAllReports || canMyReports;
  const [view, setView] = useState<QueueView>(params.view === "reports" ? "reports" : "documents");
  const shown: QueueView = !canDocuments ? "reports" : !canReports ? "documents" : view;
  const switcher =
    canDocuments && canReports ? (
      <SegmentedControl<QueueView>
        label={t("staff.reports.viewLabel")}
        options={[
          { value: "documents", label: t("staff.reports.documentsTab") },
          { value: "reports", label: t("staff.reports.reportsTab") },
        ]}
        value={shown}
        onChange={setView}
      />
    ) : null;
  return shown === "reports" ? <StaffReportsQueue switcher={switcher} /> : <DocumentsQueue switcher={switcher} />;
}

/**
 * The document queue, oldest first. The search box also serves the counter: a
 * typed or scanned reference number (USB scanners type it in) finds that request
 * whatever its status.
 */
function DocumentsQueue({ switcher }: { switcher: ReactNode }) {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<StatusFilter>("open");
  const [documentCode, setDocumentCode] = useState<DocumentTypeCode | typeof ALL_DOCUMENTS>(ALL_DOCUMENTS);
  const q = useDebounced(search);

  const requests = useStaffRequests({ q, status, documentCode: documentCode === ALL_DOCUMENTS ? undefined : documentCode });
  useRefreshOnFocus(requests.refetch);
  const wide = Boolean(useStaffGrid().columns);
  const pendingCount = useStaffSummary().data?.requestsPending;

  const filters = (
    <View style={{ gap: spacing.sm + 4 }}>
      {switcher}
      {wide && typeof pendingCount === "number" ? (
        <View
          accessible
          accessibilityLabel={t("staff.countA11y", { label: t("staff.queues.requestsPending"), count: pendingCount })}
          style={{ padding: spacing.md, borderRadius: radii.lg, backgroundColor: colors["primary-surface"], gap: 2 }}
        >
          <Text style={[typography.label, { color: colors["text-secondary"] }]}>{t("staff.queues.requestsPending")}</Text>
          <Text style={[typography.title, { color: colors.navy }]}>{pendingCount}</Text>
        </View>
      ) : null}
      <Text style={[typography.caption, { color: colors["text-secondary"] }]}>{t("staff.requests.counterHint")}</Text>
      <SearchBar
        value={search}
        onChange={setSearch}
        label={t("staff.requests.searchLabel")}
        placeholder={t("staff.requests.searchPlaceholder")}
      />
      <FilterChips
        label={t("staff.requests.statusLabel")}
        options={STATUS_FILTERS.map((value) => ({
          value,
          label: value === "open" ? t("staff.requests.allOpen") : t(`status.request.${value}`),
        }))}
        value={status}
        onChange={setStatus}
      />
      <SelectField
        label={t("staff.requests.documentLabel")}
        options={[
          { value: ALL_DOCUMENTS, label: t("staff.requests.allDocuments") },
          ...DOCUMENT_TYPE_CODES.map((code) => ({ value: code, label: t(`documents.${code}`) })),
        ]}
        value={documentCode}
        onChange={setDocumentCode}
      />
    </View>
  );

  const empty = <EmptyState icon={FileText} title={t("staff.requests.emptyTitle")} body={t("staff.requests.emptyBody")} />;

  if (!wide) {
    return <InfiniteList query={requests} header={filters} renderItem={(request) => <RequestRow request={request} />} empty={empty} />;
  }

  // Hall desktop: filters in a fixed left panel, the queue as a full-width table beside it.
  return (
    <DesktopPageShell clock title={t("staff.requests.title")} subtitle={t("staff.web.pages.requests")}>
      <View style={{ flex: 1, flexDirection: "row" }}>
        <ScrollView style={deskPanelColumn} contentContainerStyle={deskPanelColumnContent} keyboardShouldPersistTaps="handled">
          <View style={deskPanel}>{filters}</View>
        </ScrollView>
        <View style={{ flex: 1 }}>
          <InfiniteList
            query={requests}
            // The panel already narrows this column: no centring gutters.
            maxWidth={Number.MAX_SAFE_INTEGER}
            header={
              <View style={[deskRow, { paddingTop: spacing.md }]}>
                <TableHeader />
              </View>
            }
            renderItem={(request) => (
              <View style={deskRow}>
                <QueueRow request={request} first />
              </View>
            )}
            empty={empty}
          />
        </View>
      </View>
    </DesktopPageShell>
  );
}

function RequestRow({ request }: { request: StaffRequestItem }) {
  const { t } = useTranslation();
  const waiting = useWaitingLabel()(request.createdAt);
  const document = t(`documents.${request.documentCode}`);
  return (
    <ListItem
      title={request.referenceNo}
      subtitle={`${document} · ${request.residentName}`}
      accessibilityLabel={t("staff.requests.itemA11y", {
        ref: request.referenceNo,
        document,
        name: request.residentName,
        status: t(`status.request.${request.status}`),
        age: waiting,
      })}
      onPress={() => router.push({ pathname: "/requests/[id]", params: { id: request.id } })}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, flexWrap: "wrap" }}>
        <StatusBadge kind="request" status={request.status} />
        <Text style={[typography.caption, { color: colors["text-secondary"] }]}>{waiting}</Text>
      </View>
    </ListItem>
  );
}
