import type { ErrorBoundaryProps } from "expo-router";
import { router, useCanGoBack } from "expo-router";
import { ArrowLeft, RotateCcw, RotateCw, TriangleAlert } from "lucide-react-native";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "@/components/ui/Button";
import { restartApp } from "@/lib/restart";
import { Sentry } from "@/lib/sentry";
import { colors, radii, spacing, typography } from "@/theme";

/**
 * Shown when a screen crashes while rendering (expo-router ErrorBoundary).
 * Offers Try again, Go back and Restart app. The error goes to Sentry, never
 * on screen: it can contain resident data.
 */
export function CrashScreen({ error, retry }: ErrorBoundaryProps) {
  const { t } = useTranslation();
  const canGoBack = useCanGoBack();

  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surface }} edges={["top", "bottom", "left", "right"]}>
      <View style={{ flex: 1, justifyContent: "center", padding: spacing.lg, gap: spacing.md }}>
        <View
          style={{
            alignSelf: "center",
            width: 80,
            height: 80,
            borderRadius: 40,
            backgroundColor: colors["error-surface"],
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <TriangleAlert size={42} color={colors.error} strokeWidth={2} />
        </View>
        <Text accessibilityRole="header" style={[typography.title, { color: colors.navy, textAlign: "center" }]}>
          {t("states.crashTitle")}
        </Text>
        <Text style={[typography.body, { color: colors["text-primary"], textAlign: "center" }]}>
          {t("states.crashBody")}
        </Text>
        <View style={{ gap: spacing.sm, padding: spacing.md, borderRadius: radii.lg, backgroundColor: colors.background }}>
          <Button icon={RotateCw} label={t("states.retry")} onPress={() => void retry()} />
          {canGoBack ? (
            <Button variant="secondary" icon={ArrowLeft} label={t("states.goBack")} onPress={() => router.back()} />
          ) : null}
          <Button variant="secondary" icon={RotateCcw} label={t("states.restart")} onPress={restartApp} />
        </View>
      </View>
    </SafeAreaView>
  );
}
