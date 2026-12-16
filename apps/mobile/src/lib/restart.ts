import { router } from "expo-router";

import { queryClient } from "./queryClient";

/**
 * Soft restart: drops every cached server response, closes all open screens and
 * starts again at the splash screen (splash → language → welcome or home).
 * A full native reload would need expo-updates (a new native build).
 */
export function restartApp() {
  queryClient.clear();
  if (router.canDismiss()) router.dismissAll();
  router.replace("/");
}

/** Back if there is a screen to go back to; otherwise start over. */
export function goBackOrRestart() {
  if (router.canGoBack()) router.back();
  else restartApp();
}
