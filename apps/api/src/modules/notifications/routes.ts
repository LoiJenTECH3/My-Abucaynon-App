import { notifications, type Database } from "@abucaynon/db";
import { pageQuerySchema, type AppNotification } from "@abucaynon/shared";
import { and, count, desc, eq, isNull, lt, or, type SQL } from "drizzle-orm";
import { Router } from "express";
import { z } from "zod";

import { decodeCursor, paginate } from "../../lib/cursor";
import { errors } from "../../lib/errors";
import { parse } from "../../lib/validate";
import { currentUser } from "../../middleware/auth";

type Row = typeof notifications.$inferSelect;

const toDto = (n: Row): AppNotification => ({
  id: n.id,
  type: n.type,
  titleKey: n.titleKey,
  bodyKey: n.bodyKey,
  params: n.params,
  url: n.url,
  readAt: n.readAt?.toISOString() ?? null,
  createdAt: n.createdAt.toISOString(),
});

/** The caller's own inbox only: every query is scoped to the signed-in user. */
export function notificationRoutes(db: Database) {
  const router = Router();

  router.get("/", async (req, res) => {
    const user = currentUser(req);
    const { cursor, limit } = parse(pageQuerySchema, req.query);
    const after = decodeCursor(cursor);
    const where: SQL[] = [eq(notifications.userId, user.id)];
    if (after) {
      const older = or(
        lt(notifications.createdAt, after.at),
        and(eq(notifications.createdAt, after.at), lt(notifications.id, after.id)),
      );
      if (older) where.push(older);
    }
    const rows = await db
      .select()
      .from(notifications)
      .where(and(...where))
      .orderBy(desc(notifications.createdAt), desc(notifications.id))
      .limit(limit + 1);
    const page = paginate(rows, limit, (r) => ({ at: r.createdAt, id: r.id }));
    res.json({ items: page.items.map(toDto), nextCursor: page.nextCursor });
  });

  router.get("/unread-count", async (req, res) => {
    const user = currentUser(req);
    const [row] = await db
      .select({ count: count() })
      .from(notifications)
      .where(and(eq(notifications.userId, user.id), isNull(notifications.readAt)));
    res.json({ count: row?.count ?? 0 });
  });

  router.post("/read-all", async (req, res) => {
    const user = currentUser(req);
    await db
      .update(notifications)
      .set({ readAt: new Date() })
      .where(and(eq(notifications.userId, user.id), isNull(notifications.readAt)));
    res.status(204).end();
  });

  router.post("/:id/read", async (req, res) => {
    const user = currentUser(req);
    const id = parse(z.uuid(), req.params.id);
    const [row] = await db
      .update(notifications)
      .set({ readAt: new Date() })
      .where(and(eq(notifications.id, id), eq(notifications.userId, user.id)))
      .returning();
    // Someone else's notification looks the same as a missing one (no IDOR leak).
    if (!row) throw errors.notFound();
    res.json(toDto(row));
  });

  return router;
}
