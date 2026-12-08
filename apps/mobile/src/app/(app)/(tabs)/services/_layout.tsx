import { Stack } from "expo-router";
import { useTranslation } from "react-i18next";

import { colors, fontFamily } from "@/theme";

/**
 * Services stack: native headers with a back button on every inner screen.
 * The header is opaque white with a centered title (design: "Request Details",
 * "Book Court", ...). A header background also turns off the iOS 26 default of a
 * see-through header floating over the content, so screens start below it.
 */
export default function ServicesStack() {
  const { t } = useTranslation();
  return (
    <Stack
      screenOptions={{
        headerTintColor: colors.primary,
        headerTitleStyle: { fontFamily: fontFamily.poppinsSemiBold, fontSize: 18, color: colors.navy },
        headerTitleAlign: "center",
        headerStyle: { backgroundColor: colors.background },
        headerShadowVisible: true,
        headerBackButtonDisplayMode: "minimal",
        contentStyle: { backgroundColor: colors.surface },
      }}
    >
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="requests/index" options={{ title: t("services.documents.title") }} />
      <Stack.Screen name="requests/new" options={{ title: t("requests.newTitle") }} />
      <Stack.Screen name="requests/[id]" options={{ title: t("requests.detailTitle") }} />
      <Stack.Screen name="reports/index" options={{ title: t("services.reports.title") }} />
      <Stack.Screen name="reports/new" options={{ title: t("reports.newTitle") }} />
      <Stack.Screen name="reports/[id]" options={{ title: t("reports.detailTitle") }} />
      <Stack.Screen name="lost-found/index" options={{ title: t("services.lostFound.title") }} />
      <Stack.Screen name="lost-found/new" options={{ title: t("lostFound.newTitle") }} />
      <Stack.Screen name="lost-found/[id]" options={{ title: t("lostFound.detailTitle") }} />
      <Stack.Screen name="bookings/index" options={{ title: t("services.bookings.title") }} />
      <Stack.Screen name="bookings/court" options={{ title: t("bookings.courtTitle") }} />
      <Stack.Screen name="bookings/equipment" options={{ title: t("bookings.equipmentTitle") }} />
      <Stack.Screen name="bookings/[id]" options={{ title: t("bookings.detailTitle") }} />
      <Stack.Screen name="announcements/index" options={{ title: t("services.announcements.title") }} />
      <Stack.Screen name="announcements/[id]" options={{ title: t("announcements.detailTitle") }} />
      <Stack.Screen name="activities/index" options={{ title: t("services.activities.title") }} />
      <Stack.Screen name="activities/[id]" options={{ title: t("activities.detailTitle") }} />
      <Stack.Screen name="items/index" options={{ title: t("home.activeTitle") }} />
      <Stack.Screen name="items/[kind]/[id]" options={{ title: t("activeItems.detailTitle") }} />
    </Stack>
  );
}
