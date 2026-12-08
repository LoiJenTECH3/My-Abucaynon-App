import { router, type Href } from "expo-router";
import { Platform } from "react-native";

const SIGNED_IN_HOME = "/home";

/** Clerk error code → i18n key. Unknown codes fall back to a generic message. */
export function clerkErrorKey(error: unknown): string {
  const code = (error as { errors?: { code?: string }[] } | null)?.errors?.[0]?.code;
  switch (code) {
    case "form_identifier_not_found":
      return "authErrors.noAccount";
    case "form_password_incorrect":
      return "authErrors.wrongPassword";
    case "form_password_pwned":
      return "authErrors.passwordPwned";
    case "form_password_length_too_short":
      return "authErrors.passwordTooShort";
    case "form_password_not_strong_enough":
    case "form_password_validation_failed":
      return "authErrors.passwordWeak";
    case "form_password_size_in_bytes_exceeded":
      return "validation.tooLong";
    case "form_identifier_exists":
      return "authErrors.accountExists";
    case "form_param_format_invalid":
    case "form_param_nil":
      return "authErrors.invalidEmail";
    case "form_code_incorrect":
      return "authErrors.wrongCode";
    case "verification_expired":
      return "authErrors.codeExpired";
    case "verification_failed":
    case "too_many_requests":
      return "authErrors.tooManyTries";
    case "strategy_for_user_invalid":
    case "form_password_not_set":
      return "authErrors.useSocial";
    default:
      return "authErrors.generic";
  }
}


/** Shared `finalize({ navigate })` handler: wait out session tasks, then go Home. */
export const navigateAfterAuth = ({
  session,
  decorateUrl,
}: {
  session?: { currentTask?: { key: string } | null } | null;
  decorateUrl: (url: string) => string;
}) => {
  if (session?.currentTask) {
    if (__DEV__) console.warn("Clerk session task pending:", session.currentTask.key);
    return;
  }
  const url = decorateUrl(SIGNED_IN_HOME);
  if (url.startsWith("http") && Platform.OS === "web") window.location.href = url;
  else router.replace(url as Href);
};
