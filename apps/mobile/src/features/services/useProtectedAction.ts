import type { Permission } from "@abucaynon/shared";
import { router } from "expo-router";
import { useCallback } from "react";

import { useMe } from "@/features/me/api";

/**
 * Gate for submit actions. Unverified residents go to "Visit the hall to verify";
 * anyone else without the permission is told it isn't available to them. This
 * only shapes the UI: the API checks the permission and verified status again.
 */
export function useProtectedAction(permission: Permission) {
  const { data: me } = useMe();
  return useCallback(
    (onAllowed: () => void, onForbidden: () => void) => {
      if (me?.permissions.includes(permission)) return onAllowed();
      if (me && !me.verified) return router.push("/verify-at-hall?from=action");
      onForbidden();
    },
    [me, permission],
  );
}
