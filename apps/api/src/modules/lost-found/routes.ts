import type { Database } from "@abucaynon/db";
import { lostFoundCreateSchema, pageQuerySchema, photoRegisterSchema } from "@abucaynon/shared";
import { Router } from "express";
import { z } from "zod";

import { errors } from "../../lib/errors";
import type { PhotoStorage } from "../../lib/storage";
import { parse } from "../../lib/validate";
import { currentUser, requirePermission } from "../../middleware/auth";
import * as service from "./service";

const querySchema = z.object({
  type: z.enum(["lost", "found"]).optional(),
  q: z.string().trim().max(80).optional(),
});
/** Route param as a plain string (middleware before the handler widens Express's param type). */
const idParam = (value: unknown) => (typeof value === "string" ? value : "");
const idempotencyKeySchema = z.string().trim().min(8).max(100);

/**
 * Lost & Found (SPEC §3C). Anyone signed in can browse Open posts; posting is
 * open 24/7 for verified residents (`lostfound.post`). Responses never include
 * the poster's identity or contact details. Claims come in Sprint 10.
 */
export function lostFoundRoutes(db: Database, storage: PhotoStorage) {
  const router = Router();
  router.use(requirePermission("lostfound.read"));

  router.get("/", async (req, res) => {
    const { cursor, limit } = parse(pageQuerySchema, req.query);
    const { type, q } = parse(querySchema, req.query);
    res.json(await service.listBoard(db, storage, { cursor, limit, type, text: q }));
  });

  router.get("/mine", requirePermission("lostfound.post"), async (req, res) => {
    const { cursor, limit } = parse(pageQuerySchema, req.query);
    res.json(await service.listMine(db, storage, currentUser(req).id, cursor, limit));
  });

  router.post("/", requirePermission("lostfound.post"), async (req, res) => {
    const key = idempotencyKeySchema.safeParse(req.header("idempotency-key"));
    if (!key.success) throw errors.validation({ fields: { "Idempotency-Key": "validation.required" } });
    const input = parse(lostFoundCreateSchema, req.body);
    const user = currentUser(req);
    const result = await service.createPost(db, user, input, key.data);
    res.status(result.created ? 201 : 200).json(await service.getPost(db, storage, user.id, result.id));
  });

  router.get("/:id", async (req, res) => {
    res.json(await service.getPost(db, storage, currentUser(req).id, idParam(req.params.id)));
  });

  router.post("/:id/photos/upload-auth", requirePermission("lostfound.post"), async (req, res) => {
    res.json(await service.photoUploadAuth(db, storage, currentUser(req).id, idParam(req.params.id)));
  });

  router.post("/:id/photos", requirePermission("lostfound.post"), async (req, res) => {
    const { fileId } = parse(photoRegisterSchema, req.body);
    const user = currentUser(req);
    await service.registerPhoto(db, storage, user.id, idParam(req.params.id), fileId);
    res.status(201).json(await service.getPost(db, storage, user.id, idParam(req.params.id)));
  });

  return router;
}
