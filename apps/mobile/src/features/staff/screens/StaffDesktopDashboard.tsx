import { REQUEST_RULES, type StaffRequestItem } from "@abucaynon/shared";
import { router } from "expo-router";
import { ArrowRight, ChevronRight, FileText, ShieldCheck } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, Text, View } from "react-native";

import { NotificationBadge } from "@/components/ui/NotificationBadge";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/StateViews";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useCan } from "@/features/me/api";
import { useUnreadCount } from "@/features/notifications/api";
import { errorMessageKey } from "@/lib/api";
import { useRefreshOnFocus } from "@/lib/useRefreshOnFocus";
import { colors, radii, spacing, typography } from "@/theme";

import { useRequestTurnaround, useStaffRequests, useStaffSummary } from "../api";
import { QUEUES, QUEUE_LINKS } from "../queues";
import { useWaitingLabel } from "./StaffRequestsScreen";

/** At this width (the hall desktop) staff web gets the sidebar and this dashboard. */
export const DESKTOP_WIDTH = 1024;

/** How many of the oldest open requests the dashboard table shows. */
const QUEUE_PREVIEW = 6;

const card = {
  backgroundColor: colors.background,
  borderRadius: radii.lg,
  borderWidth: 1,
  borderColor: colors.border,
  padding: spacing.lg,
} as const;

/** Table columns: flex weights shared by the header and every row. */
const COLUMNS = [
  { key: "ref", flex: 1.4 },
  { key: "request", flex: 1.4 },
  { key: "resident", flex: 1.6 },
  { key: "status", flex: 1.2 },
  { key: "waiting", flex: 1 },
  { key: "action", flex: 0.8 },
] as const;

function StatCard({ queue, label, count }: { queue: (typeof QUEUES)[number]; label: string; count: number }) {
  const { t } = useTranslation();
  const { icon: Icon, color, tint, key } = queue;
  const onPress = QUEUE_LINKS[key];
  const content = (
    <>
      <View style={{ width: 56, height: 56, borderRadius: 16, backgroundColor: tint, alignItems: "center", justifyContent: "center" }}>
        <Icon size={30} color={color} strokeWidth={2.25} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[typography.label, { color: colors["text-secondary"] }]}>{label}</Text>
        <Text style={[typography.title, { color: colors.navy }]}>{count}</Text>
      </View>
      {onPress ? <ChevronRight size={22} color={colors.primary} /> : null}
    </>
  );
  const style = [card, { flex: 1, minWidth: 220, flexDirection: "row", alignItems: "center", gap: spacing.md }] as const;
  const a11yLabel = t("staff.countA11y", { label, count });
  return onPress ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11yLabel}
      onPress={onPress}
      cssInterop={false}
      style={({ pressed }) => [...style, pressed ? { backgroundColor: colors["primary-surface"] } : null]}
    >
      {content}
    </Pressable>
  ) : (
    <View accessible accessibilityLabel={a11yLabel} style={style}>
      {content}
    </View>
  );
}

function QueueRow({ request }: { request: StaffRequestItem }) {
  const { t } = useTranslation();
  const waiting = useWaitingLabel()(request.createdAt);
  const document = t(`documents.${request.documentCode}`);
  const cell = (i: number) => ({ flex: COLUMNS[i]!.flex, paddingRight: spacing.sm });
  return (
    <View style={{ flexDirection: "row", alignItems: "center", minHeight: 56, borderTopWidth: 1, borderTopColor: colors.border }}>
      <Text style={[typography.label, cell(0), { color: colors.primary }]}>{request.referenceNo}</Text>
      <Text style={[typography.caption, cell(1), { color: colors["text-primary"] }]}>{document}</Text>
      <Text style={[typography.caption, cell(2), { color: colors["text-primary"] }]} numberOfLines={1}>
        {request.residentName}
      </Text>
      <View style={[cell(3), { alignItems: "flex-start" }]}>
        <StatusBadge kind="request" status={request.status} />
      </View>
      <Text style={[typography.caption, cell(4), { color: colors["text-secondary"] }]}>{waiting}</Text>
      <View style={cell(5)}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("staff.web.openA11y", { ref: request.referenceNo })}
          onPress={() => router.push({ pathname: "/requests/[id]", params: { id: request.id } })}
          cssInterop={false}
          style={({ pressed }) => ({
            minHeight: 48,
            justifyContent: "center",
            paddingHorizontal: spacing.md,
            borderRadius: radii.md,
            alignSelf: "flex-start",
            backgroundColor: pressed ? colors["primary-surface"] : "transparent",
          })}
        >
          <Text style={[typography.label, { color: colors.primary }]}>{t("staff.web.open")}</Text>
        </Pressable>
      </View>
    </View>
  );
}

