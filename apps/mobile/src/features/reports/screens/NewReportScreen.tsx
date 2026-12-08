import {
  REPORT_RULES,
  reportCreateSchema,
  type ReportCreateData,
  type ReportCreateInput,
} from "@abucaynon/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import * as Crypto from "expo-crypto";
import { router } from "expo-router";
import { CircleAlert, EyeOff, Send } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Pressable, Switch, Text, View } from "react-native";

import { FormField } from "@/components/ui/FormField";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { Screen } from "@/components/ui/Screen";
import { SelectField } from "@/components/ui/SelectField";
import { ErrorState, LoadingState } from "@/components/ui/StateViews";
import { useMe, usePuroks } from "@/features/me/api";
import { ApiError, errorMessageKey } from "@/lib/api";
import { colors, radii, spacing, typography } from "@/theme";

import { useAddReportPhotos, useCreateReport } from "../api";
import { CategoryPicker } from "../components/CategoryPicker";
import { LocationPicker } from "../components/LocationPicker";
import { PhotoPicker } from "../components/PhotoPicker";
import type { LocalPhoto } from "../photos";

/**
 * New report: category, what happened, purok, landmark, an optional map pin
 * (geotag) and up to 3 photos. The report is sent first; photos follow, so a
 * failed photo never loses the report.
 */
