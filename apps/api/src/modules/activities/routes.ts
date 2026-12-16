import { activities, activityReminders, type Database } from "@abucaynon/db";
import { pageQuerySchema, reminderInputSchema, type Activity } from "@abucaynon/shared";
import { and, asc, eq, gt, gte, inArray, or, type SQL } from "drizzle-orm";
import { Router } from "express";
import { z } from "zod";

import { decodeCursor, paginate } from "../../lib/cursor";
import { errors } from "../../lib/errors";
import { publicImageUrl } from "../../lib/images";
import { parse } from "../../lib/validate";
import { currentUser, requirePermission } from "../../middleware/auth";

type Row = typeof activities.$inferSelect;

const toDto = (a: Row, remindMe: boolean): Activity => ({
  id: a.id,
  title: a.title,
  details: a.details,
  venue: a.venue,
  startsAt: a.startsAt.toISOString(),
  endsAt: a.endsAt.toISOString(),
  imageUrl: publicImageUrl(a.imagePath),
  remindMe,
});

async function remindedIds(db: Database, userId: string, ids: string[]) {
  if (ids.length === 0) return new Set<string>();
  const rows = await db
    .select({ id: activityReminders.activityId })
    .from(activityReminders)
    .where(and(eq(activityReminders.userId, userId), inArray(activityReminders.activityId, ids)));
  return new Set(rows.map((r) => r.id));
}

export function activityRoutes(db: Database) {
  const router = Router();

  /** Upcoming and ongoing activities, soonest first. */
  router.get("/", requirePermission("activities.read"), async (req, res) => {
    const user = currentUser(req);
    const { cursor, limit } = parse(pageQuerySchema, req.query);
    const after = decodeCursor(cursor);
    const where: SQL[] = [gte(activities.endsAt, new Date())];
    if (after) {
      const later = or(
        gt(activities.startsAt, after.at),
        and(eq(activities.startsAt, after.at), gt(activities.id, after.id)),
      );
      if (later) where.push(later);
    }
    const rows = await db
      .select()
      .from(activities)
      .where(and(...where))
      .orderBy(asc(activities.startsAt), asc(activities.id))
      .limit(limit + 1);
    const page = paginate(rows, limit, (r) => ({ at: r.startsAt, id: r.id }));
    const reminded = await remindedIds(db, user.id, page.items.map((r) => r.id));
    res.json({ items: page.items.map((r) => toDto(r, reminded.has(r.id))), nextCursor: page.nextCursor });
  });

  router.get("/:id", requirePermission("activities.read"), async (req, res) => {
    const user = currentUser(req);
    const id = parse(z.uuid(), req.params.id);
    const [row] = await db.select().from(activities).where(eq(activities.id, id));
    if (!row) throw errors.notFound();
    const reminded = await remindedIds(db, user.id, [row.id]);
    res.json(toDto(row, reminded.has(row.id)));
  });

  /** "Remind me" toggle: verified residents only (activities.remind). */
  router.put("/:id/reminder", requirePermission("activities.remind"), async (req, res) => {
    const user = currentUser(req);
    const id = parse(z.uuid(), req.params.id);
    const { remind } = parse(reminderInputSchema, req.body);
    const [row] = await db.select().from(activities).where(eq(activities.id, id));
    if (!row) throw errors.notFound();
    if (remind) {
      await db.insert(activityReminders).values({ userId: user.id, activityId: id }).onConflictDoNothing();
    } else {
      await db
        .delete(activityReminders)
        .where(and(eq(activityReminders.userId, user.id), eq(activityReminders.activityId, id)));
    }
    res.json(toDto(row, remind));
  });

  return router;
}
