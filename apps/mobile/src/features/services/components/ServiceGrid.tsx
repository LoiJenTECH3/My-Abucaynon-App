import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useWindowDimensions, View } from "react-native";

import { spacing, typography } from "@/theme";

import { SERVICES } from "../catalog";
import { ServiceCard, TILE_PADDING } from "./ServiceCard";

const GAP = spacing.sm;
/** Poppins Medium is wide: about 0.62em per character, with room to spare. */
const CHAR_WIDTH = 0.6;

/**
 * Three columns by two rows (3x2). With large system text (font scale ≥ 1.3) or a
 * very narrow screen it switches to two columns so titles never get clipped.
 * Every title uses one size: the size at which the longest single word
 * (e.g. "Announcements") fits its tile, so no tile looks smaller than the rest.
 */
export function ServiceGrid({ showDescription = true }: { showDescription?: boolean }) {
  const { t } = useTranslation();
  const { width, fontScale } = useWindowDimensions();
  const [gridWidth, setGridWidth] = useState(0);
  const columns = fontScale >= 1.3 || width < 360 ? 2 : 3;
  const rows: (typeof SERVICES)[] = [];
  for (let i = 0; i < SERVICES.length; i += columns) rows.push(SERVICES.slice(i, i + columns));

  const longestWord = Math.max(
    ...SERVICES.flatMap((s) => t(`services.${s.key}.title`).split(/\s+/).map((w) => w.length)),
  );
  const inner = (gridWidth - GAP * (columns - 1)) / columns - TILE_PADDING * 2 - 2;
  // The icon scales with the tile (about 40% of its inner width), between 36 and 44.
  const iconSize = gridWidth > 0 ? Math.max(36, Math.min(44, Math.round(inner * 0.4))) : 44;
  const titleSize =
    gridWidth > 0
      ? Math.max(11, Math.min(typography.label.fontSize, Math.floor(inner / (longestWord * CHAR_WIDTH * fontScale))))
      : typography.label.fontSize;

  return (
    <View style={{ gap: GAP }} onLayout={(e) => setGridWidth(e.nativeEvent.layout.width)}>
      {rows.map((row) => (
        <View key={row.map((s) => s.key).join()} style={{ flexDirection: "row", gap: GAP }}>
          {row.map((service) => (
            <ServiceCard key={service.key} service={service} showDescription={showDescription} titleSize={titleSize} iconSize={iconSize} />
          ))}
          {row.length < columns
            ? Array.from({ length: columns - row.length }, (_, i) => <View key={i} style={{ flex: 1 }} />)
            : null}
        </View>
      ))}
    </View>
  );
}
