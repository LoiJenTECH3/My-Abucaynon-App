import { router } from "expo-router";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View } from "react-native";

import { colors, radii, spacing, typography } from "@/theme";

import type { Service } from "../catalog";

/** One service tile: icon, title and a short description; the whole card is the button. */
export function ServiceCard({ service, showDescription = true }: { service: Service; showDescription?: boolean }) {
  const { t } = useTranslation();
  const Icon = service.icon;
  const title = t(`services.${service.key}.title`);
  const description = t(`services.${service.key}.short`);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={description}
      onPress={() => router.push(service.href)}
      cssInterop={false}
      style={({ pressed }) => ({
        flex: 1,
        minHeight: 120,
        borderRadius: radii.lg,
        borderWidth: 1,
        borderColor: pressed ? colors["primary-light"] : colors.border,
        backgroundColor: pressed ? colors["primary-surface"] : colors.background,
        padding: spacing.sm + 2,
        alignItems: "center",
        gap: spacing.xs + 2,
        shadowColor: "#0D47A1",
        shadowOpacity: 0.07,
        shadowRadius: 8,
        shadowOffset: { width: 0, height: 2 },
        elevation: 2,
      })}
    >
      <View
        style={{
          width: 52,
          height: 52,
          borderRadius: 16,
          backgroundColor: service.tint,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon size={28} color={service.color} strokeWidth={2.25} />
      </View>
      <Text style={[typography.label, { color: colors.navy, textAlign: "center", lineHeight: 19 }]}>{title}</Text>
      {showDescription ? (
        <Text style={[typography.caption, { fontSize: 13, lineHeight: 17, color: colors["text-secondary"], textAlign: "center" }]}>
          {description}
        </Text>
      ) : null}
    </Pressable>
  );
}
