import { useUser } from "@clerk/expo";
import { zodResolver } from "@hookform/resolvers/zod";
import { SUFFIXES, profileInputSchema, type ProfileData, type ProfileInput } from "@abucaynon/shared";
import { router } from "expo-router";
import { IdCard } from "lucide-react-native";
import { useEffect, useRef, useState, type ComponentRef } from "react";
import { Controller, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Text, TextInput, View } from "react-native";

import { ChoiceGroup } from "@/components/ui/ChoiceGroup";
import { FormField } from "@/components/ui/FormField";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { Screen } from "@/components/ui/Screen";
import { ErrorState, LoadingState } from "@/components/ui/StateViews";
import { useMe, usePuroks, useSaveProfile } from "@/features/me/api";
import { ApiError, errorMessageKey } from "@/lib/api";
import { colors, spacing, typography } from "@/theme";

const NO_SUFFIX = "none";

/** Splits YYYY-MM-DD into the three boxes, and joins them back. */
function joinDate(y: string, m: string, d: string) {
  if (!y && !m && !d) return "";
  return `${y.padStart(4, "0")}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
}

/** Step 6: the resident profile (SPEC §3G). Validated with the shared Zod schema. */
export function CompleteProfileScreen() {
  const { t } = useTranslation();
  const me = useMe();
  const puroks = usePuroks();
  const save = useSaveProfile();
  const [date, setDate] = useState({ y: "", m: "", d: "" });
  const lastNameRef = useRef<ComponentRef<typeof TextInput>>(null);

  const { user } = useUser();
  const { control, handleSubmit, setValue, setError, getValues, formState } = useForm<ProfileInput, unknown, ProfileData>({
    resolver: zodResolver(profileInputSchema),
    defaultValues: {
      firstName: "",
      middleName: "",
      lastName: "",
      birthdate: "",
      addressLine: "",
      phone: "",
    },
  });
  // Prefill what the resident already gave at sign-up (or Google/Apple sent),
  // without overwriting anything they have typed.
  useEffect(() => {
    if (!user) return;
    const mobile = user.unsafeMetadata?.mobile;
    const prefill: Partial<Record<"firstName" | "lastName" | "phone", string>> = {
      firstName: user.firstName ?? "",
      lastName: user.lastName ?? "",
      phone: typeof mobile === "string" ? mobile : "",
    };
    for (const [key, value] of Object.entries(prefill) as ["firstName" | "lastName" | "phone", string][]) {
      if (value && !getValues(key)) setValue(key, value);
    }
  }, [user, getValues, setValue]);

  const err = (name: keyof ProfileInput) => {
    const message = formState.errors[name]?.message;
    return message ? t(message, { defaultValue: t("validation.invalid") }) : undefined;
  };

  const onDate = (part: "y" | "m" | "d", value: string) => {
    const next = { ...date, [part]: value.replace(/\D/g, "") };
    setDate(next);
    setValue("birthdate", joinDate(next.y, next.m, next.d), { shouldValidate: formState.isSubmitted });
  };

  const onSubmit = handleSubmit((data) => {
    save.mutate(data, {
      onSuccess: (updated) => router.replace(updated.verified ? "/home" : "/verify-at-hall?from=onboarding"),
      onError: (error) => {
        // Server-side field errors (same i18n keys as the client schema).
        if (error instanceof ApiError && error.code === "VALIDATION") {
          const fields = (error.details as { fields?: Record<string, string> } | undefined)?.fields ?? {};
          for (const [name, key] of Object.entries(fields)) setError(name as keyof ProfileInput, { message: key });
        }
      },
    });
  });

  if (puroks.isPending) return <LoadingState fullScreen />;
  if (puroks.isError) {
    return <ErrorState fullScreen messageKey={errorMessageKey(puroks.error)} onRetry={() => void puroks.refetch()} />;
  }

  return (
    <Screen edges={["top", "bottom"]}>
      <View style={{ alignItems: "center", gap: spacing.sm }}>
        <IdCard size={44} color={colors.primary} strokeWidth={2} />
        <Text accessibilityRole="header" style={[typography.title, { color: colors.navy, textAlign: "center" }]}>
          {t("profileForm.title")}
        </Text>
        <Text style={[typography.body, { color: colors["text-secondary"], textAlign: "center" }]}>
          {t("profileForm.intro")}
        </Text>
      </View>

      <Controller
        control={control}
        name="firstName"
        render={({ field }) => (
          <FormField
            label={t("profileForm.firstName")}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={err("firstName")}
            autoCapitalize="words"
            autoComplete="name-given"
            textContentType="givenName"
          />
        )}
      />
      <Controller
        control={control}
        name="middleName"
        render={({ field }) => (
          <FormField
            label={t("profileForm.middleName")}
            optionalLabel={t("common.optional")}
            value={field.value ?? ""}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={err("middleName")}
            autoCapitalize="words"
            autoComplete="name-middle"
            returnKeyType="next"
            onSubmitEditing={() => lastNameRef.current?.focus()}
          />
        )}
      />
      <Controller
        control={control}
        name="lastName"
        render={({ field }) => (
          <FormField
            ref={lastNameRef}
            label={t("profileForm.lastName")}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={err("lastName")}
            autoCapitalize="words"
            autoComplete="name-family"
            textContentType="familyName"
          />
        )}
      />
      <Controller
        control={control}
        name="suffix"
        render={({ field }) => (
          <ChoiceGroup
            label={`${t("profileForm.suffix")} (${t("common.optional")})`}
            columns={4}
            options={[
              { value: NO_SUFFIX, label: t("profileForm.noSuffix") },
              ...SUFFIXES.map((s) => ({ value: s as string, label: s })),
            ]}
            value={field.value ?? NO_SUFFIX}
            onChange={(v) => field.onChange(v === NO_SUFFIX ? undefined : v)}
          />
        )}
      />

      <View accessibilityLabel={t("profileForm.birthdate")} style={{ gap: spacing.xs }}>
        <Text style={[typography.label, { color: colors.ink }]}>{t("profileForm.birthdate")}</Text>
        <View style={{ flexDirection: "row", gap: spacing.sm }}>
          <View style={{ flex: 1 }}>
            <FormField
              label={t("profileForm.month")}
              value={date.m}
              onChangeText={(v) => onDate("m", v)}
              keyboardType="number-pad"
              maxLength={2}
              placeholder="MM"
            />
          </View>
          <View style={{ flex: 1 }}>
            <FormField
              label={t("profileForm.day")}
              value={date.d}
              onChangeText={(v) => onDate("d", v)}
              keyboardType="number-pad"
              maxLength={2}
              placeholder="DD"
            />
          </View>
          <View style={{ flex: 1.4 }}>
            <FormField
              label={t("profileForm.year")}
              value={date.y}
              onChangeText={(v) => onDate("y", v)}
              keyboardType="number-pad"
              maxLength={4}
              placeholder="YYYY"
            />
          </View>
        </View>
        {err("birthdate") ? (
          <Text accessibilityRole="alert" style={[typography.caption, { color: colors.error }]}>
            {err("birthdate")}
          </Text>
        ) : null}
      </View>

      <Controller
        control={control}
        name="sex"
        render={({ field }) => (
          <ChoiceGroup
            label={t("profileForm.sex")}
            options={[
              { value: "male", label: t("profileForm.male") },
              { value: "female", label: t("profileForm.female") },
            ]}
            value={field.value}
            onChange={field.onChange}
            error={err("sex")}
          />
        )}
      />
      <Controller
        control={control}
        name="purokId"
        render={({ field }) => (
          <ChoiceGroup
            label={t("profileForm.purok")}
            columns={3}
            options={puroks.data.items.map((p) => ({ value: p.id, label: p.name }))}
            value={field.value}
            onChange={field.onChange}
            error={err("purokId")}
          />
        )}
      />
      <Controller
        control={control}
        name="addressLine"
        render={({ field }) => (
          <FormField
            label={t("profileForm.address")}
            hint={t("profileForm.addressHint")}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={err("addressLine")}
            autoComplete="street-address"
          />
        )}
      />
      <Controller
        control={control}
        name="phone"
        render={({ field }) => (
          <FormField
            label={t("profileForm.phone")}
            hint={t("profileForm.phoneHint")}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={err("phone")}
            keyboardType="phone-pad"
            autoComplete="tel"
            placeholder="09XX XXX XXXX"
          />
        )}
      />
      <FormField
        label={t("profileForm.email")}
        hint={t("profileForm.emailHint")}
        value={me.data?.email ?? ""}
        editable={false}
        style={{ backgroundColor: colors.surface, color: colors["text-secondary"] }}
      />

      {save.isError && !(save.error instanceof ApiError && save.error.code === "VALIDATION") ? (
        <ErrorState messageKey={errorMessageKey(save.error)} />
      ) : null}
      {formState.submitCount > 0 && Object.keys(formState.errors).length > 0 ? (
        <Text accessibilityRole="alert" style={[typography.body, { color: colors.error }]}>
          {t("profileForm.fixErrors")}
        </Text>
      ) : null}

      <PrimaryButton label={t("profileForm.submit")} loading={save.isPending} onPress={() => void onSubmit()} />
    </Screen>
  );
}
