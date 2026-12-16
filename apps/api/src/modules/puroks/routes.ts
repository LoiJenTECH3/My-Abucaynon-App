import { puroks, type Database } from "@abucaynon/db";
import { asc } from "drizzle-orm";
import { Router } from "express";

export function purokRoutes(db: Database) {
  const router = Router();
  router.get("/", async (_req, res) => {
    const items = await db.select().from(puroks).orderBy(asc(puroks.id));
    res.json({ items });
  });
  return router;
}
