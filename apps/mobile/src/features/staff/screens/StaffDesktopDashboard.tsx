import { REQUEST_RULES, bookingDisplayStatus, hallSessionAt, type StaffRequestItem } from "@abucaynon/shared";
import { router, type Href } from "expo-router";
import {
  ArrowRight,
  CalendarDays,
  ChevronRight,
  Clock,
  DoorClosed,
  DoorOpen,
  FileText,
  Megaphone,
  Plus,
  Search,
  ShieldCheck,
  UserCheck,
  type LucideIcon,
} from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Platform, Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";

import { NotificationBadge } from "@/components/ui/NotificationBadge";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/StateViews";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { StatusChip } from "@/components/ui/StatusChip";
import { useAnnouncements } from "@/features/announcements/api";
import { formatDay, formatTimeRange, manilaDay } from "@/features/bookings/format";
import { useCan, useMe } from "@/features/me/api";
import { useUnreadCount } from "@/features/notifications/api";
import { errorMessageKey } from "@/lib/api";
import { formatDate, manilaHour } from "@/lib/format";
import { useRefreshOnFocus } from "@/lib/useRefreshOnFocus";
import { colors, radii, spacing, typography } from "@/theme";

import { useRequestTurnaround, useStaffCourtDay, useStaffInventoryDay, useStaffRequests, useStaffSummary } from "../api";
import { QUEUES, QUEUE_LINKS } from "../queues";
import { useWaitingLabel } from "./StaffRequestsScreen";

/** At this width (the hall desktop) staff web gets the sidebar and this dashboard. */
export const DESKTOP_WIDTH = 1024;

/** Widest the staff desktop content gets. */
export const DESKTOP_MAX_WIDTH = 1280;

/** Staff lists on the hall desktop: two columns across the wide content area (props for InfiniteList). */
export function useStaffGrid() {
  const { width } = useWindowDimensions();
  return Platform.OS === "web" && width >= DESKTOP_WIDTH ? { columns: 2, maxWidth: DESKTOP_MAX_WIDTH } : {};
}

/** A grid cell: shares the row; a lone last item keeps half the width. */
export const gridCell = { flex: 1, maxWidth: "50%" } as const;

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

/** A panel's title with an optional link on the right (e.g. "View all"). */
function PanelHeader({ title, link, href }: { title: string; link?: string; href?: Href }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
      <Text accessibilityRole="header" style={[typography.sectionTitle, { color: colors.navy, flex: 1 }]}>
        {title}
      </Text>
      {link && href ? (
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={link}
          onPress={() => router.push(href)}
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
          <Text style={[typography.label, { color: colors.primary }]}>{link}</Text>
          <ArrowRight size={18} color={colors.primary} />
        </Pressable>
      ) : null}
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
      <PanelHeader title={t("staff.web.queueTitle")} link={t("staff.web.viewAll")} href="/requests" />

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

/** "5:00 PM" from the hall's 24h "17:00". */
function hallTime(hhmm: string): string {
  const [h = 0, m = 0] = hhmm.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

function greetingKey(hour: number) {
  if (hour < 12) return "home.greeting.morning";
  if (hour < 18) return "home.greeting.afternoon";
  return "home.greeting.evening";
}

/** Greeting, today's date and whether the hall is open right now (staff answer that all day). */
function DashboardHeader() {
  const { t } = useTranslation();
  const me = useMe().data;
  const unread = useUnreadCount();
  const now = new Date();
  const session = hallSessionAt(now);
  const name = me?.profile?.firstName || t("home.greeting.fallbackName");
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md, flexWrap: "wrap" }}>
      <View style={{ flex: 1, minWidth: 320, gap: spacing.xs }}>
        <Text accessibilityRole="header" style={[typography.title, { color: colors.navy }]}>
          {t(greetingKey(manilaHour(now)), { name })}
        </Text>
        <Text style={[typography.body, { color: colors["text-secondary"] }]}>
          {t("staff.web.dashboardTitle")} · {formatDate(now.toISOString())}
        </Text>
      </View>
      <View style={{ alignItems: "flex-end", gap: spacing.xs }}>
        <StatusChip
          tone={session ? "success" : "neutral"}
          icon={session ? DoorOpen : DoorClosed}
          label={session ? t("staff.web.hallOpen", { time: hallTime(session.close) }) : t("staff.web.hallClosed")}
        />
        <Text style={[typography.caption, { color: colors["text-secondary"] }]}>{t("staff.web.hallHours")}</Text>
      </View>
      <NotificationBadge count={unread.data?.count ?? 0} onPress={() => router.push("/notifications")} />
    </View>
  );
}

