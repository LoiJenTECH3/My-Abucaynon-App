import type { Database } from "@abucaynon/db";
import { consentInputSchema, localeInputSchema, profileInputSchema } from "@abucaynon/shared";
import { Router } from "express";

import { currentUser, type AuthAdapter } from "../../middleware/auth";
import { parse } from "../../lib/validate";
import * as service from "./service";

export function meRoutes(db: Database, auth: Pick<AuthAdapter, "getEmail">) {
  const router = Router();

  router.get("/", async (req, res) => {
    res.json(await service.getMe(db, currentUser(req)));
  });

  router.post("/consent", async (req, res) => {
    const user = currentUser(req);
    parse(consentInputSchema, req.body);
    await service.acceptConsent(db, user.id);
    res.json(await service.getMe(db, user));
  });

  router.put("/profile", async (req, res) => {
    const user = currentUser(req);
    const data = parse(profileInputSchema, req.body);
    await service.saveProfile(db, user.id, data);
    // The app may have just added and verified an email in Clerk on this screen.
    // Copy Clerk's primary email now instead of waiting for the user.updated webhook.
    const email = await auth.getEmail(user.clerkUserId).catch(() => null);
    if (email && email !== user.email) await service.setEmail(db, user.id, email);
    res.json(await service.getMe(db, { ...user, email: email ?? user.email }));
  });

  router.patch("/locale", async (req, res) => {
    const user = currentUser(req);
    const { locale } = parse(localeInputSchema, req.body);
    await service.setLocale(db, user.id, locale);
    res.status(204).end();
  });

  router.get("/active-items", async (req, res) => {
    res.json({ items: await service.activeItems(db, currentUser(req).id) });
  });

  return router;
}
