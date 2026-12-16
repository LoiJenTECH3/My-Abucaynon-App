import { useClerk } from "@clerk/expo";
import { router } from "expo-router";
import { BriefcaseBusiness, Info, Landmark, LogOut, ShieldCheck, Trash2, ListChecks } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ChoiceGroup } from "@/components/ui/ChoiceGroup";
import { ConfirmationDialog } from "@/components/ui/ConfirmationDialog";
import { Screen } from "@/components/ui/Screen";
import { ErrorState, LoadingState } from "@/components/ui/StateViews";
import { RoleBadge } from "@/components/ui/RoleBadge";
import { VerificationBadge } from "@/components/ui/VerificationBadge";
import { SETUP_ROUTES, setupStep } from "@/features/me/setup";
import { useMe, useSetLocale } from "@/features/me/api";
import { verificationState } from "@/features/me/verification";
import { useUnregisterPush } from "@/features/push/push";
import { errorMessageKey } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { useLanguageStore, type AppLanguage } from "@/stores/language";
import { colors, spacing, typography } from "@/theme";

function Field({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ gap: 2 }}>
      <Text style={[typography.caption, { color: colors["text-secondary"] }]}>{label}</Text>
      <Text style={[typography.body, { color: colors["text-primary"] }]}>{value}</Text>
    </View>
  );
}

export function ProfileScreen() {
  const { t, i18n } = useTranslation();
  const me = useMe();
  const { signOut } = useClerk();
  const unregisterPush = useUnregisterPush();
  // Not chosen yet: show the language the app is using (the phone's, EN or FIL).
  const language = useLanguageStore((s) => s.language) ?? (i18n.language.startsWith("fil") ? "fil" : "en");
  const setLanguage = useLanguageStore((s) => s.setLanguage);
  const saveLocale = useSetLocale();
  const [dialog, setDialog] = useState<"signOut" | "delete" | "about" | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  if (me.isPending) return <LoadingState fullScreen />;
  if (me.isError) {
    return <ErrorState fullScreen messageKey={errorMessageKey(me.error)} onRetry={() => void me.refetch()} />;
  }
  const { profile } = me.data;
  const step = setupStep(me.data);

  const changeLanguage = (lang: AppLanguage) => {
    setLanguage(lang);
    saveLocale.mutate(lang);
  };

  return (
    <Screen onRefresh={() => void me.refetch()} refreshing={me.isRefetching}>
      <Text accessibilityRole="header" style={[typography.title, { color: colors.navy }]}>
        {t("tabs.profile")}
      </Text>

      <Card style={{ gap: spacing.md }}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
          <RoleBadge role={me.data.role} />
          <VerificationBadge state={verificationState(me.data)} />
        </View>
        {profile ? (
          <>
            <Field
              label={t("profile.name")}
              value={[profile.firstName, profile.middleName, profile.lastName, profile.suffix].filter(Boolean).join(" ")}
            />
            <Field label={t("profileForm.birthdate")} value={formatDate(`${profile.birthdate}T00:00:00+08:00`)} />
            <Field label={t("profileForm.sex")} value={t(`profileForm.${profile.sex}`)} />
            <Field
              label={t("profileForm.civilStatus")}
              value={profile.civilStatus ? t(`profileForm.civilStatuses.${profile.civilStatus}`) : "—"}
            />
            <Field label={t("profileForm.purok")} value={profile.purokName} />
            <Field label={t("profileForm.address")} value={profile.addressLine} />
            <Field label={t("profileForm.phone")} value={profile.phone} />
          </>
        ) : null}
        <Field label={t("profileForm.email")} value={me.data.email ?? "—"} />
        <Text style={[typography.caption, { color: colors["text-secondary"] }]}>{t("profile.editAtHall")}</Text>
      </Card>

      {step === "consent" || step === "profile" ? (
        <Button icon={ListChecks} label={t("profile.finishSetup")} onPress={() => router.push(SETUP_ROUTES[step])} />
      ) : step === "hall" ? (
        <Button variant="secondary" icon={Landmark} label={t("verifyHall.seeHours")} onPress={() => router.push("/verify-at-hall")} />
      ) : null}

      {me.data.isStaff ? (
        <Button icon={BriefcaseBusiness} label={t("staff.open")} onPress={() => router.push("/staff")} />
      ) : null}

      <Card style={{ gap: spacing.sm }}>
        <ChoiceGroup
          label={t("profile.language")}
          options={[
            { value: "en", label: t("language.english") },
            { value: "fil", label: t("language.filipino") },
          ]}
          value={language}
          onChange={changeLanguage}
        />
      </Card>

      <Button variant="secondary" icon={ShieldCheck} label={t("profile.privacy")} onPress={() => router.push("/profile/privacy")} />
      <Button variant="secondary" icon={Info} label={t("profile.about")} onPress={() => setDialog("about")} />
      <Button variant="danger" icon={Trash2} label={t("profile.deleteAccount")} onPress={() => setDialog("delete")} />
      <Button variant="danger" icon={LogOut} label={t("home.signOut")} loading={signingOut} onPress={() => setDialog("signOut")} />

      <ConfirmationDialog
        visible={dialog === "signOut"}
        title={t("profile.signOutTitle")}
        message={t("profile.signOutBody")}
        confirmLabel={t("home.signOut")}
        cancelLabel={t("common.cancel")}
        destructive
        onCancel={() => setDialog(null)}
        onConfirm={() => {
          setDialog(null);
          setSigningOut(true);
          // Remove this phone's push token first, while the session can still call the API.
          void unregisterPush()
            .then(() => signOut())
            .catch(() => setSigningOut(false));
        }}
      />
      <ConfirmationDialog
        visible={dialog === "delete"}
        title={t("profile.deleteTitle")}
        message={t("profile.deleteBody")}
        confirmLabel={t("common.ok")}
        cancelLabel={t("common.close")}
        onCancel={() => setDialog(null)}
        onConfirm={() => setDialog(null)}
      />
      <ConfirmationDialog
        visible={dialog === "about"}
        title={t("common.appName")}
        message={t("profile.aboutBody")}
        confirmLabel={t("common.ok")}
        cancelLabel={t("common.close")}
        onCancel={() => setDialog(null)}
        onConfirm={() => setDialog(null)}
      />
    </Screen>
  );
}
