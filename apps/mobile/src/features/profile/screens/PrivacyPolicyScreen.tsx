import { DPO_EMAIL, PRIVACY_POLICY_EFFECTIVE, PRIVACY_POLICY_VERSION } from "@abucaynon/shared";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { Card } from "@/components/ui/Card";
import { Screen } from "@/components/ui/Screen";
import { formatDate } from "@/lib/format";
import { colors, spacing, typography } from "@/theme";

/** Same order as the policy (RA 10173 + App Store Guideline 5.1.1). docs/PRIVACY_POLICY.md mirrors the English text. */
const SECTIONS = [
  "controller",
  "collect",
  "sensitive",
  "use",
  "basis",
  "share",
  "abroad",
  "keep",
  "security",
  "rights",
  "delete",
  "permissions",
  "children",
  "changes",
  "contact",
] as const;

/** One policy paragraph: "• " lines are bullets, "  – " lines are sub-bullets. */
function PolicyLine({ line }: { line: string }) {
  const text = [typography.body, { color: colors["text-primary"], flexShrink: 1 }];
  if (line.startsWith("• ") || line.startsWith("  – ")) {
    const sub = line.startsWith("  – ");
    return (
      <View style={{ flexDirection: "row", gap: spacing.sm, paddingLeft: sub ? spacing.lg : 0 }}>
        <Text style={text} accessible={false}>
          {sub ? "–" : "•"}
        </Text>
        <Text style={text}>{line.slice(sub ? 4 : 2)}</Text>
      </View>
    );
  }
  return <Text style={text}>{line}</Text>;
}

/**
 * The full Privacy Policy. Public (linked from Sign Up and Consent, no sign-in
 * needed) and in Profile. Bump PRIVACY_POLICY_VERSION when this text changes.
 */
export function PrivacyPolicyScreen() {
  const { t } = useTranslation();
  return (
    <Screen edges={[]}>
      <Text style={[typography.caption, { color: colors["text-secondary"] }]}>
        {t("privacyPolicy.effective", {
          date: formatDate(`${PRIVACY_POLICY_EFFECTIVE}T00:00:00+08:00`),
          version: PRIVACY_POLICY_VERSION,
        })}
      </Text>
      <Text style={[typography.body, { color: colors["text-primary"] }]}>{t("privacyPolicy.intro")}</Text>
      {SECTIONS.map((key) => (
        <Card key={key} style={{ gap: spacing.sm }}>
          <Text accessibilityRole="header" style={[typography.sectionTitle, { color: colors.navy }]}>
            {t(`privacyPolicy.sections.${key}.title`)}
          </Text>
          {t(`privacyPolicy.sections.${key}.body`)
            .split("\n")
            .map((line, i) => (
              <PolicyLine key={i} line={line} />
            ))}
          {key === "contact" && DPO_EMAIL ? (
            <Text selectable style={[typography.body, { color: colors["text-primary"] }]}>
              {t("privacyPolicy.dpoEmail", { email: DPO_EMAIL })}
            </Text>
          ) : null}
        </Card>
      ))}
    </Screen>
  );
}
