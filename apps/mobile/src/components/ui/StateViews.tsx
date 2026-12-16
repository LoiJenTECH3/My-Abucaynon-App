import { router, useCanGoBack } from "expo-router";
import { ArrowLeft, CircleAlert, Inbox, RotateCcw, RotateCw, type LucideIcon } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { restartApp } from "@/lib/restart";
import { colors, radii, spacing, typography } from "@/theme";

import { Button } from "./Button";
import { DEVELOPER_LOGO, Spinner } from "./Spinner";

/** The splash-style spinner (with the developer logo) and a spoken label (polite live region). */
export function LoadingState({ label, fullScreen = false }: { label?: string; fullScreen?: boolean }) {
  const { t } = useTranslation();
  const text = label ?? t("states.loading");
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={text}
      accessibilityLiveRegion="polite"
      style={{
        alignItems: "center",
        justifyContent: "center",
        gap: spacing.sm,
        paddingVertical: spacing.lg,
        ...(fullScreen ? { flex: 1, backgroundColor: colors.surface } : {}),
      }}
    >
      <Spinner size={64} stroke={5} logo={DEVELOPER_LOGO} />
      <Text style={[typography.body, { color: colors["text-secondary"] }]}>{text}</Text>
    </View>
  );
}

export function EmptyState({
  title,
  body,
  icon: Icon = Inbox,
  actionLabel,
  onAction,
}: {
  title: string;
  body?: string;
  icon?: LucideIcon;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View
      style={{
        alignItems: "center",
        gap: spacing.sm,
        padding: spacing.lg,
        backgroundColor: colors.background,
        borderRadius: radii.lg,
        borderWidth: 1,
        borderColor: colors.border,
      }}
    >
      <View
        accessible={false}
        style={{
          width: 56,
          height: 56,
          borderRadius: 28,
          backgroundColor: colors["primary-surface"],
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon size={28} color={colors.primary} strokeWidth={2} />
      </View>
      <Text style={[typography.sectionTitle, { color: colors["text-primary"], textAlign: "center" }]}>{title}</Text>
      {body ? (
        <Text style={[typography.body, { color: colors["text-secondary"], textAlign: "center" }]}>{body}</Text>
      ) : null}
      {actionLabel && onAction ? <Button variant="secondary" label={actionLabel} onPress={onAction} /> : null}
    </View>
  );
}

/**
 * Plain-language error. Always offers a way out:
 * - Try again (when the caller can retry),
 * - Go back (when there is a previous screen),
 * - Restart app (full-screen errors, or when `showRestart` is set).
 * Inline section errors (e.g. one card on Home) show only Try again, so a
 * dropped connection doesn't fill the screen with restart buttons.
 */
export function ErrorState({
  messageKey,
  onRetry,
  fullScreen = false,
  showRestart = fullScreen,
}: {
  messageKey?: string;
  onRetry?: () => void;
  fullScreen?: boolean;
  showRestart?: boolean;
}) {
  const { t } = useTranslation();
  const historyCanGoBack = useCanGoBack();
  const canGoBack = fullScreen && historyCanGoBack;
  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={{
        gap: spacing.md,
        padding: spacing.md,
        backgroundColor: colors["error-surface"],
        borderRadius: radii.lg,
        ...(fullScreen ? { margin: spacing.md, marginTop: "30%" } : {}),
      }}
    >
      <View style={{ flexDirection: "row", gap: spacing.sm, alignItems: "flex-start" }}>
        <CircleAlert size={24} color={colors.error} strokeWidth={2.25} />
        <View style={{ flex: 1, gap: spacing.xs }}>
          <Text style={[typography.sectionTitle, { color: colors.error }]}>{t("states.errorTitle")}</Text>
          <Text style={[typography.body, { color: colors["text-primary"] }]}>
            {t(messageKey ?? "errors.internal", { defaultValue: t("errors.internal") })}
          </Text>
        </View>
      </View>
      {onRetry ? <Button variant="secondary" icon={RotateCw} label={t("states.retry")} onPress={onRetry} /> : null}
      {canGoBack ? <Button variant="secondary" icon={ArrowLeft} label={t("states.goBack")} onPress={() => router.back()} /> : null}
      {showRestart ? <Button variant="text" icon={RotateCcw} label={t("states.restart")} onPress={restartApp} /> : null}
    </View>
  );
}
