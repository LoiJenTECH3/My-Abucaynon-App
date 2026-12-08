ALTER TABLE "bookings" ADD COLUMN "reason" text;--> statement-breakpoint
ALTER TABLE "bookings" ADD COLUMN "idempotency_key" text;--> statement-breakpoint
CREATE INDEX "bookings_kind_status_idx" ON "bookings" USING btree ("kind","status","starts_at");--> statement-breakpoint
CREATE UNIQUE INDEX "bookings_user_idempotency_uq" ON "bookings" USING btree ("user_id","idempotency_key");