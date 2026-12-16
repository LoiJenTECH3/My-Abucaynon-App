import type { Permission } from "@abucaynon/shared";
import { router } from "expo-router";
import { useCallback } from "react";

import { useMe } from "@/features/me/api";
import { setupStep } from "@/features/me/setup";

/**
 * Gate for submit actions. Residents who haven't finished setup go to the next
 * step (Consent, then Complete Profile); unverified ones go to "Visit the hall to verify";
 * anyone else without the permission is told it isn't available to them. This
 * only shapes the UI: the API checks the permission and verified status again.
 */
export function useProtectedAction(permission: Permission) {
  const { data: me } = useMe();
  return useCallback(
    (onAllowed: () => void, onForbidden: () => void) => {
      if (me?.permissions.includes(permission)) return onAllowed();
      if (me) {
        const step = setupStep(me);
        if (step === "consent") return router.push("/consent");
        if (step === "profile") return router.push("/complete-profile");
        if (step === "hall") return router.push("/verify-at-hall?from=action");
      }
      onForbidden();
    },
    [me, permission],
  );
}
