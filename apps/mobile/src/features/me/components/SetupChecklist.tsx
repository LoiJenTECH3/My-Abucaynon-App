import type { Me } from "@abucaynon/shared";
import { router } from "expo-router";
import { Check, ChevronRight, Landmark, Lock, ShieldCheck, UserRound, type LucideIcon } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View } from "react-native";

import { InfoButton } from "@/components/ui/InfoButton";
import { colors, radii, spacing, typography } from "@/theme";

import { SETUP_ROUTES, setupStep, type SetupStep } from "../setup";

const STEPS: { key: Exclude<SetupStep, "done">; icon: LucideIcon }[] = [
  { key: "consent", icon: ShieldCheck },
  { key: "profile", icon: UserRound },
  { key: "hall", icon: Landmark },
];

/**
 * Dashboard card: "Finish setting up your account" with the three steps after
 * sign-in. Done steps show a check, the next one is a big tappable row, later
 * ones are locked until it's done. Hidden once only the hall visit is left
 * (the VerificationBanner covers that) or everything is done.
 */
export function SetupChecklist({ me }: { me: Me }) {
  const { t } = useTranslation();
  const current = setupStep(me);
  if (current === "done" || current === "hall") return null;
  const currentIndex = STEPS.findIndex((s) => s.key === current);

  return (
    <View
      style={{
        gap: spacing.sm,
        padding: spacing.md,
        borderRadius: radii.lg,
        backgroundColor: colors.background,
        borderWidth: 1.5,
        borderColor: colors["primary-light"],
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <Text accessibilityRole="header" style={[typography.sectionTitle, { color: colors.navy, flex: 1 }]}>
          {t("setup.title")}
        </Text>
        <InfoButton title={t("setup.title")} body={t("setup.body")} />
      </View>

      {STEPS.map((step, i) => {
        const state = i < currentIndex ? "done" : i === currentIndex ? "next" : "locked";
        const Icon = state === "done" ? Check : state === "locked" ? Lock : step.icon;
        const title = `${i + 1}. ${t(`setup.steps.${step.key}.title`)}`;
        const status = t(`setup.status.${state}`);
        return (
          <Pressable
            key={step.key}
            accessibilityRole="button"
            accessibilityState={{ disabled: state !== "next" }}
            accessibilityLabel={`${title}. ${status}. ${t(`setup.steps.${step.key}.body`)}`}
            disabled={state !== "next"}
            onPress={() => router.push(SETUP_ROUTES[step.key])}
            cssInterop={false}
            style={({ pressed }) => ({
              flexDirection: "row",
              alignItems: "center",
              gap: spacing.md,
              minHeight: 64,
              padding: spacing.sm + 4,
              borderRadius: radii.md,
              backgroundColor:
                state === "next" ? (pressed ? colors["primary-light"] : colors.primary) : colors.surface,
            })}
          >
            <View
              style={{
                width: 40,
                height: 40,
                borderRadius: 20,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor:
                  state === "next" ? "rgba(255,255,255,0.18)" : state === "done" ? colors["success-surface"] : colors.border,
              }}
            >
              <Icon
                size={22}
                strokeWidth={2.5}
                color={state === "next" ? "#FFFFFF" : state === "done" ? colors.success : colors["text-secondary"]}
              />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[typography.label, { color: state === "next" ? "#FFFFFF" : colors.navy }]}>{title}</Text>
              <Text
                style={[
                  typography.caption,
                  { color: state === "next" ? "#FFFFFF" : colors["text-secondary"] },
                ]}
              >
                {status}
              </Text>
            </View>
            {state === "next" ? <ChevronRight size={24} color="#FFFFFF" /> : null}
          </Pressable>
        );
      })}
    </View>
  );
}
