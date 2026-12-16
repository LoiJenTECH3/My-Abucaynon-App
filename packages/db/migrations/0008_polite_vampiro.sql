CREATE TYPE "public"."civil_status" AS ENUM('single', 'married', 'widowed', 'separated');--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "civil_status" "civil_status";