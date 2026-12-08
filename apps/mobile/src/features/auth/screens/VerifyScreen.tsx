import { useSignIn, useSignUp } from "@clerk/expo";
import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState, type ComponentRef } from "react";
import { useTranslation } from "react-i18next";
import { Text, TextInput, View } from "react-native";

import { colors, fontFamily } from "@/theme";

import { authImages } from "../assets";
import { clerkErrorKey, navigateAfterAuth } from "../clerk";
import { AuthScreen } from "../components/AuthScreen";
import { PrimaryButton } from "../components/PrimaryButton";
import { TextLink } from "../components/TextLink";

const CODE_LENGTH = 6;
const RESEND_SECONDS = 60;
const EMPTY = Array.from({ length: CODE_LENGTH }, () => "");

export type VerifyMode = "sign-up" | "mfa" | "reset";

/**
 * Enter the 6-digit email code. `mode` says which flow sent it:
 * - sign-up: confirm the new account's email (signUp.verifications)
 * - mfa: Log In from a new device / email 2FA (signIn.mfa)
 * - reset: Forgot Password (signIn.resetPasswordEmailCode), then a new password
 */
export function VerifyScreen() {
  const { t } = useTranslation();
  const { email = "", mode = "sign-up" } = useLocalSearchParams<{ email?: string; mode?: VerifyMode }>();
  const { signIn, fetchStatus: signInStatus } = useSignIn();
  const { signUp, fetchStatus: signUpStatus } = useSignUp();
  const busy = (mode === "sign-up" ? signUpStatus : signInStatus) === "fetching";
  const [digits, setDigits] = useState<string[]>(EMPTY);
  const [seconds, setSeconds] = useState(RESEND_SECONDS);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [resent, setResent] = useState(false);
  const inputs = useRef<(ComponentRef<typeof TextInput> | null)[]>([]);

  useEffect(() => {
    if (seconds <= 0) return;
    const id = setTimeout(() => setSeconds((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [seconds]);

  const submit = async (code: string) => {
    if (code.length !== CODE_LENGTH || busy) {
      if (code.length !== CODE_LENGTH) setErrorKey("authErrors.enterCode");
      return;
    }
    setErrorKey(null);
    if (mode === "sign-up") {
      const { error } = await signUp.verifications.verifyEmailCode({ code });
      if (error) return setErrorKey(clerkErrorKey(error));
      if (signUp.status === "complete") {
        await signUp.finalize({ navigate: navigateAfterAuth });
      } else {
        // Clerk still wants more fields (e.g. a password if it is required in the dashboard).
        if (__DEV__) console.warn("Sign-up missing fields:", signUp.missingFields);
        setErrorKey("authErrors.signUpIncomplete");
      }
      return;
    }
    if (mode === "reset") {
      const { error } = await signIn.resetPasswordEmailCode.verifyCode({ code });
      if (error) return setErrorKey(clerkErrorKey(error));
      if (signIn.status === "needs_new_password") router.replace("/reset-password");
      else setErrorKey("authErrors.generic");
      return;
    }
    const { error } = await signIn.mfa.verifyEmailCode({ code });
    if (error) return setErrorKey(clerkErrorKey(error));
    if (signIn.status === "complete") await signIn.finalize({ navigate: navigateAfterAuth });
    else setErrorKey("authErrors.generic");
  };

  const setDigit = (index: number, value: string) => {
    const clean = value.replace(/\D/g, "");
    // A pasted or autofilled code fills every box at once.
    if (clean.length >= CODE_LENGTH) {
      const all = clean.slice(0, CODE_LENGTH).split("");
      setDigits(all);
      inputs.current[CODE_LENGTH - 1]?.blur();
      void submit(all.join(""));
      return;
    }
    const d = clean.slice(-1);
    const next = digits.map((p, i) => (i === index ? d : p));
    setDigits(next);
    setErrorKey(null);
    if (d && index < CODE_LENGTH - 1) inputs.current[index + 1]?.focus();
    if (d && next.every(Boolean)) void submit(next.join(""));
  };

  const resend = async () => {
    setErrorKey(null);
    const { error } =
      mode === "sign-up"
        ? await signUp.verifications.sendEmailCode()
        : mode === "reset"
          ? await signIn.resetPasswordEmailCode.sendCode()
          : await signIn.mfa.sendEmailCode();
    if (error) return setErrorKey(clerkErrorKey(error));
    setDigits(EMPTY);
    setResent(true);
    setSeconds(RESEND_SECONDS);
    inputs.current[0]?.focus();
  };

  return (
    <AuthScreen showBack>
      <View className="items-center">
        <Image
          source={mode === "reset" ? authImages.forgot : authImages.verify}
          style={{ width: 190, height: 190, marginTop: -5 }}
          contentFit="contain"
          accessibilityLabel={t("verify.illustrationLabel")}
        />
        <Text
          accessibilityRole="header"
          className="mt-[10px] text-center font-poppins-extrabold text-[30px] leading-[40px] text-navy"
        >
          {t(mode === "reset" ? "verify.titleReset" : "verify.title")}
        </Text>
        <Text className="mt-[18px] text-center font-inter-medium text-[20px] leading-[31px] text-ink">
          {t("verify.sentTo")}
          {"\n"}
          <Text className="font-inter-bold">{email}</Text>
        </Text>
      </View>

      <View className="mt-[26px] flex-row justify-between">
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
            maxLength={i === 0 ? CODE_LENGTH : 2}
            textContentType="oneTimeCode"
            autoComplete={i === 0 ? "one-time-code" : "off"}
            autoFocus={i === 0}
            accessibilityLabel={t("verify.codeLabel", { n: i + 1 })}
            className="h-[58px] w-[48px] rounded-[12px] border-2 bg-white text-center text-[28px] text-black"
            style={
              {
                borderColor: errorKey ? colors.error : colors["field-border"],
                fontFamily: fontFamily.poppinsSemiBold,
                outlineStyle: "none",
              } as object
            }
          />
        ))}
      </View>

      {errorKey ? (
        <Text
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          className="mt-[14px] text-center font-inter-semibold text-[17px] leading-[24px] text-error"
        >
          {t(errorKey)}
        </Text>
      ) : resent ? (
        <Text accessibilityLiveRegion="polite" className="mt-[14px] text-center font-inter-medium text-[17px] text-success">
          {t("verify.resent")}
        </Text>
      ) : null}

      <Text className="mt-[26px] text-center font-inter-medium text-[19px] leading-[31px] text-ink">
        {t("verify.noCode")}
        {"\n"}
        <TextLink
          label={seconds > 0 ? t("verify.resendIn", { seconds }) : t("verify.resend")}
          className="text-[19.5px]"
          disabled={seconds > 0}
          onPress={() => void resend()}
        />
      </Text>

      <PrimaryButton
        className="mb-4 mt-[32px]"
        height={67}
        label={t("verify.submit")}
        loading={busy}
        onPress={() => void submit(digits.join(""))}
      />
      <TextLink label={t("verify.changeEmail")} className="mb-6 self-center py-3 text-[18px]" onPress={() => router.back()} />
    </AuthScreen>
  );
}
