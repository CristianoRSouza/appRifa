ALTER TYPE "public"."role" ADD VALUE 'MASTER';--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "blocked" boolean DEFAULT false NOT NULL;