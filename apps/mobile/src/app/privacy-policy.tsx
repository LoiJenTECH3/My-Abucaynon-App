import { Stack } from "expo-router";
import { useTranslation } from "react-i18next";

import { PrivacyPolicyScreen } from "@/features/profile/screens/PrivacyPolicyScreen";

/** Public (no sign-in needed): linked from Sign Up. Same text as Profile → Privacy Policy. */
export default function PrivacyPolicyRoute() {
  const { t } = useTranslation();
  return (
    <>
      <Stack.Screen options={{ headerShown: true, title: t("privacyPolicy.title"), headerBackTitle: t("common.back") }} />
      <PrivacyPolicyScreen />
    </>
  );
}
