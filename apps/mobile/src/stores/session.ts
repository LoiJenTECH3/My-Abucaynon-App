import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { deviceStorage } from "./deviceStorage";

type SessionPrefsState = {
  /**
   * "Remember me" on Log In. When false, the session is signed out the next time
   * the app starts (Clerk's token cache would otherwise keep it signed in).
   */
  rememberMe: boolean;
  setRememberMe: (rememberMe: boolean) => void;
};

export const useSessionPrefs = create<SessionPrefsState>()(
  persist(
    (set) => ({
      rememberMe: true,
      setRememberMe: (rememberMe) => set({ rememberMe }),
    }),
    {
      name: "session-prefs",
      storage: createJSONStorage(() => deviceStorage),
      partialize: (state) => ({ rememberMe: state.rememberMe }),
    },
  ),
);
