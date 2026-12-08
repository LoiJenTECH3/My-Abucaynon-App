import { useSignUp } from "@clerk/expo";
import { router } from "expo-router";
import { Mail } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { AuthScreen } from "../components/AuthScreen";
import { AuthTextField } from "../components/AuthTextField";
import { AppleIcon, GoogleIcon } from "../components/BrandIcons";
import { OUTLINE_BUTTON_ICON_SIZE, OutlineButton } from "../components/OutlineButton";
import { PrimaryButton } from "../components/PrimaryButton";
import { TextLink } from "../components/TextLink";
import { clerkErrorKey, EMAIL_RE, isClerkCode } from "../clerk";
import { useSocialSignIn } from "../hooks/useSocialSignIn";

/**
 * Create an account with just an email address and a 6-digit code. Names,
 * purok and contact details are collected after the privacy consent step.
 */
export function SignUpScreen() {
  const { t } = useTranslation();
  const { signUp, fetchStatus } = useSignUp();
  const { signInWith, pending, failed } = useSocialSignIn();
  const [email, setEmail] = useState("");
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [exists, setExists] = useState(false);
  const sending = fetchStatus === "fetching";

  const sendCode = async () => {
    const emailAddress = email.trim();
    setExists(false);
    if (!EMAIL_RE.test(emailAddress)) {
      setErrorKey("authErrors.invalidEmail");
      return;
    }
    setErrorKey(null);
    const created = await signUp.create({ emailAddress });
    if (created.error) {
      setExists(isClerkCode(created.error, "form_identifier_exists"));
      setErrorKey(clerkErrorKey(created.error));
      return;
    }
    const sent = await signUp.verifications.sendEmailCode();
    if (sent.error) {
      setErrorKey(clerkErrorKey(sent.error));
      return;
    }
    router.push({ pathname: "/verify", params: { mode: "sign-up", email: emailAddress } });
  };

  return (
    <AuthScreen showBack>
      <View className="items-center">
        <Text
          accessibilityRole="header"
          className="mt-[22px] text-center font-poppins-extrabold text-[30px] leading-[40px] text-navy"
        >
          {t("signUp.title")}
        </Text>
        <Text className="mt-[15px] text-center font-inter-semibold text-[19px] leading-[29px] text-navy-soft">
          {t("signUp.subtitle")}
        </Text>
      </View>

      <AuthTextField
        className="mt-[28px]"
        icon={Mail}
        label={t("common.emailAddress")}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        textContentType="emailAddress"
        value={email}
        onChangeText={(v) => {
          setEmail(v);
          setErrorKey(null);
        }}
        returnKeyType="send"
        onSubmitEditing={() => void sendCode()}
      />
      <Text className="mt-[8px] font-inter text-[16px] leading-[22px] text-navy-soft">{t("signUp.codeHint")}</Text>

      {errorKey ? (
        <Text
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          className="mt-[8px] font-inter-semibold text-[17px] leading-[24px] text-error"
        >
          {t(errorKey)}
        </Text>
      ) : null}
      {exists ? (
        <TextLink label={t("signUp.logInInstead")} className="py-3 text-[18px]" onPress={() => router.replace("/sign-in")} />
      ) : null}

      <PrimaryButton
        className="mt-[20px]"
        height={67}
        label={t("signUp.submit")}
        loading={sending}
        onPress={() => void sendCode()}
      />

      <Text className="mt-[10px] text-center font-inter-medium text-[20px] leading-[26px] text-ink">{t("common.or")}</Text>
      <View className="mt-[8px] gap-[11px]">
        <OutlineButton
          label={t("signIn.google")}
          icon={<GoogleIcon size={OUTLINE_BUTTON_ICON_SIZE} />}
          loading={pending === "google"}
          disabled={pending !== null}
          onPress={() => void signInWith("google")}
        />
        <OutlineButton
          label={t("signIn.apple")}
          icon={<AppleIcon size={OUTLINE_BUTTON_ICON_SIZE} />}
          loading={pending === "apple"}
          disabled={pending !== null}
          onPress={() => void signInWith("apple")}
        />
      </View>
      {failed ? (
        <Text
          accessibilityRole="alert"
          className="mt-[10px] text-center font-inter-semibold text-[17px] leading-[24px] text-error"
        >
          {t("signIn.socialError")}
        </Text>
      ) : null}

      <Text className="mb-4 mt-[20px] text-center font-inter-medium text-[17px] leading-[26px] text-ink">
        {t("signUp.consentNote")}
      </Text>

      {/* Mount point for Clerk bot protection on sign-up. */}
      <View nativeID="clerk-captcha" />
    </AuthScreen>
  );
}
