import { useSSO } from "@clerk/expo";
import { useSignInWithApple } from "@clerk/expo/apple";
import { useSignInWithGoogle } from "@clerk/expo/google";
import type { OAuthStrategy, SetActive, SignUpResource } from "@clerk/expo/types";
import * as AuthSession from "expo-auth-session";
import { router, type Href } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useCallback, useEffect, useState } from "react";
import { Platform } from "react-native";

import { useSessionPrefs, type SocialProvider } from "@/stores/session";

/** Matches `expo.scheme` in app.json. Native SSO redirects need an explicit scheme. */
const APP_SCHEME = "myabucaynonapp";
const SIGNED_IN_HOME: Href = "/home";

export type { SocialProvider };

const STRATEGY: Record<SocialProvider, OAuthStrategy> = {
  google: "oauth_google",
  apple: "oauth_apple",
  // Facebook has no native sheet here: it always uses browser SSO.
  facebook: "oauth_facebook",
};

/**
 * Native Google sign-in needs the Google Cloud OAuth client IDs that are set on the
 * Clerk instance (see apps/mobile/.env.example). Without them we use browser SSO,
 * which works with Clerk's shared development credentials.
 */
const GOOGLE_WEB_CLIENT_ID = process.env.EXPO_PUBLIC_CLERK_GOOGLE_WEB_CLIENT_ID;
const GOOGLE_IOS_CLIENT_ID = process.env.EXPO_PUBLIC_CLERK_GOOGLE_IOS_CLIENT_ID;

const useNativeGoogle =
  (Platform.OS === "android" && !!GOOGLE_WEB_CLIENT_ID) ||
  (Platform.OS === "ios" && !!GOOGLE_WEB_CLIENT_ID && !!GOOGLE_IOS_CLIENT_ID);

/** Sign in with Apple is native on iOS only; Android and web use browser SSO. */
const useNativeApple = Platform.OS === "ios";

/** Cancellation codes from the native Google sheet (the hook already swallows most). */
const CANCEL_CODES = new Set(["SIGN_IN_CANCELLED", "-5", "ERR_REQUEST_CANCELED"]);

type FlowResult = {
  createdSessionId: string | null;
  setActive?: SetActive;
  signUp?: SignUpResource | null;
};

function isCancellation(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    CANCEL_CODES.has(String((err as { code: unknown }).code))
  );
}

/** Preloads the browser on Android so the SSO sheet opens faster. */
function useWarmUpBrowser(enabled: boolean) {
  useEffect(() => {
    if (!enabled || Platform.OS !== "android") return;
    void WebBrowser.warmUpAsync();
    return () => {
      void WebBrowser.coolDownAsync();
    };
  }, [enabled]);
}

/**
 * Google / Apple / Facebook sign-in. One flow covers both sign-in and sign-up: Clerk turns a
 * new account into a sign-up by itself.
 *
 * - Apple on iOS: native Sign in with Apple sheet (`useSignInWithApple`, dev build).
 * - Google on iOS/Android: native Google sheet (`useSignInWithGoogle`, dev build)
 *   once the Google client IDs are configured.
 * - Everything else (Facebook, Apple on Android, web, Google without client IDs): Clerk's
 *   browser SSO flow (`useSSO`).
 *
 * Cancelling is not an error: the result has no session and nothing is shown.
 */
export function useSocialSignIn() {
  useWarmUpBrowser(!useNativeGoogle);
  const { startSSOFlow } = useSSO();
  const { startGoogleAuthenticationFlow } = useSignInWithGoogle();
  const { startAppleAuthenticationFlow } = useSignInWithApple();
  const [pending, setPending] = useState<SocialProvider | null>(null);
  const [failed, setFailed] = useState(false);

  const runFlow = useCallback(
    (provider: SocialProvider): Promise<FlowResult> => {
      if (provider === "google" && useNativeGoogle) return startGoogleAuthenticationFlow();
      if (provider === "apple" && useNativeApple) return startAppleAuthenticationFlow();
      return startSSOFlow({
        strategy: STRATEGY[provider],
        redirectUrl: AuthSession.makeRedirectUri({ scheme: APP_SCHEME, path: "sso-callback" }),
      });
    },
    [startAppleAuthenticationFlow, startGoogleAuthenticationFlow, startSSOFlow],
  );

  const signInWith = useCallback(
    async (provider: SocialProvider) => {
      if (pending) return;
      setPending(provider);
      setFailed(false);
      // Social sign-in has no "Remember me" box: keep the resident signed in.
      useSessionPrefs.getState().setRememberMe(true);
      try {
        const { createdSessionId, setActive, signUp } = await runFlow(provider);

        if (createdSessionId && setActive) {
          // Remember the button for the "Recent" tag on the next Log In.
          useSessionPrefs.getState().setLastSocialProvider(provider);
          await setActive({
            session: createdSessionId,
            navigate: async ({ session, decorateUrl }) => {
              if (session?.currentTask) {
                // No session tasks are enabled on this instance yet; surface it if one appears.
                if (__DEV__) console.warn("Clerk session task pending:", session.currentTask.key);
                return;
              }
              const url = decorateUrl(SIGNED_IN_HOME as string);
              if (url.startsWith("http") && Platform.OS === "web") {
                window.location.href = url;
              } else {
                router.replace(url as Href);
              }
            },
          });
          return;
        }

        // The instance needs fields the provider didn't send. Email is the only
        // required field, so treat it as a failure (e.g. a Facebook account with no
        // email, or the user declined to share it).
        if (signUp?.status === "missing_requirements") {
          if (__DEV__) console.warn("Social sign-up missing:", signUp.missingFields);
          setFailed(true);
        }
        // Otherwise the user closed the sheet: not an error, do nothing.
      } catch (err) {
        if (isCancellation(err)) return;
        if (__DEV__) console.error(`${provider} sign-in error:`, JSON.stringify(err, null, 2));
        setFailed(true);
      } finally {
        setPending(null);
      }
    },
    [pending, runFlow],
  );

  return { signInWith, pending, failed };
}
