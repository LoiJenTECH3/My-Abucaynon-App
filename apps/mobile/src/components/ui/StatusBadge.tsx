import type { BookingDisplayStatus, ReportStatus, RequestStatus } from "@abucaynon/shared";
import {
  Ban,
  CalendarCheck,
  CircleCheck,
  CircleDot,
  CircleHelp,
  Clock,
  FileSearch,
  Hourglass,
  PackageCheck,
  Timer,
  Wallet,
  UserCheck,
  Wrench,
  XCircle,
  type LucideIcon,
} from "lucide-react-native";
import { useTranslation } from "react-i18next";

import { StatusChip, type ChipSize, type Tone } from "./StatusChip";

type Look = { tone: Tone; icon: LucideIcon };

const REQUEST: Record<RequestStatus, Look> = {
  submitted: { tone: "info", icon: CircleDot },
  under_review: { tone: "warning", icon: FileSearch },
  needs_info: { tone: "error", icon: CircleHelp },
  ready_for_pickup: { tone: "success", icon: PackageCheck },
  released: { tone: "neutral", icon: CircleCheck },
  rejected: { tone: "error", icon: XCircle },
};

const REPORT: Record<ReportStatus, Look> = {
  received: { tone: "info", icon: CircleDot },
  assigned: { tone: "primary", icon: UserCheck },
  in_progress: { tone: "warning", icon: Wrench },
  resolved: { tone: "success", icon: CircleCheck },
  closed: { tone: "neutral", icon: CircleCheck },
};

const BOOKING: Record<BookingDisplayStatus, Look> = {
  pending: { tone: "warning", icon: Hourglass },
  paid: { tone: "info", icon: Wallet },
  approved: { tone: "success", icon: CalendarCheck },
  in_use: { tone: "primary", icon: Timer },
  picked_up: { tone: "primary", icon: PackageCheck },
  completed: { tone: "neutral", icon: CircleCheck },
  returned: { tone: "neutral", icon: CircleCheck },
  rejected: { tone: "error", icon: XCircle },
  cancelled: { tone: "neutral", icon: Ban },
  expired: { tone: "neutral", icon: Clock },
  blocked: { tone: "neutral", icon: Ban },
};

export type StatusBadgeProps = (
  | { kind: "request"; status: RequestStatus }
  | { kind: "report"; status: ReportStatus }
  | { kind: "booking"; status: BookingDisplayStatus }
) & { size?: ChipSize };

/** Status pill with icon + translated text, so color is never the only signal. */
export function StatusBadge(props: StatusBadgeProps) {
  const { t } = useTranslation();
  const look =
    props.kind === "request" ? REQUEST[props.status] : props.kind === "report" ? REPORT[props.status] : BOOKING[props.status];
  return <StatusChip tone={look.tone} icon={look.icon} label={t(`status.${props.kind}.${props.status}`)} size={props.size} />;
}
