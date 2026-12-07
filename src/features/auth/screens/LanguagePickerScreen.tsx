import { useAuth } from "@clerk/expo";
import { Image } from "expo-image";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { ArrowRight } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useResponsive } from "@/lib/responsive";
import { type AppLanguage, useLanguageStore } from "@/stores/language";
import { fontFamily, gradients } from "@/theme";

import { authImages } from "../assets";
import { PhFlagIcon, UsFlagIcon } from "../components/FlagIcons";
import { LanguageOption } from "../components/LanguageOption";
import { SplashWaves } from "../components/SplashWaves";
import { fitSky, STATUS_BAR_SKY } from "../sky";

/** In splash-top.png the white curve starts ~85% of the way down. */
const SKY_WHITE_AT = 0.85;

/*
 * Measurements taken from design/Language-picker.png, scaled to a 393pt-wide
 * phone (mockup screen ≈ 290px wide → ×1.355). Y values are from the safe-area top.
 * The header values shrink with `scale` on short/narrow phones (iPhone SE).
 */
const LOGO_TOP = 10;
const LOGO_SIZE = 150;
/** White panel ("Choose Language") starts here; the heading centers at ≈ +375. */
const HEADER_HEIGHT = 358;
/** Pushes "Choose Language" and the options down, clear of the white curve's edge. */
const PANEL_TOP_OFFSET = 32;
const HEADING_TO_OPTIONS = 30;
const OPTION_GAP = 15;
const OPTIONS_TO_CONTINUE = 29;
const CONTINUE_HEIGHT = 59;
const FLAG_SIZE = 41;
const SIDE_MARGIN = 16;
/** Continue is slightly narrower than the language buttons in the mockup. */
const CONTINUE_INSET = 3;
const WAVES_HEIGHT = 100;
/** Bright blue of the mockup's Continue pill (start of the shared button gradient). */
const CONTINUE_BLUE = gradients.button[0];
const CONTINUE_BLUE_PRESSED = gradients.button[1];

/**
 * Language picker shown after Splash, before Welcome (design/Language-picker.png).
 * Each language is an outlined button; tapping one selects it and switches the
 * screen text right away. Continue saves the choice and goes to Welcome.
 * The saved choice is preselected next time.
 */
