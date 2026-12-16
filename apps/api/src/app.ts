import type { Database } from "@abucaynon/db";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { serve } from "inngest/express";
import { pinoHttp } from "pino-http";

import "./types";
import { createJobs, inngest } from "./jobs";
import { createImageKitStorage, type PhotoStorage } from "./lib/storage";
import { loadUser, type AuthAdapter } from "./middleware/auth";
import { errorHandler, notFoundHandler } from "./middleware/error";
import { activityRoutes } from "./modules/activities/routes";
import { announcementRoutes } from "./modules/announcements/routes";
import { bookingRoutes } from "./modules/bookings/routes";
import { deviceRoutes } from "./modules/devices/routes";
import { lostFoundRoutes } from "./modules/lost-found/routes";
import { meRoutes } from "./modules/me/routes";
import { documentTypeRoutes, requestRoutes } from "./modules/requests/routes";
import { notificationRoutes } from "./modules/notifications/routes";
import { purokRoutes } from "./modules/puroks/routes";
import { reportRoutes } from "./modules/reports/routes";
import { staffRoutes } from "./modules/staff/routes";
import { clerkWebhookRoutes } from "./modules/webhooks/clerk";

export type AppDeps = {
  db: Database;
  auth: AuthAdapter;
  /** Allowed browser origins (the staff web export). Native apps send no Origin header. */
  corsOrigins?: string[];
  logLevel?: string;
  /** Svix signing secret of the Clerk webhook endpoint (else CLERK_WEBHOOK_SIGNING_SECRET). */
  clerkWebhookSecret?: string;
  /** Photo storage (ImageKit from IMAGEKIT_* env vars by default; tests pass a fake). */
  storage?: PhotoStorage;
};

/** The Express app without `listen`, so Supertest can drive it. */
export function createApp({
  db,
  auth,
  corsOrigins = [],
  logLevel = "info",
  clerkWebhookSecret,
  storage = createImageKitStorage({
    privateKey: process.env.IMAGEKIT_PRIVATE_KEY,
    publicKey: process.env.IMAGEKIT_PUBLIC_KEY,
    urlEndpoint: process.env.IMAGEKIT_URL_ENDPOINT,
  }),
}: AppDeps) {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", 1);
  app.use(helmet());
  app.use(cors({ origin: corsOrigins, credentials: false }));
  app.use(
    pinoHttp({
      level: logLevel,
      // Never log tokens or bodies (PII).
      redact: ["req.headers.authorization", "req.headers.cookie"],
      serializers: { req: (req: { method: string; url: string }) => ({ method: req.method, url: req.url }) },
    }),
  );
  // Raw body for signature checks, so these come before express.json().
  app.use("/api/webhooks", clerkWebhookRoutes({ signingSecret: clerkWebhookSecret }));
  // Inngest step payloads can be larger than our API bodies.
  app.use("/api/inngest", express.json({ limit: "4mb" }), serve({ client: inngest, functions: createJobs(db) }));

  app.use(express.json({ limit: "100kb" }));

  app.get("/healthz", (_req, res) => {
    res.json({ ok: true });
  });

  const v1 = express.Router();
  v1.use(...auth.middleware, loadUser(db, auth));
  v1.use("/me", meRoutes(db, auth));
  v1.use("/puroks", purokRoutes(db));
  v1.use("/announcements", announcementRoutes(db));
  v1.use("/activities", activityRoutes(db));
  v1.use("/notifications", notificationRoutes(db));
  v1.use("/devices", deviceRoutes(db));
  v1.use("/lost-found", lostFoundRoutes(db, storage));
  v1.use("/document-types", documentTypeRoutes(db));
  v1.use("/requests", requestRoutes(db, storage));
  v1.use("/bookings", bookingRoutes(db));
  v1.use("/staff", staffRoutes(db, storage));
  v1.use("/reports", reportRoutes(db, storage));
  app.use("/v1", v1);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
