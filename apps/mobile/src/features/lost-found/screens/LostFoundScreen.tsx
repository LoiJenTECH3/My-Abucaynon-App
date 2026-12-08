import type { LostFoundItem } from "@abucaynon/shared";
import { Calendar, MapPin, Search } from "lucide-react-native";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { Button } from "@/components/ui/Button";
import { ConfirmationDialog } from "@/components/ui/ConfirmationDialog";
import { FilterChips } from "@/components/ui/FilterChips";
import { FormField } from "@/components/ui/FormField";
import { InfiniteList } from "@/components/ui/InfiniteList";
import { EmptyState } from "@/components/ui/StateViews";
import { StatusChip } from "@/components/ui/StatusChip";
import { useProtectedAction } from "@/features/services/useProtectedAction";
import { formatDate } from "@/lib/format";
import { useRefreshOnFocus } from "@/lib/useRefreshOnFocus";
import { colors, radii, spacing, typography } from "@/theme";

import { useLostFound } from "../api";

type Filter = "all" | "lost" | "found";

function useDebounced(value: string, ms = 400) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return debounced;
}

function ItemCard({ item, onClaim }: { item: LostFoundItem; onClaim: () => void }) {
  const { t } = useTranslation();
  return (
    <View
      style={{
        gap: spacing.xs + 2,
        padding: spacing.md,
        borderRadius: radii.lg,
        backgroundColor: colors.background,
        borderWidth: 1,
        borderColor: colors.border,
      }}
    >
      <StatusChip
        tone={item.type === "found" ? "success" : "warning"}
        icon={Search}
        label={t(`lostFound.${item.type}`)}
      />
      <Text style={[typography.sectionTitle, { color: colors.navy }]}>{item.title}</Text>
      <Text style={[typography.body, { color: colors["text-primary"] }]}>{item.description}</Text>
      <View style={{ flexDirection: "row", gap: spacing.sm, alignItems: "center" }}>
        <MapPin size={18} color={colors.primary} />
        <Text style={[typography.caption, { color: colors["text-primary"], flex: 1 }]}>{item.locationText}</Text>
      </View>
      <View style={{ flexDirection: "row", gap: spacing.sm, alignItems: "center" }}>
        <Calendar size={18} color={colors.primary} />
        <Text style={[typography.caption, { color: colors["text-primary"], flex: 1 }]}>
          {formatDate(`${item.happenedOn}T00:00:00+08:00`)}
        </Text>
      </View>
      {item.type === "found" ? <Button variant="secondary" label={t("lostFound.claim")} onPress={onClaim} /> : null}
    </View>
  );
}

/**
 * Lost & Found board. Browsing is open to every resident; posting and claiming
 * need verification and arrive with Sprint 10. Claims are staff-mediated, so no
 * contact details are ever shown here.
 */
export function LostFoundScreen() {
  const { t } = useTranslation();
  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");
  const q = useDebounced(search);
  const query = useLostFound(filter === "all" ? null : filter, q);
  const postGuard = useProtectedAction("lostfound.post");
  const claimGuard = useProtectedAction("lostfound.claim");
  const [notice, setNotice] = useState<"soon" | "forbidden" | null>(null);
  useRefreshOnFocus(query.refetch);

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <InfiniteList
        query={query}
        header={
          <View style={{ gap: spacing.sm }}>
            <FormField
              label={t("lostFound.searchLabel")}
              value={search}
              onChangeText={setSearch}
              placeholder={t("lostFound.searchPlaceholder")}
              returnKeyType="search"
              autoCorrect={false}
            />
            <FilterChips
              label={t("lostFound.filterLabel")}
              value={filter}
              onChange={setFilter}
              options={[
                { value: "all", label: t("common.all") },
                { value: "lost", label: t("lostFound.lost") },
                { value: "found", label: t("lostFound.found") },
              ]}
            />
            <Button
              label={t("lostFound.post")}
              onPress={() => postGuard(() => setNotice("soon"), () => setNotice("forbidden"))}
            />
          </View>
        }
        renderItem={(item) => (
          <ItemCard item={item} onClaim={() => claimGuard(() => setNotice("soon"), () => setNotice("forbidden"))} />
        )}
        empty={<EmptyState icon={Search} title={q ? t("lostFound.noMatches") : t("lostFound.empty")} />}
      />
      <ConfirmationDialog
        visible={notice !== null}
        title={notice === "forbidden" ? t("services.forbiddenTitle") : t("services.comingSoonTitle")}
        message={notice === "forbidden" ? t("errors.forbidden") : t("lostFound.comingSoonBody")}
        confirmLabel={t("common.ok")}
        cancelLabel={t("common.close")}
        onConfirm={() => setNotice(null)}
        onCancel={() => setNotice(null)}
      />
    </View>
  );
}
