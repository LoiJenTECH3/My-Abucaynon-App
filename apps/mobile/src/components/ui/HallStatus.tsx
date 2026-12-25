import { hallSessionAt } from "@abucaynon/shared";
import { DoorClosed, DoorOpen } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

import { colors, spacing, typography } from "@/theme";

import { StatusChip } from "./StatusChip";

/** "5:00 PM" from the hall's 24h "17:00". */
function hallTime(hhmm: string): string {
  const [h = 0, m = 0] = hhmm.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

/**
 * Whether the barangay hall is open right now (Asia/Manila), as a chip, with the
 * hall hours under it. `onDark` for the blue banner (light text), right-aligned.
 */
export function HallStatus({ onDark = false }: { onDark?: boolean }) {
  const { t } = useTranslation();
  const session = hallSessionAt(new Date());
  return (
    <View style={{ alignItems: onDark ? "flex-end" : "flex-start", gap: spacing.xs }}>
      <StatusChip
        tone={session ? "success" : "neutral"}
        icon={session ? DoorOpen : DoorClosed}
        label={session ? t("hall.open", { time: hallTime(session.close) }) : t("hall.closed")}
      />
      <Text
        style={[
          typography.caption,
          onDark ? { color: "#E3EDFF", textAlign: "right", maxWidth: 300 } : { color: colors["text-secondary"] },
        ]}
      >
        {t("hall.hours")}
      </Text>
    </View>
  );
}
