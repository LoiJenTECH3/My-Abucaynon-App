import { Image } from "expo-image";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { NotificationBadge } from "@/components/ui/NotificationBadge";
import { authImages } from "@/features/auth/assets";
import { colors, fontFamily, spacing, typography } from "@/theme";

/** Seal, app name, tagline and the notification bell. */
export function AppHeader({ unread, onBellPress }: { unread: number; onBellPress: () => void }) {
  const { t } = useTranslation();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm + 4 }}>
      <Image
        source={authImages.logoSmall}
        style={{ width: 60, height: 60 }}
        contentFit="contain"
        accessibilityLabel={t("splash.logoLabel")}
      />
      <View style={{ flex: 1 }}>
        <Text
          accessibilityRole="header"
          style={{ fontFamily: fontFamily.poppinsBold, fontSize: 21, lineHeight: 27, color: colors.navy }}
        >
          {t("common.appName")}
        </Text>
        <Text style={[typography.caption, { fontSize: 14, lineHeight: 19, color: colors["navy-soft"] }]}>
          {t("home.tagline")}
        </Text>
      </View>
      <NotificationBadge count={unread} onPress={onBellPress} />
    </View>
  );
}