/** One quick-action tile: icon + text, opens a screen. */
function ActionTile({ icon: Icon, label, href, primary }: { icon: LucideIcon; label: string; href: Href; primary?: boolean }) {
  const fg = primary ? "#FFFFFF" : colors.primary;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => router.push(href)}
      cssInterop={false}
      style={({ pressed }) => [
        card,
        {
          flex: 1,
          minWidth: 200,
          minHeight: 64,
          paddingVertical: spacing.md,
          flexDirection: "row",
          alignItems: "center",
          gap: spacing.sm,
          ...(primary ? { backgroundColor: pressed ? colors.navy : colors.primary, borderColor: colors.primary } : null),
        },
        !primary && pressed ? { backgroundColor: colors["primary-surface"] } : null,
      ]}
    >
      <Icon size={24} color={fg} />
      <Text style={[typography.button, { color: fg, flex: 1 }]}>{label}</Text>
      <ChevronRight size={20} color={fg} />
    </Pressable>
  );
}

/** Shortcuts to the jobs staff do most at the counter, only those the role may do. */
function QuickActions() {
  const { t } = useTranslation();
  const actions = [
    useCan("announcements.manage") && { icon: Plus, label: t("staff.web.actions.newAnnouncement"), href: "/manage-announcements/new", primary: true },
    useCan("requests.process") && { icon: Search, label: t("staff.web.actions.findRequest"), href: "/requests" },
    useCan("residents.verify") && {
      icon: UserCheck,
      label: t("staff.web.actions.verifyResidents"),
      href: { pathname: "/residents", params: { verified: "false" } },
    },
    useCan("bookings.process") && { icon: CalendarDays, label: t("staff.web.actions.courtSchedule"), href: "/bookings" },
  ].filter((a) => a !== false) as { icon: LucideIcon; label: string; href: Href; primary?: boolean }[];
  if (actions.length === 0) return null;
  return (
    <View style={{ gap: spacing.sm }}>
      <Text accessibilityRole="header" style={[typography.sectionTitle, { color: colors.navy }]}>
        {t("staff.web.quickActions")}
      </Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.md }}>
        {actions.map((a) => (
          <ActionTile key={a.label} {...a} />
        ))}
      </View>
    </View>
  );
}

/** Today's court bookings and blocks, compact: time, who, status. */
function TodayCourt({ today }: { today: string }) {
  const { t } = useTranslation();
  const day = useStaffCourtDay(today);
  useRefreshOnFocus(day.refetch);
  let body;
  if (day.isPending) body = <LoadingState />;
  else if (day.isError) body = <ErrorState messageKey={errorMessageKey(day.error)} onRetry={() => void day.refetch()} />;
  else if (day.data.bookings.length === 0) body = <EmptyState icon={CalendarDays} title={t("staff.bookings.courtEmpty")} />;
  else
    body = (
      <View>
        {day.data.bookings.map((b) => (
          <View
            key={b.id}
            style={{ flexDirection: "row", alignItems: "center", gap: spacing.md, minHeight: 56, borderTopWidth: 1, borderTopColor: colors.border }}
          >
            <Clock size={18} color={colors["text-secondary"]} />
            <Text style={[typography.label, { color: colors.navy, width: 190 }]}>{formatTimeRange(b.startsAt, b.endsAt)}</Text>
            <Text style={[typography.caption, { color: colors["text-primary"], flex: 1 }]} numberOfLines={1}>
              {b.status === "blocked"
                ? t("staff.bookings.block", { reason: b.reason ?? "" })
                : (b.residentName ?? t("staff.bookings.deletedAccount"))}
            </Text>
            <StatusBadge kind="booking" status={bookingDisplayStatus(b.status, b.paid)} />
          </View>
        ))}
      </View>
    );
  return (
    <View style={[card, { gap: spacing.md }]}>
      <PanelHeader title={`${t("staff.web.todayCourt")} · ${formatDay(today)}`} link={t("staff.web.openSchedule")} href="/bookings" />
      {body}
    </View>
  );
}

/** Each item's stock left today as a bar (available of total owned). */
function StockToday({ today }: { today: string }) {
  const { t } = useTranslation();
  const day = useStaffInventoryDay(today);
  useRefreshOnFocus(day.refetch);
  let body;
  if (day.isPending) body = <LoadingState />;
  else if (day.isError) body = <ErrorState messageKey={errorMessageKey(day.error)} onRetry={() => void day.refetch()} />;
  else
    body = day.data.items.map((i) => {
      const name = t(`bookings.${i.code}`);
      const left = t("staff.bookings.availableOf", { available: i.available, total: i.totalOwned });
      const share = i.totalOwned ? i.available / i.totalOwned : 0;
      return (
        <View key={i.code} accessible accessibilityLabel={`${name}: ${left}`} style={{ gap: spacing.xs }}>
          <View style={{ flexDirection: "row", gap: spacing.sm }}>
            <Text style={[typography.label, { color: colors["text-primary"], flex: 1 }]}>{name}</Text>
            <Text style={[typography.label, { color: i.available === 0 ? colors.error : colors.navy }]}>{left}</Text>
          </View>
          <View style={{ height: 10, borderRadius: 5, backgroundColor: colors.border, overflow: "hidden" }}>
            <View style={{ width: `${share * 100}%`, height: "100%", backgroundColor: i.available === 0 ? colors.error : colors.success }} />
          </View>
        </View>
      );
    });
  return (
    <View style={[card, { gap: spacing.md }]}>
      <PanelHeader title={t("staff.web.stockToday")} link={t("staff.web.openRentals")} href={{ pathname: "/bookings", params: { view: "rentals" } }} />
      {body}
    </View>
  );
}

