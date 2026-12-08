import { newPasswordFormSchema, type NewPasswordFormInput } from "@abucaynon/shared";
import { useSignIn } from "@clerk/expo";
import { zodResolver } from "@hookform/resolvers/zod";
import { router } from "expo-router";
import { Lock } from "lucide-react-native";
import { useRef, useState, type ComponentRef } from "react";
import { Controller, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Text, TextInput, View } from "react-native";

import { useSessionPrefs } from "@/stores/session";

import { clerkErrorKey, clerkErrorParams, navigateAfterAuth } from "../clerk";
import { AuthScreen } from "../components/AuthScreen";
import { AuthTextField } from "../components/AuthTextField";
import { PrimaryButton } from "../components/PrimaryButton";
import { TextLink } from "../components/TextLink";

/**
 * Forgot Password, last step: the code was accepted (`needs_new_password`), so
 * set a new password. Other devices are signed out, then the resident goes Home.
 */
export function ResetPasswordScreen() {
  const { t } = useTranslation();
  const { signIn, fetchStatus } = useSignIn();
  const setRememberMe = useSessionPrefs((s) => s.setRememberMe);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [errorParams, setErrorParams] = useState<Record<string, number>>({});
  const confirmRef = useRef<ComponentRef<typeof TextInput>>(null);
  const busy = fetchStatus === "fetching";
  // Reached without a verified reset code (e.g. reopened from history): start over.
  const expired = signIn.status !== "needs_new_password";

  const { control, handleSubmit, formState } = useForm<NewPasswordFormInput>({
    resolver: zodResolver(newPasswordFormSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });
  const fieldError = (name: keyof NewPasswordFormInput) => {
    const message = formState.errors[name]?.message;
    return message ? t(message, { defaultValue: t("validation.invalid") }) : undefined;
  };

  const onSubmit = handleSubmit(async ({ password }) => {
    setErrorKey(null);
    const { error } = await signIn.resetPasswordEmailCode.submitPassword({ password, signOutOfOtherSessions: true });
    if (error) {
      setErrorKey(clerkErrorKey(error));
      setErrorParams(clerkErrorParams(error));
      return;
    }
    if (signIn.status === "complete") {
      setRememberMe(true);
      await signIn.finalize({ navigate: navigateAfterAuth });
    } else {
      // e.g. 2FA on the account: log in again with the new password.
      router.replace("/sign-in");
    }
  });

  return (
    <AuthScreen showBack>
      <Text
        accessibilityRole="header"
        className="mt-[22px] text-center font-poppins-extrabold text-[30px] leading-[40px] text-navy"
      >
        {t("resetPassword.title")}
      </Text>
      <Text className="mt-[14px] text-center font-inter-medium text-[19px] leading-[29px] text-ink">
        {t("resetPassword.body")}
      </Text>

      {expired ? (
        <View className="mt-[26px]">
          <Text accessibilityRole="alert" className="font-inter-semibold text-[17px] leading-[24px] text-error">
            {t("resetPassword.expired")}
          </Text>
          <TextLink
            label={t("resetPassword.startOver")}
            className="mt-[8px] py-3 text-[18px]"
            onPress={() => router.replace("/forgot-password")}
          />
        </View>
      ) : (
        <>
          <Controller
            control={control}
            name="password"
            render={({ field }) => (
              <AuthTextField
                className="mt-[26px]"
                icon={Lock}
                iconSize={30}
                secure
                label={t("resetPassword.newPassword")}
                autoCapitalize="none"
                autoComplete="new-password"
                textContentType="newPassword"
                value={field.value}
                onChangeText={(v) => {
                  field.onChange(v);
                  setErrorKey(null);
                }}
                onBlur={field.onBlur}
                error={fieldError("password")}
                returnKeyType="next"
                submitBehavior="submit"
                onSubmitEditing={() => confirmRef.current?.focus()}
              />
            )}
          />
          <Controller
            control={control}
            name="confirmPassword"
            render={({ field }) => (
              <AuthTextField
                ref={confirmRef}
                className="mt-[12px]"
                icon={Lock}
                iconSize={30}
                secure
                label={t("signUp.confirmPassword")}
                autoCapitalize="none"
                autoComplete="new-password"
                textContentType="newPassword"
                value={field.value}
                onChangeText={(v) => {
                  field.onChange(v);
                  setErrorKey(null);
                }}
                onBlur={field.onBlur}
                error={fieldError("confirmPassword")}
                returnKeyType="go"
                onSubmitEditing={() => void onSubmit()}
              />
            )}
          />
          <Text className="ml-[6px] mt-[6px] font-inter text-[16px] leading-[22px] text-navy-soft">
            {t("signUp.passwordHint")}
          </Text>

          {errorKey ? (
            <Text
              accessibilityRole="alert"
              accessibilityLiveRegion="polite"
              className="mt-[10px] font-inter-semibold text-[17px] leading-[24px] text-error"
            >
              {t(errorKey, errorParams)}
            </Text>
          ) : null}

          <PrimaryButton
            className="mb-6 mt-[24px]"
            height={64}
            label={t("resetPassword.submit")}
            loading={busy}
            onPress={() => void onSubmit()}
          />
        </>
      )}
    </AuthScreen>
  );
}