/** The oldest open requests, the same query (and cache) as the Requests tab's default view. */
function RequestsQueue() {
  const { t } = useTranslation();
  const requests = useStaffRequests({ q: "", status: "open" });
  useRefreshOnFocus(requests.refetch);
  const rows = requests.data?.pages[0]?.items.slice(0, QUEUE_PREVIEW) ?? [];

  return (
    <View style={[card, { gap: spacing.md }]}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
        <Text accessibilityRole="header" style={[typography.sectionTitle, { color: colors.navy, flex: 1 }]}>
          {t("staff.web.queueTitle")}
        </Text>
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={t("staff.web.viewAll")}
          onPress={() => router.push("/requests")}
          cssInterop={false}
          style={({ pressed }) => ({
            minHeight: 48,
            flexDirection: "row",
            alignItems: "center",
            gap: spacing.xs,
            paddingHorizontal: spacing.md,
            borderRadius: radii.md,
            backgroundColor: pressed ? colors["primary-surface"] : "transparent",
          })}
        >
          <Text style={[typography.label, { color: colors.primary }]}>{t("staff.web.viewAll")}</Text>
          <ArrowRight size={18} color={colors.primary} />
        </Pressable>
      </View>

      {requests.isPending ? (
        <LoadingState />
      ) : requests.isError ? (
        <ErrorState messageKey={errorMessageKey(requests.error)} onRetry={() => void requests.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState icon={FileText} title={t("staff.requests.emptyTitle")} />
      ) : (
        <View>
          <View style={{ flexDirection: "row", paddingBottom: spacing.sm }}>
            {COLUMNS.map((c) => (
              <Text key={c.key} style={[typography.caption, { flex: c.flex, color: colors["text-secondary"] }]}>
                {t(`staff.web.columns.${c.key}`)}
              </Text>
            ))}
          </View>
          {rows.map((r) => (
            <QueueRow key={r.id} request={r} />
          ))}
        </View>
      )}
    </View>
  );
}

/** Height of the turnaround bars' plot area. */
const BAR_AREA = 140;

/**
 * Median hours from Submitted to Ready for Pickup: the hero number is this week,
 * the bars compare it with last week and the target. One measure, so one hue and
 * no legend; each bar carries its own value and label. The target is a hollow dashed bar.
 */
function TurnaroundChart() {
  const { t } = useTranslation();
  const turnaround = useRequestTurnaround(true);
  useRefreshOnFocus(turnaround.refetch);
  const hours = (h: number | null) => (h === null ? "—" : t("staff.web.turnaround.hours", { hours: h.toFixed(1) }));

  let body;
  if (turnaround.isPending) body = <LoadingState />;
  else if (turnaround.isError)
    body = <ErrorState messageKey={errorMessageKey(turnaround.error)} onRetry={() => void turnaround.refetch()} />;
  else {
    const { current, previous } = turnaround.data;
    const target = REQUEST_RULES.turnaroundTargetHours;
    const bars = [
      { key: "current", color: colors.primary, ...current },
      { key: "previous", color: "#6B7FA3", ...previous },
      { key: "target", color: null, medianHours: target, count: null },
    ] as const;
    const max = Math.max(current.medianHours ?? 0, previous.medianHours ?? 0, target);
    body = (
      <View
        accessible
        accessibilityLabel={t("staff.web.turnaround.a11y", { current: hours(current.medianHours), previous: hours(previous.medianHours), target: hours(target) })}
        style={{ gap: spacing.md }}
      >
        <Text style={[typography.title, { color: colors.navy }]}>{hours(current.medianHours)}</Text>
        <View style={{ flexDirection: "row", justifyContent: "space-around", alignItems: "flex-end", height: BAR_AREA + 24, borderBottomWidth: 1, borderBottomColor: colors.border }}>
          {bars.map((b) => (
            <View key={b.key} style={{ width: 96, alignItems: "center", gap: spacing.xs }}>
              <Text style={[typography.label, { color: colors["text-primary"] }]}>{hours(b.medianHours)}</Text>
              <View
                style={{
                  width: 56,
                  height: max && b.medianHours !== null ? Math.max(4, (b.medianHours / max) * BAR_AREA) : 0,
                  borderTopLeftRadius: 4,
                  borderTopRightRadius: 4,
                  ...(b.color
                    ? { backgroundColor: b.color }
                    : { borderWidth: 2, borderBottomWidth: 0, borderStyle: "dashed", borderColor: colors.navy }),
                }}
              />
            </View>
          ))}
        </View>
        <View style={{ flexDirection: "row", justifyContent: "space-around" }}>
          {bars.map((b) => (
            <View key={b.key} style={{ width: 96, alignItems: "center" }}>
              <Text style={[typography.label, { color: colors["text-primary"] }]}>{t(`staff.web.turnaround.${b.key}`)}</Text>
              {b.count !== null ? (
                <Text style={[typography.caption, { color: colors["text-secondary"] }]}>
                  {t("staff.web.turnaround.count", { count: b.count })}
                </Text>
              ) : null}
            </View>
          ))}
        </View>
      </View>
    );
  }

  return (
    <View style={[card, { gap: spacing.sm }]}>
      <Text accessibilityRole="header" style={[typography.sectionTitle, { color: colors.navy }]}>
        {t("staff.web.turnaround.title")}
      </Text>
      <Text style={[typography.caption, { color: colors["text-secondary"] }]}>{t("staff.web.turnaround.subtitle")}</Text>
      {body}
    </View>
  );
}

/**
 * Staff dashboard for the hall desktop (web ≥1024px), after the "Staff Dashboard"
 * panel of design/My Abucaynon App UI Design.png: stat cards, then the requests queue.
 */
export function StaffDesktopDashboard() {
  const { t } = useTranslation();
  const summary = useStaffSummary();
  const unread = useUnreadCount();
  const canViewAnalytics = useCan("analytics.view");
  useRefreshOnFocus(summary.refetch);

  const visible = summary.data ? QUEUES.filter((q) => summary.data[q.key] !== null) : [];

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.surface }} contentContainerStyle={{ padding: spacing.xl, gap: spacing.lg }}>
      <View style={{ width: "100%", maxWidth: 1280, alignSelf: "center", gap: spacing.lg }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
          <Text accessibilityRole="header" style={[typography.title, { color: colors.navy, flex: 1 }]}>
            {t("staff.web.dashboardTitle")}
          </Text>
          <NotificationBadge count={unread.data?.count ?? 0} onPress={() => router.push("/notifications")} />
        </View>

        {summary.isPending ? (
          <LoadingState />
        ) : summary.isError ? (
          <ErrorState messageKey={errorMessageKey(summary.error)} onRetry={() => void summary.refetch()} />
        ) : visible.length === 0 ? (
          <EmptyState icon={ShieldCheck} title={t("staff.noQueuesTitle")} body={t("staff.noQueuesBody")} />
        ) : (
          <>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.md }}>
              {visible.map((q) => (
                <StatCard key={q.key} queue={q} label={t(`staff.queues.${q.key}`)} count={summary.data[q.key] ?? 0} />
              ))}
            </View>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.md, alignItems: "flex-start" }}>
              {/* requestsPending is null when the role lacks requests.process, so the queue would 403. */}
              {summary.data.requestsPending !== null ? (
                <View style={{ flex: 2, minWidth: 560 }}>
                  <RequestsQueue />
                </View>
              ) : null}
              {canViewAnalytics ? (
                <View style={{ flex: 1, minWidth: 300 }}>
                  <TurnaroundChart />
                </View>
              ) : null}
            </View>
          </>
        )}
      </View>
    </ScrollView>
  );
}
