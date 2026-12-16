import { Stack } from "expo-router";
import { useTranslation } from "react-i18next";

import { HeaderBackButton } from "@/components/ui/HeaderBackButton";
import { stackHeaderOptions } from "@/lib/stackHeader";

/** Staff → Dashboard tab. Its first screen gets our own back button, out to the resident app. */
export default function StaffDashboardStack() {
  const { t } = useTranslation();
  return (
    <Stack screenOptions={stackHeaderOptions}>
      <Stack.Screen
        name="index"
        options={{ title: t("staff.title"), headerLeft: () => <HeaderBackButton fallback="/profile" /> }}
      />
    </Stack>
  );
}
