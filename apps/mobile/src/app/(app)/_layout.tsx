import { useAuth } from "@clerk/expo";
import { Redirect, Stack } from "expo-router";

import { CrashScreen } from "@/components/errors/CrashScreen";
import { ErrorState, LoadingState } from "@/components/ui/StateViews";
import { useMe } from "@/features/me/api";
import { usePushSetup } from "@/features/push/push";
import { errorMessageKey } from "@/lib/api";

/** Crashes in the signed-in area render inside the providers, with the same way out. */
export { CrashScreen as ErrorBoundary };

/**
 * Signed-in area. After Clerk sign-in everyone lands on the Dashboard (tabs).
 * Account setup comes from OUR database (/v1/me), never Clerk, and is reached
 * from the Dashboard's "Finish setting up" card or when submitting something:
 *   Data Privacy Consent → Complete Your Profile → Visit the hall to verify.
 * Until then residents can browse (announcements, activities, lost & found);
 * the API refuses submits for anyone not verified.
 */
export default function AppLayout() {
  const { isLoaded, isSignedIn } = useAuth();
  const me = useMe();
  usePushSetup(Boolean(me.data && !me.data.consentRequired && me.data.profile !== null));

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
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="verify-at-hall" options={{ presentation: "modal" }} />
      {/* Each setup screen opens only while it's the step to do; otherwise back to the Dashboard. */}
      <Stack.Protected guard={needsConsent} redirectTo="/home">
        <Stack.Screen name="consent" />
      </Stack.Protected>
      <Stack.Protected guard={needsProfile} redirectTo={needsConsent ? "/consent" : "/home"}>
        <Stack.Screen name="complete-profile" />
      </Stack.Protected>
      {/* Staff tools: only for roles with a staff permission (the API checks again). */}
      <Stack.Protected guard={ready && me.data.isStaff}>
        <Stack.Screen name="(staff)" />
      </Stack.Protected>
    </Stack>
  );
}
