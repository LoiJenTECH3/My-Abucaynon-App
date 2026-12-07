import { Image } from "expo-image";
import { router } from "expo-router";
import { ArrowRight } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { useResponsive } from "@/lib/responsive";

import { authImages } from "../assets";
import { AUTH_GUTTER, AuthScreen } from "../components/AuthScreen";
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
  const { contentWidth, heightScale, ms } = useResponsive();
  // Slides page across the whole column; the artwork shrinks on short phones (SE)
  // so the Get Started button stays on screen.
  const artWidth = Math.round(contentWidth * heightScale);

  // welcome-family.png is 1210×1140; the feature slides use the same shape.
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
          style={{ marginTop: ms(35) }}
          className="text-center font-poppins-extrabold text-[28px] leading-[34px] text-navy"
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

      {/* Negative margins cancel AuthScreen's gutter so the slides bleed to both edges. */}
      <View style={{ marginTop: -7, marginHorizontal: -AUTH_GUTTER }}>
        <WelcomeCarousel
          slides={slides}
          width={contentWidth}
          height={artWidth / ILLUSTRATION_RATIO}
          artWidth={artWidth}
        />
      </View>

      <PrimaryButton
        className="mt-[18px]"
        height={72}
        label={t("welcome.getStarted")}
        onPress={() => router.push("/sign-up")}
        trailingIcon={<ArrowRight size={31} color="#FFFFFF" strokeWidth={2.4} />}
      />
    </AuthScreen>
  );
}
