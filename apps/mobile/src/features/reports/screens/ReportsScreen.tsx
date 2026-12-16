import { router } from "expo-router";
import { ClipboardList, TriangleAlert } from "lucide-react-native";
import { useState, type ReactElement } from "react";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { ConfirmationDialog } from "@/components/ui/ConfirmationDialog";
import { InfiniteList } from "@/components/ui/InfiniteList";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { Screen } from "@/components/ui/Screen";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { EmptyState } from "@/components/ui/StateViews";
import { useCan } from "@/features/me/api";
import { OpenAllDayNote } from "@/features/services/components/OpenAllDayNote";
import { useProtectedAction } from "@/features/services/useProtectedAction";
import { useRefreshOnFocus } from "@/lib/useRefreshOnFocus";
import { colors, spacing, typography } from "@/theme";

import { useMyReports } from "../api";
import { ReportCard } from "../components/ReportCard";

/** Services → Report a Problem: start a new report, and follow the ones already sent. */
export function ReportsScreen() {
  const { t } = useTranslation();
  const canReport = useCan("reports.create");
  const guard = useProtectedAction("reports.create");
  const [forbidden, setForbidden] = useState(false);

  const header = (
    <View style={{ gap: spacing.md }}>
      <View style={{ flexDirection: "row", gap: spacing.sm, alignItems: "flex-start" }}>
        <TriangleAlert size={24} color={colors.warning} strokeWidth={2.25} />
        <Text style={[typography.body, { color: colors["text-primary"], flex: 1 }]}>{t("services.reports.intro")}</Text>
      </View>
      <OpenAllDayNote bodyKey="reports.openAllDayBody" />
      <PrimaryButton
        label={t("services.reports.action")}
        onPress={() => guard(() => router.push("/services/reports/new"), () => setForbidden(true))}
      />
      <SectionHeader title={t("reports.listTitle")} />
    </View>
  );

  const dialog = (
    <ConfirmationDialog
      visible={forbidden}
      title={t("services.forbiddenTitle")}
      message={t("errors.forbidden")}
      confirmLabel={t("common.ok")}
      cancelLabel={t("common.close")}
      onConfirm={() => setForbidden(false)}
      onCancel={() => setForbidden(false)}
    />
  );

  // Unverified residents can't send reports, so they have none to list.
  if (!canReport) {
    return (
      <Screen edges={[]}>
        {header}
        <EmptyState icon={ClipboardList} title={t("reports.emptyTitle")} body={t("reports.emptyBody")} />
        {dialog}
      </Screen>
    );
  }
  return <ReportsList header={header} dialog={dialog} />;
}

function ReportsList({ header, dialog }: { header: ReactElement; dialog: ReactElement }) {
  const { t } = useTranslation();
  const reports = useMyReports();
  useRefreshOnFocus(reports.refetch);
  return (
    <>
      <InfiniteList
        query={reports}
        header={header}
        renderItem={(report) => <ReportCard report={report} />}
        empty={<EmptyState icon={ClipboardList} title={t("reports.emptyTitle")} body={t("reports.emptyBody")} />}
      />
      {dialog}
    </>
  );
}
