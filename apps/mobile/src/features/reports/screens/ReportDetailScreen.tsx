import { REPORT_RULES, type ReportDetail, type ReportStatus } from "@abucaynon/shared";
import { Image } from "expo-image";
import { useLocalSearchParams } from "expo-router";
import { CircleAlert, CircleCheck, ExternalLink, EyeOff, Upload, X } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Linking, Modal, Platform, Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Screen } from "@/components/ui/Screen";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { ErrorState, LoadingState } from "@/components/ui/StateViews";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { buildTimeline, StatusTimeline } from "@/components/ui/StatusTimeline";
import { errorMessageKey } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { useRefreshOnFocus } from "@/lib/useRefreshOnFocus";
import { colors, radii, spacing, typography } from "@/theme";

import { useAddReportPhotos, useReport } from "../api";
import { CATEGORY_ICONS } from "../categoryIcons";
import { PhotoPicker } from "../components/PhotoPicker";
import { ReportMap } from "../components/ReportMap";
import type { LocalPhoto } from "../photos";

/** The usual route of a report; Resolved and Closed end it. */
const REPORT_PATH: readonly ReportStatus[] = ["received", "assigned", "in_progress", "resolved"];
const REPORT_FINALS: readonly ReportStatus[] = ["resolved", "closed"];

function Banner({ tone, text }: { tone: "success" | "warning" | "error"; text: string }) {
  const Icon = tone === "success" ? CircleCheck : CircleAlert;
  const color = tone === "success" ? colors.success : tone === "warning" ? colors.warning : colors.error;
  return (
    <View
      accessibilityRole="alert"
      style={{
        flexDirection: "row",
        gap: spacing.sm,
        padding: spacing.md,
        borderRadius: radii.md,
        backgroundColor: colors[`${tone}-surface`],
      }}
    >
      <Icon size={22} color={color} />
      <Text style={[typography.body, { color: colors["text-primary"], flex: 1 }]}>{text}</Text>
    </View>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ gap: 2 }}>
      <Text style={[typography.label, { color: colors["text-secondary"] }]}>{label}</Text>
      <Text style={[typography.body, { color: colors["text-primary"] }]}>{value}</Text>
    </View>
  );
}

