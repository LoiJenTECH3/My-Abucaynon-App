import { Stack } from "expo-router";
import { useTranslation } from "react-i18next";

import { colors, fontFamily } from "@/theme";

/** Services stack: native headers with a back button on every inner screen. */
export default function ServicesStack() {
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
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="requests" options={{ title: t("services.documents.title") }} />
      <Stack.Screen name="reports" options={{ title: t("services.reports.title") }} />
      <Stack.Screen name="lost-found" options={{ title: t("services.lostFound.title") }} />
      <Stack.Screen name="bookings" options={{ title: t("services.bookings.title") }} />
      <Stack.Screen name="announcements/index" options={{ title: t("services.announcements.title") }} />
      <Stack.Screen name="announcements/[id]" options={{ title: t("announcements.detailTitle") }} />
      <Stack.Screen name="activities/index" options={{ title: t("services.activities.title") }} />
      <Stack.Screen name="activities/[id]" options={{ title: t("activities.detailTitle") }} />
      <Stack.Screen name="items/[kind]/[id]" options={{ title: t("activeItems.detailTitle") }} />
    </Stack>
  );
}
