import { Stack } from "expo-router";
import { useTranslation } from "react-i18next";

import { colors, fontFamily } from "@/theme";

export default function ProfileStack() {
  const { t } = useTranslation();
  return (
    <Stack
      screenOptions={{
        headerTintColor: colors.primary,
        headerTitleStyle: { fontFamily: fontFamily.poppinsSemiBold, color: colors.navy },
        headerBackButtonDisplayMode: "minimal",
      }}
    >
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="privacy" options={{ title: t("privacyPolicy.title") }} />
    </Stack>
  );
}
