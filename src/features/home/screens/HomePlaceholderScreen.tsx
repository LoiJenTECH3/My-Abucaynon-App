import { useClerk, useUser } from "@clerk/expo";
import { Image } from "expo-image";
import { StatusBar } from "expo-status-bar";
import { CircleAlert, CircleCheck, Info, LogOut } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Avatar, initialsFrom } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { StatusChip } from "@/components/ui/StatusChip";
import { authImages } from "@/features/auth/assets";
import { useResponsive } from "@/lib/responsive";
import { colors, radii, spacing, typography } from "@/theme";

const PROVIDER_NAMES: Record<string, string> = { google: "Google", apple: "Apple" };

/**
 * Temporary signed-in landing screen, used to check Google/Apple sign-in and
 * session persistence. Replaced by the resident NativeTabs home in a later sprint.
 */
export function HomePlaceholderScreen() {
  const { t } = useTranslation();
  const { user } = useUser();
  const { signOut } = useClerk();
  const [signingOut, setSigningOut] = useState(false);
  const [failed, setFailed] = useState(false);
  const { contentWidth } = useResponsive();

  const email = user?.primaryEmailAddress?.emailAddress ?? "";
  const name = user?.fullName?.trim() || "";
  const providerKey = user?.externalAccounts[0]?.provider ?? "";
  const providerName = PROVIDER_NAMES[providerKey];

  const onSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    setFailed(false);
    try {
      // The (app) layout guard redirects to /sign-in once the session is gone.
      await signOut();
    } catch (err) {
      if (__DEV__) console.error("Sign out error:", JSON.stringify(err, null, 2));
      setFailed(true);
      setSigningOut(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surface }} edges={["top", "bottom"]}>
      <StatusBar style="dark" />
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          // Centered column: full width on phones, capped on foldables/iPad/web.
          width: contentWidth,
          alignSelf: "center",
          paddingHorizontal: spacing.screenX,
          paddingTop: spacing.lg,
          paddingBottom: spacing.md,
          gap: spacing.md,
        }}
        showsVerticalScrollIndicator={false}
      >
        {/* Brand header */}
        <View style={{ alignItems: "center", gap: spacing.xs }}>
          <Image
            source={authImages.logo}
            style={{ width: 88, height: 88 }}
            contentFit="contain"
            accessibilityLabel={t("splash.logoLabel")}
          />
          <Text style={[typography.sectionTitle, { color: colors.primary }]}>
            {t("common.appName")}
          </Text>
        </View>

        <Text
          accessibilityRole="header"
          style={[typography.title, { color: colors["text-primary"], marginTop: spacing.sm }]}
        >
          {t("home.title")}
        </Text>

        {/* Account card: avatar, name, email, sign-in status */}
        <Card
          accessible
          accessibilityLabel={t("home.signedInAs", { email: email || name })}
          style={{ gap: spacing.md }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
            <Avatar initials={initialsFrom(name, email)} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text
                style={[typography.sectionTitle, { color: colors["text-primary"] }]}
                numberOfLines={1}
              >
                {name || email}
              </Text>
              {name && email ? (
                <Text
                  style={[typography.caption, { color: colors["text-secondary"] }]}
                  numberOfLines={1}
                >
                  {email}
                </Text>
              ) : null}
            </View>
          </View>
          <StatusChip
            tone="success"
            icon={CircleCheck}
            label={
              providerName ? t("home.signedInWith", { provider: providerName }) : t("home.signedIn")
            }
          />
        </Card>

        {/* Info card: what's next */}
        <Card style={{ flexDirection: "row", alignItems: "flex-start", gap: spacing.md }}>
          <View
            style={{
              width: 48,
              height: 48,
              borderRadius: radii.md,
              backgroundColor: colors["info-surface"],
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Info size={26} color={colors.info} strokeWidth={2.25} />
          </View>
          <View style={{ flex: 1, gap: spacing.xs }}>
            <Text style={[typography.sectionTitle, { color: colors["text-primary"] }]}>
              {t("home.comingSoonTitle")}
            </Text>
            <Text style={[typography.body, { color: colors["text-secondary"] }]}>
              {t("home.comingSoon")}
            </Text>
          </View>
        </Card>

        {/* Pushes Log Out to the bottom on tall screens */}
        <View style={{ flexGrow: 1, minHeight: spacing.lg }} />

        {failed ? (
          <View
            accessibilityRole="alert"
            accessibilityLiveRegion="polite"
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: spacing.sm,
              backgroundColor: colors["error-surface"],
              borderRadius: radii.md,
              padding: spacing.md - 4,
            }}
          >
            <CircleAlert size={22} color={colors.error} strokeWidth={2.25} />
            <Text style={[typography.caption, { color: colors.error, flex: 1 }]}>
              {t("home.signOutError")}
            </Text>
          </View>
        ) : null}

        <Button
          variant="danger"
          icon={LogOut}
          label={signingOut ? t("home.signingOut") : t("home.signOut")}
          loading={signingOut}
          onPress={() => void onSignOut()}
        />
      </ScrollView>
    </SafeAreaView>
  );
}
