import { Stack } from "expo-router";
import { useTranslation } from "react-i18next";

import { HeaderBackButton } from "@/components/ui/HeaderBackButton";
import { useWebDesktop } from "@/lib/layout";
import { stackHeaderOptions } from "@/lib/stackHeader";

/** Staff → Announcements tab: list, then create or edit. */
export default function StaffAnnouncementsStack() {
  const { t } = useTranslation();
  // Web desktop: the page banner names the screen, so the plain header is hidden.
  const desktop = useWebDesktop();
  return (
    <Stack screenOptions={stackHeaderOptions}>
      <Stack.Screen
        name="index"
        options={{ title: t("staff.announcements.listTitle"), headerLeft: () => <HeaderBackButton fallback="/profile" />, headerShown: !desktop }}
      />
      <Stack.Screen name="new" options={{ title: t("staff.announcements.newTitle") }} />
      <Stack.Screen name="[id]" options={{ title: t("staff.announcements.editTitle") }} />
    </Stack>
  );
}
