import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { CalendarDays, Megaphone } from "lucide-react-native";
import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { Platform, View, useWindowDimensions } from "react-native";

import { Screen } from "@/components/ui/Screen";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/StateViews";
import { ActivityCard } from "@/features/activities/components/ActivityCard";
import { useUpcomingActivities } from "@/features/activities/api";
import { AnnouncementCard } from "@/features/announcements/components/AnnouncementCard";
import { useHighlightedAnnouncements } from "@/features/announcements/api";
import { useActiveItems, useMe } from "@/features/me/api";
import { ActiveItemsPreview } from "@/features/me/components/ActiveItemsPreview";
import { SetupChecklist } from "@/features/me/components/SetupChecklist";
import { VerificationBanner } from "@/features/me/components/VerificationBanner";
import { setupStep } from "@/features/me/setup";
import { useUnreadCount } from "@/features/notifications/api";
import { PushPromptCard } from "@/features/push/components/PushPromptCard";
import { ServiceGrid } from "@/features/services/components/ServiceGrid";
import { errorMessageKey } from "@/lib/api";
import { DESKTOP_WIDTH } from "@/lib/layout";
import { useRefreshOnFocus } from "@/lib/useRefreshOnFocus";
import { colors, gradients, MINIMAL, spacing } from "@/theme";

import { AppHeader } from "../components/AppHeader";
import { GreetingCard } from "../components/GreetingCard";

const PREVIEW_ITEMS = 3;
/** Widest the desktop Home gets: two columns, not one stretched one. */
const DESKTOP_MAX_WIDTH = 1280;

/** Main resident dashboard. Every section loads, fails and retries on its own. */
export function HomeScreen() {
  const { t } = useTranslation();
  const me = useMe();
  const unread = useUnreadCount();
  const active = useActiveItems();
  const highlighted = useHighlightedAnnouncements();
  const upcoming = useUpcomingActivities();
  const [refreshing, setRefreshing] = useState(false);
  const { width } = useWindowDimensions();
  const wide = Platform.OS === "web" && width >= DESKTOP_WIDTH;

  const refetchAll = useCallback(
    () => Promise.all([me.refetch(), unread.refetch(), active.refetch(), highlighted.refetch(), upcoming.refetch()]),
    [me, unread, active, highlighted, upcoming],
  );
  useRefreshOnFocus(refetchAll);

  const onRefresh = async () => {
    setRefreshing(true);
    await refetchAll();
    setRefreshing(false);
  };

  // Sections: one column on phones, two on the web desktop.
  const headerSection = (
    <AppHeader unread={unread.data?.count ?? 0} onBellPress={() => router.push("/notifications")} />
  );
  const accountSection = (
    <>
      {me.data ? <GreetingCard me={me.data} onPress={() => router.push("/profile")} /> : null}
      {/* Next step after sign-in: finish setup (consent, profile), then the hall visit. */}
      {me.data ? <SetupChecklist me={me.data} /> : null}
      {me.data && setupStep(me.data) === "hall" ? <VerificationBanner /> : null}
      {/* Alerts are asked for only after onboarding (consent + profile), never on first launch. */}
      {me.data && (setupStep(me.data) === "hall" || setupStep(me.data) === "done") ? <PushPromptCard /> : null}
    </>
  );
  const servicesSection = (
    <View style={{ gap: spacing.sm }}>
      <SectionHeader title={t("home.servicesTitle")} info={t("services.hubIntro")} />
      <ServiceGrid showDescription={!MINIMAL} />
    </View>
  );
  const activeSection = <ActiveItemsPreview limit={PREVIEW_ITEMS} />;
  const announcementsSection = (
    <View style={{ gap: spacing.sm }}>
      <SectionHeader
        title={t("home.announcementsTitle")}
        actionLabel={t("common.seeAll")}
        actionA11yLabel={t("home.announcementsSeeAll")}
        onAction={() => router.push("/services/announcements")}
      />
      {highlighted.isPending ? (
        <LoadingState />
      ) : highlighted.isError ? (
        <ErrorState messageKey={errorMessageKey(highlighted.error)} onRetry={() => void highlighted.refetch()} />
      ) : highlighted.data.items.length === 0 ? (
        <EmptyState icon={Megaphone} title={t("home.announcementsEmpty")} />
      ) : (
        highlighted.data.items
          .slice(0, PREVIEW_ITEMS)
          .map((item) => <AnnouncementCard key={item.id} item={item} compact />)
      )}
    </View>
  );
  const activitiesSection = (
    <View style={{ gap: spacing.sm }}>
      <SectionHeader
        title={t("home.activitiesTitle")}
        actionLabel={t("common.seeAll")}
        actionA11yLabel={t("home.activitiesSeeAll")}
        onAction={() => router.push("/services/activities")}
      />
      {upcoming.isPending ? (
        <LoadingState />
      ) : upcoming.isError ? (
        <ErrorState messageKey={errorMessageKey(upcoming.error)} onRetry={() => void upcoming.refetch()} />
      ) : upcoming.data.items.length === 0 ? (
        <EmptyState icon={CalendarDays} title={t("home.activitiesEmpty")} />
      ) : (
        upcoming.data.items.map((item) => <ActivityCard key={item.id} item={item} compact />)
      )}
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <LinearGradient
        colors={gradients.sky}
        locations={[0, 0.18, 0.32, 0.45, 1]}
        style={{ position: "absolute", top: 0, left: 0, right: 0, height: 420 }}
      />
      <Screen background="transparent" onRefresh={() => void onRefresh()} refreshing={refreshing} contentStyle={wide ? { gap: spacing.md, paddingLeft: spacing.xl, paddingRight: spacing.xl } : { gap: spacing.md }}
      >
        {wide ? (
          // Web desktop: the banner across the top, then your things (account steps,
          // services, open transactions) on the left and barangay news on the right.
          <View style={{ width: "100%", maxWidth: DESKTOP_MAX_WIDTH, alignSelf: "center", gap: spacing.lg }}>
            {headerSection}
            <View style={{ flexDirection: "row", alignItems: "flex-start", gap: spacing.lg }}>
              <View style={{ flex: 3, gap: spacing.lg }}>
                <View style={{ gap: spacing.md }}>{accountSection}</View>
                {servicesSection}
                {activeSection}
              </View>
              <View style={{ flex: 2, gap: spacing.lg }}>
                {announcementsSection}
                {activitiesSection}
              </View>
            </View>
          </View>
        ) : (
          <>
            {headerSection}
            {accountSection}
            {servicesSection}
            {activeSection}
            {announcementsSection}
            {activitiesSection}
          </>
        )}
      </Screen>
    </View>
  );
}
