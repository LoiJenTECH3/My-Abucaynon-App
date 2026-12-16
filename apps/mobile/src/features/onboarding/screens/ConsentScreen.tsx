import { router } from "expo-router";
import { Check, FileText, ShieldCheck } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View } from "react-native";

import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ConfirmationDialog } from "@/components/ui/ConfirmationDialog";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { Screen } from "@/components/ui/Screen";
import { ErrorState } from "@/components/ui/StateViews";
import { BackButton } from "@/features/auth/components/BackButton";
import { useAcceptConsent } from "@/features/me/api";
import { errorMessageKey } from "@/lib/api";
import { colors, radii, spacing, typography } from "@/theme";

const SECTIONS = ["collect", "why", "who", "keep", "rights"] as const;

/**
 * RA 10173 consent, required before any profile data is stored. Accepting
 * records the policy version and time on the server (POST /v1/me/consent).
 */
export function ConsentScreen() {
  const { t } = useTranslation();
  const [agreed, setAgreed] = useState(false);
  const [declining, setDeclining] = useState(false);
  const accept = useAcceptConsent();

  const onAccept = () => {
    accept.mutate(undefined, { onSuccess: () => router.replace("/complete-profile") });
  };

  return (
    <Screen edges={["top", "bottom"]}>
      <View style={{ marginTop: -spacing.md }}>
        <BackButton fallback="/home" />
      </View>
      <View style={{ alignItems: "center", gap: spacing.sm }}>
        <View
          style={{
            width: 72,
            height: 72,
            borderRadius: 36,
            backgroundColor: colors["primary-surface"],
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <ShieldCheck size={40} color={colors.primary} strokeWidth={2} />
        </View>
        <Text accessibilityRole="header" style={[typography.title, { color: colors.navy, textAlign: "center" }]}>
          {t("consent.title")}
        </Text>
        <Text style={[typography.body, { color: colors["text-secondary"], textAlign: "center" }]}>
          {t("consent.intro")}
        </Text>
      </View>

      <Card style={{ gap: spacing.md }}>
        {SECTIONS.map((key) => (
          <View key={key} style={{ gap: spacing.xs }}>
            <Text accessibilityRole="header" style={[typography.sectionTitle, { color: colors.navy, fontSize: 17 }]}>
              {t(`consent.sections.${key}.title`)}
            </Text>
            <Text style={[typography.body, { color: colors["text-primary"] }]}>{t(`consent.sections.${key}.body`)}</Text>
          </View>
        ))}
      </Card>

      <Button variant="secondary" icon={FileText} label={t("consent.readFull")} onPress={() => router.push("/privacy-policy")} />

      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: agreed }}
        accessibilityLabel={t("consent.agreeCheckbox")}
        onPress={() => setAgreed((a) => !a)}
        cssInterop={false}
        style={({ pressed }) => ({
          flexDirection: "row",
          alignItems: "center",
          gap: spacing.md,
          minHeight: 56,
          padding: spacing.md,
          borderRadius: radii.md,
          borderWidth: 2,
          borderColor: agreed ? colors["primary-light"] : colors["field-border"],
          backgroundColor: pressed || agreed ? colors["primary-surface"] : colors.background,
        })}
      >
        <View
          style={{
            width: 28,
            height: 28,
            borderRadius: 6,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: agreed ? colors["primary-light"] : colors.background,
            borderWidth: agreed ? 0 : 2,
            borderColor: colors["field-border"],
          }}
        >
          {agreed ? <Check size={20} color="#FFFFFF" strokeWidth={3} /> : null}
        </View>
        <Text style={[typography.body, { color: colors.ink, flex: 1 }]}>{t("consent.agreeCheckbox")}</Text>
      </Pressable>

      {accept.isError ? <ErrorState messageKey={errorMessageKey(accept.error)} /> : null}

      <PrimaryButton
        label={t("consent.accept")}
        disabled={!agreed}
        loading={accept.isPending}
        onPress={onAccept}
        accessibilityHint={agreed ? undefined : t("consent.acceptHint")}
      />
      <Button variant="text" label={t("consent.decline")} onPress={() => setDeclining(true)} />

      <ConfirmationDialog
        visible={declining}
        title={t("consent.declineTitle")}
        message={t("consent.declineBody")}
        confirmLabel={t("consent.declineConfirm")}
        cancelLabel={t("consent.declineCancel")}
        onCancel={() => setDeclining(false)}
        onConfirm={() => {
          setDeclining(false);
          // Not agreeing just leaves setup unfinished: they can still browse.
          if (router.canGoBack()) router.back();
          else router.replace("/home");
        }}
      />
    </Screen>
  );
}
