import { ANNOUNCEMENT_CATEGORIES, type Announcement, type AnnouncementCategory } from "@abucaynon/shared";
import { Image } from "expo-image";
import { router } from "expo-router";
import { ImageOff, Megaphone, Pin, Plus, Siren } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, View } from "react-native";

import { FilterChips } from "@/components/ui/FilterChips";
import { InfiniteList } from "@/components/ui/InfiniteList";
import { ListItem } from "@/components/ui/ListItem";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { EmptyState } from "@/components/ui/StateViews";
import { StatusChip } from "@/components/ui/StatusChip";
import { Text } from "@/components/ui/Text";
import { useAnnouncements } from "@/features/announcements/api";
import { formatDate } from "@/lib/format";
import { useRefreshOnFocus } from "@/lib/useRefreshOnFocus";
import { colors, radii, spacing, typography } from "@/theme";

import { DesktopPageShell, deskPanel, deskPanelColumn, deskPanelColumnContent, deskRow } from "@/components/navigation/DesktopPageShell";
import { useStaffGrid } from "./StaffDesktopDashboard";

type Filter = AnnouncementCategory | "all";

const openEdit = (id: string) => router.push({ pathname: "/manage-announcements/[id]", params: { id } });

/**
 * Staff → Announcements: every post, newest first, filterable by category; open
 * one to edit it. On the hall desktop the filters sit in a left panel beside a table.
 */
export function StaffAnnouncementsScreen() {
  const { t } = useTranslation();
  const [filter, setFilter] = useState<Filter>("all");
  const list = useAnnouncements(filter === "all" ? null : filter);
  useRefreshOnFocus(list.refetch);
  const wide = Boolean(useStaffGrid().columns);

  const controls = (
    <View style={{ gap: spacing.md }}>
      <Text color="text-secondary">{t("staff.announcements.intro")}</Text>
      <PrimaryButton
        label={t("staff.announcements.new")}
        trailingIcon={<Plus size={22} color="#FFFFFF" />}
        onPress={() => router.push("/manage-announcements/new")}
      />
      <FilterChips
        label={t("announcements.filterLabel")}
        value={filter}
        onChange={setFilter}
        options={[
          { value: "all", label: t("common.all") },
          ...ANNOUNCEMENT_CATEGORIES.map((c) => ({ value: c, label: t(`announcements.categories.${c}`) })),
        ]}
      />
    </View>
  );
  const empty = <EmptyState icon={Megaphone} title={t("announcements.empty")} body={t("staff.announcements.emptyBody")} />;

  if (!wide) {
    return <InfiniteList query={list} header={controls} renderItem={(a) => <AnnouncementRow item={a} />} empty={empty} />;
  }

  return (
    <DesktopPageShell clock title={t("staff.announcements.listTitle")} subtitle={t("staff.web.pages.announcements")}>
      <View style={{ flex: 1, flexDirection: "row" }}>
        <ScrollView style={deskPanelColumn} contentContainerStyle={deskPanelColumnContent}>
          <View style={deskPanel}>{controls}</View>
        </ScrollView>
        <View style={{ flex: 1 }}>
          <InfiniteList
            query={list}
            // The panel already narrows this column: no centring gutters.
            maxWidth={Number.MAX_SAFE_INTEGER}
            header={
              <View style={[tableCard, { flexDirection: "row", paddingTop: spacing.md, paddingBottom: spacing.sm }]}>
                {COLUMNS.map((c) => (
                  <Text key={c.key} variant="caption" color="text-secondary" style={{ flex: c.flex }}>
                    {t(c.label)}
                  </Text>
                ))}
              </View>
            }
            renderItem={(a) => <AnnouncementTableRow item={a} />}
            empty={empty}
          />
        </View>
      </View>
    </DesktopPageShell>
  );
}

function subtitleOf(t: (key: string) => string, a: Announcement) {
  const tags = [a.urgent ? t("announcements.urgent") : null, a.pinned ? t("announcements.pinned") : null];
  return [...tags, formatDate(a.publishedAt)].filter(Boolean).join(" · ");
}

/** Phone row. */
function AnnouncementRow({ item }: { item: Announcement }) {
  const { t } = useTranslation();
  const subtitle = subtitleOf(t, item);
  return (
    <ListItem
      icon={Megaphone}
      title={item.title}
      subtitle={subtitle}
      accessibilityLabel={t("staff.announcements.itemA11y", { title: item.title, details: subtitle })}
      onPress={() => openEdit(item.id)}
    />
  );
}

const tableCard = deskRow;

const COLUMNS = [
  { key: "picture", flex: 0.9, label: "staff.announcements.columns.picture" },
  { key: "title", flex: 3, label: "staff.announcements.title" },
  { key: "category", flex: 1.1, label: "staff.announcements.category" },
  { key: "flags", flex: 1.4, label: "staff.announcements.columns.flags" },
  { key: "published", flex: 1.1, label: "staff.announcements.columns.published" },
  { key: "action", flex: 0.8, label: "staff.web.columns.action" },
] as const;

/** Desktop row: thumbnail, title and the start of the message, category, Urgent/Pinned, date, Edit. */
function AnnouncementTableRow({ item }: { item: Announcement }) {
  const { t } = useTranslation();
  const cell = (i: number) => ({ flex: COLUMNS[i]!.flex, paddingRight: spacing.sm });
  return (
    <View style={[tableCard, { flexDirection: "row", alignItems: "center", minHeight: 72, paddingVertical: spacing.sm }]}>
      <View style={cell(0)}>
        {item.imageUrl ? (
          <Image source={item.imageUrl} accessible={false} style={{ width: 88, height: 50, borderRadius: radii.sm }} contentFit="cover" />
        ) : (
          <View style={{ width: 88, height: 50, borderRadius: radii.sm, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center" }}>
            <ImageOff size={20} color={colors["text-secondary"]} />
          </View>
        )}
      </View>
      <View style={[cell(1), { gap: 2 }]}>
        <Text variant="label" color="navy" numberOfLines={1}>
          {item.title}
        </Text>
        <Text variant="caption" color="text-secondary" numberOfLines={1}>
          {item.body}
        </Text>
      </View>
      <Text variant="caption" style={cell(2)}>
        {t(`announcements.categories.${item.category}`)}
      </Text>
      <View style={[cell(3), { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }]}>
        {item.urgent ? <StatusChip size="sm" tone="error" icon={Siren} label={t("announcements.urgent")} /> : null}
        {item.pinned ? <StatusChip size="sm" tone="primary" icon={Pin} label={t("announcements.pinned")} /> : null}
      </View>
      <Text variant="caption" color="text-secondary" style={cell(4)}>
        {formatDate(item.publishedAt)}
      </Text>
      <View style={cell(5)}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("staff.announcements.editA11y", { title: item.title })}
          onPress={() => openEdit(item.id)}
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
          <Text style={[typography.label, { color: colors.primary }]}>{t("staff.announcements.edit")}</Text>
        </Pressable>
      </View>
    </View>
  );
}
