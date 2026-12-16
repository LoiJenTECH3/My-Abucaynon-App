import { Stack } from "expo-router";
import { useTranslation } from "react-i18next";

import { HeaderBackButton } from "@/components/ui/HeaderBackButton";
import { stackHeaderOptions } from "@/lib/stackHeader";

/** Staff → Residents tab: directory, then one resident's record. */
export default function StaffResidentsStack() {
  const { t } = useTranslation();
  return (
    <Stack screenOptions={stackHeaderOptions}>
      <Stack.Screen
        name="index"
        options={{ title: t("staff.residents.title"), headerLeft: () => <HeaderBackButton fallback="/profile" /> }}
      />
      <Stack.Screen name="[id]" options={{ title: t("staff.residents.detailTitle") }} />
    </Stack>
  );
}
