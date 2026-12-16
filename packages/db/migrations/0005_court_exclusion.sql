-- Court double booking is prevented in Postgres (SPEC §3D): two active court
-- bookings (or a booking and a staff block) can never overlap. Pending holds
-- the slot too, until it expires. Ranges are half-open, so 7–8 PM and 8–9 PM fit.
CREATE EXTENSION IF NOT EXISTS btree_gist;--> statement-breakpoint
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_valid_range_ck" CHECK ("ends_at" > "starts_at");--> statement-breakpoint
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_court_no_overlap" EXCLUDE USING gist (
  "kind" WITH =,
  tstzrange("starts_at", "ends_at", '[)') WITH &&
) WHERE ("kind" = 'court' AND "status" IN ('pending', 'approved', 'in_use', 'blocked'));
