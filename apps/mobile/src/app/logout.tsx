import { useAuth, useClerk } from "@clerk/expo";
import { Redirect } from "expo-router";
import { useEffect, useState } from "react";

import { useUnregisterPush } from "@/features/push/push";

/**
 * Deep-linkable log out (e.g. exp://<dev-server-ip>:8081/--/logout in Expo Go,
 * myabucaynonapp://logout in a dev build). Clears the Clerk session, then sends
 * the user back to the entry route, which starts at the splash screen.
 */
export default function LogoutRoute() {
  const { isLoaded, isSignedIn } = useAuth();
  const { signOut } = useClerk();
  const unregisterPush = useUnregisterPush();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;
    // Drop this phone's push token while the session can still call the API.
    void unregisterPush()
      .then(() => signOut())
      .catch((err: unknown) => {
        if (__DEV__) console.error("Sign out error:", JSON.stringify(err, null, 2));
        setFailed(true);
      });
  }, [isLoaded, isSignedIn, signOut, unregisterPush]);

  if (!isLoaded) return null;
  // Signed out (or sign-out failed): go back to the start of the app.
  if (!isSignedIn || failed) return <Redirect href="/" />;
  return null;
}
