import { zodResolver } from "@hookform/resolvers/zod";
import {
  ANNOUNCEMENT_CATEGORIES,
  announcementInputSchema,
  type Announcement,
  type AnnouncementData,
  type AnnouncementInput,
} from "@abucaynon/shared";
import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { BellRing, Pin, Trash2 } from "lucide-react-native";
import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { Button } from "@/components/ui/Button";
import { ConfirmationDialog } from "@/components/ui/ConfirmationDialog";
import { FormField } from "@/components/ui/FormField";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { Screen } from "@/components/ui/Screen";
import { SelectField } from "@/components/ui/SelectField";
import { ErrorState, LoadingState } from "@/components/ui/StateViews";
import { SwitchRow } from "@/components/ui/SwitchRow";
import { Text } from "@/components/ui/Text";
import { useAnnouncement } from "@/features/announcements/api";
import { AnnouncementCard } from "@/features/announcements/components/AnnouncementCard";
import { useCan } from "@/features/me/api";
import { PhotoPicker } from "@/features/reports/components/PhotoPicker";
import type { LocalPhoto } from "@/features/reports/photos";
import { ApiError, errorMessageKey } from "@/lib/api";
import { colors, radii, spacing } from "@/theme";

import { useDeleteAnnouncement, useSaveAnnouncement } from "../api";
import { DESKTOP_MAX_WIDTH, useStaffGrid } from "./StaffDesktopDashboard";

/** `/manage-announcements/new` creates; `/manage-announcements/<id>` edits. */
export function AnnouncementFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  if (!id || id === "new") return <AnnouncementForm />;
  return <EditAnnouncement id={id} />;
}

function EditAnnouncement({ id }: { id: string }) {
  const existing = useAnnouncement(id);
  if (existing.isPending) return <LoadingState fullScreen />;
  if (existing.isError) {
    return <ErrorState fullScreen messageKey={errorMessageKey(existing.error)} onRetry={() => void existing.refetch()} />;
  }
  return <AnnouncementForm existing={existing.data} />;
}

