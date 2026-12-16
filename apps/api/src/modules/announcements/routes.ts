import { announcements, type Database } from "@abucaynon/db";
import { announcementListQuerySchema, pageQuerySchema, type Announcement } from "@abucaynon/shared";
import { and, desc, eq, lt, or, type SQL } from "drizzle-orm";
import { Router } from "express";
import { z } from "zod";

import { decodeCursor, paginate } from "../../lib/cursor";
import { errors } from "../../lib/errors";
import { publicImageUrl } from "../../lib/images";
import { parse } from "../../lib/validate";
import { requirePermission } from "../../middleware/auth";

type Row = typeof announcements.$inferSelect;

export const toAnnouncementDto = (a: Row): Announcement => ({
  id: a.id,
  title: a.title,
  body: a.body,
  category: a.category,
  pinned: a.pinned,
  urgent: a.urgent,
  imageUrl: publicImageUrl(a.imagePath),
  publishedAt: a.publishedAt.toISOString(),
});

export function announcementRoutes(db: Database) {
  const router = Router();
  router.use(requirePermission("announcements.read"));

  /** Newest first. `highlighted=true` returns only pinned or urgent items (Home preview). */
  router.get("/", async (req, res) => {
    const { cursor, limit } = parse(pageQuerySchema, req.query);
    const { category, highlighted } = parse(announcementListQuerySchema, req.query);
    const after = decodeCursor(cursor);
    const where: SQL[] = [];
    if (category) where.push(eq(announcements.category, category));
    if (highlighted) {
      const pinnedOrUrgent = or(eq(announcements.pinned, true), eq(announcements.urgent, true));
      if (pinnedOrUrgent) where.push(pinnedOrUrgent);
    }
    if (after) {
      const older = or(
        lt(announcements.publishedAt, after.at),
        and(eq(announcements.publishedAt, after.at), lt(announcements.id, after.id)),
      );
      if (older) where.push(older);
    }
    const rows = await db
      .select()
      .from(announcements)
      .where(and(...where))
      .orderBy(desc(announcements.publishedAt), desc(announcements.id))
      .limit(limit + 1);
    const page = paginate(rows, limit, (r) => ({ at: r.publishedAt, id: r.id }));
    res.json({ items: page.items.map(toAnnouncementDto), nextCursor: page.nextCursor });
  });

  router.get("/:id", async (req, res) => {
    const id = parse(z.uuid(), req.params.id);
    const [row] = await db.select().from(announcements).where(eq(announcements.id, id));
    if (!row) throw errors.notFound();
    res.json(toAnnouncementDto(row));
  });

  return router;
}
