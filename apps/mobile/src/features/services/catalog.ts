import type { Href } from "expo-router";
import {
  CalendarDays,
  FileText,
  Megaphone,
  Search,
  TriangleAlert,
  Users,
  type LucideIcon,
} from "lucide-react-native";

export type ServiceKey = "documents" | "reports" | "lostFound" | "bookings" | "announcements" | "activities";

export type Service = {
  key: ServiceKey;
  icon: LucideIcon;
  /** Icon color and its tile tint (≥3:1 contrast for the glyph). */
  color: string;
  tint: string;
  href: Href;
};

/** The six service areas (SPEC §2), in the order of the Home grid. */
export const SERVICES: Service[] = [
  { key: "documents", icon: FileText, color: "#1557B0", tint: "#E8F0FC", href: "/services/requests" },
  { key: "reports", icon: TriangleAlert, color: "#A15C00", tint: "#FFF4DC", href: "/services/reports" },
  { key: "lostFound", icon: Search, color: "#2E7D32", tint: "#E8F5E9", href: "/services/lost-found" },
  { key: "bookings", icon: CalendarDays, color: "#00695C", tint: "#E0F2F1", href: "/services/bookings" },
  { key: "announcements", icon: Megaphone, color: "#B93C0B", tint: "#FFEDD5", href: "/services/announcements" },
  { key: "activities", icon: Users, color: "#6D28D9", tint: "#EDE9FE", href: "/services/activities" },
];
