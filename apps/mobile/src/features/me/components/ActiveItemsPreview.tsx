import { router } from "expo-router";
import { ClipboardList } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { SectionHeader } from "@/components/ui/SectionHeader";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/StateViews";
import { errorMessageKey } from "@/lib/api";
import { spacing } from "@/theme";

import { useActiveItems } from "../api";
import { ActiveTransactionCard } from "./ActiveTransactionCard";

/** "My open transactions": the first few active requests, reports and bookings, with See all. Home and Services. */
export function ActiveItemsPreview({ limit = 3 }: { limit?: number }) {
  const { t } = useTranslation();
  const active = useActiveItems();
  return (
    <View style={{ gap: spacing.sm }}>
      <SectionHeader
        title={t("home.activeTitle")}
        actionLabel={active.data && active.data.items.length > 0 ? t("common.seeAll") : undefined}
        actionA11yLabel={t("home.activeSeeAll")}
        onAction={() => router.push("/services/items")}
      />
      {active.isPending ? (
        <LoadingState />
      ) : active.isError ? (
        <ErrorState messageKey={errorMessageKey(active.error)} onRetry={() => void active.refetch()} />
      ) : active.data.items.length === 0 ? (
        <EmptyState icon={ClipboardList} title={t("home.activeEmptyTitle")} body={t("home.activeEmptyBody")} />
      ) : (
        active.data.items.slice(0, limit).map((item) => <ActiveTransactionCard key={item.id} item={item} />)
      )}
    </View>
  );
}
