import type { Me } from "@abucaynon/shared";
import { ChevronRight } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { PressableCard } from "@/components/ui/PressableCard";
import { Avatar, initialsFrom } from "@/components/ui/Avatar";
import { RoleBadge } from "@/components/ui/RoleBadge";
import { VerificationBadge } from "@/components/ui/VerificationBadge";
import { manilaHour } from "@/lib/format";
import { verificationState } from "@/features/me/verification";
import { colors, spacing, typography } from "@/theme";

function greetingKey(hour: number) {
  if (hour < 12) return "home.greeting.morning";
  if (hour < 18) return "home.greeting.afternoon";
  return "home.greeting.evening";
}

/**
 * Home's account tile: avatar, a short greeting ("Good morning"), the name on
 * its own line (shrinks to fit); under them, across the whole tile, the role
 * and verification chips side by side with their full wording. Opens the Profile tab.
 */
export function GreetingCard({ me, onPress }: { me: Me; onPress: () => void }) {
  const { t } = useTranslation();
  const p = me.profile;
  const fullName = p ? [p.firstName, p.middleName, p.lastName, p.suffix].filter(Boolean).join(" ") : (me.email ?? "");
  // The tile shows first and last name (no middle name) so it fits; the spoken label has the full name.
  const shownName = p ? [p.firstName, p.lastName, p.suffix].filter(Boolean).join(" ") : (me.email ?? t("home.greeting.fallbackName"));
  const key = greetingKey(manilaHour());
  const greeting = t(key, { name: p?.firstName || t("home.greeting.fallbackName") });

  return (
    <PressableCard
      accessibilityLabel={`${greeting} ${fullName}. ${t(`roles.${me.role}`)}. ${t(`verification.${verificationState(me)}`)}`}
      accessibilityHint={t("home.openProfile")}
      onPress={onPress}
      style={{ gap: spacing.sm, paddingVertical: spacing.sm + 2, paddingHorizontal: spacing.md }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm + 4 }}>
        <Avatar initials={initialsFrom(fullName, me.email ?? "")} size={44} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text numberOfLines={1} style={[typography.label, { fontSize: 13, lineHeight: 17, color: colors["text-secondary"] }]}>
            {t(key.replace("greeting.", "greeting.short."))}
          </Text>
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.7}
            style={[typography.sectionTitle, { fontSize: 18, lineHeight: 23, color: colors.navy }]}
          >
            {shownName}
          </Text>
        </View>
        <ChevronRight size={24} color={colors["text-secondary"]} />
      </View>
      {/* Full tile width, so both chips show their whole wording side by side. Only with
          very large system text does the second chip move to a new line (never cut off). */}
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: spacing.xs }}>
        <RoleBadge role={me.role} size="sm" />
        <VerificationBadge state={verificationState(me)} size="sm" />
      </View>
    </PressableCard>
  );
}
