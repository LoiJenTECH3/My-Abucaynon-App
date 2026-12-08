import type { LostFoundCategory } from "@abucaynon/shared";
import {
  FileText,
  Gem,
  KeyRound,
  Package,
  PawPrint,
  ShoppingBag,
  Smartphone,
  Umbrella,
  Wallet,
  type LucideIcon,
} from "lucide-react-native";

/** Placeholder icon for posts without a photo, per category. */
export const LOST_FOUND_ICONS: Record<LostFoundCategory, LucideIcon> = {
  wallets_ids: Wallet,
  phones_gadgets: Smartphone,
  keys: KeyRound,
  bags: ShoppingBag,
  documents: FileText,
  jewelry: Gem,
  pets: PawPrint,
  personal_items: Umbrella,
  others: Package,
};

/** Posts store the category as text; anything unknown falls back to "others". */
export function lostFoundCategory(category: string): LostFoundCategory {
  return category in LOST_FOUND_ICONS ? (category as LostFoundCategory) : "others";
}
