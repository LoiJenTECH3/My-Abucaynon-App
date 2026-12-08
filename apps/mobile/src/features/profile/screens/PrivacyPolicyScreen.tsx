import { PRIVACY_POLICY_VERSION } from "@abucaynon/shared";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { Card } from "@/components/ui/Card";
import { Screen } from "@/components/ui/Screen";
import { colors, spacing, typography } from "@/theme";

const SECTIONS = ["collect", "why", "who", "keep", "rights"] as const;

/** Read-only copy of the consent text the resident accepted. */
export function PrivacyPolicyScreen() {
  const { t } = useTranslation();
  return (
    <Screen edges={[]}>
      <Text style={[typography.body, { color: colors["text-secondary"] }]}>{t("consent.intro")}</Text>
      <Card style={{ gap: spacing.md }}>
        {SECTIONS.map((key) => (
          <View key={key} style={{ gap: spacing.xs }}>
            <Text accessibilityRole="header" style={[typography.sectionTitle, { color: colors.navy, fontSize: 17 }]}>
              {t(`consent.sections.${key}.title`)}
            </Text>
            <Text style={[typography.body, { color: colors["text-primary"] }]}>{t(`consent.sections.${key}.body`)}</Text>
          </View>
        ))}
      </Card>
      <Text style={[typography.caption, { color: colors["text-secondary"] }]}>
        {t("consent.version", { version: PRIVACY_POLICY_VERSION })}
      </Text>
    </Screen>
  );
}
