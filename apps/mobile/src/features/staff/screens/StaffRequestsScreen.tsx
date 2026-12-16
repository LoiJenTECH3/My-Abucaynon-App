import { DOCUMENT_TYPE_CODES, REQUEST_OPEN_STATUSES, type DocumentTypeCode, type StaffRequestItem } from "@abucaynon/shared";
import { router } from "expo-router";
import { FileText } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { FilterChips } from "@/components/ui/FilterChips";
import { InfiniteList } from "@/components/ui/InfiniteList";
import { ListItem } from "@/components/ui/ListItem";
import { SearchBar } from "@/components/ui/SearchBar";
import { SelectField } from "@/components/ui/SelectField";
import { EmptyState } from "@/components/ui/StateViews";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useDebounced } from "@/lib/useDebounced";
import { useRefreshOnFocus } from "@/lib/useRefreshOnFocus";
import { colors, spacing, typography } from "@/theme";

import { useStaffRequests } from "../api";
import { gridCell, useStaffGrid } from "./StaffDesktopDashboard";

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

/**
 * Staff → Requests: the queue, oldest first. The search box also serves the
 * counter: a typed or scanned reference number (USB scanners type it in) finds
 * that request whatever its status.
 */
export function StaffRequestsScreen() {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<StatusFilter>("open");
  const [documentCode, setDocumentCode] = useState<DocumentTypeCode | typeof ALL_DOCUMENTS>(ALL_DOCUMENTS);
  const q = useDebounced(search);

  const requests = useStaffRequests({ q, status, documentCode: documentCode === ALL_DOCUMENTS ? undefined : documentCode });
  useRefreshOnFocus(requests.refetch);
  const grid = useStaffGrid();

  const header = (
    <View style={{ gap: spacing.sm + 4 }}>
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

  return (
    <InfiniteList
      query={requests}
      header={header}
      {...grid}
      renderItem={(request) => (
        <View style={grid.columns ? gridCell : undefined}>
          <RequestRow request={request} />
        </View>
      )}
      empty={<EmptyState icon={FileText} title={t("staff.requests.emptyTitle")} body={t("staff.requests.emptyBody")} />}
    />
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
