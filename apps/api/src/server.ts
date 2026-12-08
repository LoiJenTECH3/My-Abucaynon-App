import * as Sentry from "@sentry/node";
import { createDb } from "@abucaynon/db";

import { createApp } from "./app";
import { clerkAuth } from "./clerk";
import { env } from "./env";

if (env.SENTRY_DSN_API) {
  Sentry.init({
    dsn: env.SENTRY_DSN_API,
    environment: env.NODE_ENV,
    // No request bodies, cookies or headers: they can hold resident PII.
    beforeSend(event) {
      if (event.request) {
        delete event.request.data;
        delete event.request.cookies;
        delete event.request.headers;
      }
      if (event.user) event.user = event.user.id ? { id: event.user.id } : undefined;
      return event;
    },
  });
}

const { db } = createDb(env.DATABASE_URL);

const app = createApp({
  db,
  corsOrigins: env.CORS_ORIGINS.split(",").map((s) => s.trim()).filter(Boolean),
  logLevel: env.LOG_LEVEL,
  clerkWebhookSecret: env.CLERK_WEBHOOK_SIGNING_SECRET,
  auth: clerkAuth({
    secretKey: env.CLERK_SECRET_KEY,
    publishableKey: env.CLERK_PUBLISHABLE_KEY ?? env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY,
  }),
});

if (env.SENTRY_DSN_API) Sentry.setupExpressErrorHandler(app);

app.listen(env.PORT, () => {
  console.log(`API listening on :${env.PORT}`);
});
