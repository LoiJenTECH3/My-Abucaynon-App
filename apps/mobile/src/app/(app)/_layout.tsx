import { useAuth } from "@clerk/expo";
import { Redirect, Stack } from "expo-router";

import { CrashScreen } from "@/components/errors/CrashScreen";
import { ErrorState, LoadingState } from "@/components/ui/StateViews";
import { useMe } from "@/features/me/api";
import { errorMessageKey } from "@/lib/api";

/** Crashes in the signed-in area render inside the providers, with the same way out. */
export { CrashScreen as ErrorBoundary };

/**
 * Signed-in area. Which screen shows comes from OUR database (/v1/me), never Clerk:
 *   consent required → Data Privacy Consent
 *   no profile       → Complete Resident Profile
 *   otherwise        → the resident tabs, verified or not. Unverified residents
 *                      see the hall-verification banner and screen instead of
 *                      being blocked from read-only services.
 */
export default function AppLayout() {
  const { isLoaded, isSignedIn } = useAuth();
  const me = useMe();

  if (!isLoaded) return null;
  if (!isSignedIn) return <Redirect href="/sign-in" />;
  if (me.isPending) return <LoadingState fullScreen />;
  if (me.isError) {
    return <ErrorState fullScreen messageKey={errorMessageKey(me.error)} onRetry={() => void me.refetch()} />;
  }

  const needsConsent = me.data.consentRequired;
  const needsProfile = !needsConsent && me.data.profile === null;
  const ready = !needsConsent && !needsProfile;

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={needsConsent} redirectTo="/home">
        <Stack.Screen name="consent" />
      </Stack.Protected>
      <Stack.Protected guard={needsProfile} redirectTo="/home">
        <Stack.Screen name="complete-profile" />
      </Stack.Protected>
      <Stack.Protected guard={ready} redirectTo={needsConsent ? "/consent" : "/complete-profile"}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="verify-at-hall" options={{ presentation: "modal" }} />
      </Stack.Protected>
    </Stack>
  );
}
