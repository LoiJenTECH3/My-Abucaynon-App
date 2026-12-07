import { Image } from "expo-image";
import { router } from "expo-router";
import { Mail } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { useResponsive } from "@/lib/responsive";

import { authImages } from "../assets";
import { AuthScreen } from "../components/AuthScreen";
import { AuthTextField } from "../components/AuthTextField";
import { PrimaryButton } from "../components/PrimaryButton";
import { TextLink } from "../components/TextLink";

export function ForgotPasswordScreen() {
  const { t } = useTranslation();
  const { ms } = useResponsive();
  const illustrationSize = ms(206);

  return (
    <AuthScreen showBack>
      <View className="items-center">
        <Image
          source={authImages.forgot}
          style={{ width: illustrationSize, height: illustrationSize, marginTop: -10 }}
          contentFit="contain"
          accessibilityLabel={t("forgot.illustrationLabel")}
        />
        <Text
          accessibilityRole="header"
          className="mt-[18px] text-center font-poppins-extrabold text-[30px] leading-[40px] text-navy"
        >
          {t("forgot.title")}
        </Text>
        <Text className="mt-[22px] text-center font-inter-medium text-[19px] leading-[30px] text-ink">
          {t("forgot.body")}
        </Text>
      </View>

      <AuthTextField
        className="mt-[43px]"
        height={57}
        icon={Mail}
        label={t("common.emailAddress")}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
      />

      <PrimaryButton className="mt-[41px]" height={70} label={t("forgot.submit")} />

      <View className="mt-[21px] items-center">
        <TextLink
          label={t("forgot.backToLogin")}
          className="py-2 font-poppins-semibold text-[21.5px]"
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/sign-in"))}
        />
      </View>
    </AuthScreen>
  );
}
