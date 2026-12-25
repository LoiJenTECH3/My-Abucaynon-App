import {
  REQUEST_REASON_PRESETS,
  REQUEST_RULES,
  type RequestStatus,
  type StaffRequestDetail,
} from "@abucaynon/shared";
import { useLocalSearchParams } from "expo-router";
import { IdCard } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Platform, Text, View } from "react-native";

import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ChoiceGroup } from "@/components/ui/ChoiceGroup";
import { ConfirmationDialog } from "@/components/ui/ConfirmationDialog";
import { FormField } from "@/components/ui/FormField";
import { Screen } from "@/components/ui/Screen";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { ErrorState, LoadingState } from "@/components/ui/StateViews";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { buildTimeline, StatusTimeline } from "@/components/ui/StatusTimeline";
import { SwitchRow } from "@/components/ui/SwitchRow";
import { VerificationBadge } from "@/components/ui/VerificationBadge";
import { PhotoGallery } from "@/features/reports/components/PhotoGallery";
import { REQUEST_FINALS, REQUEST_PATH } from "@/features/requests/screens/RequestDetailScreen";
import { errorMessageKey } from "@/lib/api";
import { formatDate, formatDateTime } from "@/lib/format";
import { colors, spacing, typography } from "@/theme";

import { useStaffRequest, useTransitionRequest } from "../api";
import { DESKTOP_MAX_WIDTH, useStaffGrid } from "./StaffDesktopDashboard";
import { useWaitingLabel } from "./StaffRequestsScreen";

const MONO = Platform.select({ ios: "Menlo", default: "monospace" });
const NEEDS_REASON: readonly RequestStatus[] = ["needs_info", "rejected"];

function Field({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ gap: 2 }}>
      <Text style={[typography.label, { color: colors["text-secondary"] }]}>{label}</Text>
      <Text style={[typography.body, { color: colors["text-primary"] }]}>{value}</Text>
    </View>
  );
}

/** Staff → one request: who asked, what for, the papers, and the allowed next steps. */
export function StaffRequestDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const request = useStaffRequest(id);
  if (request.isPending) return <LoadingState fullScreen />;
  if (request.isError) {
    return <ErrorState fullScreen messageKey={errorMessageKey(request.error)} onRetry={() => void request.refetch()} />;
  }
  return <RequestView request={request.data} refreshing={request.isRefetching} onRefresh={() => void request.refetch()} />;
}

