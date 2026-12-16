import { forgotPasswordFormSchema, type ForgotPasswordFormInput } from "@abucaynon/shared";
import { useSignIn } from "@clerk/expo";
import { zodResolver } from "@hookform/resolvers/zod";
import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { Mail } from "lucide-react-native";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { authImages } from "../assets";
import { clerkErrorKey } from "../clerk";
import { AuthScreen } from "../components/AuthScreen";
import { AuthTextField } from "../components/AuthTextField";
import { PrimaryButton } from "../components/PrimaryButton";
import { TextLink } from "../components/TextLink";

/**
 * Forgot Password, step 1: email a 6-digit reset code. Clerk's native custom flow
 * uses a code (not a link), so the next screen is the code entry, then a new password.
 */
export function ForgotPasswordScreen() {
  const { t } = useTranslation();
  const { email: initialEmail = "" } = useLocalSearchParams<{ email?: string }>();
  const { signIn, fetchStatus } = useSignIn();
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const busy = fetchStatus === "fetching";

  const { control, handleSubmit, formState } = useForm<ForgotPasswordFormInput>({
    resolver: zodResolver(forgotPasswordFormSchema),
    defaultValues: { email: initialEmail },
  });
  const emailError = formState.errors.email?.message;

  const onSubmit = handleSubmit(async ({ email }) => {
    setErrorKey(null);
    const created = await signIn.create({ identifier: email });
    if (created.error) {
      setErrorKey(clerkErrorKey(created.error));
      return;
    }
    const sent = await signIn.resetPasswordEmailCode.sendCode();
    if (sent.error) {
      setErrorKey(clerkErrorKey(sent.error));
      return;
    }
    router.push({ pathname: "/verify", params: { mode: "reset", email } });
  });

  return (
    <AuthScreen showBack>
      <View className="items-center">
        <Image
          source={authImages.forgot}
          style={{ width: 180, height: 180, marginTop: -5 }}
          contentFit="contain"
          accessibilityLabel={t("forgot.illustrationLabel")}
        />
        <Text
          accessibilityRole="header"
          className="mt-[10px] text-center font-poppins-extrabold text-[30px] leading-[40px] text-navy"
        >
          {t("forgot.title")}
        </Text>
        <Text className="mt-[14px] text-center font-inter-medium text-[19px] leading-[29px] text-ink">
          {t("forgot.body")}
        </Text>
      </View>

      <Controller
        control={control}
        name="email"
        render={({ field }) => (
          <AuthTextField
            className="mt-[26px]"
            icon={Mail}
            label={t("common.emailAddress")}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            textContentType="emailAddress"
            value={field.value}
            onChangeText={(v) => {
              field.onChange(v);
              setErrorKey(null);
            }}
            onBlur={field.onBlur}
            error={emailError ? t(emailError, { defaultValue: t("validation.invalid") }) : undefined}
            returnKeyType="send"
            onSubmitEditing={() => void onSubmit()}
          />
        )}
      />

      {errorKey ? (
        <Text
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          className="mt-[10px] font-inter-semibold text-[17px] leading-[24px] text-error"
        >
          {t(errorKey)}
        </Text>
      ) : null}

      <PrimaryButton className="mt-[24px]" height={64} label={t("forgot.submit")} loading={busy} onPress={() => void onSubmit()} />

      <TextLink
        label={t("forgot.backToLogIn")}
        className="mb-6 mt-[22px] self-center py-3 text-[19px]"
        onPress={() => (router.canGoBack() ? router.back() : router.replace("/sign-in"))}
      />
    </AuthScreen>
  );
}
