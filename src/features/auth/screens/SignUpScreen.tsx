import { router } from "expo-router";
import { LockKeyhole, Mail, Phone, User } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { AuthScreen } from "../components/AuthScreen";
import { AuthTextField } from "../components/AuthTextField";
import { PrimaryButton } from "../components/PrimaryButton";
import { TextLink } from "../components/TextLink";

export function SignUpScreen() {
  const { t } = useTranslation();

  return (
    <AuthScreen showBack>
      <View className="items-center">
        <Text
          accessibilityRole="header"
          className="mt-[22px] text-center font-poppins-extrabold text-[30px] leading-[40px] text-navy"
        >
          {t("signUp.title")}
        </Text>
        <Text className="mt-[15px] text-center font-inter-semibold text-[19px] leading-[29px] text-navy-soft">
          {t("signUp.subtitle")}
        </Text>
      </View>

      <View className="mt-[25px] gap-[12px]">
        <AuthTextField
          height={56}
          icon={User}
          label={t("signUp.lastName")}
          autoCapitalize="words"
          autoComplete="name-family"
          textContentType="familyName"
        />
        <AuthTextField
          height={56}
          icon={User}
          label={t("signUp.firstName")}
          autoCapitalize="words"
          autoComplete="name-given"
          textContentType="givenName"
        />
        <AuthTextField
          height={56}
          icon={User}
          label={t("signUp.middleName")}
          autoCapitalize="words"
          autoComplete="name-middle"
          textContentType="middleName"
        />
        <AuthTextField
          height={56}
          icon={Mail}
          label={t("common.emailAddress")}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
        />
        <AuthTextField
          height={56}
          icon={Phone}
          label={t("signUp.mobileNumber")}
          keyboardType="phone-pad"
          autoComplete="tel"
        />
        <AuthTextField height={56} icon={LockKeyhole} iconSize={32} label={t("signUp.createPassword")} secure autoComplete="new-password" />
        <AuthTextField height={56} icon={LockKeyhole} iconSize={32} label={t("signUp.confirmPassword")} secure autoComplete="new-password" />
      </View>

      <PrimaryButton
        className="mt-[25px]"
        height={71}
        label={t("signUp.submit")}
        onPress={() => router.push("/verify")}
      />

      <Text className="mb-4 mt-[20px] text-center font-inter-medium text-[18.5px] leading-[30px] text-ink">
        {t("signUp.agreePrefix")}
        {"\n"}
        <TextLink label={t("signUp.terms")} />
        {` ${t("signUp.and")} `}
        <TextLink label={t("signUp.privacy")} />
      </Text>
    </AuthScreen>
  );
}
