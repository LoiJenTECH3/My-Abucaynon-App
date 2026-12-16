import type { StaffSummary } from "@abucaynon/shared";
import { router } from "expo-router";
import { CalendarDays, ChevronRight, FileText, Hourglass, ShieldCheck, TriangleAlert, UserCheck, Users, type LucideIcon } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { Card } from "@/components/ui/Card";
import { PressableCard } from "@/components/ui/PressableCard";
import { Screen } from "@/components/ui/Screen";
import { SecondaryButton } from "@/components/ui/SecondaryButton";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/StateViews";
import { useCan } from "@/features/me/api";
import { errorMessageKey } from "@/lib/api";
import { useRefreshOnFocus } from "@/lib/useRefreshOnFocus";
import { colors, radii, spacing, typography } from "@/theme";

import { useStaffSummary } from "../api";

const QUEUES: { key: keyof StaffSummary; icon: LucideIcon; color: string; tint: string }[] = [
  { key: "requestsPending", icon: FileText, color: "#1557B0", tint: "#E8F0FC" },
  { key: "reportsUnassigned", icon: TriangleAlert, color: "#A15C00", tint: "#FFF4DC" },
  { key: "bookingsPending", icon: CalendarDays, color: "#00695C", tint: "#E0F2F1" },
  { key: "residentsToVerify", icon: UserCheck, color: "#2E7D32", tint: "#E8F5E9" },
];

/** Queues with a working screen open it when tapped. */
const QUEUE_LINKS: Partial<Record<keyof StaffSummary, () => void>> = {
  residentsToVerify: () => router.push({ pathname: "/residents", params: { verified: "false" } }),
  requestsPending: () => router.push("/requests"),
};

function QueueCard({
  label,
  count,
  icon: Icon,
  color,
  tint,
  onPress,
}: {
  label: string;
  count: number;
  icon: LucideIcon;
  color: string;
  tint: string;
  onPress?: () => void;
}) {
  const { t } = useTranslation();
  const content = (
    <>
      <View style={{ width: 52, height: 52, borderRadius: 16, backgroundColor: tint, alignItems: "center", justifyContent: "center" }}>
        <Icon size={28} color={color} strokeWidth={2.25} />
      </View>
      <Text style={[typography.body, { color: colors["text-primary"], flex: 1 }]}>{label}</Text>
      <Text style={[typography.title, { color: colors.navy }]}>{count}</Text>
      {onPress ? <ChevronRight size={24} color={colors.primary} /> : null}
    </>
  );
  const row = { flexDirection: "row", alignItems: "center", gap: spacing.md } as const;
  const a11yLabel = t("staff.countA11y", { label, count });
  return onPress ? (
    <PressableCard accessibilityLabel={a11yLabel} onPress={onPress} style={[row, { padding: spacing.md }]}>
      {content}
    </PressableCard>
  ) : (
    <Card accessible accessibilityLabel={a11yLabel} style={row}>
      {content}
    </Card>
  );
}

/**
 * Staff dashboard (role-gated `(staff)` group). Shows only the queues the
 * caller's role may work on; the processing tools arrive sprint by sprint.
 */
export function StaffHomeScreen() {
  const { t } = useTranslation();
  const summary = useStaffSummary();
  const canViewResidents = useCan("residents.view");
  useRefreshOnFocus(summary.refetch);

  const visible = summary.data ? QUEUES.filter((q) => summary.data[q.key] !== null) : [];

  return (
    <Screen edges={[]} onRefresh={() => void summary.refetch()} refreshing={summary.isRefetching}>
      <View style={{ flexDirection: "row", gap: spacing.sm, alignItems: "center" }}>
        <ShieldCheck size={24} color={colors.primary} />
        <Text style={[typography.body, { color: colors["text-secondary"], flex: 1 }]}>{t("staff.intro")}</Text>
      </View>

      {summary.isPending ? (
        <LoadingState />
      ) : summary.isError ? (
        <ErrorState messageKey={errorMessageKey(summary.error)} onRetry={() => void summary.refetch()} />
      ) : visible.length === 0 ? (
        <EmptyState icon={ShieldCheck} title={t("staff.noQueuesTitle")} body={t("staff.noQueuesBody")} />
      ) : (
        visible.map((q) => (
          <QueueCard
            key={q.key}
            label={t(`staff.queues.${q.key}`)}
            count={summary.data[q.key] ?? 0}
            icon={q.icon}
            color={q.color}
            tint={q.tint}
            onPress={QUEUE_LINKS[q.key]}
          />
        ))
      )}

      {canViewResidents ? (
        <SecondaryButton label={t("staff.residentsOpen")} icon={Users} onPress={() => router.push("/residents")} />
      ) : null}

      <View style={{ flexDirection: "row", gap: spacing.sm, padding: spacing.md, borderRadius: radii.md, backgroundColor: colors["info-surface"] }}>
        <Hourglass size={20} color={colors.info} />
        <Text style={[typography.caption, { color: colors["text-primary"], flex: 1 }]}>{t("staff.toolsSoon")}</Text>
      </View>
    </Screen>
  );
}
