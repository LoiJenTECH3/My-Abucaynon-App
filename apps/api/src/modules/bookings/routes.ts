import type { Database } from "@abucaynon/db";
import {
  bookingsListQuerySchema,
  courtAvailabilityQuerySchema,
  courtBookingCreateSchema,
  courtMonthQuerySchema,
  equipmentAvailabilityQuerySchema,
  equipmentBookingCreateSchema,
} from "@abucaynon/shared";
import { Router, type Request } from "express";
import { z } from "zod";

import { errors } from "../../lib/errors";
import { parse } from "../../lib/validate";
import { currentUser, requirePermission } from "../../middleware/auth";
import * as service from "./service";

const idempotencyKeySchema = z.string().trim().min(8).max(100);

function idempotencyKey(req: Request): string {
  const key = idempotencyKeySchema.safeParse(req.header("idempotency-key"));
  if (!key.success) throw errors.validation({ fields: { "Idempotency-Key": "validation.required" } });
  return key.data;
}

/** Express widens params after middleware; ids are always single strings here. */
function idParam(value: string | string[] | undefined): string {
  return typeof value === "string" ? value : "";
}

/**
 * Resident bookings (SPEC §3D): court hours and equipment days. Sent any time;
 * staff approve during office hours. Every route needs `bookings.create`
 * (unverified residents lack it → "Visit the hall") and only touches the
 * caller's own bookings.
 */
export function bookingRoutes(db: Database) {
  const router = Router();
  router.use(requirePermission("bookings.create"));

  router.get("/court/availability", async (req, res) => {
    const { date } = parse(courtAvailabilityQuerySchema, req.query);
    res.json(await service.courtAvailability(db, currentUser(req).id, date));
  });

  router.get("/court/month", async (req, res) => {
    const { month } = parse(courtMonthQuerySchema, req.query);
    res.json(await service.courtMonth(db, month));
  });

  router.get("/equipment/availability", async (req, res) => {
    const { from, to } = parse(equipmentAvailabilityQuerySchema, req.query);
    res.json(await service.equipmentAvailability(db, from, to));
  });

  router.post("/court", async (req, res) => {
    const key = idempotencyKey(req);
    const input = parse(courtBookingCreateSchema, req.body);
    const user = currentUser(req);
    const result = await service.createCourtBooking(db, user, input, key);
    res.status(result.created ? 201 : 200).json(await service.getMyBooking(db, user.id, result.id));
  });

  router.post("/equipment", async (req, res) => {
    const key = idempotencyKey(req);
    const input = parse(equipmentBookingCreateSchema, req.body);
    const user = currentUser(req);
    const result = await service.createEquipmentBooking(db, user, input, key);
    res.status(result.created ? 201 : 200).json(await service.getMyBooking(db, user.id, result.id));
  });

  router.get("/", async (req, res) => {
    const { group, cursor, limit } = parse(bookingsListQuerySchema, req.query);
    res.json(await service.listMyBookings(db, currentUser(req).id, group, cursor, limit));
  });

  router.get("/:id", async (req, res) => {
    res.json(await service.getMyBooking(db, currentUser(req).id, idParam(req.params.id)));
  });

  router.post("/:id/cancel", async (req, res) => {
    res.json(await service.cancelMyBooking(db, currentUser(req).id, idParam(req.params.id)));
  });

  return router;
}
