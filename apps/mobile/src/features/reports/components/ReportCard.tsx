import type { ReportSummary } from "@abucaynon/shared";
import { router } from "expo-router";
import { ChevronRight, ImageIcon, MapPin } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { IconTile } from "@/components/ui/IconTile";
import { PressableCard } from "@/components/ui/PressableCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatDate } from "@/lib/format";
import { colors, spacing, typography } from "@/theme";

import { CATEGORY_ICONS } from "../categoryIcons";

/** One row in "My reports": category, status, date, purok, and what was attached. */
export function ReportCard({ report }: { report: ReportSummary }) {
  const { t } = useTranslation();
  const Icon = CATEGORY_ICONS[report.categoryCode];
  const title = t(`reports.categories.${report.categoryCode}`);
  const date = t("reports.detail.submittedOn", { date: formatDate(report.createdAt) });
  const status = t(`status.report.${report.status}`);

  return (
    <PressableCard
      accessibilityLabel={[title, status, date, report.purokName].join(". ")}
      accessibilityHint={t("activeItems.viewDetails")}
      onPress={() => router.push({ pathname: "/services/reports/[id]", params: { id: report.id } })}
      style={{ flexDirection: "row", alignItems: "center", gap: spacing.md, padding: spacing.md }}
    >
      <IconTile icon={Icon} color={colors.warning} tint={colors["warning-surface"]} size={48} />
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={[typography.label, { color: colors.navy }]}>{title}</Text>
        <StatusBadge kind="report" status={report.status} />
        <Text style={[typography.caption, { color: colors["text-secondary"] }]}>
          {date} · {report.purokName}
        </Text>
        {report.photoCount > 0 || report.hasLocation ? (
          <View style={{ flexDirection: "row", gap: spacing.md }}>
            {report.photoCount > 0 ? (
              <View style={{ flexDirection: "row", gap: 4, alignItems: "center" }}>
                <ImageIcon size={16} color={colors["text-secondary"]} />
                <Text style={[typography.caption, { color: colors["text-secondary"] }]}>
                  {t("reports.photoCount", { count: report.photoCount })}
                </Text>
              </View>
            ) : null}
            {report.hasLocation ? (
              <View style={{ flexDirection: "row", gap: 4, alignItems: "center" }}>
                <MapPin size={16} color={colors["text-secondary"]} />
                <Text style={[typography.caption, { color: colors["text-secondary"] }]}>{t("reports.pinned")}</Text>
              </View>
            ) : null}
          </View>
        ) : null}
      </View>
      <ChevronRight size={22} color={colors["text-secondary"]} />
    </PressableCard>
  );
}
