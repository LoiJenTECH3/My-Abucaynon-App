import { useAuth } from "@clerk/expo";
import { useEffect, useRef, useState } from "react";

import { useSessionPrefs } from "@/stores/session";

/**
 * "Remember me" off: sign out once, on the first launch after that Log In.
 * Runs only at start-up (the first time Clerk and the saved preference are both
 * ready), so signing in during this launch is never undone.
 */
export function useForgetSessionOnLaunch() {
  const { isLoaded, isSignedIn, signOut } = useAuth();
  const [hydrated, setHydrated] = useState(() => useSessionPrefs.persist.hasHydrated());
  const decided = useRef(false);

  useEffect(() => {
    if (hydrated) return;
    return useSessionPrefs.persist.onFinishHydration(() => setHydrated(true));
  }, [hydrated]);

  useEffect(() => {
    if (decided.current || !isLoaded || !hydrated) return;
    decided.current = true;
    if (isSignedIn && !useSessionPrefs.getState().rememberMe) {
      useSessionPrefs.getState().setRememberMe(true);
      void signOut();
    }
  }, [hydrated, isLoaded, isSignedIn, signOut]);
}