/** The newest posts, so staff see what residents are reading; opens one for editing if allowed. */
function LatestAnnouncements({ canManage }: { canManage: boolean }) {
  const { t } = useTranslation();
  const list = useAnnouncements(null);
  useRefreshOnFocus(list.refetch);
  const rows = list.data?.pages[0]?.items.slice(0, 4) ?? [];
  let body;
  if (list.isPending) body = <LoadingState />;
  else if (list.isError) body = <ErrorState messageKey={errorMessageKey(list.error)} onRetry={() => void list.refetch()} />;
  else if (rows.length === 0) body = <EmptyState icon={Megaphone} title={t("announcements.empty")} />;
  else
    body = rows.map((a) => {
      const tags = [a.urgent ? t("announcements.urgent") : null, a.pinned ? t("announcements.pinned") : null, formatDate(a.publishedAt)];
      const subtitle = tags.filter(Boolean).join(" · ");
      const content = (
        <>
          <Text style={[typography.label, { color: colors.navy }]} numberOfLines={2}>
            {a.title}
          </Text>
          <Text style={[typography.caption, { color: a.urgent ? colors.error : colors["text-secondary"] }]}>{subtitle}</Text>
        </>
      );
      const row = { gap: 2, paddingVertical: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border, minHeight: 56 } as const;
      return canManage ? (
        <Pressable
          key={a.id}
          accessibilityRole="button"
          accessibilityLabel={t("staff.announcements.itemA11y", { title: a.title, details: subtitle })}
          onPress={() => router.push({ pathname: "/manage-announcements/[id]", params: { id: a.id } })}
          cssInterop={false}
          style={({ pressed }) => [row, pressed ? { backgroundColor: colors["primary-surface"] } : null]}
        >
          {content}
        </Pressable>
      ) : (
        <View key={a.id} style={row}>
          {content}
        </View>
      );
    });
  return (
    <View style={[card, { gap: spacing.sm }]}>
      <PanelHeader
        title={t("staff.web.latestAnnouncements")}
        link={canManage ? t("staff.web.manage") : undefined}
        href={canManage ? "/manage-announcements" : undefined}
      />
      {body}
    </View>
  );
}

/**
 * Staff dashboard for the hall desktop (web ≥1024px): greeting and hall status,
 * queue counts, quick actions, then two columns: the work (requests queue, today's
 * court) and the side panels (turnaround, stock, latest posts). Each panel shows
 * only when the role may use it, so the API never answers 403 here.
 */
export function StaffDesktopDashboard() {
  const { t } = useTranslation();
  const summary = useStaffSummary();
  const canViewAnalytics = useCan("analytics.view");
  const canBookings = useCan("bookings.process");
  const canInventory = useCan("inventory.manage");
  const canManageAnnouncements = useCan("announcements.manage");
  useRefreshOnFocus(summary.refetch);
  const today = manilaDay(new Date());

  const visible = summary.data ? QUEUES.filter((q) => summary.data[q.key] !== null) : [];

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.surface }} contentContainerStyle={{ padding: spacing.xl, gap: spacing.lg }}>
      <View style={{ width: "100%", maxWidth: DESKTOP_MAX_WIDTH, alignSelf: "center", gap: spacing.lg }}>
        <DashboardHeader />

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
            <QuickActions />
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.md, alignItems: "flex-start" }}>
              <View style={{ flex: 2, minWidth: 560, gap: spacing.md }}>
                {/* requestsPending is null when the role lacks requests.process, so the queue would 403. */}
                {summary.data.requestsPending !== null ? <RequestsQueue /> : null}
                {canBookings ? <TodayCourt today={today} /> : null}
              </View>
              <View style={{ flex: 1, minWidth: 320, gap: spacing.md }}>
                {canViewAnalytics ? <TurnaroundChart /> : null}
                {canBookings || canInventory ? <StockToday today={today} /> : null}
                <LatestAnnouncements canManage={canManageAnnouncements} />
              </View>
            </View>
          </>
        )}
      </View>
    </ScrollView>
  );
}
