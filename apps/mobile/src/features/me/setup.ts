import type { Me } from "@abucaynon/shared";
import type { Href } from "expo-router";

/**
 * Where a signed-in resident is in account setup. After Clerk sign-in everyone
 * lands on the Dashboard; these steps are reached from its "Finish setting up"
 * card (or when they try to submit something):
 *   consent → Data Privacy Consent (RA 10173: before any profile data is stored)
 *   profile → Complete Your Profile
 *   hall    → visit the barangay hall so staff can verify them
 *   done    → verified
 */
export type SetupStep = "consent" | "profile" | "hall" | "done";

export function setupStep(me: Me): SetupStep {
  if (me.consentRequired) return "consent";
  if (me.profile === null) return "profile";
  if (!me.verified) return "hall";
  return "done";
}

/** The screen for each step that still needs doing. */
export const SETUP_ROUTES: Record<Exclude<SetupStep, "done">, Href> = {
  consent: "/consent",
  profile: "/complete-profile",
  hall: "/verify-at-hall",
};
