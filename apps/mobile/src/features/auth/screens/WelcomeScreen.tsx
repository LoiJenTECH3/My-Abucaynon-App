import { Image } from "expo-image";
import { router } from "expo-router";
import { ArrowRight } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Text, useWindowDimensions, View } from "react-native";

import { authImages } from "../assets";
import { AuthScreen } from "../components/AuthScreen";
import {
  DocumentsIllustration,
  ILLUSTRATION_RATIO,
  ServicesIllustration,
} from "../components/FeatureIllustrations";
import { PrimaryButton } from "../components/PrimaryButton";
import { TextLink } from "../components/TextLink";
import { type CarouselSlide, WelcomeCarousel } from "../components/WelcomeCarousel";

export function WelcomeScreen() {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();

  // welcome-family.jpg is 1210×1140; the feature slides use the same shape.
  const slides: CarouselSlide[] = [
    {
      key: "family",
      accessibilityLabel: t("welcome.illustrationLabel"),
      render: (w) => (
        <Image
          source={authImages.welcomeFamily}
          style={{ width: w, aspectRatio: ILLUSTRATION_RATIO }}
          contentFit="contain"
          accessible={false}
        />
      ),
    },
    {
      key: "documents",
      accessibilityLabel: t("welcome.slides.documents.label"),
      render: (w) => <DocumentsIllustration width={w} />,
    },
    {
      key: "services",
      accessibilityLabel: t("welcome.slides.services.label"),
      render: (w) => <ServicesIllustration width={w} />,
    },
  ];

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

      {/* Negative margins cancel AuthScreen's 19pt gutter so the slides bleed to both edges. */}
      <View style={{ marginTop: -7, marginHorizontal: -19 }}>
        <WelcomeCarousel slides={slides} height={width / ILLUSTRATION_RATIO} />
      </View>

      <PrimaryButton
        testID="welcome-get-started"
        className="mt-[18px]"
        height={72}
        label={t("welcome.getStarted")}
        // Splash → Welcome → Clerk Log In (design/Authentication-Flow.png).
        // New residents reach Sign Up from the "Sign Up" link on Log In.
        onPress={() => router.push("/sign-in")}
        trailingIcon={<ArrowRight size={31} color="#FFFFFF" strokeWidth={2.4} />}
      />
    </AuthScreen>
  );
}
