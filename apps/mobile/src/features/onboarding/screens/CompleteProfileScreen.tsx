import { useUser } from "@clerk/expo";
import { zodResolver } from "@hookform/resolvers/zod";
import { CIVIL_STATUSES, SUFFIXES, emailSchema, profileInputSchema, type ProfileData, type ProfileInput } from "@abucaynon/shared";
import { router } from "expo-router";
import { IdCard, MailCheck } from "lucide-react-native";
import { useEffect, useRef, useState, type ComponentRef } from "react";
import { Controller, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Text, TextInput, View } from "react-native";

import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { Screen } from "@/components/ui/Screen";
import { SelectField } from "@/components/ui/SelectField";
import { ErrorState, LoadingState } from "@/components/ui/StateViews";
import { BackButton } from "@/features/auth/components/BackButton";
import { usePuroks, useSaveProfile } from "@/features/me/api";
import { ApiError, errorMessageKey } from "@/lib/api";
import { colors, radii, spacing, typography } from "@/theme";

import { EmailStepError, useAccountEmail } from "../useAccountEmail";

const NO_SUFFIX = "none";

/** Splits YYYY-MM-DD into the three boxes, and joins them back. */
function joinDate(y: string, m: string, d: string) {
  if (!y && !m && !d) return "";
  return `${y.padStart(4, "0")}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
}

/** Step 6: the resident profile (SPEC §3G). Validated with the shared Zod schema. */
export function CompleteProfileScreen() {
  const { t } = useTranslation();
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
  // Name fields start blank: residents type their official name as on their ID.
  // Only the mobile number given at sign-up is prefilled (never overwriting typing).
  useEffect(() => {
    const mobile = user?.unsafeMetadata?.mobile;
    if (typeof mobile === "string" && mobile && !getValues("phone")) setValue("phone", mobile);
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

  // Email: typed by the resident (blank to start), then set as the Clerk account's
  // primary email. A new address is confirmed with a 6-digit code first.
  const accountEmail = useAccountEmail();
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState<string | null>(null);
  const [codeResent, setCodeResent] = useState(false);
  const pendingData = useRef<ProfileData | null>(null);
  const stepKey = (error: unknown) => (error instanceof EmailStepError ? error.messageKey : "authErrors.generic");

  const saveProfile = (data: ProfileData) => {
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
  };

  const onSubmit = () => {
    const parsed = emailSchema.safeParse(email);
    setEmailError(parsed.success ? null : (parsed.error.issues[0]?.message ?? "validation.email"));
    void handleSubmit(async (data) => {
      if (!parsed.success) return;
      try {
        const step = await accountEmail.submit(parsed.data);
        if (step.status === "ready") return saveProfile(data);
        pendingData.current = data;
        setCode("");
        setCodeError(null);
        setCodeResent(false);
      } catch (error) {
        setEmailError(stepKey(error));
      }
    })();
  };

  const onConfirmCode = async () => {
    if (code.trim().length !== 6) return setCodeError("authErrors.enterCode");
    setCodeError(null);
    try {
      await accountEmail.confirm(code);
      if (pendingData.current) saveProfile(pendingData.current);
    } catch (error) {
      setCodeError(stepKey(error));
    }
  };

  const onResend = async () => {
    setCodeError(null);
    try {
      await accountEmail.resend();
      setCodeResent(true);
    } catch (error) {
      setCodeError(stepKey(error));
    }
  };

  const codeStep = accountEmail.pendingEmail !== null;

  if (puroks.isPending) return <LoadingState fullScreen />;
  if (puroks.isError) {
    return <ErrorState fullScreen messageKey={errorMessageKey(puroks.error)} onRetry={() => void puroks.refetch()} />;
  }

  return (
    <Screen edges={["top", "bottom"]}>
      {/* Opened from the Dashboard's setup card (or right after Consent). */}
      <View style={{ marginTop: -spacing.md }}>
        <BackButton fallback="/home" />
      </View>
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
            placeholder={t("profileForm.firstNamePlaceholder")}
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
            placeholder={t("profileForm.middleNamePlaceholder")}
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
            placeholder={t("profileForm.lastNamePlaceholder")}
          />
        )}
      />
      <Controller
        control={control}
        name="suffix"
        render={({ field }) => (
          <SelectField
            label={`${t("profileForm.suffix")} (${t("common.optional")})`}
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
          <SelectField
            label={t("profileForm.sex")}
            placeholder={t("profileForm.sexPlaceholder")}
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
        name="civilStatus"
        render={({ field }) => (
          <SelectField
            label={t("profileForm.civilStatus")}
            placeholder={t("profileForm.civilStatusPlaceholder")}
            searchable
            options={CIVIL_STATUSES.map((c) => ({ value: c, label: t(`profileForm.civilStatuses.${c}`) }))}
            value={field.value}
            onChange={field.onChange}
            error={err("civilStatus")}
          />
        )}
      />
      <Controller
        control={control}
        name="purokId"
        render={({ field }) => (
          <SelectField
            label={t("profileForm.purok")}
            placeholder={t("reports.form.purokPlaceholder")}
            searchable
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
      {/* Every resident lives here, so these are shown for context but can't be changed. */}
      {(["barangay", "city", "province"] as const).map((key) => (
        <FormField
          key={key}
          label={t(`profileForm.${key}`)}
          value={t(`profileForm.${key}Value`)}
          hint={key === "province" ? t("profileForm.fixedHint") : undefined}
          editable={false}
          style={{ backgroundColor: colors.surface, color: colors["text-secondary"] }}
        />
      ))}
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
        placeholder={t("profileForm.emailPlaceholder")}
        value={email}
        onChangeText={(v) => {
          setEmail(v);
          if (emailError) setEmailError(null);
        }}
        error={emailError ? t(emailError) : undefined}
        editable={!codeStep && !accountEmail.busy}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        textContentType="emailAddress"
      />

      {codeStep ? (
        <View
          style={{
            gap: spacing.md,
            padding: spacing.md,
            borderRadius: radii.md,
            backgroundColor: colors["primary-surface"],
          }}
        >
          <View style={{ flexDirection: "row", gap: spacing.sm, alignItems: "flex-start" }}>
            <MailCheck size={24} color={colors.primary} />
            <Text accessibilityRole="alert" style={[typography.body, { color: colors["text-primary"], flex: 1 }]}>
              {t("profileForm.emailCodeSent", { email: accountEmail.pendingEmail })}
            </Text>
          </View>
          <FormField
            label={t("profileForm.emailCode")}
            value={code}
            onChangeText={(v) => {
              setCode(v.replace(/\D/g, ""));
              if (codeError) setCodeError(null);
            }}
            error={codeError ? t(codeError) : undefined}
            hint={codeResent ? t("verify.resent") : undefined}
            keyboardType="number-pad"
            maxLength={6}
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
            placeholder="123456"
          />
          <PrimaryButton
            label={t("profileForm.emailConfirm")}
            loading={accountEmail.busy || save.isPending}
            onPress={() => void onConfirmCode()}
          />
          <Button
            label={t("profileForm.emailResend")}
            variant="text"
            disabled={accountEmail.busy}
            onPress={() => void onResend()}
          />
          <Button
            label={t("profileForm.emailChange")}
            variant="text"
            disabled={accountEmail.busy}
            onPress={() => {
              accountEmail.cancel();
              setCode("");
              setCodeError(null);
            }}
          />
        </View>
      ) : null}

      {save.isError && !(save.error instanceof ApiError && save.error.code === "VALIDATION") ? (
        <ErrorState messageKey={errorMessageKey(save.error)} />
      ) : null}
      {formState.submitCount > 0 && Object.keys(formState.errors).length > 0 ? (
        <Text accessibilityRole="alert" style={[typography.body, { color: colors.error }]}>
          {t("profileForm.fixErrors")}
        </Text>
      ) : null}

      {codeStep ? null : (
        <PrimaryButton
          label={t("profileForm.submit")}
          loading={save.isPending || accountEmail.busy}
          onPress={onSubmit}
        />
      )}
    </Screen>
  );
}