function AnnouncementForm({ existing }: { existing?: Announcement }) {
  const { t } = useTranslation();
  const canPush = useCan("announcements.push");
  const save = useSaveAnnouncement(existing?.id);
  const remove = useDeleteAnnouncement();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [photo, setPhoto] = useState<LocalPhoto | null>(null);
  const [removeImage, setRemoveImage] = useState(false);
  const [confirmUrgent, setConfirmUrgent] = useState<AnnouncementData | null>(null);

  const wide = Boolean(useStaffGrid().columns);
  const { control, handleSubmit, formState, setError } = useForm<AnnouncementInput, unknown, AnnouncementData>({
    resolver: zodResolver(announcementInputSchema),
    defaultValues: {
      title: existing?.title ?? "",
      body: existing?.body ?? "",
      category: existing?.category ?? "general",
      pinned: existing?.pinned ?? false,
      urgent: existing?.urgent ?? false,
    },
  });
  const err = (field: keyof AnnouncementInput) => {
    const message = formState.errors[field]?.message;
    return message ? t(message, { defaultValue: t("validation.invalid") }) : undefined;
  };

  const submit = (data: AnnouncementData) => {
    save.mutate(
      { input: data, photo, removeImage },
      {
        onSuccess: () => (router.canGoBack() ? router.back() : router.replace("/manage-announcements")),
        onError: (error) => {
          if (error instanceof ApiError && error.code === "VALIDATION") {
            const fields = (error.details as { fields?: Record<string, string> } | undefined)?.fields ?? {};
            for (const [name, key] of Object.entries(fields)) {
              if (name in announcementInputSchema.shape) setError(name as keyof AnnouncementInput, { message: key });
            }
          }
        },
      },
    );
  };
  // Making a post urgent alerts every phone, once: confirm first. Already-urgent edits don't re-send.
  const onSave = handleSubmit((data) => (data.urgent && !existing?.urgent ? setConfirmUrgent(data) : submit(data)));

  const currentImage = existing?.imageUrl && !removeImage && !photo ? existing.imageUrl : null;
  const watched = useWatch({ control });
  // The card residents will see, built from what is typed so far (desktop only).
  const preview = {
    id: existing?.id ?? "preview",
    title: watched.title?.trim() || t("staff.announcements.previewUntitled"),
    body: watched.body ?? "",
    category: watched.category ?? "general",
    pinned: Boolean(watched.pinned),
    urgent: Boolean(watched.urgent),
    imageUrl: null,
    publishedAt: existing?.publishedAt ?? new Date().toISOString(),
  };
  const previewImage = photo?.uri ?? currentImage;

  const formFields = (
    <>
        <Controller
          control={control}
          name="title"
          render={({ field }) => (
            <FormField label={t("staff.announcements.title")} value={field.value} onChangeText={field.onChange} onBlur={field.onBlur} error={err("title")} maxLength={120} />
          )}
        />
        <Controller
          control={control}
          name="body"
          render={({ field }) => (
            <FormField
              label={t("staff.announcements.body")}
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={err("body")}
              multiline
              maxLength={4000}
              style={{ minHeight: 160, textAlignVertical: "top", paddingTop: spacing.sm }}
            />
          )}
        />
        <Controller
          control={control}
          name="category"
          render={({ field }) => (
            <SelectField
              label={t("staff.announcements.category")}
              options={ANNOUNCEMENT_CATEGORIES.map((c) => ({ value: c, label: t(`announcements.categories.${c}`) }))}
              value={field.value}
              onChange={field.onChange}
              error={err("category")}
            />
          )}
        />
        <Controller
          control={control}
          name="pinned"
          render={({ field }) => (
            <SwitchRow icon={Pin} label={t("staff.announcements.pin")} hint={t("staff.announcements.pinHint")} value={Boolean(field.value)} onChange={field.onChange} />
          )}
        />
        {canPush || existing?.urgent ? (
          <Controller
            control={control}
            name="urgent"
            render={({ field }) => (
              <SwitchRow
                icon={BellRing}
                label={t("staff.announcements.urgent")}
                hint={t(existing?.urgent ? "staff.announcements.urgentSentHint" : "staff.announcements.urgentHint")}
                value={Boolean(field.value)}
                onChange={field.onChange}
              />
            )}
          />
        ) : null}

        {currentImage ? (
          <View style={{ gap: spacing.sm }}>
            <Text variant="label" color="ink">
              {t("staff.announcements.image")}
            </Text>
            <Image
              source={currentImage}
              accessibilityLabel={t("staff.announcements.image")}
              style={{ width: "100%", aspectRatio: 16 / 9, borderRadius: radii.md }}
              contentFit="cover"
            />
            <Button variant="secondary" icon={Trash2} label={t("staff.announcements.removeImage")} onPress={() => setRemoveImage(true)} />
          </View>
        ) : (
          <PhotoPicker photos={photo ? [photo] : []} onChange={(p) => setPhoto(p[0] ?? null)} max={1} hint={t("staff.announcements.imageHint")} />
        )}
        {err("imageFileId") ? <ErrorState messageKey="errors.photoInvalid" /> : null}

        {save.isError && !(save.error instanceof ApiError && save.error.code === "VALIDATION") ? (
          <ErrorState messageKey={errorMessageKey(save.error)} />
        ) : null}
        <PrimaryButton label={t(existing ? "staff.announcements.saveChanges" : "staff.announcements.publish")} loading={save.isPending} onPress={() => void onSave()} />
        {existing ? (
          <>
            {remove.isError ? <ErrorState messageKey={errorMessageKey(remove.error)} /> : null}
            <Button
              variant="danger"
              icon={Trash2}
              label={t("staff.announcements.delete")}
              loading={remove.isPending}
              onPress={() => setConfirmDelete(true)}
            />
          </>
        ) : null}
    </>
  );

  return (
    <Screen edges={[]} contentStyle={wide ? { paddingLeft: spacing.xl, paddingRight: spacing.xl } : undefined}>
      {wide ? (
        // Hall desktop: the form on the left, a live preview of the resident's card beside it.
        <View style={{ width: "100%", maxWidth: DESKTOP_MAX_WIDTH, alignSelf: "center", flexDirection: "row", alignItems: "flex-start", gap: spacing.xl }}>
          <View style={{ flex: 3, gap: spacing.md }}>{formFields}</View>
          <View style={{ flex: 2, gap: spacing.sm }}>
            <Text variant="sectionTitle" color="navy" accessibilityRole="header">
              {t("staff.announcements.previewTitle")}
            </Text>
            <Text variant="caption" color="text-secondary">
              {t("staff.announcements.previewHint")}
            </Text>
            {/* A picture of the card, not a working one: taps would open the resident screen. */}
            <View pointerEvents="none" style={{ gap: spacing.sm, padding: spacing.md, borderRadius: radii.lg, backgroundColor: colors.surface }}>
              {previewImage ? (
                <Image
                  source={previewImage}
                  accessible={false}
                  style={{ width: "100%", aspectRatio: 16 / 9, borderRadius: radii.md }}
                  contentFit="cover"
                />
              ) : null}
              <AnnouncementCard item={preview} />
            </View>
          </View>
        </View>
      ) : (
        formFields
      )}

      <ConfirmationDialog
        visible={confirmUrgent !== null}
        title={t("staff.announcements.urgentConfirmTitle")}
        message={t("staff.announcements.urgentConfirmBody")}
        confirmLabel={t("staff.announcements.urgentConfirm")}
        cancelLabel={t("common.cancel")}
        onCancel={() => setConfirmUrgent(null)}
        onConfirm={() => {
          if (confirmUrgent) submit(confirmUrgent);
          setConfirmUrgent(null);
        }}
      />
      <ConfirmationDialog
        visible={confirmDelete}
        destructive
        title={t("staff.announcements.deleteConfirmTitle")}
        message={t("staff.announcements.deleteConfirmBody")}
        confirmLabel={t("staff.announcements.delete")}
        cancelLabel={t("common.cancel")}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          setConfirmDelete(false);
          if (existing)
            remove.mutate(existing.id, {
              onSuccess: () => (router.canGoBack() ? router.back() : router.replace("/manage-announcements")),
            });
        }}
      />
    </Screen>
  );
}
