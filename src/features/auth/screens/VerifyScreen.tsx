import { Image } from "expo-image";
import { useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState, type ComponentRef } from "react";
import { useTranslation } from "react-i18next";
import { Text, TextInput, View } from "react-native";

import { useResponsive } from "@/lib/responsive";
import { fontFamily } from "@/theme";

import { authDemo, authImages } from "../assets";
import { AUTH_GUTTER, AuthScreen } from "../components/AuthScreen";
import { PrimaryButton } from "../components/PrimaryButton";
import { TextLink } from "../components/TextLink";

const CODE_LENGTH = 6;
/** Code box size from the mockup (393pt phone) and the least space between boxes. */
const BOX_WIDTH = 54;
const BOX_HEIGHT = 58;
const BOX_MIN_GAP = 6;

export function VerifyScreen() {
  const { t } = useTranslation();
  const { email = authDemo.email } = useLocalSearchParams<{ email?: string }>();
  const [digits, setDigits] = useState<string[]>(authDemo.otp.split(""));
  const [seconds, setSeconds] = useState(authDemo.resendSeconds);
  const inputs = useRef<(ComponentRef<typeof TextInput> | null)[]>([]);
  const { contentWidth, ms } = useResponsive();
  // Six boxes must fit side by side, even 320pt wide (iPhone SE with Display Zoom).
  const rowWidth = contentWidth - 2 * AUTH_GUTTER;
  const boxWidth = Math.min(BOX_WIDTH, Math.floor((rowWidth - (CODE_LENGTH - 1) * BOX_MIN_GAP) / CODE_LENGTH));
  const boxHeight = Math.max(48, Math.round((boxWidth * BOX_HEIGHT) / BOX_WIDTH));
  const digitSize = Math.min(30, Math.round(boxWidth * 0.56));
  const illustrationSize = ms(215);

  useEffect(() => {
    if (seconds <= 0) return;
    const id = setTimeout(() => setSeconds((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [seconds]);

  const setDigit = (index: number, value: string) => {
    const d = value.replace(/\D/g, "").slice(-1);
    setDigits((prev) => prev.map((p, i) => (i === index ? d : p)));
    if (d && index < CODE_LENGTH - 1) inputs.current[index + 1]?.focus();
  };

  return (
    <AuthScreen showBack>
      <View className="items-center">
        <Image
          source={authImages.verify}
          style={{ width: illustrationSize, height: illustrationSize, marginTop: -5 }}
          contentFit="contain"
          accessibilityLabel={t("verify.illustrationLabel")}
        />
        <Text
          accessibilityRole="header"
          className="mt-[10px] text-center font-poppins-extrabold text-[30px] leading-[40px] text-navy"
        >
          {t("verify.title")}
        </Text>
        <Text className="mt-[22px] text-center font-inter-medium text-[20px] leading-[31px] text-ink">
          {t("verify.sentTo")}
          {"\n"}
          <Text className="font-inter-bold">{email}</Text>
        </Text>
      </View>

      <View className="mt-[29px] flex-row justify-between">
        {digits.map((d, i) => (
          <TextInput
            key={i}
            ref={(el) => {
              inputs.current[i] = el;
            }}
            value={d}
            onChangeText={(v) => setDigit(i, v)}
            onKeyPress={({ nativeEvent }) => {
              if (nativeEvent.key === "Backspace" && !digits[i] && i > 0) inputs.current[i - 1]?.focus();
            }}
            keyboardType="number-pad"
            maxLength={2}
            // The box has a fixed size, so cap how far system font scaling can grow the digit.
            maxFontSizeMultiplier={1.3}
            textContentType="oneTimeCode"
            accessibilityLabel={t("verify.codeLabel", { n: i + 1 })}
            className="rounded-[12px] border-2 border-field-border bg-white text-center text-black"
            style={
              {
                width: boxWidth,
                height: boxHeight,
                fontSize: digitSize,
                fontFamily: fontFamily.poppinsSemiBold,
                outlineStyle: "none",
                shadowColor: "#2A4D8F",
                shadowOpacity: 0.1,
                shadowRadius: 5,
                shadowOffset: { width: 0, height: 2 },
                elevation: 2,
              } as object
            }
          />
        ))}
      </View>

      <Text className="mt-[35px] text-center font-inter-medium text-[19px] leading-[31px] text-ink">
        {t("verify.noCode")}
        {"\n"}
        <TextLink
          label={seconds > 0 ? t("verify.resendIn", { seconds }) : t("verify.resend")}
          className="text-[19.5px]"
          disabled={seconds > 0}
          onPress={() => setSeconds(authDemo.resendSeconds)}
        />
      </Text>

      <PrimaryButton className="mb-4 mt-[39px]" height={71} label={t("verify.submit")} />
    </AuthScreen>
  );
}
