import {
  DOCUMENT_TYPE_CODES,
  REQUEST_PURPOSE_CODES,
  REQUEST_RULES,
  requestCreateSchema,
  validateDocumentFields,
  type DocumentField,
  type RequestCreateData,
  type RequestCreateInput,
} from "@abucaynon/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import * as Crypto from "expo-crypto";
import { router, useLocalSearchParams } from "expo-router";
import { CircleAlert, Send } from "lucide-react-native";
import { useState } from "react";
import { Controller, useForm, useWatch, type FieldPath } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { ChoiceGroup } from "@/components/ui/ChoiceGroup";
import { FormField } from "@/components/ui/FormField";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { Screen } from "@/components/ui/Screen";
import { ErrorState, LoadingState } from "@/components/ui/StateViews";
import { OpenAllDayNote } from "@/features/services/components/OpenAllDayNote";
import { ApiError, errorMessageKey } from "@/lib/api";
import { colors, radii, spacing, typography } from "@/theme";

import { useCreateRequest, useDocumentTypes } from "../api";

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

/**
 * New document request: which document, the purpose, and the few extra details
 * that document needs (from the catalog). Can be sent 24/7; the reference
 * number comes back right away.
 */
export function NewRequestScreen() {
  const { t } = useTranslation();
  const { code } = useLocalSearchParams<{ code?: string }>();
  const types = useDocumentTypes();
  const create = useCreateRequest();
  const [idempotencyKey] = useState(() => Crypto.randomUUID());
  const [submitError, setSubmitError] = useState<string | null>(null);

  const { control, handleSubmit, setError, clearErrors, setValue, formState } = useForm<
    RequestCreateInput,
    unknown,
    RequestCreateData
  >({
    resolver: zodResolver(requestCreateSchema),
    defaultValues: { documentCode: isDocumentCode(code) ? code : undefined, purposeOther: "", fields: {} },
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
    const fields = cleanFields(defs, data.fields);
    const problems = validateDocumentFields(defs, fields);
    if (Object.keys(problems).length > 0) {
      for (const [key, message] of Object.entries(problems)) setError(`fields.${key}`, { message });
      return;
    }
    try {
      const request = await create.mutateAsync({ input: { ...data, fields }, idempotencyKey });
      router.replace({ pathname: "/services/requests/[id]", params: { id: request.id, sent: "1" } });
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

      <Controller
        control={control}
        name="documentCode"
        render={({ field }) => (
          <ChoiceGroup
            label={t("requests.form.document")}
            options={types.data.items.map((item) => ({ value: item.code, label: t(`documents.${item.code}`) }))}
            value={field.value}
            onChange={(next) => {
              field.onChange(next);
              // Each document asks for different details.
              setValue("fields", {});
              clearErrors("fields");
            }}
            error={err("documentCode")}
            columns={1}
          />
        )}
      />

      <Controller
        control={control}
        name="purposeCode"
        render={({ field }) => (
          <ChoiceGroup
            label={t("requests.form.purpose")}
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

      {defs.map((def) => (
        <Controller
          key={`${documentCode ?? ""}-${def.key}`}
          control={control}
          name={`fields.${def.key}`}
          render={({ field }) => (
            <FormField
              label={t(`requests.fields.${def.key}`, { defaultValue: def.key })}
              optionalLabel={def.required ? undefined : t("common.optional")}
              placeholder={t(`requests.fieldPlaceholders.${def.key}`, { defaultValue: "" })}
              value={field.value === undefined ? "" : String(field.value)}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={err(`fields.${def.key}`)}
              keyboardType={def.type === "number" ? "number-pad" : "default"}
              maxLength={def.type === "number" ? 9 : (def.maxLength ?? REQUEST_RULES.textFieldMax)}
            />
          )}
        />
      ))}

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
          label={create.isPending ? t("requests.form.sending") : t("requests.form.submit")}
          trailingIcon={create.isPending ? undefined : <Send size={20} color="#FFFFFF" />}
          loading={create.isPending}
          disabled={create.isPending}
          onPress={() => void onSubmit()}
        />
        <Text style={[typography.caption, { color: colors["text-secondary"], textAlign: "center" }]}>
          {t("requests.form.noFees")}
        </Text>
      </View>
    </Screen>
  );
}
