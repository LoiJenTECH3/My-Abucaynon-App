import { useSSO } from "@clerk/expo";
import type { OAuthStrategy } from "@clerk/expo/types";
import * as AuthSession from "expo-auth-session";
import { router, type Href } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useCallback, useEffect, useState } from "react";
import { Platform } from "react-native";

/** Matches `expo.scheme` in app.json. Native SSO redirects need an explicit scheme. */
const APP_SCHEME = "myabucaynonapp";
const SIGNED_IN_HOME: Href = "/home";

export type SocialProvider = "google" | "apple";

const STRATEGY: Record<SocialProvider, OAuthStrategy> = {
  google: "oauth_google",
  apple: "oauth_apple",
};

/** Preloads the browser on Android so the provider sheet opens faster. */
function useWarmUpBrowser() {
  useEffect(() => {
    if (Platform.OS !== "android") return;
    void WebBrowser.warmUpAsync();
    return () => {
      void WebBrowser.coolDownAsync();
    };
  }, []);
}

/**
 * Google / Apple sign-in through Clerk's browser SSO flow (`useSSO`).
 * One flow covers both sign-in and sign-up: Clerk transfers a new account to sign-up itself.
 * Works on iOS, Android and web; no native Google/Apple SDK setup needed.
 */
export function useSocialSignIn() {
  useWarmUpBrowser();
  const { startSSOFlow } = useSSO();
  const [pending, setPending] = useState<SocialProvider | null>(null);
  const [failed, setFailed] = useState(false);

  const signInWith = useCallback(
    async (provider: SocialProvider) => {
      if (pending) return;
      setPending(provider);
      setFailed(false);
      try {
        const { createdSessionId, setActive, signUp } = await startSSOFlow({
          strategy: STRATEGY[provider],
          redirectUrl: AuthSession.makeRedirectUri({ scheme: APP_SCHEME, path: "sso-callback" }),
        });

        if (createdSessionId && setActive) {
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
        // required field today and Google/Apple both supply it, so treat it as a failure.
        if (signUp?.status === "missing_requirements") {
          if (__DEV__) console.warn("SSO sign-up missing:", signUp.missingFields);
          setFailed(true);
        }
        // Otherwise the user closed the browser: not an error, do nothing.
      } catch (err) {
        if (__DEV__) console.error("Social sign-in error:", JSON.stringify(err, null, 2));
        setFailed(true);
      } finally {
        setPending(null);
      }
    },
    [pending, startSSOFlow],
  );

  return { signInWith, pending, failed };
}
