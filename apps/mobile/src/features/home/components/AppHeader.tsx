import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { NotificationBadge } from "@/components/ui/NotificationBadge";
import { authImages } from "@/features/auth/assets";
import { colors, fontFamily, radii, spacing } from "@/theme";
import { cardShadow } from "@/theme/elevation";

/** Deep blue banner, darker at the top-left; white text stays well above AA on every stop. */
const BANNER: [string, string, string] = ["#0A3A8C", "#1257B8", "#1C6FD1"];
const RADIUS = radii.lg + 8;

/** Seal image size. With its white and gold rings the seal is about 118pt across. */
const SEAL = 100;
/** Bell button size (NotificationBadge) plus the space kept clear beside it. */
const BELL_SPACE = 52 + spacing.xs;

/**
 * Compact Home header: a rounded deep-blue banner with the barangay seal on the
 * left in a white-and-gold ring, the app name and tagline beside it, and a
 * frosted bell in the top-right corner. Short enough that the greeting and all
 * six Services still fit on one phone screen.
 * The staff web reuses it with its own `title`, `subtitle` and `right` content
 * (e.g. the hall's open/closed chip), so both areas share one look.
 */
export function AppHeader({
  unread,
  onBellPress,
  title,
  subtitle,
  right,
  slim = false,
}: {
  unread: number;
  onBellPress: () => void;
  title?: string;
  subtitle?: string;
  right?: ReactNode;
  /** Shorter banner (smaller seal, one-line subtitle) for tab pages other than Home. */
  slim?: boolean;
}) {
  const { t } = useTranslation();
  const seal = slim ? 52 : SEAL;

  return (
    <View style={[{ borderRadius: RADIUS }, cardShadow, { elevation: 6 }]}>
      <LinearGradient
        colors={BANNER}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{
          borderRadius: RADIUS,
          overflow: "hidden",
          flexDirection: "row",
          alignItems: "center",
          gap: slim ? spacing.sm + 4 : spacing.md,
          padding: slim ? spacing.sm + 2 : spacing.sm + 6,
          paddingBottom: slim ? spacing.sm + 6 : spacing.sm + 10,
        }}
      >
        {/* Decoration only: a glossy top sheen, two soft rings and a gold bottom edge. */}
        <LinearGradient
          pointerEvents="none"
          colors={["rgba(255,255,255,0.16)", "rgba(255,255,255,0)"]}
          style={{ position: "absolute", top: 0, left: 0, right: 0, height: "55%" }}
        />
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            width: 240,
            height: 240,
            borderRadius: 120,
            bottom: -150,
            right: -60,
            backgroundColor: "rgba(255,255,255,0.07)",
          }}
        />
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            width: 150,
            height: 150,
            borderRadius: 75,
            top: -95,
            left: 70,
            backgroundColor: "rgba(255,255,255,0.06)",
          }}
        />
        <View
          pointerEvents="none"
          style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 4, backgroundColor: colors.accent }}
        />

        {/* Seal in a gold ring with a white inner ring. */}
        <View
          style={{
            padding: 3,
            borderRadius: 999,
            backgroundColor: colors.accent,
            shadowColor: "#04173D",
            shadowOpacity: 0.4,
            shadowRadius: 12,
            shadowOffset: { width: 0, height: 5 },
            elevation: 8,
          }}
        >
          <View style={{ padding: 4, borderRadius: 999, backgroundColor: "#FFFFFF" }}>
            <Image
              source={authImages.logo}
              style={{ width: seal, height: seal }}
              contentFit="contain"
              accessibilityLabel={t("splash.logoLabel")}
            />
          </View>
        </View>

        <View style={{ flex: 1, gap: slim ? spacing.xs : spacing.xs + 2, paddingRight: right ? 0 : BELL_SPACE }}>
          <Text
            accessibilityRole="header"
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.75}
            style={{ fontFamily: fontFamily.poppinsBold, fontSize: slim ? 20 : 22, lineHeight: slim ? 26 : 29, color: "#FFFFFF" }}
          >
            {title ?? t("common.appName")}
          </Text>
          {/* Short gold rule between the name and the tagline. */}
          <View style={{ width: 36, height: 3, borderRadius: 2, backgroundColor: colors.accent }} />
          <Text
            numberOfLines={slim ? 1 : undefined}
            style={{ fontFamily: fontFamily.interMedium, fontSize: slim ? 14 : 15, lineHeight: slim ? 19 : 20, color: "#E3EDFF" }}
          >
            {subtitle ?? t("home.tagline")}
          </Text>
        </View>
        {right ? <View style={{ marginRight: BELL_SPACE }}>{right}</View> : null}

        {/* Bell pinned to the top-right corner. */}
        <View style={{ position: "absolute", top: spacing.sm + 2, right: spacing.sm + 2 }}>
          <NotificationBadge count={unread} onPress={onBellPress} tone="glass" />
        </View>
      </LinearGradient>
    </View>
  );
}
