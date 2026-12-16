import type { Me } from "@abucaynon/shared";

import type { VerificationState } from "@/components/ui/VerificationBadge";

/** Verified flag comes from our database only; a signed-in user is never assumed verified. */
export function verificationState(me: Me): VerificationState {
  if (me.verified) return "verified";
  return me.profile ? "pending" : "unverified";
}
