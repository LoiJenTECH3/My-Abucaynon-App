import {
  CIVIL_STATUSES,
  DOCUMENT_TYPE_CODES,
  REQUEST_PURPOSE_CODES,
  REQUEST_RULES,
  SUFFIXES,
  requestCreateSchema,
  validateDocumentFields,
  type CivilStatus,
  type DocumentField,
  type Profile,
  type RequestCreateData,
  type RequestDetail,
  type RequestCreateInput,
} from "@abucaynon/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import * as Crypto from "expo-crypto";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { CircleAlert, Send } from "lucide-react-native";
import { useState } from "react";
import { Controller, useForm, useWatch, type FieldPath } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { Card } from "@/components/ui/Card";
import { FormField } from "@/components/ui/FormField";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { SelectField } from "@/components/ui/SelectField";
import { Screen } from "@/components/ui/Screen";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { ErrorState, LoadingState } from "@/components/ui/StateViews";
import { PhotoPicker } from "@/features/reports/components/PhotoPicker";
import type { LocalPhoto } from "@/features/reports/photos";
import { OpenAllDayNote } from "@/features/services/components/OpenAllDayNote";
import { useMe, useSaveProfile } from "@/features/me/api";
import { ApiError, errorMessageKey } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { colors, radii, spacing, typography } from "@/theme";

import { useAddRequestAttachments, useCreateRequest, useDocumentTypes, useRequest, useResubmitRequest } from "../api";

type DocumentCode = (typeof DOCUMENT_TYPE_CODES)[number];


function isDocumentCode(value: unknown): value is DocumentCode {
  return typeof value === "string" && (DOCUMENT_TYPE_CODES as readonly string[]).includes(value);
}

/** Number fields arrive from the keyboard as text; send numbers, and leave empty ones out. */
function cleanFields(defs: DocumentField[], raw: Record<string, string | number>): Record<string, string | number> {
  const out: Record<string, string | number> = {};
  for (const def of defs) {
    const value = raw[def.key];
    if (value === undefined || String(value).trim() === "") continue;
    if (def.type === "number") {
      const n = Number(String(value).replace(/,/g, "").trim());
      out[def.key] = Number.isFinite(n) ? n : String(value);
    } else {
      out[def.key] = String(value).trim();
    }
  }
  return out;
}

/** The saved profile as a profile form input, with one change (used to add a missing civil status). */
function profileWith(profile: Profile, civilStatus: CivilStatus) {
  return {
    firstName: profile.firstName,
    middleName: profile.middleName ?? undefined,
    lastName: profile.lastName,
    suffix: SUFFIXES.find((s) => s === profile.suffix),
    birthdate: profile.birthdate,
    sex: profile.sex,
    civilStatus,
    purokId: profile.purokId,
    addressLine: profile.addressLine,
    phone: profile.phone,
  };
}

/** Read-only line in "Your details". */
function Detail({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ gap: 2 }}>
      <Text style={[typography.caption, { color: colors["text-secondary"] }]}>{label}</Text>
      <Text style={[typography.body, { color: colors["text-primary"] }]}>{value}</Text>
    </View>
  );
}

/**
 * New document request: which document, the purpose, and the few extra details
 * that document needs (from the catalog). Can be sent 24/7; the reference
 * number comes back right away. With `?resubmit=<id>` it is the Needs Info
 * form instead: the same fields, filled in, sent back for review.
 */
export function NewRequestScreen() {
  const { resubmit } = useLocalSearchParams<{ resubmit?: string }>();
  return resubmit ? <ResubmitRequest id={resubmit} /> : <RequestForm />;
}

function ResubmitRequest({ id }: { id: string }) {
  const { t } = useTranslation();
  const request = useRequest(id);
  if (request.isPending) return <LoadingState fullScreen />;
  if (request.isError) {
    return <ErrorState fullScreen messageKey={errorMessageKey(request.error)} onRetry={() => void request.refetch()} />;
  }
  return (
    <>
      <Stack.Screen options={{ title: t("requests.resubmit.title") }} />
      <RequestForm existing={request.data} />
    </>
  );
}

