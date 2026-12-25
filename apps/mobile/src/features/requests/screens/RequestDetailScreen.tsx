import { REQUEST_RULES, type RequestDetail, type RequestStatus } from "@abucaynon/shared";
import { router, useLocalSearchParams } from "expo-router";
import { Building2, CircleAlert, CircleCheck, PencilLine, Upload } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Platform, Text, View } from "react-native";
import QRCode from "react-native-qrcode-svg";

import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { Screen } from "@/components/ui/Screen";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { ErrorState, LoadingState } from "@/components/ui/StateViews";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { buildTimeline, StatusTimeline } from "@/components/ui/StatusTimeline";
import { PhotoGallery } from "@/features/reports/components/PhotoGallery";
import { PhotoPicker } from "@/features/reports/components/PhotoPicker";
import type { LocalPhoto } from "@/features/reports/photos";
import { errorMessageKey } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { useRefreshOnFocus } from "@/lib/useRefreshOnFocus";
import { colors, radii, spacing, typography } from "@/theme";

import { useAddRequestAttachments, useRequest } from "../api";

/** The usual route of a request; Released and Rejected end it. */
export const REQUEST_PATH: readonly RequestStatus[] = ["submitted", "under_review", "ready_for_pickup", "released"];
export const REQUEST_FINALS: readonly RequestStatus[] = ["released", "rejected"];

const MONO = Platform.select({ ios: "Menlo", default: "monospace" });

function Field({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ gap: 2 }}>
      <Text style={[typography.label, { color: colors["text-secondary"] }]}>{label}</Text>
      <Text style={[typography.body, { color: colors["text-primary"] }]}>{value}</Text>
    </View>
  );
}

/** One of the resident's requests: reference number + QR for the counter, details, and status history. */
export function RequestDetailScreen() {
  const { id, sent } = useLocalSearchParams<{ id: string; sent?: string }>();
  const request = useRequest(id);
  useRefreshOnFocus(request.refetch);

  if (request.isPending) return <LoadingState fullScreen />;
  if (request.isError) {
    return <ErrorState fullScreen messageKey={errorMessageKey(request.error)} onRetry={() => void request.refetch()} />;
  }
  return (
    <RequestDetailView
      request={request.data}
      sent={sent}
      refreshing={request.isRefetching}
      onRefresh={() => void request.refetch()}
    />
  );
}

