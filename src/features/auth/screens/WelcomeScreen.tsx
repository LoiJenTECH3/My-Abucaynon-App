import { Image } from "expo-image";
import { router } from "expo-router";
import { ArrowRight } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { authImages } from "../assets";
import { AuthScreen } from "../components/AuthScreen";
import { PrimaryButton } from "../components/PrimaryButton";
import { TextLink } from "../components/TextLink";

/** welcome-family.png is 1210×1140 and runs edge to edge, like the mockup. */
const FAMILY_RATIO = 1210 / 1140;
const PAGES = 3;
const CURRENT_PAGE = 0;

export function WelcomeScreen() {
  const { t } = useTranslation();

  return (
    <AuthScreen
      footer={
        <Text className="mt-[26px] text-center font-inter-medium text-[19px] leading-[26px] text-ink">
          {t("welcome.haveAccount")}
          {"  "}
          <TextLink
            label={t("welcome.logIn")}
            className="text-[20px]"
            onPress={() => router.push("/sign-in")}
          />
        </Text>
      }
    >
      <View className="items-center">
        <Text
          accessibilityRole="header"
          className="mt-[35px] text-center font-poppins-extrabold text-[28px] leading-[34px] text-navy"
        >
          {t("welcome.titleTop")}
        </Text>
        <Text className="mt-[5px] text-center font-poppins-extrabold text-[32.3px] leading-[42px] text-navy">
          {t("common.appName")}
        </Text>
        <Text className="mt-[12px] text-center font-poppins-bold text-[19.5px] leading-[30px] text-navy-soft">
          {t("welcome.tagline")}
        </Text>
      </View>

      <Image
        source={authImages.welcomeFamily}
        // Negative margins cancel AuthScreen's 19pt gutter so the art bleeds to both edges.
        style={{ aspectRatio: FAMILY_RATIO, marginTop: -7, marginHorizontal: -19 }}
        contentFit="contain"
        accessibilityLabel={t("welcome.illustrationLabel")}
      />

      <View
        className="mt-[18px] flex-row justify-center gap-[14px]"
        accessible
        accessibilityLabel={t("welcome.page", { current: CURRENT_PAGE + 1, total: PAGES })}
      >
        {Array.from({ length: PAGES }, (_, i) => (
          <View
            key={i}
            className={
              i === CURRENT_PAGE
                ? "h-[16px] w-[16px] rounded-full bg-[#1F4FF2]"
                : "h-[16px] w-[16px] rounded-full border-[2.5px] border-dot-inactive"
            }
          />
        ))}
      </View>

      <PrimaryButton
        className="mt-[34px]"
        height={72}
        label={t("welcome.getStarted")}
        onPress={() => router.push("/sign-up")}
        trailingIcon={<ArrowRight size={31} color="#FFFFFF" strokeWidth={2.4} />}
      />
    </AuthScreen>
  );
}
