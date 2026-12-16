import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { Card } from "@/components/ui/Card";
import { Screen } from "@/components/ui/Screen";
import { colors, spacing, typography } from "@/theme";

const SECTIONS = ["use", "account", "conduct", "services", "changes"] as const;

/** Terms of Service shown from Sign Up. Draft text until the barangay and adviser approve it. */
export function TermsScreen() {
  const { t } = useTranslation();
  return (
    <Screen edges={["bottom"]}>
      <Text style={[typography.body, { color: colors["text-secondary"] }]}>{t("terms.intro")}</Text>
      <Card style={{ gap: spacing.md }}>
        {SECTIONS.map((key) => (
          <View key={key} style={{ gap: spacing.xs }}>
            <Text accessibilityRole="header" style={[typography.sectionTitle, { color: colors.navy, fontSize: 17 }]}>
              {t(`terms.sections.${key}.title`)}
            </Text>
            <Text style={[typography.body, { color: colors["text-primary"] }]}>{t(`terms.sections.${key}.body`)}</Text>
          </View>
        ))}
      </Card>
    </Screen>
  );
}
