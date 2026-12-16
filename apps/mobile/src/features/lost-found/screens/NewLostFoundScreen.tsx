import {
  LOST_FOUND_CATEGORIES,
  LOST_FOUND_RULES,
  lostFoundCreateSchema,
  type LostFoundCreateData,
  type LostFoundCreateInput,
} from "@abucaynon/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import * as Crypto from "expo-crypto";
import { router } from "expo-router";
import { CircleAlert, Send } from "lucide-react-native";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { ChoiceGroup } from "@/components/ui/ChoiceGroup";
import { FilterChips } from "@/components/ui/FilterChips";
import { FormField } from "@/components/ui/FormField";
import { MonthCalendar } from "@/components/ui/MonthCalendar";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { Screen } from "@/components/ui/Screen";
import { SelectField } from "@/components/ui/SelectField";
import { PhotoPicker } from "@/features/reports/components/PhotoPicker";
import type { LocalPhoto } from "@/features/reports/photos";
import { OpenAllDayNote } from "@/features/services/components/OpenAllDayNote";
import { ApiError, errorMessageKey } from "@/lib/api";
import { manilaDate } from "@/lib/format";
import { colors, radii, spacing, typography } from "@/theme";

import { useAddLostFoundPhoto, useCreateLostFound } from "../api";

/**
 * Post a lost or found item: what it is, where and when, and one optional
 * photo. The post goes up first; the photo follows, so a failed upload never
 * loses the post. No contact details are asked for: staff handle every claim.
 */
