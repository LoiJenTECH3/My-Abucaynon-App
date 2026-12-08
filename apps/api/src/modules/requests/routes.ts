import type { Database } from "@abucaynon/db";
import { pageQuerySchema, requestCreateSchema } from "@abucaynon/shared";
import { Router } from "express";
import { z } from "zod";

import { errors } from "../../lib/errors";
import { parse } from "../../lib/validate";
import { currentUser, requirePermission } from "../../middleware/auth";
import * as service from "./service";

const idempotencyKeySchema = z.string().trim().min(8).max(100);

/** The document catalog (anyone signed in can see what they could request). */
export function documentTypeRoutes(db: Database) {
  const router = Router();
  router.get("/", async (_req, res) => {
    res.json({ items: await service.listDocumentTypes(db) });
  });
  return router;
}

/**
 * Resident document requests (SPEC §3A), open 24/7. Every route needs
 * `requests.create`, which unverified residents lack (→ "Visit the hall"),
 * and only ever touches the caller's own requests.
 */
export function requestRoutes(db: Database) {
  const router = Router();
  router.use(requirePermission("requests.create"));

  router.post("/", async (req, res) => {
    const key = idempotencyKeySchema.safeParse(req.header("idempotency-key"));
    if (!key.success) throw errors.validation({ fields: { "Idempotency-Key": "validation.required" } });
    const input = parse(requestCreateSchema, req.body);
    const user = currentUser(req);
    const result = await service.createRequest(db, user, input, key.data);
    res.status(result.created ? 201 : 200).json(await service.getMyRequest(db, user.id, result.id));
  });

  router.get("/", async (req, res) => {
    const { cursor, limit } = parse(pageQuerySchema, req.query);
    res.json(await service.listMyRequests(db, currentUser(req).id, cursor, limit));
  });

  router.get("/:id", async (req, res) => {
    res.json(await service.getMyRequest(db, currentUser(req).id, req.params.id));
  });

  return router;
}
