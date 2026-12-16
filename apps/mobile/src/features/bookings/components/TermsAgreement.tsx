import { router } from "expo-router";
import { Check, FileText } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View } from "react-native";

import { colors, radii, spacing, typography } from "@/theme";

/**
 * "I have read and agree to the Booking and Rental Terms" checkbox with a link to
 * read them. The reservation can't be sent until it is ticked.
 */
export function TermsAgreement({ agreed, onChange }: { agreed: boolean; onChange: (agreed: boolean) => void }) {
  const { t } = useTranslation();
  return (
    <View
      style={{
        gap: spacing.xs,
        padding: spacing.sm,
        borderRadius: radii.lg,
        borderWidth: 1.5,
        borderColor: agreed ? colors.primary : colors["field-border"],
        backgroundColor: agreed ? colors["primary-surface"] : colors.background,
      }}
    >
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: agreed }}
        accessibilityLabel={t("bookingTerms.agree")}
        onPress={() => onChange(!agreed)}
        cssInterop={false}
        style={{ minHeight: 48, flexDirection: "row", alignItems: "center", gap: spacing.sm }}
      >
        <View
          style={{
            width: 28,
            height: 28,
            borderRadius: 7,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: agreed ? colors.primary : colors.background,
            borderWidth: agreed ? 0 : 2,
            borderColor: colors["field-border"],
          }}
        >
          {agreed ? <Check size={20} color="#FFFFFF" strokeWidth={3} /> : null}
        </View>
        <Text style={[typography.body, { flex: 1, color: colors["text-primary"] }]}>{t("bookingTerms.agree")}</Text>
      </Pressable>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={t("bookingTerms.read")}
        onPress={() => router.push("/services/bookings/terms")}
        cssInterop={false}
        style={({ pressed }) => ({
          minHeight: 48,
          flexDirection: "row",
          alignItems: "center",
          gap: spacing.xs,
          paddingLeft: 36,
          opacity: pressed ? 0.6 : 1,
        })}
      >
        <FileText size={20} color={colors.link} />
        <Text style={[typography.label, { color: colors.link, textDecorationLine: "underline" }]}>{t("bookingTerms.read")}</Text>
      </Pressable>
      {!agreed ? (
        <Text style={[typography.caption, { color: colors["text-secondary"], paddingLeft: 36 }]}>{t("bookingTerms.required")}</Text>
      ) : null}
    </View>
  );
}
