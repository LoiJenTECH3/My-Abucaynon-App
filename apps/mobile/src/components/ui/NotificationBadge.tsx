import { Bell } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View } from "react-native";

import { badgeCount } from "@/lib/format";
import { colors, fontFamily } from "@/theme";

/**
 * Bell button with an unread count bubble ("9+" above nine). `tone="glass"` is a
 * frosted white circle with a white bell, for dark banners.
 */
export function NotificationBadge({
  count,
  onPress,
  tone = "light",
}: {
  count: number;
  onPress: () => void;
  tone?: "light" | "glass";
}) {
  const glass = tone === "glass";
  const { t } = useTranslation();
  const text = badgeCount(count);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={text ? t("notifications.bellUnread", { count }) : t("notifications.bell")}
      onPress={onPress}
      cssInterop={false}
      style={({ pressed }) => ({
        width: 52,
        height: 52,
        borderRadius: 26,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: glass
          ? pressed
            ? "rgba(255,255,255,0.32)"
            : "rgba(255,255,255,0.18)"
          : pressed
            ? colors["primary-surface"]
            : colors.background,
        borderWidth: 1,
        borderColor: glass ? "rgba(255,255,255,0.35)" : colors.border,
      })}
    >
      <Bell size={26} color={glass ? "#FFFFFF" : colors.primary} strokeWidth={2.25} />
      {text ? (
        <View
          style={{
            position: "absolute",
            top: 4,
            right: 3,
            minWidth: 22,
            height: 22,
            paddingHorizontal: 4,
            borderRadius: 11,
            backgroundColor: colors.error,
            borderWidth: 2,
            borderColor: colors.background,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Text allowFontScaling={false} style={{ color: "#FFFFFF", fontFamily: fontFamily.interBold, fontSize: 11 }}>
            {text}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}
