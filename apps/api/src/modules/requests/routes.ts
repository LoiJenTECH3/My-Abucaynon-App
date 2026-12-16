import type { Database } from "@abucaynon/db";
import { pageQuerySchema, photoRegisterSchema, requestCreateSchema } from "@abucaynon/shared";
import { Router } from "express";

import { idempotencyKey } from "../../lib/idempotency";
import type { PhotoStorage } from "../../lib/storage";
import { parse } from "../../lib/validate";
import { currentUser, requirePermission } from "../../middleware/auth";
import * as service from "./service";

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
export function requestRoutes(db: Database, storage: PhotoStorage) {
  const router = Router();
  router.use(requirePermission("requests.create"));

  router.post("/", async (req, res) => {
    const key = idempotencyKey(req);
    const input = parse(requestCreateSchema, req.body);
    const user = currentUser(req);
    const result = await service.createRequest(db, user, input, key);
    res.status(result.created ? 201 : 200).json(await service.getMyRequest(db, storage, user.id, result.id));
  });

  router.get("/", async (req, res) => {
    const { cursor, limit } = parse(pageQuerySchema, req.query);
    res.json(await service.listMyRequests(db, currentUser(req).id, cursor, limit));
  });

  router.post("/:id/resubmit", async (req, res) => {
    const input = parse(requestCreateSchema, req.body);
    const userId = currentUser(req).id;
    await service.resubmitRequest(db, userId, req.params.id, input);
    res.json(await service.getMyRequest(db, storage, userId, req.params.id));
  });

  router.post("/:id/attachments/upload-auth", async (req, res) => {
    res.json(await service.attachmentUploadAuth(db, storage, currentUser(req).id, req.params.id));
  });

  router.post("/:id/attachments", async (req, res) => {
    const input = parse(photoRegisterSchema, req.body);
    const userId = currentUser(req).id;
    await service.registerAttachment(db, storage, userId, req.params.id, input);
    res.status(201).json(await service.getMyRequest(db, storage, userId, req.params.id));
  });

  router.get("/:id", async (req, res) => {
    res.json(await service.getMyRequest(db, storage, currentUser(req).id, req.params.id));
  });

  return router;
}
