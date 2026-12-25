import { Stack } from "expo-router";
import { useTranslation } from "react-i18next";

import { HeaderBackButton } from "@/components/ui/HeaderBackButton";
import { useWebDesktop } from "@/lib/layout";
import { stackHeaderOptions } from "@/lib/stackHeader";

/** Staff → Bookings tab: court schedule and rentals inventory for one day. */
export default function StaffBookingsStack() {
  const { t } = useTranslation();
  // Web desktop: the page banner names the screen, so the plain header is hidden.
  const desktop = useWebDesktop();
  return (
    <Stack screenOptions={stackHeaderOptions}>
      <Stack.Screen
        name="index"
        options={{ title: t("staff.bookings.title"), headerLeft: () => <HeaderBackButton fallback="/profile" />, headerShown: !desktop }}
      />
    </Stack>
  );
}
