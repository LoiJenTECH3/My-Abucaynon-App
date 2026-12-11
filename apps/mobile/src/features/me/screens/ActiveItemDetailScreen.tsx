import { bookingDisplayStatus, type ActiveItem } from "@abucaynon/shared";
import { useLocalSearchParams } from "expo-router";
import { Check, ClipboardList } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { Card } from "@/components/ui/Card";
import { Screen } from "@/components/ui/Screen";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/StateViews";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { errorMessageKey } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { colors, spacing, typography } from "@/theme";

import { useActiveItems } from "../api";
import { activeItemTitle } from "../components/ActiveTransactionCard";

/** The main path through each flow (SPEC §3); side branches are shown by the badge. */
const STEPS: Record<ActiveItem["kind"], string[]> = {
  request: ["submitted", "under_review", "ready_for_pickup", "released"],
  report: ["received", "assigned", "in_progress", "resolved", "closed"],
  court_booking: ["pending", "paid", "approved", "in_use", "completed"],
  equipment_booking: ["pending", "paid", "approved", "picked_up", "returned"],
};

const statusGroup = (kind: ActiveItem["kind"]) => (kind.endsWith("booking") ? "booking" : kind);

/**
 * Detail of one active item, from the active-items list. The full timeline with
 * staff remarks (and the request QR code) comes with each module's sprint.
 */
export function ActiveItemDetailScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ kind: string; id: string }>();
  const query = useActiveItems();

  if (query.isPending) return <LoadingState fullScreen />;
  if (query.isError) {
    return <ErrorState fullScreen messageKey={errorMessageKey(query.error)} onRetry={() => void query.refetch()} />;
  }
  const item = query.data.items.find((i) => i.id === id);
  if (!item) {
    return (
      <Screen edges={[]}>
        <EmptyState icon={ClipboardList} title={t("activeItems.notActiveTitle")} body={t("activeItems.notActiveBody")} />
      </Screen>
    );
  }

  const steps = STEPS[item.kind];
  const shownStatus =
    item.kind === "court_booking" || item.kind === "equipment_booking" ? bookingDisplayStatus(item.status, item.paid) : item.status;
  const current = steps.indexOf(shownStatus);
  const group = statusGroup(item.kind);

  return (
    <Screen edges={[]} onRefresh={() => void query.refetch()} refreshing={query.isRefetching}>
      <Card style={{ gap: spacing.sm }}>
        {item.referenceNo ? (
          <Text accessibilityLabel={t("activeItems.referenceA11y", { ref: item.referenceNo.split("").join(" ") })} style={[typography.title, { color: colors.navy, fontSize: 22 }]}>
            {item.referenceNo}
          </Text>
        ) : null}
        <Text accessibilityRole="header" style={[typography.sectionTitle, { color: colors["text-primary"] }]}>
          {activeItemTitle(t, item)}
        </Text>
        <Text style={[typography.caption, { color: colors["text-secondary"] }]}>
          {t(group === "booking" ? "activeItems.bookedFor" : "activeItems.submittedOn", { date: formatDate(item.date) })}
        </Text>
        {item.kind === "request" ? (
          <StatusBadge kind="request" status={item.status} />
        ) : item.kind === "report" ? (
          <StatusBadge kind="report" status={item.status} />
        ) : (
          <StatusBadge kind="booking" status={bookingDisplayStatus(item.status, item.paid)} />
        )}
      </Card>

      <Card style={{ gap: spacing.md }}>
        <Text accessibilityRole="header" style={[typography.sectionTitle, { color: colors.navy }]}>
          {t("activeItems.progress")}
        </Text>
        {steps.map((step, index) => {
          const done = current >= 0 && index <= current;
          const label = t(`status.${group}.${step}`);
          return (
            <View
              key={step}
              accessible
              accessibilityLabel={`${label}: ${done ? t("activeItems.stepDone") : t("activeItems.stepNext")}`}
              style={{ flexDirection: "row", gap: spacing.md, alignItems: "center" }}
            >
              <View
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 16,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: done ? colors.success : colors.background,
                  borderWidth: done ? 0 : 2,
                  borderColor: colors["field-border"],
                }}
              >
                {done ? (
                  <Check size={18} color="#FFFFFF" strokeWidth={3} />
                ) : (
                  <Text style={[typography.label, { color: colors["text-secondary"] }]}>{index + 1}</Text>
                )}
              </View>
              <Text
                style={[
                  typography.body,
                  { color: done ? colors["text-primary"] : colors["text-secondary"], flex: 1 },
                  index === current ? { fontFamily: typography.label.fontFamily } : null,
                ]}
              >
                {label}
              </Text>
            </View>
          );
        })}
        {current < 0 ? (
          <Text style={[typography.caption, { color: colors["text-secondary"] }]}>{t("activeItems.offPath")}</Text>
        ) : null}
      </Card>
      <Text style={[typography.caption, { color: colors["text-secondary"] }]}>{t("activeItems.moreSoon")}</Text>
    </Screen>
  );
}
