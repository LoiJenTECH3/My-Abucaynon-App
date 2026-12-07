import { Image } from "expo-image";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { DESIGN_WIDTH } from "@/lib/responsive";
import { languageHydrated } from "@/stores/language";

import { authImages } from "../assets";
import { SPLASH_WAVES_HEIGHT, SplashWaves } from "../components/SplashWaves";
import { Spinner } from "../components/Spinner";
import { fitSky, SKY_RATIO, STATUS_BAR_SKY } from "../sky";

const SPLASH_DURATION_MS = 2500;
/** In splash-top.png the white curve is fully clear of the lake ~88% of the way down (at center). */
const SKY_WHITE_AT = 0.88;
/** SplashWaves' top edge near the center of the screen (viewBox y ≈ 130 of 200). */
const WAVES_TOP_FROM_BOTTOM = SPLASH_WAVES_HEIGHT - 130;
/** Spinner diameter and ring thickness. */
const SPINNER_SIZE = 41;
const SPINNER_STROKE = 5;
/** Spinner + gap (16) + "Loading..." line (24) + gap (10) + credit line (18). */
const SPINNER_BLOCK_HEIGHT = SPINNER_SIZE + 16 + 24 + 10 + 18;
/** Least white space kept above and below the spinner block. */
const SPINNER_MIN_GAP = 16;
/** Sky visible above the curve on the 393pt design phone; the logo block scales against it. */
const DESIGN_SKY_ABOVE_CURVE = (DESIGN_WIDTH / SKY_RATIO) * SKY_WHITE_AT;
const LOGO_SIZE = 212;
const LOGO_TOP = 49;

export function SplashScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();

  // The photo's white curve must leave room for the spinner block above the waves.
  // Short phones (SE) and wide screens (foldables, iPad) crop the top of the sky.
  const wavesTop = height - WAVES_TOP_FROM_BOTTOM;
  const maxWhiteTop = wavesTop - SPINNER_BLOCK_HEIGHT - 2 * SPINNER_MIN_GAP;
  const sky = fitSky(width, SKY_WHITE_AT, maxWhiteTop - insets.top);
  const whiteTop = insets.top + sky.curveY;
  // Center the spinner in the white gap between the photo's curve and the waves.
  const spinnerTop = whiteTop + Math.max(0, (wavesTop - whiteTop - SPINNER_BLOCK_HEIGHT) / 2);
  // Shrink the logo with the visible sky so it stays above the lake on short phones.
  const logoScale = Math.min(1, Math.max(0.6, sky.curveY / DESIGN_SKY_ABOVE_CURVE));

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => {
      // Splash → language picker (saved choice preselected) → Welcome.
      // Wait for the saved language to load so the picker can preselect it.
      void languageHydrated().then(() => {
        if (!cancelled) router.replace("/language");
      });
    }, SPLASH_DURATION_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, []);

  return (
    <View className="flex-1 bg-white">
      <StatusBar style="dark" />
      <View style={{ height: insets.top, backgroundColor: STATUS_BAR_SKY }} />
      <Image
        source={authImages.splashTop}
        style={{ position: "absolute", top: insets.top, left: 0, width: "100%", height: sky.height }}
        contentFit="cover"
        contentPosition="bottom"
        accessible={false}
      />
      <SplashWaves />

      <View className="items-center px-6">
        <Image
          source={authImages.logo}
          style={{
            width: Math.round(LOGO_SIZE * logoScale),
            height: Math.round(LOGO_SIZE * logoScale),
            marginTop: Math.round(LOGO_TOP * logoScale),
          }}
          contentFit="contain"
          accessibilityLabel={t("splash.logoLabel")}
        />
        <Text className="mt-[9px] font-poppins-extrabold text-[34px] leading-[44px] text-navy">
          {t("common.appName")}
        </Text>
        <Text className="mt-[21px] text-center font-poppins-bold text-[23.5px] leading-[32px] text-navy-soft">
          {t("splash.tagline")}
        </Text>
      </View>

      <View className="absolute inset-x-0 items-center px-6" style={{ top: spinnerTop }}>
        <Spinner size={SPINNER_SIZE} stroke={SPINNER_STROKE} />
        <Text
          accessibilityRole="progressbar"
          className="mt-[16px] font-inter-semibold text-[19px] leading-[24px] text-black"
        >
          {t("splash.loading")}
        </Text>
        <Text className="mt-[10px] text-center font-inter-semibold text-[14px] leading-[18px] text-navy-soft">
          {t("splash.developedBy")}
        </Text>
      </View>
    </View>
  );
}
