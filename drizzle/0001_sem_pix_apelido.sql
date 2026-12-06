ALTER TABLE "orders" ALTER COLUMN "status" SET DEFAULT 'UNDER_REVIEW';--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "nickname" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" DROP COLUMN "expires_at";--> statement-breakpoint
ALTER TABLE "settings" DROP COLUMN "pix_key";--> statement-breakpoint
ALTER TABLE "settings" DROP COLUMN "pix_holder_name";--> statement-breakpoint
ALTER TABLE "settings" DROP COLUMN "pix_city";--> statement-breakpoint
UPDATE "orders" SET "status" = 'UNDER_REVIEW' WHERE "status" = 'AWAITING_PROOF';--> statement-breakpoint
UPDATE "squares" SET "status" = 'PENDING' WHERE "status" = 'RESERVED';
