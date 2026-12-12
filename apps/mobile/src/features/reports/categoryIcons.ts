import type { ReportCategoryCode } from "@abucaynon/shared";
import {
  CircleEllipsis,
  Construction,
  Droplets,
  Lightbulb,
  PawPrint,
  Siren,
  Trash,
  Volume2,
  type LucideIcon,
} from "lucide-react-native";

/** One icon per report category, always shown next to its text label. */
export const CATEGORY_ICONS: Record<ReportCategoryCode, LucideIcon> = {
  noise: Volume2,
  garbage: Trash,
  drainage: Droplets,
  street_lights: Lightbulb,
  road_damage: Construction,
  peace_order: Siren,
  stray_animals: PawPrint,
  others: CircleEllipsis,
};

/** Icon color and the soft circle behind it, per category (design: "Report a Problem" tiles). */
export const CATEGORY_COLORS: Record<ReportCategoryCode, { color: string; tint: string }> = {
  noise: { color: "#1A3A8F", tint: "#FDEBDD" },
  garbage: { color: "#2E7D32", tint: "#E8F5E9" },
  drainage: { color: "#1557B0", tint: "#E3EEFC" },
  street_lights: { color: "#A15C00", tint: "#FFF4DC" },
  road_damage: { color: "#C25100", tint: "#FFE9D6" },
  peace_order: { color: "#1557B0", tint: "#E3EEFC" },
  stray_animals: { color: "#6D4C41", tint: "#EFEBE9" },
  others: { color: "#455A64", tint: "#ECEFF1" },
};
