import { Stack } from "expo-router";
import { useTranslation } from "react-i18next";

import { HeaderBackButton } from "@/components/ui/HeaderBackButton";
import { useWebDesktop } from "@/lib/layout";
import { stackHeaderOptions } from "@/lib/stackHeader";

/** Staff → Dashboard tab. Its first screen gets our own back button, out to the resident app. */
export default function StaffDashboardStack() {
  const { t } = useTranslation();
  // Web desktop: the page banner names the screen, so the plain header is hidden.
  const desktop = useWebDesktop();
  return (
    <Stack screenOptions={stackHeaderOptions}>
      <Stack.Screen
        name="index"
        options={{ title: t("staff.title"), headerLeft: () => <HeaderBackButton fallback="/profile" />, headerShown: !desktop }}
      />
      <Stack.Screen name="committees" options={{ title: t("staff.committees.title"), headerShown: !desktop }} />
    </Stack>
  );
}
