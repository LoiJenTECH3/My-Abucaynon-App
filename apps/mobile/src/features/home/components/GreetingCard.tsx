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

/** "Magandang umaga, Juan!" + full name + verification badge. Opens the Profile tab. */
export function GreetingCard({ me, onPress }: { me: Me; onPress: () => void }) {
  const { t } = useTranslation();
  const p = me.profile;
  const firstName = p?.firstName ?? "";
  const fullName = p ? [p.firstName, p.middleName, p.lastName, p.suffix].filter(Boolean).join(" ") : (me.email ?? "");
  const greeting = t(greetingKey(manilaHour()), { name: firstName || t("home.greeting.fallbackName") });

  return (
    <PressableCard
      accessibilityLabel={`${greeting} ${fullName}. ${me.role === "resident" ? "" : `${t(`roles.${me.role}`)}. `}${t(`verification.${verificationState(me)}`)}`}
      accessibilityHint={t("home.openProfile")}
      onPress={onPress}
      style={{ flexDirection: "row", alignItems: "center", gap: spacing.md, padding: spacing.md }}
    >
      <Avatar initials={initialsFrom(fullName, me.email ?? "")} size={56} />
      <View style={{ flex: 1, gap: spacing.xs }}>
        <Text style={[typography.sectionTitle, { color: colors.navy }]}>{greeting}</Text>
        <Text style={[typography.body, { color: colors["text-primary"] }]} numberOfLines={2}>
          {fullName}
        </Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.xs }}>
          <RoleBadge role={me.role} size="sm" />
          <VerificationBadge state={verificationState(me)} size="sm" />
        </View>
      </View>
      <ChevronRight size={24} color={colors["text-secondary"]} />
    </PressableCard>
  );
}
