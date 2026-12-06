ALTER TABLE "raffles" ADD COLUMN "square_count" integer DEFAULT 40 NOT NULL;--> statement-breakpoint
-- Rifas que já existiam: grava a quantidade real de casas de cada cartela
UPDATE "raffles" r SET "square_count" = s.n FROM (SELECT "raffle_id", count(*)::int AS n FROM "squares" GROUP BY "raffle_id") s WHERE s."raffle_id" = r."id";
