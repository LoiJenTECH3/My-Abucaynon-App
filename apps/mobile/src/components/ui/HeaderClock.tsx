import { TIMEZONE } from "@abucaynon/shared";
import { Clock } from "lucide-react-native";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { colors, fontFamily, radii, spacing } from "@/theme";

/**
 * Live digital clock (Asia/Manila) for the blue desktop banner: "10:42:15 AM"
 * with the weekday and date under it, on a frosted tile. Ticks once a second on
 * the device; it never calls the server.
 */
export function HeaderClock() {
  const { t, i18n } = useTranslation();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const locale = i18n.language === "fil" ? "fil-PH" : "en-PH";
  const time = new Intl.DateTimeFormat(locale, { timeZone: TIMEZONE, hour: "numeric", minute: "2-digit", second: "2-digit" }).format(now);
  const date = new Intl.DateTimeFormat(locale, { timeZone: TIMEZONE, weekday: "long", month: "long", day: "numeric", year: "numeric" }).format(now);

  return (
    <View
      accessible
      accessibilityLabel={t("staff.web.clockA11y", { time, date })}
      style={{
        alignItems: "flex-end",
        gap: 2,
        paddingVertical: spacing.sm,
        paddingHorizontal: spacing.md,
        borderRadius: radii.lg,
        backgroundColor: "rgba(255,255,255,0.12)",
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.22)",
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.xs }}>
        <Clock size={20} color={colors.accent} />
        <Text
          style={{
            fontFamily: fontFamily.poppinsBold,
            fontSize: 26,
            lineHeight: 32,
            color: "#FFFFFF",
            fontVariant: ["tabular-nums"],
          }}
        >
          {time}
        </Text>
      </View>
      <Text style={{ fontFamily: fontFamily.interMedium, fontSize: 13, lineHeight: 18, color: "#E3EDFF" }}>{date}</Text>
    </View>
  );
}
