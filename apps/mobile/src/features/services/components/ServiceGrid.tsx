import { useWindowDimensions, View } from "react-native";

import { spacing } from "@/theme";

import { SERVICES } from "../catalog";
import { ServiceCard } from "./ServiceCard";

/**
 * Two rows of three on phones. With large system text (font scale ≥ 1.3) or a
 * narrow screen it switches to two columns so titles never get clipped.
 */
export function ServiceGrid({ showDescription = true }: { showDescription?: boolean }) {
  const { width, fontScale } = useWindowDimensions();
  const columns = fontScale >= 1.3 || width < 360 ? 2 : 3;
  const rows: (typeof SERVICES)[] = [];
  for (let i = 0; i < SERVICES.length; i += columns) rows.push(SERVICES.slice(i, i + columns));
  return (
    <View style={{ gap: spacing.sm + 2 }}>
      {rows.map((row) => (
        <View key={row.map((s) => s.key).join()} style={{ flexDirection: "row", gap: spacing.sm + 2 }}>
          {row.map((service) => (
            <ServiceCard key={service.key} service={service} showDescription={showDescription} />
          ))}
          {row.length < columns
            ? Array.from({ length: columns - row.length }, (_, i) => <View key={i} style={{ flex: 1 }} />)
            : null}
        </View>
      ))}
    </View>
  );
}
