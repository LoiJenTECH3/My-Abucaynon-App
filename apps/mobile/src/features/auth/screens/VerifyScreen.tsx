import { Image } from "expo-image";
import { useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState, type ComponentRef } from "react";
import { useTranslation } from "react-i18next";
import { Text, TextInput, View } from "react-native";

import { fontFamily } from "@/theme";

import { authDemo, authImages } from "../assets";
import { AuthScreen } from "../components/AuthScreen";
import { PrimaryButton } from "../components/PrimaryButton";
import { TextLink } from "../components/TextLink";

const CODE_LENGTH = 6;

export function VerifyScreen() {
  const { t } = useTranslation();
  const { email = authDemo.email } = useLocalSearchParams<{ email?: string }>();
  const [digits, setDigits] = useState<string[]>(authDemo.otp.split(""));
  const [seconds, setSeconds] = useState(authDemo.resendSeconds);
  const inputs = useRef<(ComponentRef<typeof TextInput> | null)[]>([]);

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
          style={{ width: 215, height: 215, marginTop: -5 }}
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
            textContentType="oneTimeCode"
            accessibilityLabel={t("verify.codeLabel", { n: i + 1 })}
            className="h-[58px] w-[54px] rounded-[12px] border-2 border-field-border bg-white text-center text-[30px] text-black"
            style={
              {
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
