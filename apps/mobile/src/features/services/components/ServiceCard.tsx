import { router } from "expo-router";
import { useTranslation } from "react-i18next";
import { Text } from "react-native";

import { IconTile } from "@/components/ui/IconTile";
import { PressableCard } from "@/components/ui/PressableCard";
import { colors, spacing, typography } from "@/theme";

import type { Service } from "../catalog";

export const TILE_PADDING = spacing.sm;

/** One service tile: icon, title and a short description; the whole card is the button. */
export function ServiceCard({
  service,
  showDescription = true,
  titleSize = typography.label.fontSize,
  iconSize = 52,
}: {
  service: Service;
  showDescription?: boolean;
  /** Shared by every tile in the grid so all titles match. */
  titleSize?: number;
  iconSize?: number;
}) {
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
      style={{ minHeight: 92, padding: TILE_PADDING, alignItems: "center", gap: spacing.xs }}
    >
      <IconTile icon={service.icon} color={service.color} tint={service.tint} size={iconSize} />
      {/* Titles wrap between words, up to 3 lines. A one-word title ("Announcements") stays on
          one line and shrinks only as much as it needs to fit the tile. */}
      <Text
        numberOfLines={singleWord ? 1 : 3}
        adjustsFontSizeToFit={singleWord}
        minimumFontScale={0.6}
        style={[
          typography.label,
          { fontSize: titleSize, lineHeight: Math.round(titleSize * 1.3), color: colors.navy, textAlign: "center", alignSelf: "stretch" },
        ]}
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
