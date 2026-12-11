import { Text, View } from "react-native";

import { colors, spacing, typography } from "@/theme";

/** One policy paragraph: "• " lines are bullets, "  – " lines are sub-bullets. */
export function PolicyLine({ line }: { line: string }) {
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
