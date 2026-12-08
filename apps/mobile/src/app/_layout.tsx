import "../../global.css";
import "@/i18n";
// Starts reading the saved language right away so it's applied before the first screens.
import "@/stores/language";

import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from "@expo-google-fonts/inter";
import {
  Poppins_500Medium,
  Poppins_600SemiBold,
  Poppins_700Bold,
  Poppins_800ExtraBold,
} from "@expo-google-fonts/poppins";
import { ClerkProvider, useAuth } from "@clerk/expo";
import { tokenCache } from "@clerk/expo/token-cache";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useRef } from "react";

import { CrashScreen } from "@/components/errors/CrashScreen";
import { useForgetSessionOnLaunch } from "@/features/auth/hooks/useForgetSessionOnLaunch";
import { queryClient } from "@/lib/queryClient";
import { initSentry, Sentry } from "@/lib/sentry";

initSentry();
void SplashScreen.preventAutoHideAsync();

// Read here (not inside node_modules) so Metro inlines it into the bundle.
const publishableKey: string = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY ?? "";

if (!publishableKey) {
  throw new Error("Missing EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY. Add it to your .env file.");
}

/**
 * Drops every cached query when the signed-in user changes, so no one sees the last
 * user's data. Also applies "Remember me" (sign out at launch when it was off).
 */
function SessionEffects() {
  useForgetSessionOnLaunch();
  const { userId } = useAuth();
  const previous = useRef(userId);
  useEffect(() => {
    if (previous.current !== userId) queryClient.clear();
    previous.current = userId;
  }, [userId]);
  return null;
}

/** Any screen that crashes while rendering shows Try again / Go back / Restart app. */
export { CrashScreen as ErrorBoundary };

function RootLayout() {
  const [loaded, error] = useFonts({
    Poppins_500Medium,
    Poppins_600SemiBold,
    Poppins_700Bold,
    Poppins_800ExtraBold,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  useEffect(() => {
    if (loaded || error) void SplashScreen.hideAsync();
  }, [loaded, error]);

  if (!loaded && !error) return null;

  return (
    <ClerkProvider publishableKey={publishableKey} tokenCache={tokenCache}>
      <QueryClientProvider client={queryClient}>
        <SessionEffects />
        <Stack screenOptions={{ headerShown: false }} />
      </QueryClientProvider>
    </ClerkProvider>
  );
}

export default Sentry.wrap(RootLayout);
