import { Stack } from "expo-router";
import { useTranslation } from "react-i18next";

import { HeaderBackButton } from "@/components/ui/HeaderBackButton";
import { useWebDesktop } from "@/lib/layout";
import { stackHeaderOptions } from "@/lib/stackHeader";

/** Staff → Residents tab: directory, then one resident's record. */
export default function StaffResidentsStack() {
  const { t } = useTranslation();
  // Web desktop: the page banner names the screen, so the plain header is hidden.
  const desktop = useWebDesktop();
  return (
    <Stack screenOptions={stackHeaderOptions}>
      <Stack.Screen
        name="index"
        options={{ title: t("staff.residents.title"), headerLeft: () => <HeaderBackButton fallback="/profile" />, headerShown: !desktop }}
      />
      <Stack.Screen name="[id]" options={{ title: t("staff.residents.detailTitle") }} />
    </Stack>
  );
}