export function LanguagePickerScreen() {
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const { width, contentWidth, ms } = useResponsive();
  const setLanguage = useLanguageStore((s) => s.setLanguage);
  const { isLoaded, isSignedIn } = useAuth();

  // Preselect the saved choice, else whatever the device language resolved to.
  const savedLanguage = useLanguageStore((s) => s.language);
  const [selected, setSelected] = useState<AppLanguage>(
    savedLanguage ?? (i18n.language === "fil" ? "fil" : "en"),
  );

  const choose = (language: AppLanguage) => {
    setSelected(language);
    void i18n.changeLanguage(language); // live preview of the screen text
  };

  const onContinue = () => {
    setLanguage(selected);
    // Signed-out residents continue to Welcome; already signed-in ones go Home.
    router.replace(isLoaded && isSignedIn ? "/home" : "/welcome");
  };

  const headerHeight = ms(HEADER_HEIGHT);
  const logoSize = ms(LOGO_SIZE);
  // The photo's white curve meets the top of the panel. On wide screens the top of
  // the sky is cropped instead of letting the picture grow taller than the header.
  const panelTop = insets.top + headerHeight;
  const sky = fitSky(width, SKY_WHITE_AT, panelTop);
  const skyTop = panelTop - sky.curveY;

  return (
    <View style={{ flex: 1, backgroundColor: "#FFFFFF" }}>
      <StatusBar style="dark" />
      <ScrollView
        style={{ flex: 1 }}
        bounces={false}
        showsVerticalScrollIndicator={false}
      >
        {/* Sky + lake + church backdrop, shifted so its white curve meets the panel */}
        {skyTop > 0 ? (
          <View
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              height: skyTop + 2,
              backgroundColor: STATUS_BAR_SKY,
            }}
          />
        ) : null}
        <Image
          source={authImages.splashTop}
          style={{ position: "absolute", top: skyTop, left: 0, width, height: sky.height }}
          contentFit="cover"
          contentPosition="bottom"
          accessible={false}
        />

        {/* Header: seal, app name, tagline */}
        <View
          style={{
            height: panelTop,
            paddingTop: insets.top + ms(LOGO_TOP),
            paddingHorizontal: SIDE_MARGIN,
            alignItems: "center",
          }}
        >
          <Image
            source={authImages.logo}
            style={{ width: logoSize, height: logoSize }}
            contentFit="contain"
            accessibilityLabel={t("splash.logoLabel")}
          />
          <Text className="mt-[8px] font-poppins-extrabold text-[30px] leading-[40px] text-navy">
            {t("common.appName")}
          </Text>
          <Text className="mt-[8px] text-center font-poppins-semibold text-[19px] leading-[25px] text-navy-soft">
            {t("splash.tagline")}
          </Text>
        </View>

        {/* Choose Language panel */}
        <View
          style={{
            width: contentWidth,
            alignSelf: "center",
            paddingTop: ms(PANEL_TOP_OFFSET),
            paddingHorizontal: SIDE_MARGIN,
            paddingBottom: 8,
          }}
        >
          <Text
            accessibilityRole="header"
            className="text-center font-poppins-bold text-[26px] leading-[34px] text-navy"
          >
            {t("language.title")}
          </Text>

          <View
            accessibilityRole="radiogroup"
            style={{ gap: OPTION_GAP, marginTop: ms(HEADING_TO_OPTIONS) }}
          >
            <LanguageOption
              label={t("language.english")}
              flag={<UsFlagIcon size={FLAG_SIZE} />}
              selected={selected === "en"}
              onPress={() => choose("en")}
            />
            <LanguageOption
              label={t("language.filipino")}
              flag={<PhFlagIcon size={FLAG_SIZE} />}
              selected={selected === "fil"}
              onPress={() => choose("fil")}
            />
          </View>
        </View>
      </ScrollView>

      {/* Fixed footer: Continue always visible above the blue + yellow waves */}
      <View style={{ width }}>
        {/* Waves sit outside the padded box so they span the full screen width */}
        <SplashWaves width={width} height={WAVES_HEIGHT + insets.bottom} />
        <View
          style={{
            width: contentWidth,
            alignSelf: "center",
            paddingTop: OPTIONS_TO_CONTINUE - 8,
            paddingHorizontal: SIDE_MARGIN + CONTINUE_INSET,
            paddingBottom: WAVES_HEIGHT - 18 + insets.bottom,
          }}
        >
          <ContinueButton label={t("language.continue")} onPress={onContinue} />
        </View>
      </View>
    </View>
  );
}

/**
 * Solid blue pill "Continue →" (design/Language-picker.png). Built from core views
 * and inline styles only, so it renders the same on every device.
 */
function ContinueButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      // NativeWind drops function styles on Pressable; opt out so this style applies.
      cssInterop={false}
      style={({ pressed }) => ({
        height: CONTINUE_HEIGHT,
        borderRadius: CONTINUE_HEIGHT / 2,
        backgroundColor: pressed ? CONTINUE_BLUE_PRESSED : CONTINUE_BLUE,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 10,
        shadowColor: "#0A47D8",
        shadowOpacity: 0.3,
        shadowRadius: 10,
        shadowOffset: { width: 0, height: 5 },
        elevation: 6,
      })}
    >
      <Text
        style={{
          color: "#FFFFFF",
          fontFamily: fontFamily.poppinsSemiBold,
          fontSize: 21,
          includeFontPadding: false,
        }}
      >
        {label}
      </Text>
      <ArrowRight size={24} color="#FFFFFF" strokeWidth={2.4} />
    </Pressable>
  );
}
