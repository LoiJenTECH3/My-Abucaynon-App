import { signUpFormSchema, splitFullName, type SignUpFormData, type SignUpFormInput } from "@abucaynon/shared";
import { useSignUp } from "@clerk/expo";
import { zodResolver } from "@hookform/resolvers/zod";
import { router } from "expo-router";
import { Lock, Mail, Phone, User } from "lucide-react-native";
import { useRef, useState, type ComponentProps, type ComponentRef } from "react";
import { Controller, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Text, TextInput, View } from "react-native";

import { useSessionPrefs } from "@/stores/session";

import { clerkErrorKey, clerkErrorParams } from "../clerk";
import { AuthScreen } from "../components/AuthScreen";
import { AuthTextField } from "../components/AuthTextField";
import { PrimaryButton } from "../components/PrimaryButton";
import { TextLink } from "../components/TextLink";

type Field = keyof SignUpFormInput;
const ORDER: Field[] = ["fullName", "email", "mobile", "password", "confirmPassword"];
type FieldProps = Omit<ComponentProps<typeof AuthTextField>, "value" | "onChangeText" | "onBlur" | "error" | "ref">;

/**
 * Create an Account: name, email, mobile and password (Clerk `signUp.password`),
 * then a 6-digit code to the email. The mobile number is not a Clerk login: it is
 * kept in Clerk's unsafe metadata only to prefill the Complete Profile form.
 */
export function SignUpScreen() {
  const { t } = useTranslation();
  const { signUp, fetchStatus } = useSignUp();
  const setRememberMe = useSessionPrefs((s) => s.setRememberMe);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [errorParams, setErrorParams] = useState<Record<string, number>>({});
  const refs = useRef<Partial<Record<Field, ComponentRef<typeof TextInput> | null>>>({});
  const busy = fetchStatus === "fetching";

  const { control, handleSubmit, formState } = useForm<SignUpFormInput, unknown, SignUpFormData>({
    resolver: zodResolver(signUpFormSchema),
    defaultValues: { fullName: "", email: "", mobile: "", password: "", confirmPassword: "" },
  });
  const fieldError = (name: Field) => {
    const message = formState.errors[name]?.message;
    return message ? t(message, { defaultValue: t("validation.invalid") }) : undefined;
  };

  const onSubmit = handleSubmit(async ({ fullName, email, mobile, password }) => {
    setErrorKey(null);
    const { firstName, lastName } = splitFullName(fullName);
    const created = await signUp.password({
      emailAddress: email,
      password,
      firstName,
      lastName: lastName || undefined,
      unsafeMetadata: { mobile },
    });
    if (created.error) {
      setErrorKey(clerkErrorKey(created.error));
      setErrorParams(clerkErrorParams(created.error));
      return;
    }
    const sent = await signUp.verifications.sendEmailCode();
    if (sent.error) {
      setErrorKey(clerkErrorKey(sent.error));
      setErrorParams(clerkErrorParams(sent.error));
      return;
    }
    setRememberMe(true);
    router.push({ pathname: "/verify", params: { mode: "sign-up", email } });
  });

  const next = (name: Field) => {
    const following = ORDER[ORDER.indexOf(name) + 1];
    if (following) refs.current[following]?.focus();
    else void onSubmit();
  };

  const renderField = (name: Field, props: FieldProps) => (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <AuthTextField
          ref={(el) => {
            refs.current[name] = el;
          }}
          className="mt-[12px]"
          value={field.value}
          onChangeText={(v) => {
            field.onChange(v);
            setErrorKey(null);
          }}
          onBlur={field.onBlur}
          error={fieldError(name)}
          returnKeyType={name === "confirmPassword" ? "go" : "next"}
          submitBehavior={name === "confirmPassword" ? "blurAndSubmit" : "submit"}
          onSubmitEditing={() => next(name)}
          {...props}
        />
      )}
    />
  );

  return (
    <AuthScreen showBack>
      <View className="items-center">
        <Text
          accessibilityRole="header"
          className="mt-[14px] text-center font-poppins-extrabold text-[30px] leading-[40px] text-navy"
        >
          {t("signUp.title")}
        </Text>
        <Text className="mt-[10px] text-center font-inter-semibold text-[18px] leading-[27px] text-navy-soft">
          {t("signUp.subtitle")}
        </Text>
      </View>

      <View className="mt-[12px]">
        {renderField("fullName", {
          icon: User,
          label: t("signUp.fullName"),
          autoCapitalize: "words",
          autoComplete: "name",
          textContentType: "name",
        })}
        {renderField("email", {
          icon: Mail,
          label: t("common.emailAddress"),
          keyboardType: "email-address",
          autoCapitalize: "none",
          autoComplete: "email",
          textContentType: "emailAddress",
        })}
        {renderField("mobile", {
          icon: Phone,
          label: t("signUp.mobile"),
          keyboardType: "phone-pad",
          autoComplete: "tel",
          textContentType: "telephoneNumber",
        })}
        {renderField("password", {
          icon: Lock,
          iconSize: 30,
          secure: true,
          label: t("signUp.createPassword"),
          autoCapitalize: "none",
          autoComplete: "new-password",
          textContentType: "newPassword",
        })}
        {renderField("confirmPassword", {
          icon: Lock,
          iconSize: 30,
          secure: true,
          label: t("signUp.confirmPassword"),
          autoCapitalize: "none",
          autoComplete: "new-password",
          textContentType: "newPassword",
        })}
      </View>
      <Text className="ml-[6px] mt-[6px] font-inter text-[16px] leading-[22px] text-navy-soft">
        {t("signUp.passwordHint")}
      </Text>

      {errorKey ? (
        <Text
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          className="mt-[8px] font-inter-semibold text-[17px] leading-[24px] text-error"
        >
          {t(errorKey, errorParams)}
        </Text>
      ) : null}
      {errorKey === "authErrors.accountExists" ? (
        <TextLink label={t("signUp.logInInstead")} className="py-3 text-[18px]" onPress={() => router.replace("/sign-in")} />
      ) : null}

      <PrimaryButton className="mt-[16px]" height={64} label={t("signUp.submit")} loading={busy} onPress={() => void onSubmit()} />

      <Text className="mb-4 mt-[16px] text-center font-inter-medium text-[17px] leading-[26px] text-ink">
        {t("signUp.agreePrefix")}
        <TextLink label={t("signUp.terms")} onPress={() => router.push("/terms")} />
        {t("signUp.agreeAnd")}
        <TextLink label={t("signUp.privacy")} onPress={() => router.push("/privacy-policy")} />
        {t("signUp.agreeSuffix")}
      </Text>

      {/* Mount point for Clerk bot protection on sign-up. */}
      <View nativeID="clerk-captcha" />
    </AuthScreen>
  );
}
