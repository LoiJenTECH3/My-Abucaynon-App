import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { Bell, BellOff, CalendarDays, Clock, MapPin } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Screen } from "@/components/ui/Screen";
import { ErrorState, LoadingState } from "@/components/ui/StateViews";
import { useProtectedAction } from "@/features/services/useProtectedAction";
import { ApiError, errorMessageKey } from "@/lib/api";
import { formatDate, formatTime } from "@/lib/format";
import { colors, radii, spacing, typography } from "@/theme";

import { useActivity, useToggleReminder } from "../api";

function Line({ icon: Icon, text }: { icon: typeof Clock; text: string }) {
  return (
    <View style={{ flexDirection: "row", gap: spacing.sm, alignItems: "center" }}>
      <Icon size={22} color={colors.primary} />
      <Text style={[typography.body, { color: colors["text-primary"], flex: 1 }]}>{text}</Text>
    </View>
  );
}

export function ActivityDetailScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const query = useActivity(id);
  const toggle = useToggleReminder();
  const guard = useProtectedAction("activities.remind");

  if (query.isPending) return <LoadingState fullScreen />;
  if (query.isError) {
    return <ErrorState fullScreen messageKey={errorMessageKey(query.error)} onRetry={() => void query.refetch()} />;
  }
  const a = query.data;

  const onToggle = () =>
    guard(
      () =>
        toggle.mutate(
          { id: a.id, remind: !a.remindMe },
          {
            onError: (err) => {
              if (err instanceof ApiError && err.code === "NOT_VERIFIED") router.push("/verify-at-hall?from=action");
            },
          },
        ),
      () => undefined,
    );

  return (
    <Screen edges={[]} onRefresh={() => void query.refetch()} refreshing={query.isRefetching}>
      {a.imageUrl ? (
        <Image
          source={{ uri: a.imageUrl }}
          style={{ width: "100%", aspectRatio: 16 / 9, borderRadius: radii.lg }}
          contentFit="cover"
          accessible={false}
        />
      ) : null}
      <Text accessibilityRole="header" style={[typography.title, { color: colors.navy }]}>
        {a.title}
      </Text>
      <Card style={{ gap: spacing.sm }}>
        <Line icon={CalendarDays} text={formatDate(a.startsAt)} />
        <Line icon={Clock} text={`${formatTime(a.startsAt)} – ${formatTime(a.endsAt)}`} />
        <Line icon={MapPin} text={a.venue} />
      </Card>
      <Text style={[typography.body, { color: colors["text-primary"], fontSize: 18, lineHeight: 28 }]}>{a.details}</Text>

      <View style={{ gap: spacing.xs }}>
        <Button
          variant={a.remindMe ? "secondary" : "primary"}
          icon={a.remindMe ? BellOff : Bell}
          label={a.remindMe ? t("activities.remindOff") : t("activities.remindOn")}
          loading={toggle.isPending}
          onPress={onToggle}
        />
        <Text accessibilityLiveRegion="polite" style={[typography.caption, { color: colors["text-secondary"], textAlign: "center" }]}>
          {a.remindMe ? t("activities.reminderOnHint") : t("activities.reminderHint")}
        </Text>
        {toggle.isError && !(toggle.error instanceof ApiError && toggle.error.code === "NOT_VERIFIED") ? (
          <ErrorState messageKey={errorMessageKey(toggle.error)} />
        ) : null}
      </View>
    </Screen>
  );
}
