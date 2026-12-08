import { startTransition } from "react";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import i18n from "@/i18n";

import { deviceStorage } from "./deviceStorage";

export type AppLanguage = "en" | "fil";

type LanguageState = {
  /** The language the resident picked, or null until they choose on first launch. */
  language: AppLanguage | null;
  setLanguage: (language: AppLanguage) => void;
};

/**
 * Switching language re-renders every screen that shows text, including the
 * tabs kept alive in the background. Doing it as a transition lets React keep
 * taps and the tapped choice responsive while the rest re-renders.
 */
export function changeLanguageSmoothly(language: AppLanguage) {
  startTransition(() => {
    void i18n.changeLanguage(language);
  });
}

export const useLanguageStore = create<LanguageState>()(
  persist(
    (set) => ({
      language: null,
      setLanguage: (language) => {
        set({ language });
        changeLanguageSmoothly(language);
      },
    }),
    {
      name: "app-language",
      storage: createJSONStorage(() => deviceStorage),
      partialize: (state) => ({ language: state.language }),
      onRehydrateStorage: () => (state) => {
        // Apply the saved choice once it loads; otherwise keep the device-language default.
        if (state?.language) void i18n.changeLanguage(state.language);
      },
    },
  ),
);

/** Longest we wait for device storage before carrying on with the default language. */
const HYDRATION_TIMEOUT_MS = 1500;

/**
 * Resolves once the saved language has been read from device storage, or after
 * HYDRATION_TIMEOUT_MS. The timeout matters: if storage throws, zustand never fires
 * onFinishHydration, and callers (the splash screen) would otherwise wait forever.
 */
export function languageHydrated(): Promise<void> {
  if (useLanguageStore.persist.hasHydrated()) return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer);
      unsubscribe();
      resolve();
    };
    const timer = setTimeout(done, HYDRATION_TIMEOUT_MS);
    const unsubscribe = useLanguageStore.persist.onFinishHydration(done);
  });
}
