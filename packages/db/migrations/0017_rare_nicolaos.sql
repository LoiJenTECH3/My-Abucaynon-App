ALTER TABLE "committees" ADD COLUMN "idempotency_key" text;--> statement-breakpoint
ALTER TABLE "committees" ADD CONSTRAINT "committees_idempotency_key_unique" UNIQUE("idempotency_key");