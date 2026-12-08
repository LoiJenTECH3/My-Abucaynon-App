import type { LostFoundDetail } from "@abucaynon/shared";
import { Image } from "expo-image";
import { useLocalSearchParams } from "expo-router";
import { Building2, CircleAlert, CircleCheck, Search, Upload } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ConfirmationDialog } from "@/components/ui/ConfirmationDialog";
import { Screen } from "@/components/ui/Screen";
import { ErrorState, LoadingState } from "@/components/ui/StateViews";
import { StatusChip } from "@/components/ui/StatusChip";
import { PhotoPicker } from "@/features/reports/components/PhotoPicker";
import type { LocalPhoto } from "@/features/reports/photos";
import { useProtectedAction } from "@/features/services/useProtectedAction";
import { ApiError, errorMessageKey } from "@/lib/api";
import { formatDate, formatDateTime } from "@/lib/format";
import { useRefreshOnFocus } from "@/lib/useRefreshOnFocus";
import { colors, radii, spacing, typography } from "@/theme";

import { useAddLostFoundPhoto, useLostFoundPost } from "../api";
import { LOST_FOUND_ICONS, lostFoundCategory } from "../categoryIcons";
import { formatHappenedOn } from "../components/LostFoundCard";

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

function PhotoPlaceholder({ category, found }: { category: string; found: boolean }) {
  const Icon = LOST_FOUND_ICONS[lostFoundCategory(category)];
  return (
    <View
      style={{
        width: "100%",
        aspectRatio: 16 / 9,
        borderRadius: radii.lg,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: found ? colors["success-surface"] : colors["warning-surface"],
      }}
    >
      <Icon size={72} color={found ? colors.success : colors.warning} strokeWidth={1.5} />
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

/** One Lost & Found post. The poster also sees its status, when it archives, and can add a photo. */
export function LostFoundDetailScreen() {
  const { id, sent } = useLocalSearchParams<{ id: string; sent?: string }>();
  const post = useLostFoundPost(id);
  useRefreshOnFocus(post.refetch);

  if (post.isPending) return <LoadingState fullScreen />;
  if (post.isError) {
    return <ErrorState fullScreen messageKey={errorMessageKey(post.error)} onRetry={() => void post.refetch()} />;
  }
  return (
    <LostFoundDetailView
      post={post.data}
      sent={sent}
      refreshing={post.isRefetching}
      onRefresh={() => void post.refetch()}
    />
  );
}

function LostFoundDetailView({
  post,
  sent,
  refreshing,
  onRefresh,
}: {
  post: LostFoundDetail;
  sent?: string;
  refreshing: boolean;
  onRefresh: () => void;
}) {
  const { t } = useTranslation();
  const addPhoto = useAddLostFoundPhoto();
  const claimGuard = useProtectedAction("lostfound.claim");
  const [photos, setPhotos] = useState<LocalPhoto[]>([]);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [notice, setNotice] = useState<"claim" | "forbidden" | null>(null);

  const upload = async () => {
    const photo = photos[0];
    if (!photo) return;
    setUploadError(null);
    try {
      await addPhoto.mutateAsync({ postId: post.id, photo });
      setPhotos([]);
    } catch (error) {
      setUploadError(error instanceof ApiError ? error.messageKey : "reports.photos.uploadFailed");
    }
  };

  return (
    <Screen edges={[]} onRefresh={onRefresh} refreshing={refreshing} contentStyle={{ gap: spacing.lg }}>
      {sent === "1" ? <Banner tone="success" text={t("lostFound.detail.sent")} /> : null}
      {sent === "photo" ? <Banner tone="warning" text={t("lostFound.detail.photoFailed")} /> : null}

      {post.photoUrl ? (
        <Image
          source={{ uri: post.photoUrl }}
          contentFit="cover"
          transition={150}
          accessibilityLabel={t("lostFound.detail.photoLabel", { title: post.title })}
          style={{ width: "100%", aspectRatio: 4 / 3, borderRadius: radii.lg, backgroundColor: colors.border }}
        />
      ) : (
        <PhotoPlaceholder category={post.category} found={post.type === "found"} />
      )}

      <Card style={{ gap: spacing.sm }}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
          <StatusChip
            tone={post.type === "found" ? "success" : "warning"}
            icon={Search}
            label={t(`lostFound.${post.type}`)}
          />
          {post.isMine ? (
            <StatusChip
              tone={post.status === "open" ? "info" : "neutral"}
              icon={Search}
              label={t(`lostFound.statuses.${post.status}`)}
            />
          ) : null}
        </View>
        <Text accessibilityRole="header" style={[typography.sectionTitle, { color: colors.navy }]}>
          {post.title}
        </Text>
        <Text style={[typography.body, { color: colors["text-primary"] }]}>{post.description}</Text>
      </Card>

      <Card style={{ gap: spacing.md }}>
        <Field
          label={t("lostFound.form.category")}
          value={t(`lostFound.categories.${post.category}`, { defaultValue: post.category })}
        />
        <Field label={t("lostFound.form.location")} value={post.locationText} />
        <Field
          label={t(post.type === "found" ? "lostFound.detail.foundOn" : "lostFound.detail.lostOn")}
          value={formatHappenedOn(post.happenedOn)}
        />
        <Field label={t("lostFound.detail.postedOn")} value={formatDateTime(post.createdAt)} />
        {post.isMine && post.archivesAt ? (
          <Field label={t("lostFound.detail.archivesOn")} value={formatDate(post.archivesAt)} />
        ) : null}
      </Card>

      {post.canAddPhoto ? (
        <View style={{ gap: spacing.sm }}>
          <PhotoPicker photos={photos} onChange={setPhotos} max={1} disabled={addPhoto.isPending} hint={t("lostFound.form.photoHint")} />
          {uploadError ? <Banner tone="error" text={t(uploadError)} /> : null}
          {photos.length > 0 ? (
            <Button
              label={addPhoto.isPending ? t("lostFound.form.uploading") : t("lostFound.detail.addPhoto")}
              icon={Upload}
              loading={addPhoto.isPending}
              onPress={() => void upload()}
            />
          ) : null}
        </View>
      ) : null}

      <View
        style={{
          flexDirection: "row",
          gap: spacing.sm,
          padding: spacing.md,
          borderRadius: radii.md,
          backgroundColor: colors["primary-surface"],
        }}
      >
        <Building2 size={22} color={colors.primary} />
        <Text style={[typography.caption, { color: colors["text-primary"], flex: 1 }]}>
          {t(post.isMine ? "lostFound.detail.mineNote" : "lostFound.detail.handoverNote")}
        </Text>
      </View>

      {!post.isMine && post.type === "found" && post.status === "open" ? (
        <Button
          variant="secondary"
          label={t("lostFound.claim")}
          onPress={() => claimGuard(() => setNotice("claim"), () => setNotice("forbidden"))}
        />
      ) : null}

      <ConfirmationDialog
        visible={notice !== null}
        title={notice === "forbidden" ? t("services.forbiddenTitle") : t("lostFound.claimTitle")}
        message={notice === "forbidden" ? t("errors.forbidden") : t("lostFound.comingSoonBody")}
        confirmLabel={t("common.ok")}
        cancelLabel={t("common.close")}
        onConfirm={() => setNotice(null)}
        onCancel={() => setNotice(null)}
      />
    </Screen>
  );
}
