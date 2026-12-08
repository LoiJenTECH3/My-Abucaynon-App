import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import { create } from "zustand";
import { createJSONStorage, persist, type StateStorage } from "zustand/middleware";

import i18n from "@/i18n";

export type AppLanguage = "en" | "fil";

type LanguageState = {
  /** The language the resident picked, or null until they choose on first launch. */
  language: AppLanguage | null;
  setLanguage: (language: AppLanguage) => void;
};

/** SecureStore on iOS/Android; localStorage on web (SecureStore has no web support). */
const deviceStorage: StateStorage =
  Platform.OS === "web"
    ? {
        getItem: (name) => globalThis.localStorage?.getItem(name) ?? null,
        setItem: (name, value) => globalThis.localStorage?.setItem(name, value),
        removeItem: (name) => globalThis.localStorage?.removeItem(name),
      }
    : {
        getItem: (name) => SecureStore.getItemAsync(name),
        setItem: (name, value) => SecureStore.setItemAsync(name, value),
        removeItem: (name) => SecureStore.deleteItemAsync(name),
      };

export const useLanguageStore = create<LanguageState>()(
  persist(
    (set) => ({
      language: null,
      setLanguage: (language) => {
        void i18n.changeLanguage(language);
        set({ language });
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