function RequestForm({ existing }: { existing?: RequestDetail }) {
  const { t } = useTranslation();
  const { code } = useLocalSearchParams<{ code?: string }>();
  const types = useDocumentTypes();
  const profile = useMe().data?.profile;
  const saveProfile = useSaveProfile();
  const [civilError, setCivilError] = useState<string | null>(null);
  const create = useCreateRequest();
  const resubmit = useResubmitRequest(existing?.id ?? "");
  const addAttachments = useAddRequestAttachments();
  const [photos, setPhotos] = useState<LocalPhoto[]>([]);
  const maxPhotos = existing
    ? existing.canAddAttachments
      ? REQUEST_RULES.maxAttachments - existing.attachments.length
      : 0
    : REQUEST_RULES.maxAttachments;
  const saving = create.isPending || resubmit.isPending || addAttachments.isPending;
  /** The request is saved first; photos follow, so a failed upload never loses the request. */
  const uploadPhotos = async (requestId: string) => {
    if (photos.length === 0) return true;
    const result = await addAttachments.mutateAsync({ requestId, photos }).catch(() => ({ failed: photos.length }));
    return result.failed === 0;
  };
  const [idempotencyKey] = useState(() => Crypto.randomUUID());
  const [submitError, setSubmitError] = useState<string | null>(null);

  const { control, handleSubmit, setError, clearErrors, setValue, formState } = useForm<
    RequestCreateInput,
    unknown,
    RequestCreateData
  >({
    resolver: zodResolver(requestCreateSchema),
    defaultValues: existing
      ? {
          documentCode: existing.documentCode,
          purposeCode: existing.purposeCode,
          purposeOther: existing.purposeOther ?? "",
          fields: existing.fields,
        }
      : { documentCode: isDocumentCode(code) ? code : undefined, purposeOther: "", fields: {} },
  });
  const documentCode = useWatch({ control, name: "documentCode" });
  const purposeCode = useWatch({ control, name: "purposeCode" });

  const defs = types.data?.items.find((item) => item.code === documentCode)?.fields ?? [];

  const err = (name: FieldPath<RequestCreateInput>) => {
    const parts = name.split(".");
    let node: unknown = formState.errors;
    for (const part of parts) node = (node as Record<string, unknown> | undefined)?.[part];
    const message = (node as { message?: string } | undefined)?.message;
    return message ? t(message, { defaultValue: t("validation.invalid") }) : undefined;
  };

  const onSubmit = handleSubmit(async (data) => {
    setSubmitError(null);
    // Civil status lives on the profile and is printed on every document.
    if (profile && !profile.civilStatus) {
      setCivilError(t("validation.required"));
      return;
    }
    const fields = cleanFields(defs, data.fields);
    const problems = validateDocumentFields(defs, fields);
    if (Object.keys(problems).length > 0) {
      for (const [key, message] of Object.entries(problems)) setError(`fields.${key}`, { message });
      return;
    }
    try {
      if (existing) {
        await resubmit.mutateAsync({ ...data, fields });
        await uploadPhotos(existing.id);
        router.back();
        return;
      }
      const request = await create.mutateAsync({ input: { ...data, fields }, idempotencyKey });
      const photosOk = await uploadPhotos(request.id);
      router.replace({ pathname: "/services/requests/[id]", params: { id: request.id, sent: photosOk ? "1" : "photos" } });
    } catch (error) {
      if (error instanceof ApiError && error.code === "VALIDATION") {
        const details = (error.details as { fields?: Record<string, string> } | undefined)?.fields ?? {};
        for (const [name, message] of Object.entries(details)) {
          setError(name as FieldPath<RequestCreateInput>, { message });
        }
      }
      setSubmitError(errorMessageKey(error));
    }
  });

  if (types.isPending) return <LoadingState fullScreen />;
  if (types.isError) {
    return <ErrorState fullScreen messageKey={errorMessageKey(types.error)} onRetry={() => void types.refetch()} />;
  }

  return (
    <Screen edges={[]} contentStyle={{ gap: spacing.lg }}>
      <OpenAllDayNote bodyKey="requests.openAllDayBody" />

      {/* Printed on every document; shown, not asked again. */}
      {profile ? (
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title={t("requests.form.yourDetails")} />
          <Card style={{ gap: spacing.sm }}>
            <Detail
              label={t("profile.name")}
              value={[profile.firstName, profile.middleName, profile.lastName, profile.suffix].filter(Boolean).join(" ")}
            />
            <View style={{ flexDirection: "row", gap: spacing.md }}>
              <View style={{ flex: 1 }}>
                <Detail label={t("profileForm.birthdate")} value={formatDate(`${profile.birthdate}T00:00:00+08:00`)} />
              </View>
              <View style={{ flex: 1 }}>
                <Detail label={t("profileForm.sex")} value={t(`profileForm.${profile.sex}`)} />
              </View>
            </View>
            {profile.civilStatus ? (
              <Detail
                label={t("profileForm.civilStatus")}
                value={t(`profileForm.civilStatuses.${profile.civilStatus}`)}
              />
            ) : (
              <View style={{ gap: spacing.xs }}>
                <Text style={[typography.caption, { color: colors["text-primary"] }]}>
                  {t("requests.form.civilStatusMissing")}
                </Text>
                <SelectField
                  label={t("profileForm.civilStatus")}
                  placeholder={t("profileForm.civilStatusPlaceholder")}
                  options={CIVIL_STATUSES.map((c) => ({ value: c, label: t(`profileForm.civilStatuses.${c}`) }))}
                  value={undefined}
                  onChange={(next) => {
                    setCivilError(null);
                    saveProfile.mutate(profileWith(profile, next), {
                      onError: (error) => setCivilError(t(errorMessageKey(error))),
                    });
                  }}
                  error={civilError ?? undefined}
                />
              </View>
            )}
            <Detail label={t("profileForm.address")} value={`${profile.addressLine}, ${profile.purokName}`} />
            <Text style={[typography.caption, { color: colors["text-secondary"] }]}>
              {t("requests.form.yourDetailsNote")}
            </Text>
          </Card>
        </View>
      ) : null}

      {existing ? (
        <Detail label={t("requests.form.document")} value={t(`documents.${existing.documentCode}`)} />
      ) : (
      <Controller
        control={control}
        name="documentCode"
        render={({ field }) => (
          <SelectField
            label={t("requests.form.document")}
            placeholder={t("requests.form.documentPlaceholder")}
            options={types.data.items.map((item) => ({ value: item.code, label: t(`documents.${item.code}`) }))}
            value={field.value}
            onChange={(next) => {
              field.onChange(next);
              // Each document asks for different details.
              setValue("fields", {});
              clearErrors("fields");
            }}
            error={err("documentCode")}
          />
        )}
      />
      )}

      {documentCode && defs.length > 0 ? (
        <SectionHeader title={t("requests.form.detailsFor", { document: t(`documents.${documentCode}`) })} />
      ) : null}

      {defs.map((def) => (
        <Controller
          key={`${documentCode ?? ""}-${def.key}`}
          control={control}
          name={`fields.${def.key}`}
          render={({ field }) => {
            const label = t(`requests.fields.${def.key}`, { defaultValue: def.key });
            if (def.type === "select") {
              return (
                <SelectField
                  label={label}
                  placeholder={t("requests.form.choose")}
                  options={(def.options ?? []).map((o) => ({
                    value: o,
                    label: t(`requests.options.${def.key}.${o}`, { defaultValue: o }),
                  }))}
                  value={typeof field.value === "string" ? field.value : undefined}
                  onChange={field.onChange}
                  error={err(`fields.${def.key}`)}
                />
              );
            }
            return (
            <FormField
              label={label}
              optionalLabel={def.required ? undefined : t("common.optional")}
              placeholder={t(`requests.fieldPlaceholders.${def.key}`, { defaultValue: "" })}
              value={field.value === undefined ? "" : String(field.value)}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={err(`fields.${def.key}`)}
              keyboardType={def.type === "number" ? "number-pad" : "default"}
              maxLength={def.type === "number" ? 9 : (def.maxLength ?? REQUEST_RULES.textFieldMax)}
            />
            );
          }}
        />
      ))}

      <Controller
        control={control}
        name="purposeCode"
        render={({ field }) => (
          <SelectField
            label={t("requests.form.purpose")}
            placeholder={t("requests.form.purposePlaceholder")}
            options={REQUEST_PURPOSE_CODES.map((p) => ({ value: p, label: t(`requests.purposes.${p}`) }))}
            value={field.value}
            onChange={field.onChange}
            error={err("purposeCode")}
          />
        )}
      />

      {purposeCode === "other" ? (
        <Controller
          control={control}
          name="purposeOther"
          render={({ field }) => (
            <FormField
              label={t("requests.form.purposeOther")}
              placeholder={t("requests.form.purposeOtherPlaceholder")}
              value={field.value ?? ""}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={err("purposeOther")}
              maxLength={REQUEST_RULES.purposeOtherMax}
            />
          )}
        />
      ) : null}

      {maxPhotos > 0 ? (
        <PhotoPicker
          photos={photos}
          onChange={setPhotos}
          max={maxPhotos}
          disabled={saving}
          hint={t("requests.attachments.hint", { max: maxPhotos })}
        />
      ) : null}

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
          label={saving ? t("requests.form.sending") : t(existing ? "requests.resubmit.submit" : "requests.form.submit")}
          trailingIcon={saving ? undefined : <Send size={20} color="#FFFFFF" />}
          loading={saving}
          disabled={saving}
          onPress={() => void onSubmit()}
        />
        <Text style={[typography.caption, { color: colors["text-secondary"], textAlign: "center" }]}>
          {t("requests.form.noFees")}
        </Text>
      </View>
    </Screen>
  );
}
