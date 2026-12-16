import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { deviceStorage } from "./deviceStorage";

export type SocialProvider = "google" | "apple" | "facebook";

type SessionPrefsState = {
  /**
   * "Remember me" on Log In. When false, the session is signed out the next time
   * the app starts (Clerk's token cache would otherwise keep it signed in).
   */
  rememberMe: boolean;
  setRememberMe: (rememberMe: boolean) => void;
  /**
   * The Google / Apple / Facebook button that last signed someone in on this device,
   * shown as "Recent" on Log In. Null after an email + password sign-in.
   */
  lastSocialProvider: SocialProvider | null;
  setLastSocialProvider: (provider: SocialProvider | null) => void;
};

export const useSessionPrefs = create<SessionPrefsState>()(
  persist(
    (set) => ({
      rememberMe: true,
      setRememberMe: (rememberMe) => set({ rememberMe }),
      lastSocialProvider: null,
      setLastSocialProvider: (lastSocialProvider) => set({ lastSocialProvider }),
    }),
    {
      name: "session-prefs",
      storage: createJSONStorage(() => deviceStorage),
      partialize: (state) => ({ rememberMe: state.rememberMe, lastSocialProvider: state.lastSocialProvider }),
    },
  ),
);
