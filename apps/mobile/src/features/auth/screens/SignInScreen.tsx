import { useSignIn } from "@clerk/expo";
import { Image } from "expo-image";
import { router } from "expo-router";
import { Mail } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { authImages } from "../assets";
import { AuthScreen } from "../components/AuthScreen";
import { AuthTextField } from "../components/AuthTextField";
import { AppleIcon, GoogleIcon } from "../components/BrandIcons";
import { OUTLINE_BUTTON_ICON_SIZE, OutlineButton } from "../components/OutlineButton";
import { PrimaryButton } from "../components/PrimaryButton";
import { TextLink } from "../components/TextLink";
import { clerkErrorKey, EMAIL_RE, isClerkCode } from "../clerk";
import { useSocialSignIn } from "../hooks/useSocialSignIn";

/** Log In with an emailed 6-digit code (Clerk email_code). No passwords. */
export function SignInScreen() {
  const { t } = useTranslation();
  const { signInWith, pending, failed } = useSocialSignIn();
  const { signIn, fetchStatus } = useSignIn();
  const [email, setEmail] = useState("");
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [noAccount, setNoAccount] = useState(false);
  const sending = fetchStatus === "fetching";

  const sendCode = async () => {
    const emailAddress = email.trim();
    setNoAccount(false);
    if (!EMAIL_RE.test(emailAddress)) {
      setErrorKey("authErrors.invalidEmail");
      return;
    }
    setErrorKey(null);
    const { error } = await signIn.emailCode.sendCode({ emailAddress });
    if (error) {
      setNoAccount(isClerkCode(error, "form_identifier_not_found"));
      setErrorKey(clerkErrorKey(error));
      return;
    }
    router.push({ pathname: "/verify", params: { mode: "sign-in", email: emailAddress } });
  };

  return (
    <AuthScreen
      footer={
        <Text className="mt-[25px] text-center font-inter-medium text-[18.5px] leading-[26px] text-ink">
          {t("signIn.noAccount")}
          {"   "}
          <TextLink
            label={t("signIn.signUp")}
            className="text-[20px]"
            onPress={() => router.push("/sign-up")}
          />
        </Text>
      }
    >
      <View className="items-center">
        <Image
          source={authImages.logo}
          style={{ width: 128, height: 128, marginTop: 3 }}
          contentFit="contain"
          accessibilityLabel={t("splash.logoLabel")}
        />
        <Text className="mt-[4px] font-poppins-extrabold text-[26.5px] leading-[34px] text-navy">
          {t("common.appName")}
        </Text>
        <Text
          accessibilityRole="header"
          className="mt-[27px] font-poppins-extrabold text-[37px] leading-[48px] text-navy"
        >
          {t("signIn.title")}
        </Text>
      </View>

      <AuthTextField
        className="mt-[24px]"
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
      <Text className="mt-[8px] font-inter text-[16px] leading-[22px] text-navy-soft">{t("signIn.codeHint")}</Text>

      {errorKey ? (
        <Text
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          className="mt-[8px] font-inter-semibold text-[17px] leading-[24px] text-error"
        >
          {t(errorKey)}
        </Text>
      ) : null}
      {noAccount ? (
        <TextLink label={t("signIn.signUpInstead")} className="py-3 text-[18px]" onPress={() => router.push("/sign-up")} />
      ) : null}

      <PrimaryButton
        className="mt-[16px]"
        height={67}
        label={t("signIn.sendCode")}
        loading={sending}
        onPress={() => void sendCode()}
      />

      <Text className="mt-[8px] text-center font-inter-medium text-[20px] leading-[26px] text-ink">
        {t("common.or")}
      </Text>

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
          accessibilityLiveRegion="polite"
          className="mt-[10px] text-center font-inter-semibold text-[17px] leading-[24px] text-error"
        >
          {t("signIn.socialError")}
        </Text>
      ) : null}

      {/* Mount point for Clerk bot protection: new Google/Apple users are signed up from here. */}
      <View nativeID="clerk-captcha" />
    </AuthScreen>
  );
}
