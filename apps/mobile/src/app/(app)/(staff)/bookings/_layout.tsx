import { Stack } from "expo-router";
import { useTranslation } from "react-i18next";

import { HeaderBackButton } from "@/components/ui/HeaderBackButton";
import { stackHeaderOptions } from "@/lib/stackHeader";

/** Staff → Bookings tab: court schedule and rentals inventory for one day. */
export default function StaffBookingsStack() {
  const { t } = useTranslation();
  return (
    <Stack screenOptions={stackHeaderOptions}>
      <Stack.Screen
        name="index"
        options={{ title: t("staff.bookings.title"), headerLeft: () => <HeaderBackButton fallback="/profile" /> }}
      />
    </Stack>
  );
}
