ALTER TABLE "users" ADD COLUMN "admin_id" uuid;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "invite_code" text;--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_admin_id_users_id_fk" FOREIGN KEY ("admin_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_invite_code_unique" UNIQUE("invite_code");--> statement-breakpoint
-- Admins que já existiam ganham um código de convite
UPDATE "users" SET "invite_code" = substr(md5(random()::text || "id"::text), 1, 8) WHERE "role" <> 'USER' AND "invite_code" IS NULL;--> statement-breakpoint
-- Jogadores que já jogaram ficam com a admin da rifa da última escolha deles
UPDATE "users" u SET "admin_id" = x."owner_id"
FROM (
  SELECT DISTINCT ON (o."user_id") o."user_id", r."owner_id"
  FROM "orders" o JOIN "raffles" r ON r."id" = o."raffle_id"
  WHERE r."owner_id" IS NOT NULL
  ORDER BY o."user_id", o."created_at" DESC
) x
WHERE u."id" = x."user_id" AND u."role" = 'USER' AND u."admin_id" IS NULL;
