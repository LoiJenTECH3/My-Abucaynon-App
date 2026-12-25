import type { StaffSummary } from "@abucaynon/shared";
import { router } from "expo-router";
import { CalendarDays, ClipboardList, FileText, TriangleAlert, UserCheck, type LucideIcon } from "lucide-react-native";

/** Dashboard queue tiles, shared by the phone list and the desktop stat cards. */
export const QUEUES: { key: keyof StaffSummary; icon: LucideIcon; color: string; tint: string }[] = [
  { key: "requestsPending", icon: FileText, color: "#1557B0", tint: "#E8F0FC" },
  { key: "reportsUnassigned", icon: TriangleAlert, color: "#A15C00", tint: "#FFF4DC" },
  { key: "reportsAssignedToMe", icon: ClipboardList, color: "#A15C00", tint: "#FFF4DC" },
  { key: "bookingsPending", icon: CalendarDays, color: "#00695C", tint: "#E0F2F1" },
  { key: "residentsToVerify", icon: UserCheck, color: "#2E7D32", tint: "#E8F5E9" },
];

/** Queues with a working screen open it when tapped. */
export const QUEUE_LINKS: Partial<Record<keyof StaffSummary, () => void>> = {
  residentsToVerify: () => router.push({ pathname: "/residents", params: { verified: "false" } }),
  requestsPending: () => router.push("/requests"),
  reportsUnassigned: () => router.push({ pathname: "/requests", params: { view: "reports", status: "received" } }),
  reportsAssignedToMe: () => router.push({ pathname: "/requests", params: { view: "reports" } }),
  bookingsPending: () => router.push({ pathname: "/bookings", params: { view: "approvals" } }),
};
