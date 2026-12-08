import type { Database } from "@abucaynon/db";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { pinoHttp } from "pino-http";

import "./types";
import { loadUser, type AuthAdapter } from "./middleware/auth";
import { errorHandler, notFoundHandler } from "./middleware/error";
import { activityRoutes } from "./modules/activities/routes";
import { announcementRoutes } from "./modules/announcements/routes";
import { lostFoundRoutes } from "./modules/lost-found/routes";
import { meRoutes } from "./modules/me/routes";
import { notificationRoutes } from "./modules/notifications/routes";
import { purokRoutes } from "./modules/puroks/routes";

export type AppDeps = {
  db: Database;
  auth: AuthAdapter;
  /** Allowed browser origins (the staff web export). Native apps send no Origin header. */
  corsOrigins?: string[];
  logLevel?: string;
};

/** The Express app without `listen`, so Supertest can drive it. */
export function createApp({ db, auth, corsOrigins = [], logLevel = "info" }: AppDeps) {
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
  app.use(express.json({ limit: "100kb" }));

  app.get("/healthz", (_req, res) => {
    res.json({ ok: true });
  });

  const v1 = express.Router();
  v1.use(...auth.middleware, loadUser(db, auth));
  v1.use("/me", meRoutes(db));
  v1.use("/puroks", purokRoutes(db));
  v1.use("/announcements", announcementRoutes(db));
  v1.use("/activities", activityRoutes(db));
  v1.use("/notifications", notificationRoutes(db));
  v1.use("/lost-found", lostFoundRoutes(db));
  app.use("/v1", v1);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
