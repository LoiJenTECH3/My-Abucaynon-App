import { Stack } from "expo-router";
import { useTranslation } from "react-i18next";

import { colors, fontFamily } from "@/theme";

/**
 * Role-gated staff area with its own layout (never tabs inside the resident
 * NativeTabs). The parent (app) layout only mounts it for staff-type roles from
 * /v1/me, and every staff API route checks permissions again on the server.
 */
export default function StaffLayout() {
  const { t } = useTranslation();
  return (
    <Stack
      screenOptions={{
        headerTintColor: colors.primary,
        headerTitleStyle: { fontFamily: fontFamily.poppinsSemiBold, color: colors.navy },
        headerBackButtonDisplayMode: "minimal",
        contentStyle: { backgroundColor: colors.surface },
      }}
    >
      <Stack.Screen name="staff" options={{ title: t("staff.title") }} />
    </Stack>
  );
}
