import type { LucideIcon } from "lucide-react-native";

import { Button } from "./Button";

/** Outlined blue button (design system: Secondary). */
export function SecondaryButton(props: {
  label: string;
  onPress: () => void;
  icon?: LucideIcon;
  loading?: boolean;
  disabled?: boolean;
}) {
  return <Button variant="secondary" {...props} />;
}
