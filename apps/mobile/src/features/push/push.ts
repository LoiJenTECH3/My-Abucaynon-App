import { useQueryClient } from "@tanstack/react-query";
import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { AndroidImportance } from "expo-notifications";
import { router } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Platform } from "react-native";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { notificationKeys } from "@/features/notifications/api";
import i18n from "@/i18n";
import { useApi } from "@/lib/api";
import { toAppHref } from "@/lib/links";
import { deviceStorage } from "@/stores/deviceStorage";

/** Push needs a real phone; the staff web export and simulators without push support skip it. */
const SUPPORTED = Platform.OS !== "web" && Device.isDevice;

if (SUPPORTED) {
  // While the app is open, still show the banner (seniors may not notice an inbox badge).
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

/** The token this phone registered, kept so sign-out can remove it. */
let registeredToken: string | null = null;

/** "Not now" on the Home prompt, remembered on this phone. */
export const usePushPrefs = create<{ promptDismissed: boolean; dismissPrompt: () => void }>()(
  persist((set) => ({ promptDismissed: false, dismissPrompt: () => set({ promptDismissed: true }) }), {
    name: "push-prefs",
    storage: createJSONStorage(() => deviceStorage),
    partialize: (s) => ({ promptDismissed: s.promptDismissed }),
  }),
);

/**
 * Expo push token, or null when push can't work here: web, no permission, or no
 * EAS project id in app config yet (`npx eas-cli@latest init` adds it).
 */
async function getPushToken(): Promise<string | null> {
  if (!SUPPORTED) return null;
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("default", {
      name: i18n.t("push.channelName"),
      importance: AndroidImportance.HIGH,
    });
  }
  const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  if (!projectId) {
    if (__DEV__) console.warn("Push: no EAS projectId in app config. Run `npx eas-cli@latest init` in apps/mobile.");
    return null;
  }
  try {
    return (await Notifications.getExpoPushTokenAsync({ projectId })).data;
  } catch {
    // Offline or Expo unreachable: the next app start tries again.
    return null;
  }
}

/** Registers this phone for the signed-in user. Safe to call on every start (the API upserts). */
export function useRegisterPush() {
  const api = useApi();
  return useCallback(async () => {
    const { status } = await Notifications.getPermissionsAsync();
    if (status !== "granted") return;
    const token = await getPushToken();
    if (!token) return;
    await api("/devices", { method: "POST", body: { token, platform: Platform.OS } });
    registeredToken = token;
  }, [api]);
}

/** Call BEFORE Clerk sign-out, so a shared phone stops getting this person's alerts. */
export function useUnregisterPush() {
  const api = useApi();
  return useCallback(async () => {
    const token = registeredToken;
    if (!token) return;
    registeredToken = null;
    await api("/devices", { method: "DELETE", body: { token } }).catch(() => undefined);
  }, [api]);
}

/**
 * Signed-in area wiring: registers the phone once setup is done (if alerts are
 * allowed), refreshes the inbox when a push arrives, and opens the screen a
 * tapped push points to (also when the tap launched the app).
 */
export function usePushSetup(ready: boolean) {
  const register = useRegisterPush();
  const qc = useQueryClient();

  useEffect(() => {
    if (ready && SUPPORTED) void register().catch(() => undefined);
  }, [ready, register]);

  useEffect(() => {
    if (!SUPPORTED) return;
    const open = (response: Notifications.NotificationResponse | null) => {
      const href = toAppHref(response?.notification.request.content.data?.url as string | undefined);
      if (!href) return;
      router.push(href);
      Notifications.clearLastNotificationResponse();
    };
    open(Notifications.getLastNotificationResponse());
    const tapped = Notifications.addNotificationResponseReceivedListener(open);
    const received = Notifications.addNotificationReceivedListener(() => {
      void qc.invalidateQueries({ queryKey: notificationKeys.all });
    });
    return () => {
      tapped.remove();
      received.remove();
    };
  }, [qc]);
}

/** For the Home prompt: true while the phone has never been asked (and may be). */
export function useCanAskForPush() {
  const [canAsk, setCanAsk] = useState(false);
  useEffect(() => {
    if (!SUPPORTED) return;
    void Notifications.getPermissionsAsync().then((p) => setCanAsk(p.status === "undetermined" && p.canAskAgain));
  }, []);
  return [canAsk, setCanAsk] as const;
}

/** Asks the system permission, then registers. Returns whether alerts are now on. */
export function useEnablePush() {
  const register = useRegisterPush();
  return useCallback(async () => {
    const { status } = await Notifications.requestPermissionsAsync();
    if (status !== "granted") return false;
    await register().catch(() => undefined);
    return true;
  }, [register]);
}