function RequestDetailView({
  request,
  sent,
  refreshing,
  onRefresh,
}: {
  request: RequestDetail;
  sent?: string;
  refreshing: boolean;
  onRefresh: () => void;
}) {
  const { t } = useTranslation();
  const purpose =
    request.purposeCode === "other" && request.purposeOther
      ? request.purposeOther
      : t(`requests.purposes.${request.purposeCode}`);
  const ready = request.status === "ready_for_pickup";
  const needsInfo = request.status === "needs_info";
  const addAttachments = useAddRequestAttachments();
  const [newPhotos, setNewPhotos] = useState<LocalPhoto[]>([]);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const upload = async () => {
    setUploadError(null);
    const result = await addAttachments
      .mutateAsync({ requestId: request.id, photos: newPhotos })
      .catch(() => ({ failed: newPhotos.length, failedKeys: newPhotos.map((p) => p.key), errorKey: "reports.photos.uploadFailed" }));
    // Keep the ones that didn't make it so the resident can try again.
    setNewPhotos((photos) => photos.filter((p) => result.failedKeys.includes(p.key)));
    if (result.failed > 0) setUploadError(result.errorKey ?? "reports.photos.uploadFailed");
  };
  const staffReason = needsInfo ? request.history.findLast((h) => h.status === "needs_info")?.reason : null;

  return (
    <Screen edges={[]} onRefresh={onRefresh} refreshing={refreshing} contentStyle={{ gap: spacing.lg }}>
      {sent === "photos" ? (
        <View
          accessibilityRole="alert"
          style={{ flexDirection: "row", gap: spacing.sm, padding: spacing.md, borderRadius: radii.md, backgroundColor: colors["warning-surface"] }}
        >
          <CircleAlert size={22} color={colors.warning} />
          <Text style={[typography.body, { color: colors["text-primary"], flex: 1 }]}>{t("requests.attachments.someFailed")}</Text>
        </View>
      ) : null}
      {sent ? (
        <View
          testID="request-sent"
          accessibilityRole="alert"
          style={{
            flexDirection: "row",
            gap: spacing.sm,
            padding: spacing.md,
            borderRadius: radii.md,
            backgroundColor: colors["success-surface"],
          }}
        >
          <CircleCheck size={22} color={colors.success} />
          <Text style={[typography.body, { color: colors["text-primary"], flex: 1 }]}>
            {t("requests.detail.sent", { ref: request.referenceNo })}
          </Text>
        </View>
      ) : null}

      {needsInfo ? (
        <View
          accessibilityRole="alert"
          style={{ gap: spacing.md, padding: spacing.md, borderRadius: radii.md, backgroundColor: colors["warning-surface"] }}
        >
          <View style={{ flexDirection: "row", gap: spacing.sm }}>
            <CircleAlert size={22} color={colors.warning} />
            <View style={{ flex: 1, gap: spacing.xs }}>
              <Text style={[typography.label, { color: colors.navy }]}>{t("requests.detail.needsInfoTitle")}</Text>
              {staffReason ? (
                <Text style={[typography.body, { color: colors["text-primary"] }]}>
                  {t("requests.detail.staffNote", { reason: staffReason })}
                </Text>
              ) : null}
              <Text style={[typography.caption, { color: colors["text-primary"] }]}>{t("requests.detail.needsInfoBody")}</Text>
            </View>
          </View>
          <PrimaryButton
            label={t("requests.detail.fixAndResubmit")}
            trailingIcon={<PencilLine size={20} color="#FFFFFF" />}
            onPress={() => router.push({ pathname: "/services/requests/new", params: { resubmit: request.id } })}
          />
        </View>
      ) : null}

      <Card style={{ gap: spacing.md, alignItems: "center" }}>
        <Text style={[typography.label, { color: colors["text-secondary"] }]}>{t("requests.detail.reference")}</Text>
        <Text
          selectable
          accessibilityRole="header"
          accessibilityLabel={t("requests.detail.referenceA11y", { ref: request.referenceNo.split("").join(" ") })}
          adjustsFontSizeToFit
          numberOfLines={1}
          style={{ fontFamily: MONO, fontWeight: "700", fontSize: 28, lineHeight: 36, color: colors.navy }}
        >
          {request.referenceNo}
        </Text>
        <Text style={[typography.body, { color: colors["text-primary"], textAlign: "center" }]}>
          {t(`documents.${request.documentCode}`)}
        </Text>
        <StatusBadge kind="request" status={request.status} />
        <View
          accessible
          accessibilityRole="image"
          accessibilityLabel={t("requests.detail.qrLabel")}
          style={{ padding: spacing.sm, backgroundColor: "#FFFFFF", borderRadius: radii.md }}
        >
          <QRCode value={request.referenceNo} size={176} color="#000000" backgroundColor="#FFFFFF" />
        </View>
        <Text style={[typography.caption, { color: colors["text-secondary"], textAlign: "center" }]}>
          {t("requests.detail.qrHint")}
        </Text>
      </Card>

      <View style={{ gap: spacing.sm }}>
        <SectionHeader title={t("requests.detail.timeline")} />
        <Card>
          <StatusTimeline
            steps={buildTimeline(request.history, REQUEST_PATH, REQUEST_FINALS, (status) => t(`status.request.${status}`))}
          />
        </Card>
      </View>

      <View
        style={{
          flexDirection: "row",
          gap: spacing.sm,
          padding: spacing.md,
          borderRadius: radii.md,
          backgroundColor: ready ? colors["success-surface"] : colors["primary-surface"],
        }}
      >
        <Building2 size={22} color={ready ? colors.success : colors.primary} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[typography.label, { color: colors.navy }]}>
            {t(ready ? "requests.detail.readyTitle" : "requests.detail.pickupTitle")}
          </Text>
          <Text style={[typography.caption, { color: colors["text-primary"] }]}>{t("requests.detail.pickupHours")}</Text>
        </View>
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

      {request.attachments.length > 0 || request.canAddAttachments ? (
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title={t("requests.attachments.title")} />
          {request.attachments.length > 0 ? <PhotoGallery photos={request.attachments} /> : null}
          {request.canAddAttachments ? (
            <>
              <PhotoPicker
                photos={newPhotos}
                onChange={setNewPhotos}
                max={REQUEST_RULES.maxAttachments - request.attachments.length}
                disabled={addAttachments.isPending}
                hint={t("requests.attachments.addHint")}
              />
              {uploadError ? (
                <Text accessibilityRole="alert" style={[typography.caption, { color: colors.error }]}>
                  {t(uploadError)}
                </Text>
              ) : null}
              {newPhotos.length > 0 ? (
                <Button
                  label={t("reports.photos.add")}
                  icon={Upload}
                  loading={addAttachments.isPending}
                  onPress={() => void upload()}
                />
              ) : null}
            </>
          ) : null}
        </View>
      ) : null}
    </Screen>
  );
}
