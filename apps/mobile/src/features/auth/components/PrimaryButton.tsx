import type { ComponentProps } from "react";

import { PrimaryButton as BasePrimaryButton } from "@/components/ui/PrimaryButton";

/** The shared gradient button at the larger auth-mockup size. */
export function PrimaryButton(props: ComponentProps<typeof BasePrimaryButton>) {
  return <BasePrimaryButton height={66} fontSize={24.5} {...props} />;
}
