import { signInFormSchema, type SignInFormData, type SignInFormInput } from "@abucaynon/shared";
import { useSignIn } from "@clerk/expo";
import { zodResolver } from "@hookform/resolvers/zod";
import { Image } from "expo-image";
import { router } from "expo-router";
import { Lock, Mail } from "lucide-react-native";
import { useRef, useState, type ComponentRef } from "react";
import { Controller, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Text, TextInput, View } from "react-native";

import { useSessionPrefs, type SocialProvider } from "@/stores/session";

import { authImages } from "../assets";
import { clerkErrorKey, navigateAfterAuth } from "../clerk";
import { AuthCheckbox } from "../components/AuthCheckbox";
import { AuthScreen } from "../components/AuthScreen";
import { AuthTextField } from "../components/AuthTextField";
import { AppleIcon, FacebookIcon, GoogleIcon } from "../components/BrandIcons";
import { OUTLINE_BUTTON_ICON_SIZE, OutlineButton } from "../components/OutlineButton";
import { PrimaryButton } from "../components/PrimaryButton";
import { TextLink } from "../components/TextLink";
import { useSocialSignIn } from "../hooks/useSocialSignIn";

/** Default order of the social buttons. */
const SOCIAL_PROVIDERS: readonly SocialProvider[] = ["apple", "google", "facebook"];

const SOCIAL_ICONS: Record<SocialProvider, (props: { size?: number }) => React.JSX.Element> = {
  apple: AppleIcon,
  google: GoogleIcon,
  facebook: FacebookIcon,
};

/** The "Recent" button moves to the top; the others keep the default order. */
function socialOrder(recent: SocialProvider | null): SocialProvider[] {
  if (!recent) return [...SOCIAL_PROVIDERS];
  return [recent, ...SOCIAL_PROVIDERS.filter((p) => p !== recent)];
}

