import { useAuth } from "@clerk/expo";
import { router, Stack } from "expo-router";
import { House, SearchX } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { Button } from "@/components/ui/Button";
import { Screen } from "@/components/ui/Screen";
import { colors, spacing, typography } from "@/theme";

/**
 * Any link that doesn't match a screen (an old notification, a mistyped deep
 * link) lands here instead of Expo Router's developer page, with one way out.
 */
export default function NotFoundScreen() {
  const { t } = useTranslation();
  const { isSignedIn } = useAuth();
  return (
    <Screen edges={["top", "bottom"]} contentStyle={{ flexGrow: 1, justifyContent: "center", alignItems: "stretch" }}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={{ alignItems: "center", gap: spacing.md }}>
        <View
          style={{
            width: 80,
            height: 80,
            borderRadius: 40,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: colors["primary-surface"],
          }}
        >
          <SearchX size={40} color={colors.primary} />
        </View>
        <Text accessibilityRole="header" style={[typography.title, { color: colors.navy, textAlign: "center" }]}>
          {t("notFound.title")}
        </Text>
        <Text style={[typography.body, { color: colors["text-secondary"], textAlign: "center" }]}>
          {t("notFound.body")}
        </Text>
      </View>
      <View style={{ marginTop: spacing.lg }}>
        <Button
          icon={House}
          label={t(isSignedIn ? "notFound.home" : "notFound.start")}
          onPress={() => router.replace(isSignedIn ? "/home" : "/")}
        />
      </View>
    </Screen>
  );
}
