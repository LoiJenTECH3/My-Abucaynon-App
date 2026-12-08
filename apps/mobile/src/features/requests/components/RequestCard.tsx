import type { RequestSummary } from "@abucaynon/shared";
import { router } from "expo-router";
import { ChevronRight, FileText } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View } from "react-native";

import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatDate } from "@/lib/format";
import { colors, radii, spacing, typography } from "@/theme";

/** One row in "My requests": document, reference number, status and date. */
export function RequestCard({ request }: { request: RequestSummary }) {
  const { t } = useTranslation();
  const title = t(`documents.${request.documentCode}`);
  const date = t("activeItems.submittedOn", { date: formatDate(request.createdAt) });
  const status = t(`status.request.${request.status}`);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[title, request.referenceNo, status, date].join(". ")}
      accessibilityHint={t("activeItems.viewDetails")}
      onPress={() => router.push({ pathname: "/services/requests/[id]", params: { id: request.id } })}
      cssInterop={false}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.md,
        padding: spacing.md,
        borderRadius: radii.lg,
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: pressed ? colors["primary-surface"] : colors.background,
      })}
    >
      <View
        style={{
          width: 48,
          height: 48,
          borderRadius: 14,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#E8F0FC",
        }}
      >
        <FileText size={26} color="#1557B0" strokeWidth={2.25} />
      </View>
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={[typography.label, { color: colors.navy }]}>{title}</Text>
        <Text style={[typography.caption, { color: colors["text-primary"] }]}>{request.referenceNo}</Text>
        <StatusBadge kind="request" status={request.status} />
        <Text style={[typography.caption, { color: colors["text-secondary"] }]}>{date}</Text>
      </View>
      <ChevronRight size={22} color={colors["text-secondary"]} />
    </Pressable>
  );
}
