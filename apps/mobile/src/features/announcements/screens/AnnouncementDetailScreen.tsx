import { Image } from "expo-image";
import { useLocalSearchParams } from "expo-router";
import { Megaphone, Pin, Siren } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { Screen } from "@/components/ui/Screen";
import { ErrorState, LoadingState } from "@/components/ui/StateViews";
import { StatusChip } from "@/components/ui/StatusChip";
import { errorMessageKey } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { colors, radii, spacing, typography } from "@/theme";

import { useAnnouncement } from "../api";

export function AnnouncementDetailScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const query = useAnnouncement(id);

  if (query.isPending) return <LoadingState fullScreen />;
  if (query.isError) {
    return <ErrorState fullScreen messageKey={errorMessageKey(query.error)} onRetry={() => void query.refetch()} />;
  }
  const a = query.data;
  return (
    <Screen edges={[]} onRefresh={() => void query.refetch()} refreshing={query.isRefetching}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
        {a.urgent ? <StatusChip tone="error" icon={Siren} label={t("announcements.urgent")} /> : null}
        {a.pinned ? <StatusChip tone="primary" icon={Pin} label={t("announcements.pinned")} /> : null}
        <StatusChip tone="neutral" icon={Megaphone} label={t(`announcements.categories.${a.category}`)} />
      </View>
      <Text accessibilityRole="header" style={[typography.title, { color: colors.navy }]}>
        {a.title}
      </Text>
      <Text style={[typography.caption, { color: colors["text-secondary"] }]}>
        {t("announcements.postedOn", { date: formatDate(a.publishedAt) })}
      </Text>
      {a.imageUrl ? (
        <Image
          source={{ uri: a.imageUrl }}
          style={{ width: "100%", aspectRatio: 16 / 9, borderRadius: radii.lg }}
          contentFit="cover"
          accessibilityIgnoresInvertColors
          accessible={false}
        />
      ) : null}
      <Text style={[typography.body, { color: colors["text-primary"], fontSize: 18, lineHeight: 28 }]}>{a.body}</Text>
    </Screen>
  );
}
