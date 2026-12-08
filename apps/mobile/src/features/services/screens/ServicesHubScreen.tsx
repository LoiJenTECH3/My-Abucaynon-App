import { useTranslation } from "react-i18next";
import { Text } from "react-native";

import { Screen } from "@/components/ui/Screen";
import { colors, typography } from "@/theme";

import { ServiceGrid } from "../components/ServiceGrid";

/** Services tab: every service area in one place. */
export function ServicesHubScreen() {
  const { t } = useTranslation();
  return (
    <Screen>
      <Text accessibilityRole="header" style={[typography.title, { color: colors.navy }]}>
        {t("tabs.services")}
      </Text>
      <Text style={[typography.body, { color: colors["text-secondary"] }]}>{t("services.hubIntro")}</Text>
      <ServiceGrid />
    </Screen>
  );
}