export function NewLostFoundScreen() {
  const { t } = useTranslation();
  const create = useCreateLostFound();
  const addPhoto = useAddLostFoundPhoto();
  const [idempotencyKey] = useState(() => Crypto.randomUUID());
  const [photos, setPhotos] = useState<LocalPhoto[]>([]);
  const [uploading, setUploading] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const today = manilaDate(0);
  const yesterday = manilaDate(1);
  /** The calendar goes back one year. */
  const oldestDay = manilaDate(365);

  const { control, handleSubmit, setError, formState } = useForm<LostFoundCreateInput, unknown, LostFoundCreateData>({
    resolver: zodResolver(lostFoundCreateSchema),
    defaultValues: { title: "", description: "", locationText: "", happenedOn: today },
  });

  const err = (name: keyof LostFoundCreateInput) => {
    const message = formState.errors[name]?.message;
    return message ? t(message, { defaultValue: t("validation.invalid") }) : undefined;
  };

  const busy = create.isPending || uploading;

  const onSubmit = handleSubmit(async (data) => {
    setSubmitError(null);
    let postId: string;
    try {
      postId = (await create.mutateAsync({ input: data, idempotencyKey })).id;
    } catch (error) {
      if (error instanceof ApiError && error.code === "VALIDATION") {
        const fields = (error.details as { fields?: Record<string, string> } | undefined)?.fields ?? {};
        for (const [name, key] of Object.entries(fields)) setError(name as keyof LostFoundCreateInput, { message: key });
      }
      setSubmitError(errorMessageKey(error));
      return;
    }

    let photoFailed = false;
    const photo = photos[0];
    if (photo) {
      setUploading(true);
      photoFailed = await addPhoto
        .mutateAsync({ postId, photo })
        .then(() => false)
        .catch(() => true);
    }
    router.replace({ pathname: "/services/lost-found/[id]", params: { id: postId, sent: photoFailed ? "photo" : "1" } });
  });

  return (
    <Screen edges={[]} contentStyle={{ gap: spacing.lg }}>
      <OpenAllDayNote bodyKey="lostFound.openAllDayBody" />

      <Controller
        control={control}
        name="type"
        render={({ field }) => (
          <ChoiceGroup
            label={t("lostFound.form.type")}
            options={[
              { value: "lost", label: t("lostFound.form.typeLost") },
              { value: "found", label: t("lostFound.form.typeFound") },
            ]}
            value={field.value}
            onChange={field.onChange}
            error={err("type")}
          />
        )}
      />

      <Controller
        control={control}
        name="title"
        render={({ field }) => (
          <FormField
            label={t("lostFound.form.title")}
            placeholder={t("lostFound.form.titlePlaceholder")}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={err("title")}
            maxLength={LOST_FOUND_RULES.titleMax}
          />
        )}
      />

      <Controller
        control={control}
        name="category"
        render={({ field }) => (
          <SelectField
            label={t("lostFound.form.category")}
            placeholder={t("lostFound.form.categoryPlaceholder")}
            options={LOST_FOUND_CATEGORIES.map((c) => ({ value: c, label: t(`lostFound.categories.${c}`) }))}
            value={field.value}
            onChange={field.onChange}
            error={err("category")}
          />
        )}
      />

      <Controller
        control={control}
        name="description"
        render={({ field }) => (
          <FormField
            label={t("lostFound.form.description")}
            placeholder={t("lostFound.form.descriptionPlaceholder")}
            hint={t("lostFound.form.descriptionHint")}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={err("description")}
            multiline
            maxLength={LOST_FOUND_RULES.descriptionMax}
            textAlignVertical="top"
            style={{ minHeight: 120, paddingTop: spacing.sm + 4, paddingBottom: spacing.sm + 4 }}
          />
        )}
      />

      <Controller
        control={control}
        name="locationText"
        render={({ field }) => (
          <FormField
            label={t("lostFound.form.location")}
            placeholder={t("lostFound.form.locationPlaceholder")}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={err("locationText")}
            maxLength={LOST_FOUND_RULES.locationMax}
          />
        )}
      />

      <Controller
        control={control}
        name="happenedOn"
        render={({ field }) => (
          <View style={{ gap: spacing.sm }}>
            <FilterChips
              label={t("lostFound.form.when")}
              value={field.value === today ? "today" : field.value === yesterday ? "yesterday" : "other"}
              onChange={(next) => {
                if (next === "today") field.onChange(today);
                else if (next === "yesterday") field.onChange(yesterday);
                else field.onChange("");
              }}
              options={[
                { value: "today", label: t("lostFound.form.today") },
                { value: "yesterday", label: t("lostFound.form.yesterday") },
                { value: "other", label: t("lostFound.form.otherDate") },
              ]}
            />
            {field.value !== today && field.value !== yesterday ? (
              <View style={{ gap: spacing.xs }}>
                <Text style={[typography.label, { color: colors.ink }]}>{t("lostFound.form.date")}</Text>
                <MonthCalendar value={field.value} onChange={field.onChange} minDate={oldestDay} maxDate={today} />
                {err("happenedOn") ? (
                  <View accessibilityRole="alert" style={{ flexDirection: "row", gap: spacing.xs, alignItems: "flex-start" }}>
                    <CircleAlert size={18} color={colors.error} strokeWidth={2.5} style={{ marginTop: 2 }} />
                    <Text style={[typography.caption, { color: colors.error, flex: 1 }]}>{err("happenedOn")}</Text>
                  </View>
                ) : null}
              </View>
            ) : null}
          </View>
        )}
      />

      <PhotoPicker photos={photos} onChange={setPhotos} max={1} disabled={busy} hint={t("lostFound.form.photoHint")} />

      {submitError ? (
        <View
          accessibilityRole="alert"
          style={{
            flexDirection: "row",
            gap: spacing.sm,
            padding: spacing.md,
            borderRadius: radii.md,
            backgroundColor: colors["error-surface"],
          }}
        >
          <CircleAlert size={20} color={colors.error} />
          <Text style={[typography.caption, { color: colors["text-primary"], flex: 1 }]}>{t(submitError)}</Text>
        </View>
      ) : null}

      <View style={{ gap: spacing.sm }}>
        <PrimaryButton
          label={uploading ? t("lostFound.form.uploading") : create.isPending ? t("lostFound.form.sending") : t("lostFound.form.submit")}
          trailingIcon={busy ? undefined : <Send size={20} color="#FFFFFF" />}
          loading={busy}
          disabled={busy}
          onPress={() => void onSubmit()}
        />
        <Text style={[typography.caption, { color: colors["text-secondary"], textAlign: "center" }]}>
          {t("lostFound.form.privacyNote")}
        </Text>
      </View>
    </Screen>
  );
}
