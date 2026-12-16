import { Stack } from "expo-router";
import { useTranslation } from "react-i18next";

import { TermsScreen } from "@/features/legal/screens/TermsScreen";

/** Public (no sign-in needed): linked from Sign Up. */
export default function TermsRoute() {
  const { t } = useTranslation();
  return (
    <>
      <Stack.Screen options={{ headerShown: true, title: t("signUp.terms"), headerBackTitle: t("common.back") }} />
      <TermsScreen />
    </>
  );
}
