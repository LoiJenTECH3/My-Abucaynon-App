import { router } from "expo-router";
import { useTranslation } from "react-i18next";
import { Text } from "react-native";

import { IconTile } from "@/components/ui/IconTile";
import { PressableCard } from "@/components/ui/PressableCard";
import { colors, spacing, typography } from "@/theme";

import type { Service } from "../catalog";

/** One service tile: icon, title and a short description; the whole card is the button. */
export function ServiceCard({ service, showDescription = true }: { service: Service; showDescription?: boolean }) {
  const { t } = useTranslation();
  const title = t(`services.${service.key}.title`);
  const description = t(`services.${service.key}.short`);
  const singleWord = !title.trim().includes(" ");
  return (
    <PressableCard
      accessibilityLabel={title}
      accessibilityHint={description}
      onPress={() => router.push(service.href)}
      containerStyle={{ flex: 1 }}
      style={{ minHeight: 120, padding: spacing.sm + 2, alignItems: "center", gap: spacing.xs + 2 }}
    >
      <IconTile icon={service.icon} color={service.color} tint={service.tint} size={52} />
      {/* A single long word ("Announcements") would otherwise break mid-word in a narrow tile:
          keep it on one line and let it shrink to fit. Longer titles wrap, up to 3 lines. */}
      <Text
        numberOfLines={singleWord ? 1 : 3}
        adjustsFontSizeToFit
        minimumFontScale={0.7}
        style={[typography.label, { color: colors.navy, textAlign: "center", lineHeight: 19, alignSelf: "stretch" }]}
      >
        {title}
      </Text>
      {showDescription ? (
        <Text style={[typography.caption, { fontSize: 13, lineHeight: 17, color: colors["text-secondary"], textAlign: "center" }]}>
          {description}
        </Text>
      ) : null}
    </PressableCard>
  );
}
