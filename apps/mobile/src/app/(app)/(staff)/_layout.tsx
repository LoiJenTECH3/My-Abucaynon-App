import { Stack } from "expo-router";
import { useTranslation } from "react-i18next";

import { HeaderBackButton } from "@/components/ui/HeaderBackButton";
import { stackHeaderOptions } from "@/lib/stackHeader";

/**
 * Role-gated staff area with its own layout (never tabs inside the resident
 * NativeTabs). The parent (app) layout only mounts it for staff-type roles from
 * /v1/me, and every staff API route checks permissions again on the server.
 */
export default function StaffLayout() {
  const { t } = useTranslation();
  return (
    <Stack
      screenOptions={stackHeaderOptions}
    >
      {/* First screen of this stack, so the native header has nothing to go back to: add our own. */}
      <Stack.Screen
        name="staff"
        options={{ title: t("staff.title"), headerLeft: () => <HeaderBackButton fallback="/profile" /> }}
      />
    </Stack>
  );
}
