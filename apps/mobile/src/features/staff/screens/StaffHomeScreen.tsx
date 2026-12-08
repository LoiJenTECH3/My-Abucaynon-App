import type { StaffSummary } from "@abucaynon/shared";
import { CalendarDays, FileText, Hourglass, ShieldCheck, TriangleAlert, UserCheck, type LucideIcon } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { Card } from "@/components/ui/Card";
import { Screen } from "@/components/ui/Screen";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/StateViews";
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

function QueueCard({ label, count, icon: Icon, color, tint }: { label: string; count: number; icon: LucideIcon; color: string; tint: string }) {
  const { t } = useTranslation();
  return (
    <Card
      accessible
      accessibilityLabel={t("staff.countA11y", { label, count })}
      style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}
    >
      <View style={{ width: 52, height: 52, borderRadius: 16, backgroundColor: tint, alignItems: "center", justifyContent: "center" }}>
        <Icon size={28} color={color} strokeWidth={2.25} />
      </View>
      <Text style={[typography.body, { color: colors["text-primary"], flex: 1 }]}>{label}</Text>
      <Text style={[typography.title, { color: colors.navy }]}>{count}</Text>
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
          />
        ))
      )}

      <View style={{ flexDirection: "row", gap: spacing.sm, padding: spacing.md, borderRadius: radii.md, backgroundColor: colors["info-surface"] }}>
        <Hourglass size={20} color={colors.info} />
        <Text style={[typography.caption, { color: colors["text-primary"], flex: 1 }]}>{t("staff.toolsSoon")}</Text>
      </View>
    </Screen>
  );
}
