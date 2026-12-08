import { DOCUMENT_TYPE_CODES } from "@abucaynon/shared";
import { router } from "expo-router";
import { Banknote, ChevronRight, FileText } from "lucide-react-native";
import { useState, type ReactElement } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View } from "react-native";

import { ConfirmationDialog } from "@/components/ui/ConfirmationDialog";
import { InfiniteList } from "@/components/ui/InfiniteList";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { Screen } from "@/components/ui/Screen";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { EmptyState } from "@/components/ui/StateViews";
import { useCan } from "@/features/me/api";
import { OpenAllDayNote } from "@/features/services/components/OpenAllDayNote";
import { useProtectedAction } from "@/features/services/useProtectedAction";
import { useRefreshOnFocus } from "@/lib/useRefreshOnFocus";
import { colors, radii, spacing, typography } from "@/theme";

import { RequestCard } from "../components/RequestCard";
import { useMyRequests } from "../api";

/** Services → Clearances & Certificates: request a document any time, and follow requests already sent. */
export function RequestsScreen() {
  const { t } = useTranslation();
  const canRequest = useCan("requests.create");
  const guard = useProtectedAction("requests.create");
  const [forbidden, setForbidden] = useState(false);

  const header = (
    <View style={{ gap: spacing.md }}>
      <Text style={[typography.body, { color: colors["text-primary"] }]}>{t("services.documents.intro")}</Text>
      <OpenAllDayNote bodyKey="requests.openAllDayBody" />
      <View
        accessible
        accessibilityLabel={`${t("requests.paymentTitle")}. ${t("requests.paymentBody")}`}
        style={{
          flexDirection: "row",
          gap: spacing.sm,
          padding: spacing.md,
          borderRadius: radii.md,
          backgroundColor: colors["accent-surface"],
        }}
      >
        <Banknote size={22} color={colors.warning} strokeWidth={2.25} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[typography.label, { color: colors.navy }]}>{t("requests.paymentTitle")}</Text>
          <Text style={[typography.caption, { color: colors["text-primary"] }]}>{t("requests.paymentBody")}</Text>
        </View>
      </View>
      <SectionHeader title={t("services.documents.optionsTitle")} />
      <View style={{ gap: spacing.sm }}>
        {DOCUMENT_TYPE_CODES.map((code) => (
          <Pressable
            key={code}
            accessibilityRole="button"
            accessibilityLabel={`${t(`documents.${code}`)}. ${t(`documents.descriptions.${code}`)}`}
            accessibilityHint={t("requests.startHint")}
            onPress={() =>
              guard(
                () => router.push({ pathname: "/services/requests/new", params: { code } }),
                () => setForbidden(true),
              )
            }
            cssInterop={false}
            style={({ pressed }) => ({
              flexDirection: "row",
              gap: spacing.md,
              alignItems: "center",
              padding: spacing.md,
              borderRadius: radii.lg,
              borderWidth: 1,
              borderColor: colors.border,
              backgroundColor: pressed ? colors["primary-surface"] : colors.background,
            })}
          >
            <View
              style={{
                width: 48,
                height: 48,
                borderRadius: 14,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: "#E8F0FC",
              }}
            >
              <FileText size={26} color="#1557B0" strokeWidth={2.25} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[typography.label, { color: colors.navy }]}>{t(`documents.${code}`)}</Text>
              <Text style={[typography.caption, { color: colors["text-secondary"] }]}>
                {t(`documents.descriptions.${code}`)}
              </Text>
            </View>
            <ChevronRight size={22} color={colors["text-secondary"]} />
          </Pressable>
        ))}
      </View>
      <PrimaryButton
        label={t("services.documents.action")}
        onPress={() => guard(() => router.push("/services/requests/new"), () => setForbidden(true))}
      />
      <SectionHeader title={t("requests.listTitle")} />
    </View>
  );

  const dialog = (
    <ConfirmationDialog
      visible={forbidden}
      title={t("services.forbiddenTitle")}
      message={t("errors.forbidden")}
      confirmLabel={t("common.ok")}
      cancelLabel={t("common.close")}
      onConfirm={() => setForbidden(false)}
      onCancel={() => setForbidden(false)}
    />
  );

  // Unverified residents can't request documents, so they have none to list.
  if (!canRequest) {
    return (
      <Screen edges={[]} contentStyle={{ gap: spacing.md }}>
        {header}
        <EmptyState icon={FileText} title={t("requests.emptyTitle")} body={t("requests.emptyBody")} />
        {dialog}
      </Screen>
    );
  }
  return <RequestsList header={header} dialog={dialog} />;
}

function RequestsList({ header, dialog }: { header: ReactElement; dialog: ReactElement }) {
  const { t } = useTranslation();
  const requests = useMyRequests();
  useRefreshOnFocus(requests.refetch);
  return (
    <>
      <InfiniteList
        query={requests}
        header={header}
        renderItem={(request) => <RequestCard request={request} />}
        empty={<EmptyState icon={FileText} title={t("requests.emptyTitle")} body={t("requests.emptyBody")} />}
      />
      {dialog}
    </>
  );
}
