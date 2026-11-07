import * as Sentry from "@sentry/react-native";

const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN;

/**
 * Initialise Sentry once, at module load of the root layout.
 * Privacy (RA 10173): no default PII (IP, cookies, user) and no session replay,
 * since screens show resident PII. Revisit replay only with full masking.
 */
export function initSentry() {
  Sentry.init({
    dsn,
    enabled: Boolean(dsn),
    environment: __DEV__ ? "development" : "production",
    sendDefaultPii: false,
    // Full tracing in dev, sampled in production to stay within the free quota.
    tracesSampleRate: __DEV__ ? 1.0 : 0.2,
    enableLogs: true,
  });
}

export { Sentry };
