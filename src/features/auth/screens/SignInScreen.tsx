import { Image } from "expo-image";
import { router } from "expo-router";
import { Check, LockKeyhole, Mail } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View } from "react-native";

import { useResponsive } from "@/lib/responsive";

import { authImages } from "../assets";
import { AuthScreen } from "../components/AuthScreen";
import { AuthTextField } from "../components/AuthTextField";
import { AppleIcon, GoogleIcon } from "../components/BrandIcons";
import { OUTLINE_BUTTON_ICON_SIZE, OutlineButton } from "../components/OutlineButton";
import { PrimaryButton } from "../components/PrimaryButton";
import { TextLink } from "../components/TextLink";
import { useSocialSignIn } from "../hooks/useSocialSignIn";

export function SignInScreen() {
  const { t } = useTranslation();
  const [remember, setRemember] = useState(true);
  const { signInWith, pending, failed } = useSocialSignIn();
  const { ms } = useResponsive();
  const logoSize = ms(128);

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
          style={{ width: logoSize, height: logoSize, marginTop: 3 }}
          contentFit="contain"
          accessibilityLabel={t("splash.logoLabel")}
        />
        <Text className="mt-[4px] font-poppins-extrabold text-[26.5px] leading-[34px] text-navy">
          {t("common.appName")}
        </Text>
        <Text
          accessibilityRole="header"
          style={{ marginTop: ms(27) }}
          className="font-poppins-extrabold text-[37px] leading-[48px] text-navy"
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
      />
      <AuthTextField
        className="mt-[12px]"
        icon={LockKeyhole}
        iconSize={32}
        label={t("common.password")}
        secure
        autoComplete="password"
      />

      <View className="mt-[6px] flex-row items-center justify-between">
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: remember }}
          onPress={() => setRemember((r) => !r)}
          className="min-h-12 flex-row items-center gap-[10px] pl-[3px]"
        >
          <View
            className={`h-[25px] w-[25px] items-center justify-center rounded-[6px] ${
              remember ? "bg-[#2F7BF9]" : "border-2 border-field-border bg-white"
            }`}
          >
            {remember ? <Check size={18} color="#FFFFFF" strokeWidth={3} /> : null}
          </View>
          <Text className="font-inter-medium text-[18px] text-ink">{t("signIn.rememberMe")}</Text>
        </Pressable>
        <TextLink
          label={t("signIn.forgotPassword")}
          className="py-3 text-[17px]"
          onPress={() => router.push("/forgot-password")}
        />
      </View>

      <PrimaryButton
        className="mt-[13px]"
        height={67}
        label={t("signIn.submit")}
        onPress={() => router.push("/verify")}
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
