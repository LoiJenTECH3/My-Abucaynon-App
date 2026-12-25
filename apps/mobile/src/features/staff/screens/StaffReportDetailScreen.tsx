import { REPORT_NOTE_MAX, REPORT_REMARK_MAX, type ReportAction, type StaffReportDetail } from "@abucaynon/shared";
import { router, useLocalSearchParams } from "expo-router";
import { ExternalLink, EyeOff, Flag, LockKeyhole } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ChoiceGroup } from "@/components/ui/ChoiceGroup";
import { ConfirmationDialog } from "@/components/ui/ConfirmationDialog";
import { FormField } from "@/components/ui/FormField";
import { IconTile } from "@/components/ui/IconTile";
import { Screen } from "@/components/ui/Screen";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { ErrorState, LoadingState } from "@/components/ui/StateViews";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { buildTimeline, StatusTimeline } from "@/components/ui/StatusTimeline";
import { useCan } from "@/features/me/api";
import { CATEGORY_ICONS } from "@/features/reports/categoryIcons";
import { PhotoGallery } from "@/features/reports/components/PhotoGallery";
import { ReportMap } from "@/features/reports/components/ReportMap";
import { openInMaps, REPORT_FINALS, REPORT_PATH, reportHistory } from "@/features/reports/screens/ReportDetailScreen";
import { errorMessageKey } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { colors, spacing, typography } from "@/theme";

import { useAddReportNote, useFlagReporter, useReportAction, useReportAssignOptions, useStaffReport } from "../api";
import { FlagDialog } from "../components/FlagDialog";
import { DESKTOP_MAX_WIDTH, useStaffGrid } from "./StaffDesktopDashboard";
import { useWaitingLabel } from "./StaffRequestsScreen";

function Field({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ gap: 2 }}>
      <Text style={[typography.label, { color: colors["text-secondary"] }]}>{label}</Text>
      <Text style={[typography.body, { color: colors["text-primary"] }]}>{value}</Text>
    </View>
  );
}

/** Staff → one report: what, where, who sent it (unless hidden), who handles it, and the next steps. */
export function StaffReportDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const report = useStaffReport(id);
  if (report.isPending) return <LoadingState fullScreen />;
  if (report.isError) {
    return <ErrorState fullScreen messageKey={errorMessageKey(report.error)} onRetry={() => void report.refetch()} />;
  }
  return <ReportView report={report.data} refreshing={report.isRefetching} onRefresh={() => void report.refetch()} />;
}

