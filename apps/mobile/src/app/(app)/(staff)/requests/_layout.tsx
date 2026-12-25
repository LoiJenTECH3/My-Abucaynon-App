import { Stack } from "expo-router";
import { useTranslation } from "react-i18next";

import { HeaderBackButton } from "@/components/ui/HeaderBackButton";
import { useWebDesktop } from "@/lib/layout";
import { stackHeaderOptions } from "@/lib/stackHeader";

/** Staff → Requests tab: the document queue (also the counter search) and residents' reports, then one item. */
export default function StaffRequestsStack() {
  const { t } = useTranslation();
  // Web desktop: the page banner names the screen, so the plain header is hidden.
  const desktop = useWebDesktop();
  return (
    <Stack screenOptions={stackHeaderOptions}>
      <Stack.Screen
        name="index"
        options={{ title: t("staff.requests.title"), headerLeft: () => <HeaderBackButton fallback="/profile" />, headerShown: !desktop }}
      />
      <Stack.Screen name="[id]" options={{ title: t("staff.requests.detailTitle") }} />
      <Stack.Screen name="report/[id]" options={{ title: t("staff.reports.detailTitle") }} />
    </Stack>
  );
}