function RequestView({
  request,
  refreshing,
  onRefresh,
}: {
  request: StaffRequestDetail;
  refreshing: boolean;
  onRefresh: () => void;
}) {
  const { t } = useTranslation();
  const waiting = useWaitingLabel()(request.createdAt);
  const wide = Boolean(useStaffGrid().columns);
  const move = useTransitionRequest(request.id);
  const [action, setAction] = useState<RequestStatus | null>(null);
  const [reason, setReason] = useState("");
  const [preset, setPreset] = useState<string | undefined>(undefined);
  const [idChecked, setIdChecked] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const open = (to: RequestStatus) => {
    setAction(to);
    setReason("");
    setPreset(undefined);
    setIdChecked(false);
    setError(null);
  };
  const needsReason = action !== null && NEEDS_REASON.includes(action);
  const presets: readonly string[] =
    action === "needs_info" || action === "rejected" ? REQUEST_REASON_PRESETS[action] : [];

  const confirm = () => {
    if (!action) return;
    setError(null);
    move.mutate(
      { to: action, reason: needsReason ? reason.trim() : undefined, idChecked: action === "released" ? idChecked : undefined },
      { onSuccess: () => setAction(null), onError: (e) => setError(errorMessageKey(e)) },
    );
  };

  const purpose =
    request.purposeCode === "other" && request.purposeOther ? request.purposeOther : t(`requests.purposes.${request.purposeCode}`);

  // Sections: one column on phones; on the hall desktop the record sits on the left and
  // the decision (next step, history) stays on the right, beside it.
  const summaryCard = (
    <Card style={{ gap: spacing.sm }}>
      <Text
        selectable
        accessibilityRole="header"
        style={{ fontFamily: MONO, fontWeight: "700", fontSize: 24, lineHeight: 32, color: colors.navy }}
      >
        {request.referenceNo}
      </Text>
      <Text style={[typography.body, { color: colors["text-primary"] }]}>{t(`documents.${request.documentCode}`)}</Text>
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, flexWrap: "wrap" }}>
        <StatusBadge kind="request" status={request.status} />
        <Text style={[typography.caption, { color: colors["text-secondary"] }]}>{waiting}</Text>
      </View>
    </Card>
  );
  const nextStep = (
    <View style={{ gap: spacing.sm }}>
      <SectionHeader title={t("staff.requests.nextStep")} />
      {request.nextStatuses.length === 0 ? (
        <Text style={[typography.body, { color: colors["text-secondary"] }]}>{t("staff.requests.noNextStep")}</Text>
      ) : (
        request.nextStatuses.map((to) => (
          <Button
            key={to}
            label={t(`staff.requests.actions.${to}`)}
            variant={to === "rejected" ? "danger" : to === "needs_info" ? "secondary" : "primary"}
            onPress={() => open(to)}
          />
        ))
      )}
    </View>
  );
  const record = (
    <>
      <View style={{ gap: spacing.sm }}>
        <SectionHeader title={t("staff.requests.resident")} />
        <Card style={{ gap: spacing.md }}>
          <View style={{ gap: spacing.xs }}>
            <Text style={[typography.sectionTitle, { color: colors.navy }]}>{request.resident.name}</Text>
            <View style={{ alignSelf: "flex-start" }}>
              <VerificationBadge state={request.resident.verified ? "verified" : "pending"} size="sm" />
            </View>
          </View>
          {request.resident.birthdate ? (
            <Field label={t("profileForm.birthdate")} value={formatDate(`${request.resident.birthdate}T00:00:00+08:00`)} />
          ) : null}
          <Field label={t("profileForm.address")} value={[request.resident.addressLine, request.resident.purokName].filter(Boolean).join(", ")} />
        </Card>
      </View>

      <Card style={{ gap: spacing.md }}>
        <Field label={t("requests.form.purpose")} value={purpose} />
        {Object.entries(request.fields).map(([key, value]) => (
          <Field
            key={key}
            label={t(`requests.fields.${key}`, { defaultValue: key })}
            value={t(`requests.options.${key}.${value}`, { defaultValue: String(value) })}
          />
        ))}
        <Field label={t("requests.detail.submitted")} value={formatDateTime(request.createdAt)} />
      </Card>

      {request.attachments.length > 0 ? (
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title={t("requests.attachments.title")} />
          <PhotoGallery photos={request.attachments} />
        </View>
      ) : null}
    </>
  );
  const history = (
    <View style={{ gap: spacing.sm }}>
      <SectionHeader title={t("requests.detail.timeline")} />
      <Card>
        <StatusTimeline
          steps={buildTimeline(request.history, REQUEST_PATH, REQUEST_FINALS, (status) => t(`status.request.${status}`))}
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
            {history}
          </View>
        </View>
      ) : (
        <>
          {summaryCard}
          {nextStep}
          {record}
          {history}
        </>
      )}

      <ConfirmationDialog
        visible={action !== null}
        title={action ? t(`staff.requests.actions.${action}`) : ""}
        message={action ? t(`staff.requests.confirm.${action}`) : ""}
        confirmLabel={action ? t(`staff.requests.actions.${action}`) : ""}
        cancelLabel={t("common.cancel")}
        destructive={action === "rejected"}
        loading={move.isPending}
        confirmDisabled={(needsReason && reason.trim() === "") || (action === "released" && !idChecked)}
        onConfirm={confirm}
        onCancel={() => setAction(null)}
      >
        {needsReason ? (
          <>
            <ChoiceGroup
              label={t("staff.requests.presetsLabel")}
              options={presets.map((code) => ({ value: code, label: t(`staff.requests.reasons.${code}`) }))}
              value={preset}
              onChange={(code) => {
                setPreset(code);
                setReason(t(`staff.requests.reasons.${code}`));
              }}
            />
            <FormField
              label={t("staff.requests.reasonLabel")}
              placeholder={t("staff.requests.reasonPlaceholder")}
              value={reason}
              onChangeText={setReason}
              multiline
              maxLength={REQUEST_RULES.reasonMax}
              textAlignVertical="top"
              style={{ minHeight: 96, paddingTop: spacing.sm + 4, paddingBottom: spacing.sm + 4 }}
            />
          </>
        ) : null}
        {action === "released" ? (
          <SwitchRow
            icon={IdCard}
            label={t("staff.requests.idCheck")}
            hint={t("staff.requests.idCheckHint")}
            value={idChecked}
            onChange={setIdChecked}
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
