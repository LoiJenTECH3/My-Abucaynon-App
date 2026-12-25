import { useTranslation } from "react-i18next";
import { ScrollView, Text, View } from "react-native";

import { DesktopPageShell, PageBanner } from "@/components/navigation/DesktopPageShell";
import { Card } from "@/components/ui/Card";
import { HallStatus } from "@/components/ui/HallStatus";
import { Screen } from "@/components/ui/Screen";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { ActiveItemsPreview } from "@/features/me/components/ActiveItemsPreview";
import { useWebDesktop } from "@/lib/layout";
import { colors, spacing, typography } from "@/theme";
import { InfoButton } from "@/components/ui/InfoButton";

import { ServiceGrid } from "../components/ServiceGrid";

/**
 * Services tab: every service area in one place. On the web desktop the tiles sit
 * on the left, with your open transactions and the hall's hours beside them.
 */
export function ServicesHubScreen() {
  const { t } = useTranslation();
  const desktop = useWebDesktop();

  if (!desktop) {
    return (
      <Screen>
        <PageBanner slim
          title={t("tabs.services")}
          subtitle={t("home.tagline")}
          right={<InfoButton title={t("tabs.services")} body={t("services.hubIntro")} />}
        />
        <ServiceGrid />
      </Screen>
    );
  }

  return (
    <DesktopPageShell title={t("tabs.services")} subtitle={t("services.hubIntro")}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: spacing.xl, paddingTop: spacing.md, paddingBottom: spacing.xl }}>
        <View style={{ width: "100%", maxWidth: 1280, alignSelf: "center", flexDirection: "row", alignItems: "flex-start", gap: spacing.lg }}>
          <View style={{ flex: 3 }}>
            <ServiceGrid />
          </View>
          <View style={{ flex: 2, gap: spacing.lg }}>
            <Card style={{ gap: spacing.sm }}>
              <SectionHeader title={t("hall.title")} />
              <Text style={[typography.caption, { color: colors["text-secondary"] }]}>{t("hall.subtitle")}</Text>
              <HallStatus />
            </Card>
            <ActiveItemsPreview />
          </View>
        </View>
      </ScrollView>
    </DesktopPageShell>
  );
}
