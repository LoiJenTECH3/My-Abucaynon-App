import { CircleCheck, CircleAlert, Hourglass } from "lucide-react-native";
import { useTranslation } from "react-i18next";

import { StatusChip, type ChipSize } from "./StatusChip";

export type VerificationState = "verified" | "pending" | "unverified";

/**
 * verified: staff ticked Verified at the hall.
 * pending: profile done, waiting for the in-person hall visit.
 * unverified: profile not completed yet.
 */
export function VerificationBadge({ state, size }: { state: VerificationState; size?: ChipSize }) {
  const { t } = useTranslation();
  if (state === "verified") return <StatusChip tone="success" icon={CircleCheck} label={t("verification.verified")} size={size} />;
  if (state === "pending") return <StatusChip tone="warning" icon={Hourglass} label={t("verification.pending")} size={size} />;
  return <StatusChip tone="error" icon={CircleAlert} label={t("verification.unverified")} size={size} />;
}
