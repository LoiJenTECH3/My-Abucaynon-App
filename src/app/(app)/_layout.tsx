import { useAuth } from "@clerk/expo";
import { Redirect, Stack } from "expo-router";

/** Signed-in area. The resident NativeTabs replace this Stack in a later sprint. */
export default function AppLayout() {
  const { isLoaded, isSignedIn } = useAuth();

  if (!isLoaded) return null;
  if (!isSignedIn) return <Redirect href="/sign-in" />;

  return <Stack screenOptions={{ headerShown: false }} />;
}