/** Log In with email + password (Clerk `signIn.password`), or Google / Apple / Facebook. */
export function SignInScreen() {
  const { t } = useTranslation();
  const { signInWith, pending, failed } = useSocialSignIn();
  const lastSocialProvider = useSessionPrefs((st) => st.lastSocialProvider);
  const { signIn, fetchStatus } = useSignIn();
  const setRememberMe = useSessionPrefs((s) => s.setRememberMe);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);
  const busy = fetchStatus === "fetching";

  const { control, handleSubmit, formState, getValues } = useForm<SignInFormInput, unknown, SignInFormData>({
    resolver: zodResolver(signInFormSchema),
    defaultValues: { email: "", password: "", rememberMe: true },
  });
  const fieldError = (name: "email" | "password") => {
    const message = formState.errors[name]?.message;
    return message ? t(message, { defaultValue: t("validation.invalid") }) : undefined;
  };

  const onSubmit = handleSubmit(async ({ email, password, rememberMe }) => {
    setErrorKey(null);
    setRememberMe(rememberMe);
    const { error } = await signIn.password({ emailAddress: email, password });
    if (error) {
      setErrorKey(clerkErrorKey(error));
      return;
    }
    // Email + password worked, so no social button is the "Recent" one any more.
    useSessionPrefs.getState().setLastSocialProvider(null);

    if (signIn.status === "complete") {
      await signIn.finalize({ navigate: navigateAfterAuth });
      return;
    }

    // New device (client trust) or email 2FA: Clerk wants a code sent to the inbox.
    if (signIn.status === "needs_client_trust" || signIn.status === "needs_second_factor") {
      const hasEmailCode = signIn.supportedSecondFactors?.some((f) => f.strategy === "email_code");
      if (hasEmailCode) {
        const sent = await signIn.mfa.sendEmailCode();
        if (sent.error) {
          setErrorKey(clerkErrorKey(sent.error));
          return;
        }
        router.push({ pathname: "/verify", params: { mode: "mfa", email } });
        return;
      }
    }

    if (__DEV__) console.warn("Sign-in not complete:", signIn.status);
    setErrorKey("authErrors.generic");
  });

  const noAccount = errorKey === "authErrors.noAccount";
  const mustReset = errorKey === "authErrors.passwordPwned";

  return (
    <AuthScreen
      footer={
        <Text className="mt-[22px] text-center font-inter-medium text-[18.5px] leading-[26px] text-ink">
          {t("signIn.noAccount")}
          {"   "}
          <TextLink label={t("signIn.signUp")} className="text-[20px]" onPress={() => router.push("/sign-up")} />
        </Text>
      }
    >
      <View className="items-center">
        <Image
          source={authImages.logoSmall}
          style={{ width: 116, height: 116, marginTop: 3 }}
          contentFit="contain"
          accessibilityLabel={t("splash.logoLabel")}
        />
        <Text className="mt-[4px] font-poppins-extrabold text-[25px] leading-[33px] text-navy">
          {t("common.appName")}
        </Text>
        <Text
          accessibilityRole="header"
          className="mt-[14px] font-poppins-extrabold text-[34px] leading-[44px] text-navy"
        >
          {t("signIn.title")}
        </Text>
      </View>

      <Controller
        control={control}
        name="email"
        render={({ field }) => (
          <AuthTextField
            testID="sign-in-email"
            className="mt-[20px]"
            icon={Mail}
            label={t("common.emailAddress")}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            textContentType="username"
            value={field.value}
            onChangeText={(v) => {
              field.onChange(v);
              setErrorKey(null);
            }}
            onBlur={field.onBlur}
            error={fieldError("email")}
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => passwordRef.current?.focus()}
          />
        )}
      />

      <Controller
        control={control}
        name="password"
        render={({ field }) => (
          <AuthTextField
            ref={passwordRef}
            testID="sign-in-password"
            className="mt-[14px]"
            icon={Lock}
            iconSize={30}
            secure
            label={t("common.password")}
            autoCapitalize="none"
            autoComplete="current-password"
            textContentType="password"
            value={field.value}
            onChangeText={(v) => {
              field.onChange(v);
              setErrorKey(null);
            }}
            onBlur={field.onBlur}
            error={fieldError("password")}
            returnKeyType="go"
            onSubmitEditing={() => void onSubmit()}
          />
        )}
      />

      <View className="mt-[6px] flex-row items-center justify-between">
        <Controller
          control={control}
          name="rememberMe"
          render={({ field }) => (
            <AuthCheckbox label={t("signIn.rememberMe")} checked={field.value} onChange={field.onChange} />
          )}
        />
        <TextLink
          label={t("signIn.forgotPassword")}
          className="py-3 text-[17px]"
          onPress={() =>
            router.push({ pathname: "/forgot-password", params: { email: getValues("email").trim() } })
          }
        />
      </View>

      {errorKey ? (
        <Text
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          className="mt-[4px] font-inter-semibold text-[17px] leading-[24px] text-error"
        >
          {t(errorKey)}
        </Text>
      ) : null}
      {noAccount ? (
        <TextLink label={t("signIn.signUpInstead")} className="py-3 text-[18px]" onPress={() => router.push("/sign-up")} />
      ) : null}
      {mustReset ? (
        <TextLink
          label={t("signIn.resetNow")}
          className="py-3 text-[18px]"
          onPress={() =>
            router.push({ pathname: "/forgot-password", params: { email: getValues("email").trim() } })
          }
        />
      ) : null}

      <PrimaryButton testID="sign-in-submit" className="mt-[12px]" height={64} label={t("signIn.submit")} loading={busy} onPress={() => void onSubmit()} />

      <Text className="mt-[8px] text-center font-inter-medium text-[20px] leading-[26px] text-ink">{t("common.or")}</Text>

      <View className="mt-[14px] gap-[18px]">
        {socialOrder(lastSocialProvider).map((provider) => {
          const Icon = SOCIAL_ICONS[provider];
          return (
            <OutlineButton
              key={provider}
              label={t(`signIn.${provider}`)}
              icon={<Icon size={OUTLINE_BUTTON_ICON_SIZE} />}
              loading={pending === provider}
              recent={lastSocialProvider === provider}
              disabled={pending !== null || busy}
              onPress={() => void signInWith(provider)}
            />
          );
        })}
      </View>

      {failed ? (
        <Text
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          className="mt-[10px] text-center font-inter-semibold text-[17px] leading-[24px] text-error"
        >
          {t("signIn.socialError")}
        </Text>
      ) : null}

      {/* Mount point for Clerk bot protection: new Google/Apple/Facebook users are signed up from here. */}
      <View nativeID="clerk-captcha" />
    </AuthScreen>
  );
}
