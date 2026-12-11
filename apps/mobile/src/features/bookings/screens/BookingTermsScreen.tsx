import { BOOKING_TERMS_VERSION } from "@abucaynon/shared";
import { useTranslation } from "react-i18next";
import { Text } from "react-native";

import { Card } from "@/components/ui/Card";
import { PolicyLine } from "@/components/ui/PolicyLine";
import { Screen } from "@/components/ui/Screen";
import { formatDate } from "@/lib/format";
import { colors, spacing, typography } from "@/theme";

const SECTIONS = ["reservation", "payment", "court", "equipment", "care", "cancellation", "barangay", "agreement"] as const;

/**
 * Booking and Rental Terms for the Covered Court and equipment. Residents agree to
 * them on every reservation (the API stores BOOKING_TERMS_VERSION); bump that
 * version when this text changes. Draft until the barangay approves it.
 */
export function BookingTermsScreen() {
  const { t } = useTranslation();
  return (
    <Screen edges={[]}>
      <Text style={[typography.caption, { color: colors["text-secondary"] }]}>
        {t("bookingTerms.effective", {
          date: formatDate(`${BOOKING_TERMS_VERSION}T00:00:00+08:00`),
          version: BOOKING_TERMS_VERSION,
        })}
      </Text>
      <Text style={[typography.body, { color: colors["text-primary"] }]}>{t("bookingTerms.intro")}</Text>
      {SECTIONS.map((key) => (
        <Card key={key} style={{ gap: spacing.sm }}>
          <Text accessibilityRole="header" style={[typography.sectionTitle, { color: colors.navy }]}>
            {t(`bookingTerms.sections.${key}.title`)}
          </Text>
          {t(`bookingTerms.sections.${key}.body`)
            .split("\n")
            .map((line, i) => (
              <PolicyLine key={i} line={line} />
            ))}
        </Card>
      ))}
    </Screen>
  );
}