function ReportView({ report, refreshing, onRefresh }: { report: StaffReportDetail; refreshing: boolean; onRefresh: () => void }) {
  const { t } = useTranslation();
  const waiting = useWaitingLabel()(report.createdAt);
  const wide = Boolean(useStaffGrid().columns);
  const act = useReportAction(report.id);
  const canOpenResident = useCan("residents.view");
  const assignees = useReportAssignOptions(report.id, report.actions.includes("assign"));
  const [action, setAction] = useState<ReportAction | null>(null);
  const [assigneeId, setAssigneeId] = useState<string | undefined>(undefined);
  const [remark, setRemark] = useState("");
  const [error, setError] = useState<string | null>(null);
  const flag = useFlagReporter(report.id);
  const [flagging, setFlagging] = useState(false);

  const open = (next: ReportAction) => {
    setAction(next);
    setAssigneeId(report.assignee?.id);
    setRemark("");
    setError(null);
  };
  const confirm = () => {
    if (!action) return;
    setError(null);
    act.mutate(
      { action, assigneeId: action === "assign" ? assigneeId : undefined, remark: remark.trim() || undefined },
      { onSuccess: () => setAction(null), onError: (e) => setError(errorMessageKey(e)) },
    );
  };
  const blocked =
    (action === "assign" && !assigneeId) || (action === "close" && remark.trim() === "");

  const summaryCard = (
    <Card style={{ gap: spacing.sm }}>
      <View style={{ flexDirection: "row", gap: spacing.md, alignItems: "center" }}>
        <IconTile icon={CATEGORY_ICONS[report.categoryCode]} color={colors.warning} tint={colors["warning-surface"]} size={52} />
        <View style={{ flex: 1, gap: 4 }}>
          <Text accessibilityRole="header" style={[typography.sectionTitle, { color: colors.navy }]}>
            {t(`reports.categories.${report.categoryCode}`)}
          </Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, flexWrap: "wrap" }}>
            <StatusBadge kind="report" status={report.status} />
            <Text style={[typography.caption, { color: colors["text-secondary"] }]}>{waiting}</Text>
          </View>
        </View>
      </View>
      <Field label={t("staff.reports.assignee")} value={report.assignee?.name ?? t("staff.reports.unassigned")} />
    </Card>
  );

  const nextStep = (
    <View style={{ gap: spacing.sm }}>
      <SectionHeader title={t("staff.requests.nextStep")} />
      {report.actions.length === 0 ? (
        <Text style={[typography.body, { color: colors["text-secondary"] }]}>{t("staff.requests.noNextStep")}</Text>
      ) : (
        report.actions.map((a) => (
          <Button
            key={a}
            label={t(`staff.reports.actions.${a === "assign" && report.assignee ? "reassign" : a}`)}
            variant={a === "close" ? "danger" : a === "assign" && report.assignee ? "secondary" : "primary"}
            onPress={() => open(a)}
          />
        ))
      )}
    </View>
  );

  const record = (
    <>
      <View style={{ gap: spacing.sm }}>
        <SectionHeader title={t("staff.reports.reporter")} />
        <Card style={{ gap: spacing.sm }}>
          {report.reporter ? (
            <>
              <Text style={[typography.sectionTitle, { color: colors.navy }]}>{report.reporter.name}</Text>
              {report.hideIdentity ? (
                <Text style={[typography.caption, { color: colors.warning }]}>{t("staff.reports.hiddenFromOfficial")}</Text>
              ) : null}
              {canOpenResident ? (
              <Button
                label={t("staff.reports.openResident")}
                variant="text"
                onPress={() => report.reporter && router.push({ pathname: "/residents/[id]", params: { id: report.reporter.id } })}
              />
              ) : null}
            </>
          ) : (
            <View style={{ flexDirection: "row", gap: spacing.xs, alignItems: "center" }}>
              <EyeOff size={18} color={colors["text-secondary"]} />
              <Text style={[typography.body, { color: colors["text-secondary"], flex: 1 }]}>{t("staff.reports.identityHidden")}</Text>
            </View>
          )}
          {report.reporterFlagged !== null ? (
            <>
              {report.reporterFlagged ? (
                <View style={{ flexDirection: "row", gap: spacing.xs, alignItems: "center" }}>
                  <Flag size={18} color={colors.error} />
                  <Text style={[typography.caption, { color: colors.error, flex: 1 }]}>{t("staff.flag.flaggedNote")}</Text>
                </View>
              ) : null}
              <Button
                label={t(report.reporterFlagged ? "staff.flag.unflag" : "staff.flag.flagReporter")}
                icon={Flag}
                variant={report.reporterFlagged ? "secondary" : "text"}
                onPress={() => setFlagging(true)}
              />
            </>
          ) : null}
        </Card>
      </View>

      <Card style={{ gap: spacing.md }}>
        <Field label={t("reports.detail.description")} value={report.description} />
        <Field label={t("reports.form.purok")} value={report.purokName} />
        {report.landmark ? <Field label={t("reports.form.landmark")} value={report.landmark} /> : null}
        <Field label={t("requests.detail.submitted")} value={formatDateTime(report.createdAt)} />
      </Card>

      {report.location ? (
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title={t("reports.detail.location")} />
          <ReportMap location={report.location} height={220} />
          <Button
            label={t("reports.location.openInMaps")}
            icon={ExternalLink}
            variant="text"
            onPress={() => report.location && openInMaps(report.location)}
          />
        </View>
      ) : null}

      {report.photos.length > 0 ? (
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title={t("reports.photos.title")} />
          <PhotoGallery photos={report.photos} />
        </View>
      ) : null}
    </>
  );

  const internal = <InternalNotes report={report} />;

  const history = (
    <View style={{ gap: spacing.sm }}>
      <SectionHeader title={t("reports.detail.timeline")} />
      <Card>
        <StatusTimeline
          steps={buildTimeline(reportHistory(report), REPORT_PATH, REPORT_FINALS, (status) => t(`status.report.${status}`))}
        />
      </Card>
    </View>
  );

  return (
    <Screen
      edges={[]}
      onRefresh={onRefresh}
      refreshing={refreshing}
      contentStyle={wide ? { gap: spacing.lg, paddingLeft: spacing.xl, paddingRight: spacing.xl } : { gap: spacing.lg }}
    >
      {wide ? (
        <View style={{ width: "100%", maxWidth: DESKTOP_MAX_WIDTH, alignSelf: "center", flexDirection: "row", alignItems: "flex-start", gap: spacing.lg }}>
          <View style={{ flex: 3, gap: spacing.lg }}>
            {summaryCard}
            {record}
          </View>
          <View style={{ flex: 2, gap: spacing.lg }}>
            {nextStep}
            {internal}
            {history}
          </View>
        </View>
      ) : (
        <>
          {summaryCard}
          {nextStep}
          {record}
          {internal}
          {history}
        </>
      )}

      {flagging && report.reporterFlagged !== null ? (
        <FlagDialog
          flagged={report.reporterFlagged}
          loading={flag.isPending}
          onSubmit={(input, done) => flag.mutate(input, done)}
          onClose={() => setFlagging(false)}
        />
      ) : null}

      <ConfirmationDialog
        visible={action !== null}
        title={action ? t(`staff.reports.actions.${action}`) : ""}
        message={action ? t(`staff.reports.confirm.${action}`) : ""}
        confirmLabel={action ? t(`staff.reports.actions.${action}`) : ""}
        cancelLabel={t("common.cancel")}
        destructive={action === "close"}
        loading={act.isPending}
        confirmDisabled={blocked}
        onConfirm={confirm}
        onCancel={() => setAction(null)}
      >
        {action === "assign" ? (
          assignees.data && assignees.data.assignees.length === 0 ? (
            <Text style={[typography.body, { color: colors["text-secondary"] }]}>{t("staff.reports.noAssignees")}</Text>
          ) : (
            <>
            {assignees.data?.committeeName ? (
              <Text style={[typography.caption, { color: assignees.data.fallback ? colors.warning : colors["text-secondary"] }]}>
                {t(assignees.data.fallback ? "staff.committees.fallback" : "staff.committees.membersOf", {
                  name: assignees.data.committeeName,
                })}
              </Text>
            ) : null}
            <ChoiceGroup
              label={t("staff.reports.assignTo")}
              columns={1}
              options={(assignees.data?.assignees ?? []).map((a) => ({ value: a.id, label: `${a.name} · ${t(`roles.${a.role}`)}` }))}
              value={assigneeId}
              onChange={setAssigneeId}
            />
            </>
          )
        ) : null}
        {action ? (
          <FormField
            label={t(action === "close" ? "staff.reports.closeReason" : "staff.reports.remarkLabel")}
            hint={t("staff.reports.remarkHint")}
            placeholder={t("staff.reports.remarkPlaceholder")}
            value={remark}
            onChangeText={setRemark}
            multiline
            maxLength={REPORT_REMARK_MAX}
            textAlignVertical="top"
            style={{ minHeight: 88, paddingTop: spacing.sm + 4, paddingBottom: spacing.sm + 4 }}
          />
        ) : null}
        {error ? (
          <Text accessibilityRole="alert" style={[typography.caption, { color: colors.error }]}>
            {t(error)}
          </Text>
        ) : null}
      </ConfirmationDialog>
    </Screen>
  );
}

