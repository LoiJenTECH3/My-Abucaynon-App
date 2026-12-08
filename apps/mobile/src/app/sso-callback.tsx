import { Redirect } from "expo-router";

/**
 * Landing route for the Google/Apple SSO redirect (myabucaynonapp://sso-callback).
 * The browser session normally captures this URL first. If the OS hands it to the
 * router instead (some Android browsers), go to Home; the (app) guard waits for
 * Clerk and sends anyone who isn't signed in back to Log In. (Not "/", which would
 * replay the splash and language picker mid sign-in.)
 */
export default function SSOCallback() {
  return <Redirect href="/home" />;
}
