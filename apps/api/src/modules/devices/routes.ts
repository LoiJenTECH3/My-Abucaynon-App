import { deviceTokens, type Database } from "@abucaynon/db";
import { deviceTokenSchema } from "@abucaynon/shared";
import { and, eq } from "drizzle-orm";
import { Router } from "express";

import { parse } from "../../lib/validate";
import { currentUser } from "../../middleware/auth";

/**
 * Push tokens. Any signed-in user may register their phone. A token moves to
 * whoever registered it last, so a shared phone never gets the previous
 * person's notifications; signing out removes it.
 */
export function deviceRoutes(db: Database) {
  const router = Router();

  router.post("/", async (req, res) => {
    const { token, platform } = parse(deviceTokenSchema, req.body);
    const userId = currentUser(req).id;
    await db
      .insert(deviceTokens)
      .values({ token, platform, userId })
      .onConflictDoUpdate({ target: deviceTokens.token, set: { userId, platform, lastSeenAt: new Date() } });
    res.status(204).end();
  });

  router.delete("/", async (req, res) => {
    const { token } = parse(deviceTokenSchema.pick({ token: true }), req.body);
    await db.delete(deviceTokens).where(and(eq(deviceTokens.token, token), eq(deviceTokens.userId, currentUser(req).id)));
    res.status(204).end();
  });

  return router;
}
