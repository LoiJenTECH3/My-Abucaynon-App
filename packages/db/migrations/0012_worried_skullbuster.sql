CREATE TYPE "public"."lost_found_category" AS ENUM('wallets_ids', 'phones_gadgets', 'keys', 'bags', 'documents', 'jewelry', 'pets', 'personal_items', 'others');--> statement-breakpoint
ALTER TABLE "lost_found_items" ALTER COLUMN "category" SET DATA TYPE "public"."lost_found_category" USING "category"::"public"."lost_found_category";--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_verified_by_users_id_fk" FOREIGN KEY ("verified_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "document_types" DROP COLUMN "name_en";--> statement-breakpoint
ALTER TABLE "document_types" DROP COLUMN "name_fil";--> statement-breakpoint
ALTER TABLE "users" DROP COLUMN "name";--> statement-breakpoint
ALTER TABLE "users" DROP COLUMN "image_url";