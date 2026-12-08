import { lostFoundItems, type Database } from "@abucaynon/db";
import { pageQuerySchema } from "@abucaynon/shared";
import { and, desc, eq, ilike, lt, or, type SQL } from "drizzle-orm";
import { Router } from "express";
import { z } from "zod";

import { decodeCursor, paginate } from "../../lib/cursor";
import { parse } from "../../lib/validate";
import { requirePermission } from "../../middleware/auth";

const querySchema = z.object({
  type: z.enum(["lost", "found"]).optional(),
  q: z.string().trim().max(80).optional(),
});

/**
 * Read-only board of open posts (Sprint 10 adds posting, claims and moderation).
 * Never returns the poster's identity or contact details.
 */
export function lostFoundRoutes(db: Database) {
  const router = Router();
  router.use(requirePermission("lostfound.read"));

  router.get("/", async (req, res) => {
    const { cursor, limit } = parse(pageQuerySchema, req.query);
    const { type, q } = parse(querySchema, req.query);
    const after = decodeCursor(cursor);
    const where: SQL[] = [eq(lostFoundItems.status, "open")];
    if (type) where.push(eq(lostFoundItems.type, type));
    if (q) {
      const term = `%${q.replace(/[%_\\]/g, (c) => `\\${c}`)}%`;
      const match = or(ilike(lostFoundItems.title, term), ilike(lostFoundItems.description, term));
      if (match) where.push(match);
    }
    if (after) {
      const older = or(
        lt(lostFoundItems.createdAt, after.at),
        and(eq(lostFoundItems.createdAt, after.at), lt(lostFoundItems.id, after.id)),
      );
      if (older) where.push(older);
    }
    const rows = await db
      .select({
        id: lostFoundItems.id,
        type: lostFoundItems.type,
        title: lostFoundItems.title,
        description: lostFoundItems.description,
        category: lostFoundItems.category,
        locationText: lostFoundItems.locationText,
        happenedOn: lostFoundItems.happenedOn,
        createdAt: lostFoundItems.createdAt,
      })
      .from(lostFoundItems)
      .where(and(...where))
      .orderBy(desc(lostFoundItems.createdAt), desc(lostFoundItems.id))
      .limit(limit + 1);
    const page = paginate(rows, limit, (r) => ({ at: r.createdAt, id: r.id }));
    res.json({
      items: page.items.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() })),
      nextCursor: page.nextCursor,
    });
  });

  return router;
}
