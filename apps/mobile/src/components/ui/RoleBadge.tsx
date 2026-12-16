import type { RoleKey } from "@abucaynon/shared";
import { BriefcaseBusiness, Landmark, Shield, ShieldCheck, type LucideIcon } from "lucide-react-native";
import { useTranslation } from "react-i18next";

import { StatusChip, type ChipSize, type Tone } from "./StatusChip";

const ROLE_CHIP: Record<Exclude<RoleKey, "resident">, { icon: LucideIcon; tone: Tone }> = {
  super_admin: { icon: ShieldCheck, tone: "primary" },
  official: { icon: Landmark, tone: "info" },
  staff: { icon: BriefcaseBusiness, tone: "info" },
  tanod: { icon: Shield, tone: "neutral" },
};

/**
 * Role chip shown next to the verification badge. Residents get none: the
 * verification badge already says "Resident".
 */
export function RoleBadge({ role, size }: { role: RoleKey; size?: ChipSize }) {
  const { t } = useTranslation();
  if (role === "resident") return null;
  const { icon, tone } = ROLE_CHIP[role];
  return <StatusChip tone={tone} icon={icon} label={t(`roles.${role}`)} size={size} />;
}
