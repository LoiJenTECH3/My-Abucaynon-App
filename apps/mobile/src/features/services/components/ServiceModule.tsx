import type { ActiveItem, Permission } from "@abucaynon/shared";
import { CircleCheck, Hourglass, type LucideIcon } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { Card } from "@/components/ui/Card";
import { ConfirmationDialog } from "@/components/ui/ConfirmationDialog";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { Screen } from "@/components/ui/Screen";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/StateViews";
import { useActiveItems } from "@/features/me/api";
import { ActiveTransactionCard } from "@/features/me/components/ActiveTransactionCard";
import { errorMessageKey } from "@/lib/api";
import { useRefreshOnFocus } from "@/lib/useRefreshOnFocus";
import { colors, radii, spacing, typography } from "@/theme";

import { useProtectedAction } from "../useProtectedAction";

type Option = { key: string; label: string; description?: string; icon?: LucideIcon };

/**
 * Shared layout for Requests, Reports and Bookings until their own sprints add
 * the submit forms: what the service offers, the start button (verification
 * gate), and the resident's open items of that kind.
 */
export function ServiceModule({
  intro,
  optionsTitle,
  options,
  actionLabel,
  permission,
  kinds,
  emptyTitle,
}: {
  intro: string;
  optionsTitle: string;
  options: Option[];
  actionLabel: string;
  permission: Permission;
  kinds: ActiveItem["kind"][];
  emptyTitle: string;
}) {
  const { t } = useTranslation();
  const active = useActiveItems();
  const guard = useProtectedAction(permission);
  const [notice, setNotice] = useState<"soon" | "forbidden" | null>(null);
  useRefreshOnFocus(active.refetch);

  const mine = active.data?.items.filter((i) => kinds.includes(i.kind)) ?? [];

  return (
    <Screen edges={[]} onRefresh={() => void active.refetch()} refreshing={active.isRefetching}>
      <Text style={[typography.body, { color: colors["text-primary"] }]}>{intro}</Text>

      <View style={{ gap: spacing.sm }}>
        <SectionHeader title={optionsTitle} />
        <Card style={{ gap: spacing.md }}>
          {options.map((o) => {
            const Icon = o.icon ?? CircleCheck;
            return (
              <View key={o.key} style={{ flexDirection: "row", gap: spacing.md, alignItems: "flex-start" }}>
                <Icon size={24} color={colors.primary} strokeWidth={2.25} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[typography.body, { color: colors.navy, fontFamily: typography.label.fontFamily }]}>
                    {o.label}
                  </Text>
                  {o.description ? (
                    <Text style={[typography.caption, { color: colors["text-secondary"] }]}>{o.description}</Text>
                  ) : null}
                </View>
              </View>
            );
          })}
        </Card>
      </View>

      <PrimaryButton
        label={actionLabel}
        onPress={() => guard(() => setNotice("soon"), () => setNotice("forbidden"))}
      />

      <View
        style={{
          flexDirection: "row",
          gap: spacing.sm,
          padding: spacing.md,
          borderRadius: radii.md,
          backgroundColor: colors["info-surface"],
        }}
      >
        <Hourglass size={20} color={colors.info} />
        <Text style={[typography.caption, { color: colors["text-primary"], flex: 1 }]}>{t("services.comingSoonNote")}</Text>
      </View>

      <View style={{ gap: spacing.sm }}>
        <SectionHeader title={t("services.myItems")} />
        {active.isPending ? (
          <LoadingState />
        ) : active.isError ? (
          <ErrorState messageKey={errorMessageKey(active.error)} onRetry={() => void active.refetch()} />
        ) : mine.length === 0 ? (
          <EmptyState title={emptyTitle} />
        ) : (
          mine.map((item) => <ActiveTransactionCard key={item.id} item={item} />)
        )}
      </View>

      <ConfirmationDialog
        visible={notice !== null}
        title={notice === "forbidden" ? t("services.forbiddenTitle") : t("services.comingSoonTitle")}
        message={notice === "forbidden" ? t("errors.forbidden") : t("services.comingSoonBody")}
        confirmLabel={t("common.ok")}
        cancelLabel={t("common.close")}
        onConfirm={() => setNotice(null)}
        onCancel={() => setNotice(null)}
      />
    </Screen>
  );
}
