import { Stack } from "expo-router";
import { useTranslation } from "react-i18next";

import { HeaderBackButton } from "@/components/ui/HeaderBackButton";
import { stackHeaderOptions } from "@/lib/stackHeader";

/** Staff → Announcements tab: list, then create or edit. */
export default function StaffAnnouncementsStack() {
  const { t } = useTranslation();
  return (
    <Stack screenOptions={stackHeaderOptions}>
      <Stack.Screen
        name="index"
        options={{ title: t("staff.announcements.listTitle"), headerLeft: () => <HeaderBackButton fallback="/profile" /> }}
      />
      <Stack.Screen name="new" options={{ title: t("staff.announcements.newTitle") }} />
      <Stack.Screen name="[id]" options={{ title: t("staff.announcements.editTitle") }} />
    </Stack>
  );
}
