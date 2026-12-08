CREATE TABLE "request_ref_counters" (
	"year" integer PRIMARY KEY NOT NULL,
	"counter" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
ALTER TABLE "document_requests" ADD COLUMN "purpose_code" text DEFAULT 'other' NOT NULL;--> statement-breakpoint
ALTER TABLE "document_requests" ADD COLUMN "idempotency_key" text;--> statement-breakpoint
ALTER TABLE "lost_found_items" ADD COLUMN "photo_file_id" text;--> statement-breakpoint
ALTER TABLE "lost_found_items" ADD COLUMN "photo_path" text;--> statement-breakpoint
ALTER TABLE "lost_found_items" ADD COLUMN "idempotency_key" text;--> statement-breakpoint
CREATE UNIQUE INDEX "document_requests_user_idempotency_uq" ON "document_requests" USING btree ("user_id","idempotency_key");--> statement-breakpoint
CREATE INDEX "lost_found_user_idx" ON "lost_found_items" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "lost_found_user_idempotency_uq" ON "lost_found_items" USING btree ("user_id","idempotency_key");--> statement-breakpoint
ALTER TABLE "lost_found_items" ADD CONSTRAINT "lost_found_items_photo_file_id_unique" UNIQUE("photo_file_id");