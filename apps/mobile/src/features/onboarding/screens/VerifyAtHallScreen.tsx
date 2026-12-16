import { router, useLocalSearchParams } from "expo-router";
import { CircleCheck, Clock, IdCard, Landmark, Newspaper } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { Card } from "@/components/ui/Card";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { Screen } from "@/components/ui/Screen";
import { useMe } from "@/features/me/api";
import { colors, spacing, typography } from "@/theme";

function Row({ icon: Icon, title, body }: { icon: typeof Clock; title: string; body: string }) {
  return (
    <View style={{ flexDirection: "row", gap: spacing.md, alignItems: "flex-start" }}>
      <Icon size={26} color={colors.primary} strokeWidth={2.25} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[typography.label, { color: colors.navy, fontSize: 16 }]}>{title}</Text>
        <Text style={[typography.body, { color: colors["text-primary"] }]}>{body}</Text>
      </View>
    </View>
  );
}

/**
 * "Visit the hall to verify". Shown after the profile step for unverified
 * residents, from the Home banner, and whenever an unverified resident tries a
 * protected action (the API answered NOT_VERIFIED).
 */
export function VerifyAtHallScreen() {
  const { t } = useTranslation();
  const { from } = useLocalSearchParams<{ from?: string }>();
  const me = useMe();
  const verified = Boolean(me.data?.verified);

  const done = () => {
    if (from === "onboarding" || !router.canGoBack()) router.replace("/home");
    else router.back();
  };

  return (
    <Screen edges={["top", "bottom"]}>
      <View style={{ alignItems: "center", gap: spacing.sm, marginTop: spacing.md }}>
        <View
          style={{
            width: 84,
            height: 84,
            borderRadius: 42,
            backgroundColor: verified ? colors["success-surface"] : colors["warning-surface"],
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {verified ? (
            <CircleCheck size={46} color={colors.success} strokeWidth={2} />
          ) : (
            <Landmark size={46} color={colors.warning} strokeWidth={2} />
          )}
        </View>
        <Text accessibilityRole="header" style={[typography.title, { color: colors.navy, textAlign: "center" }]}>
          {verified ? t("verifyHall.verifiedTitle") : t("verifyHall.title")}
        </Text>
        <Text style={[typography.body, { color: colors["text-primary"], textAlign: "center" }]}>
          {verified ? t("verifyHall.verifiedBody") : from === "action" ? t("verifyHall.actionBody") : t("verifyHall.body")}
        </Text>
      </View>

      {verified ? null : (
        <Card style={{ gap: spacing.lg }}>
          <Row icon={Clock} title={t("verifyHall.hoursTitle")} body={t("verifyHall.hours")} />
          <Row icon={IdCard} title={t("verifyHall.bringTitle")} body={t("verifyHall.bring")} />
          <Row icon={Newspaper} title={t("verifyHall.meanwhileTitle")} body={t("verifyHall.meanwhile")} />
        </Card>
      )}

      <PrimaryButton
        label={from === "onboarding" ? t("verifyHall.continueHome") : t("verifyHall.gotIt")}
        onPress={done}
      />
    </Screen>
  );
}
