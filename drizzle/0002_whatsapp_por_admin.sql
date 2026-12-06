ALTER TABLE "raffles" ADD COLUMN "owner_id" uuid;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "whatsapp" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "raffles" ADD CONSTRAINT "raffles_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
-- Leva o WhatsApp que era único (tabela settings) para as admins que ainda não têm número próprio
UPDATE "users" SET "whatsapp" = coalesce((SELECT "whatsapp" FROM "settings" WHERE "id" = 1), '') WHERE "role" = 'ADMIN' AND "whatsapp" = '';--> statement-breakpoint
-- Rifas que já existiam ficam com a admin mais antiga
UPDATE "raffles" SET "owner_id" = (SELECT "id" FROM "users" WHERE "role" = 'ADMIN' ORDER BY "created_at" LIMIT 1) WHERE "owner_id" IS NULL;--> statement-breakpoint
DROP TABLE "settings" CASCADE;