/** Staff, the assigned official and admins write here; the reporter never sees these. */
function InternalNotes({ report }: { report: StaffReportDetail }) {
  const { t } = useTranslation();
  const add = useAddReportNote(report.id);
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const save = () => {
    setError(null);
    add.mutate(body.trim(), { onSuccess: () => setBody(""), onError: (e) => setError(errorMessageKey(e)) });
  };
  return (
    <View style={{ gap: spacing.sm }}>
      <SectionHeader title={t("staff.reports.notes.title")} info={t("staff.reports.notes.info")} />
      <Card style={{ gap: spacing.md }}>
        <View style={{ flexDirection: "row", gap: spacing.xs, alignItems: "center" }}>
          <LockKeyhole size={16} color={colors["text-secondary"]} />
          <Text style={[typography.caption, { color: colors["text-secondary"], flex: 1 }]}>{t("staff.reports.notes.private")}</Text>
        </View>
        {report.notes.length === 0 ? (
          <Text style={[typography.body, { color: colors["text-secondary"] }]}>{t("staff.reports.notes.empty")}</Text>
        ) : (
          report.notes.map((n) => (
            <View key={n.id} style={{ gap: 2 }}>
              <Text style={[typography.caption, { color: colors["text-secondary"] }]}>
                {`${n.authorName ?? t("staff.reports.notes.unknownAuthor")} · ${formatDateTime(n.at)}`}
              </Text>
              <Text selectable style={[typography.body, { color: colors["text-primary"] }]}>
                {n.body}
              </Text>
            </View>
          ))
        )}
        <FormField
          label={t("staff.reports.notes.addLabel")}
          placeholder={t("staff.reports.notes.placeholder")}
          value={body}
          onChangeText={setBody}
          multiline
          maxLength={REPORT_NOTE_MAX}
          textAlignVertical="top"
          style={{ minHeight: 80, paddingTop: spacing.sm + 4, paddingBottom: spacing.sm + 4 }}
        />
        {error ? (
          <Text accessibilityRole="alert" style={[typography.caption, { color: colors.error }]}>
            {t(error)}
          </Text>
        ) : null}
        <Button label={t("staff.reports.notes.save")} variant="secondary" loading={add.isPending} disabled={body.trim() === ""} onPress={save} />
      </Card>
    </View>
  );
}
