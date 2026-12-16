import type { Database } from "@abucaynon/db";
import { pageQuerySchema, photoRegisterSchema, reportCreateSchema } from "@abucaynon/shared";
import { Router } from "express";

import { idempotencyKey } from "../../lib/idempotency";
import type { PhotoStorage } from "../../lib/storage";
import { parse } from "../../lib/validate";
import { currentUser, requirePermission } from "../../middleware/auth";
import * as service from "./service";

/**
 * Resident reports (SPEC §3B). Every route needs `reports.create`, which an
 * unverified resident lacks (NOT_VERIFIED → "Visit the hall to verify"), and is
 * scoped to the caller's own reports.
 */
export function reportRoutes(db: Database, storage: PhotoStorage) {
  const router = Router();
  router.use(requirePermission("reports.create"));

  router.post("/", async (req, res) => {
    const key = idempotencyKey(req);
    const input = parse(reportCreateSchema, req.body);
    const result = await service.createReport(db, currentUser(req), input, key);
    res.status(result.created ? 201 : 200).json(await service.getMyReport(db, storage, currentUser(req).id, result.id));
  });

  router.get("/", async (req, res) => {
    const { cursor, limit } = parse(pageQuerySchema, req.query);
    res.json(await service.listMyReports(db, currentUser(req).id, cursor, limit));
  });

  router.get("/:id", async (req, res) => {
    res.json(await service.getMyReport(db, storage, currentUser(req).id, req.params.id));
  });

  router.post("/:id/photos/upload-auth", async (req, res) => {
    res.json(await service.photoUploadAuth(db, storage, currentUser(req).id, req.params.id));
  });

  router.post("/:id/photos", async (req, res) => {
    const input = parse(photoRegisterSchema, req.body);
    await service.registerPhoto(db, storage, currentUser(req).id, req.params.id, input);
    res.status(201).json(await service.getMyReport(db, storage, currentUser(req).id, req.params.id));
  });

  return router;
}
