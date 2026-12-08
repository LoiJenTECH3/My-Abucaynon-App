import { Image } from "expo-image";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { languageHydrated } from "@/stores/language";

import { authImages } from "../assets";
import { SPLASH_WAVES_HEIGHT, SplashWaves } from "../components/SplashWaves";
import { Spinner } from "../components/Spinner";

const SPLASH_DURATION_MS = 2500;
/** splash-top.png is 1179×1939 (@3x) and starts right under the status bar. */
const SKY_RATIO = 1179 / 1939;
/** Sky colour behind the status bar, sampled from the top row of splash-top.png. */
const STATUS_BAR_SKY = "#83C8FD";
/** In splash-top.png the white curve is fully clear of the lake ~88% of the way down (at center). */
const SKY_WHITE_AT = 0.88;
/** SplashWaves' top edge near the center of the screen (viewBox y ≈ 130 of 200). */
const WAVES_TOP_FROM_BOTTOM = SPLASH_WAVES_HEIGHT - 130;
/** Spinner diameter and ring thickness. Big enough for the logo inside to read (~46pt). */
const SPINNER_SIZE = 64;
const SPINNER_STROKE = 5;
/** Spinner + gap (16) + "Loading..." line (24) + gap (10) + credit line (18). */
const SPINNER_BLOCK_HEIGHT = SPINNER_SIZE + 16 + 24 + 10 + 18;

export function SplashScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();

  // Center the spinner in the white gap between the photo's curve and the waves,
  // so it never sits on the lake (wide phones) or the waves (short phones).
  const whiteTop = insets.top + (width / SKY_RATIO) * SKY_WHITE_AT;
  const wavesTop = height - WAVES_TOP_FROM_BOTTOM;
  const spinnerTop = whiteTop + Math.max(0, (wavesTop - whiteTop - SPINNER_BLOCK_HEIGHT) / 2);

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
        style={{ position: "absolute", top: insets.top, left: 0, width: "100%", aspectRatio: SKY_RATIO }}
        contentFit="cover"
        accessible={false}
      />
      <SplashWaves />

      <View className="items-center">
        <Image
          source={authImages.logo}
          style={{ width: 212, height: 212, marginTop: 49 }}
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

      <View className="absolute inset-x-0 items-center" style={{ top: spinnerTop }}>
        <Spinner size={SPINNER_SIZE} stroke={SPINNER_STROKE} logo={authImages.developerLogo} />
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
