import { Stack } from "expo-router";
import { useTranslation } from "react-i18next";

import { HeaderBackButton } from "@/components/ui/HeaderBackButton";
import { stackHeaderOptions } from "@/lib/stackHeader";

/** Staff → Requests tab: the queue (also the counter search), then one request. */
export default function StaffRequestsStack() {
  const { t } = useTranslation();
  return (
    <Stack screenOptions={stackHeaderOptions}>
      <Stack.Screen
        name="index"
        options={{ title: t("staff.requests.title"), headerLeft: () => <HeaderBackButton fallback="/profile" /> }}
      />
      <Stack.Screen name="[id]" options={{ title: t("staff.requests.detailTitle") }} />
    </Stack>
  );
}
