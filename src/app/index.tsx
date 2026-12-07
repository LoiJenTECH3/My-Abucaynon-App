import { Redirect } from "expo-router";

/**
 * Every launch: Splash → Choose Language → Welcome (signed out) or Home (signed in).
 * Splash and the language picker live outside the (auth)/(app) guards so they
 * always show; the picker decides where to go once Clerk has loaded.
 */
export default function Index() {
  return <Redirect href="/splash" />;
}
