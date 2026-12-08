import { Redirect } from "expo-router";

/**
 * Every launch: Splash → Welcome / Get Started → Log In (signed out), or Home (signed in).
 * From Log In: Sign Up → Verify, and Forgot Password → Verify → new password.
 * Splash lives outside the (auth)/(app) guards so it always shows; it decides
 * where to go once Clerk has loaded. Language is changed in Profile.
 */
export default function Index() {
  return <Redirect href="/splash" />;
}