export function NewReportScreen() {
  const { t } = useTranslation();
  const me = useMe();
  const puroks = usePuroks();
  const create = useCreateReport();
  const addPhotos = useAddReportPhotos();

  // One key per form: tapping Send again after a dropped connection can't make a duplicate.
  const [idempotencyKey] = useState(() => Crypto.randomUUID());
  const [photos, setPhotos] = useState<LocalPhoto[]>([]);
  const [pinFromPhoto, setPinFromPhoto] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const { control, handleSubmit, setValue, getValues, setError, formState } = useForm<
    ReportCreateInput,
    unknown,
    ReportCreateData
  >({
    resolver: zodResolver(reportCreateSchema),
    defaultValues: { description: "", landmark: "", hideIdentity: false, location: null },
  });

  // Default the purok to the resident's own; they can change it.
  const homePurok = me.data?.profile?.purokId;
  useEffect(() => {
    if (homePurok && getValues("purokId") === undefined) setValue("purokId", homePurok);
  }, [homePurok, getValues, setValue]);

  const err = (name: keyof ReportCreateInput) => {
    const message = formState.errors[name]?.message;
    return message ? t(message, { defaultValue: t("validation.invalid") }) : undefined;
  };

  const busy = create.isPending || progress !== null;

  const onSubmit = handleSubmit(async (data) => {
    setSubmitError(null);
    let reportId: string;
    try {
      reportId = (await create.mutateAsync({ input: data, idempotencyKey })).id;
    } catch (error) {
      if (error instanceof ApiError && error.code === "VALIDATION") {
        const fields = (error.details as { fields?: Record<string, string> } | undefined)?.fields ?? {};
        for (const [name, key] of Object.entries(fields)) setError(name as keyof ReportCreateInput, { message: key });
      }
      setSubmitError(errorMessageKey(error));
      return;
    }

    let photoIssue = false;
    if (photos.length > 0) {
      setProgress({ done: 0, total: photos.length });
      const result = await addPhotos
        .mutateAsync({ reportId, photos, onProgress: (done, total) => setProgress({ done, total }) })
        .catch(() => ({ failed: photos.length }));
      photoIssue = result.failed > 0;
    }
    router.replace({ pathname: "/services/reports/[id]", params: { id: reportId, sent: photoIssue ? "photos" : "1" } });
  });

  if (puroks.isPending) return <LoadingState fullScreen />;
  if (puroks.isError) {
    return <ErrorState fullScreen messageKey={errorMessageKey(puroks.error)} onRetry={() => void puroks.refetch()} />;
  }

  const submitLabel = progress
    ? t("reports.form.uploading", { done: Math.min(progress.done + 1, progress.total), total: progress.total })
    : create.isPending
      ? t("reports.form.sending")
      : t("reports.form.submit");

  return (
    <Screen edges={[]} contentStyle={{ gap: spacing.lg }}>
      <Text style={[typography.body, { color: colors["text-primary"] }]}>{t("reports.form.intro")}</Text>

      <Controller
        control={control}
        name="categoryCode"
        render={({ field }) => <CategoryPicker value={field.value} onChange={field.onChange} error={err("categoryCode")} />}
      />

      <Controller
        control={control}
        name="description"
        render={({ field }) => (
          <FormField
            label={t("reports.form.description")}
            placeholder={t("reports.form.descriptionPlaceholder")}
            hint={t("reports.form.descriptionHint", { min: REPORT_RULES.descriptionMin })}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={err("description")}
            multiline
            maxLength={REPORT_RULES.descriptionMax}
            textAlignVertical="top"
            style={{ minHeight: 140, paddingTop: spacing.sm + 4, paddingBottom: spacing.sm + 4 }}
          />
        )}
      />

      <Controller
        control={control}
        name="purokId"
        render={({ field }) => (
          <SelectField
            label={t("reports.form.purok")}
            placeholder={t("reports.form.purokPlaceholder")}
            options={puroks.data.items.map((p) => ({ value: p.id, label: p.name }))}
            value={field.value}
            onChange={field.onChange}
            error={err("purokId")}
          />
        )}
      />

      <Controller
        control={control}
        name="landmark"
        render={({ field }) => (
          <FormField
            label={t("reports.form.landmark")}
            optionalLabel={t("common.optional")}
            placeholder={t("reports.form.landmarkPlaceholder")}
            value={field.value ?? ""}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={err("landmark")}
            maxLength={REPORT_RULES.landmarkMax}
          />
        )}
      />

      <Controller
        control={control}
        name="location"
        render={({ field }) => (
          <View style={{ gap: spacing.lg }}>
            <LocationPicker
              value={field.value ?? null}
              fromPhoto={pinFromPhoto}
              onChange={(next) => {
                setPinFromPhoto(false);
                field.onChange(next);
              }}
            />
            <PhotoPicker
              photos={photos}
              onChange={setPhotos}
              max={REPORT_RULES.maxPhotos}
              disabled={busy}
              // A photo's GPS becomes the pin only when the resident hasn't set one.
              onPhotoLocation={(location) => {
                if (field.value) return;
                setPinFromPhoto(true);
                field.onChange(location);
              }}
            />
          </View>
        )}
      />

      <Controller
        control={control}
        name="hideIdentity"
        render={({ field }) => (
          <Pressable
            accessibilityRole="switch"
            accessibilityState={{ checked: Boolean(field.value) }}
            accessibilityLabel={t("reports.form.hideIdentity")}
            accessibilityHint={t("reports.form.hideIdentityHint")}
            onPress={() => field.onChange(!field.value)}
            cssInterop={false}
            style={({ pressed }) => ({
              flexDirection: "row",
              alignItems: "center",
              gap: spacing.md,
              padding: spacing.md,
              borderRadius: radii.md,
              borderWidth: 1,
              borderColor: colors.border,
              backgroundColor: pressed ? colors.surface : colors.background,
            })}
          >
            <EyeOff size={24} color={colors.primary} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[typography.label, { color: colors.navy }]}>{t("reports.form.hideIdentity")}</Text>
              <Text style={[typography.caption, { color: colors["text-secondary"] }]}>
                {t("reports.form.hideIdentityHint")}
              </Text>
            </View>
            <Switch
              value={Boolean(field.value)}
              onValueChange={field.onChange}
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              trackColor={{ true: colors["primary-light"], false: colors["field-border"] }}
            />
          </Pressable>
        )}
      />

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
          label={submitLabel}
          trailingIcon={busy ? undefined : <Send size={20} color="#FFFFFF" />}
          loading={busy}
          disabled={busy}
          onPress={() => void onSubmit()}
        />
        <Text style={[typography.caption, { color: colors["text-secondary"], textAlign: "center" }]}>
          {t("reports.form.dailyLimitNote", { limit: REPORT_RULES.dailyLimit })}
        </Text>
      </View>
    </Screen>
  );
}