/** Opens the pin in Apple Maps / Google Maps, falling back to the Google Maps website. */
function openInMaps({ latitude, longitude }: { latitude: number; longitude: number }) {
  const ll = `${latitude},${longitude}`;
  const url = Platform.OS === "ios" ? `maps:?q=${ll}&ll=${ll}` : `geo:${ll}?q=${ll}`;
  Linking.openURL(url).catch(() => Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${ll}`));
}

/** One of the resident's reports: status, what they sent, the pin, photos, and the status history. */
export function ReportDetailScreen() {
  const { id, sent } = useLocalSearchParams<{ id: string; sent?: string }>();
  const report = useReport(id);
  useRefreshOnFocus(report.refetch);

  if (report.isPending) return <LoadingState fullScreen />;
  if (report.isError) {
    return <ErrorState fullScreen messageKey={errorMessageKey(report.error)} onRetry={() => void report.refetch()} />;
  }
  return (
    <ReportDetailView
      report={report.data}
      sent={sent}
      refreshing={report.isRefetching}
      onRefresh={() => void report.refetch()}
    />
  );
}

function ReportDetailView({
  report,
  sent,
  refreshing,
  onRefresh,
}: {
  report: ReportDetail;
  sent?: string;
  refreshing: boolean;
  onRefresh: () => void;
}) {
  const { t } = useTranslation();
  const addPhotos = useAddReportPhotos();
  const [newPhotos, setNewPhotos] = useState<LocalPhoto[]>([]);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [viewing, setViewing] = useState<number | null>(null);

  const Icon = CATEGORY_ICONS[report.categoryCode];
  const viewingPhoto = viewing !== null ? report.photos[viewing] : undefined;

  const upload = async () => {
    setUploadError(null);
    setProgress({ done: 0, total: newPhotos.length });
    const result = await addPhotos
      .mutateAsync({ reportId: report.id, photos: newPhotos, onProgress: (done, total) => setProgress({ done, total }) })
      .catch(() => ({
        failed: newPhotos.length,
        failedKeys: newPhotos.map((p) => p.key),
        errorKey: "reports.photos.uploadFailed",
      }));
    setProgress(null);
    if (result.failed > 0) {
      // Keep the ones that didn't make it so the resident can try again.
      setNewPhotos((photos) => photos.filter((p) => result.failedKeys.includes(p.key)));
      setUploadError(result.errorKey ?? "reports.photos.uploadFailed");
    } else {
      setNewPhotos([]);
    }
  };

  return (
    <Screen edges={[]} onRefresh={onRefresh} refreshing={refreshing} contentStyle={{ gap: spacing.lg }}>
      {sent === "1" ? <Banner tone="success" text={t("reports.detail.sent")} /> : null}
      {sent === "photos" ? <Banner tone="warning" text={t("reports.photos.someFailed")} /> : null}

      <Card style={{ gap: spacing.sm }}>
        <View style={{ flexDirection: "row", gap: spacing.md, alignItems: "center" }}>
          <View
            style={{
              width: 52,
              height: 52,
              borderRadius: 14,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: colors["warning-surface"],
            }}
          >
            <Icon size={28} color={colors.warning} strokeWidth={2.25} />
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <Text accessibilityRole="header" style={[typography.sectionTitle, { color: colors.navy }]}>
              {t(`reports.categories.${report.categoryCode}`)}
            </Text>
            <StatusBadge kind="report" status={report.status} />
          </View>
        </View>
        <Text style={[typography.caption, { color: colors["text-secondary"] }]}>
          {t("reports.detail.submittedOn", { date: formatDateTime(report.createdAt) })}
        </Text>
        {report.hideIdentity ? (
          <View style={{ flexDirection: "row", gap: spacing.xs, alignItems: "center" }}>
            <EyeOff size={18} color={colors["text-secondary"]} />
            <Text style={[typography.caption, { color: colors["text-secondary"], flex: 1 }]}>
              {t("reports.detail.identityHidden")}
            </Text>
          </View>
        ) : null}
      </Card>

      <Card style={{ gap: spacing.md }}>
        <Field label={t("reports.detail.description")} value={report.description} />
        <Field label={t("reports.form.purok")} value={report.purokName} />
        {report.landmark ? <Field label={t("reports.form.landmark")} value={report.landmark} /> : null}
      </Card>

      <View style={{ gap: spacing.sm }}>
        <SectionHeader title={t("reports.detail.location")} />
        {report.location ? (
          <>
            <ReportMap location={report.location} height={200} />
            <Button
              label={t("reports.location.openInMaps")}
              icon={ExternalLink}
              variant="text"
              onPress={() => report.location && openInMaps(report.location)}
            />
          </>
        ) : (
          <Text style={[typography.body, { color: colors["text-secondary"] }]}>{t("reports.detail.noLocation")}</Text>
        )}
      </View>

      {report.photos.length > 0 ? (
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title={t("reports.photos.title")} />
          <View style={{ flexDirection: "row", gap: spacing.sm, flexWrap: "wrap" }}>
            {report.photos.map((photo, i) =>
              photo.thumbUrl ? (
                <Pressable
                  key={photo.id}
                  accessibilityRole="imagebutton"
                  accessibilityLabel={t("reports.photos.viewLabel", { n: i + 1 })}
                  onPress={() => setViewing(i)}
                  cssInterop={false}
                  style={({ pressed }) => ({ width: 104, height: 104, opacity: pressed ? 0.8 : 1 })}
                >
                  <Image
                    source={{ uri: photo.thumbUrl }}
                    contentFit="cover"
                    transition={150}
                    style={{ flex: 1, borderRadius: radii.md, backgroundColor: colors.border }}
                  />
                </Pressable>
              ) : (
                <View
                  key={photo.id}
                  style={{
                    width: 104,
                    height: 104,
                    borderRadius: radii.md,
                    padding: spacing.xs,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: colors.border,
                  }}
                >
                  <Text style={[typography.caption, { color: colors["text-secondary"], textAlign: "center" }]}>
                    {t("reports.photos.unavailable")}
                  </Text>
                </View>
              ),
            )}
          </View>
        </View>
      ) : null}

      {report.canAddPhotos ? (
        <View style={{ gap: spacing.sm }}>
          <PhotoPicker
            photos={newPhotos}
            onChange={setNewPhotos}
            max={REPORT_RULES.maxPhotos - report.photos.length}
            disabled={progress !== null}
          />
          <Text style={[typography.caption, { color: colors["text-secondary"] }]}>{t("reports.photos.addHint")}</Text>
          {uploadError ? <Banner tone="error" text={t(uploadError)} /> : null}
          {newPhotos.length > 0 ? (
            <Button
              label={
                progress
                  ? t("reports.form.uploading", { done: Math.min(progress.done + 1, progress.total), total: progress.total })
                  : t("reports.photos.add")
              }
              icon={Upload}
              loading={progress !== null}
              onPress={() => void upload()}
            />
          ) : null}
        </View>
      ) : null}

      <View style={{ gap: spacing.sm }}>
        <SectionHeader title={t("reports.detail.timeline")} />
        <Card>
          <StatusTimeline
            steps={buildTimeline(report.history, REPORT_PATH, REPORT_FINALS, (status) => t(`status.report.${status}`))}
          />
        </Card>
      </View>

      <Modal
        visible={viewingPhoto !== undefined}
        animationType="fade"
        onRequestClose={() => setViewing(null)}
        supportedOrientations={["portrait"]}
      >
        <SafeAreaView style={{ flex: 1, backgroundColor: "#000000" }}>
          <View style={{ flexDirection: "row", justifyContent: "flex-end", padding: spacing.sm }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("common.close")}
              onPress={() => setViewing(null)}
              cssInterop={false}
              style={({ pressed }) => ({
                minHeight: 48,
                paddingHorizontal: spacing.md,
                flexDirection: "row",
                alignItems: "center",
                gap: spacing.xs,
                borderRadius: radii.pill,
                backgroundColor: pressed ? "#333333" : "#1F1F1F",
              })}
            >
              <X size={22} color="#FFFFFF" />
              <Text style={[typography.label, { color: "#FFFFFF" }]}>{t("common.close")}</Text>
            </Pressable>
          </View>
          {viewingPhoto?.url ? (
            <Image
              source={{ uri: viewingPhoto.url }}
              contentFit="contain"
              accessibilityLabel={t("reports.photos.photoLabel", { n: (viewing ?? 0) + 1 })}
              style={{ flex: 1 }}
            />
          ) : null}
        </SafeAreaView>
      </Modal>
    </Screen>
  );
}
