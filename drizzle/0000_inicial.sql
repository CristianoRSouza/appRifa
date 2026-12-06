CREATE TYPE "public"."order_status" AS ENUM('AWAITING_PROOF', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', 'EXPIRED', 'CANCELLED');--> statement-breakpoint
CREATE TYPE "public"."prize_type" AS ENUM('MONEY', 'POD');--> statement-breakpoint
CREATE TYPE "public"."raffle_mode" AS ENUM('NUMBERS', 'NAMES');--> statement-breakpoint
CREATE TYPE "public"."raffle_status" AS ENUM('OPEN', 'CLOSED', 'DRAWN');--> statement-breakpoint
CREATE TYPE "public"."role" AS ENUM('USER', 'ADMIN');--> statement-breakpoint
CREATE TYPE "public"."square_status" AS ENUM('AVAILABLE', 'RESERVED', 'PENDING', 'PAID');--> statement-breakpoint
CREATE TABLE "orders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"raffle_id" uuid NOT NULL,
	"unit_price_cents" integer NOT NULL,
	"total_cents" integer NOT NULL,
	"status" "order_status" DEFAULT 'AWAITING_PROOF' NOT NULL,
	"proof_file" text,
	"proof_mime" text,
	"review_note" text,
	"expires_at" timestamp with time zone NOT NULL,
	"proof_sent_at" timestamp with time zone,
	"reviewed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "raffles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"mode" "raffle_mode" NOT NULL,
	"price_cents" integer NOT NULL,
	"prize_type" "prize_type" NOT NULL,
	"prize_description" text DEFAULT '' NOT NULL,
	"prize_value_cents" integer,
	"draw_date" timestamp with time zone,
	"status" "raffle_status" DEFAULT 'OPEN' NOT NULL,
	"winner_square_id" uuid,
	"drawn_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "settings" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"pix_key" text DEFAULT '' NOT NULL,
	"pix_holder_name" text DEFAULT '' NOT NULL,
	"pix_city" text DEFAULT '' NOT NULL,
	"whatsapp" text DEFAULT '' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "squares" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"raffle_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"label" text NOT NULL,
	"status" "square_status" DEFAULT 'AVAILABLE' NOT NULL,
	"user_id" uuid,
	"order_id" uuid
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"phone" text NOT NULL,
	"password_hash" text NOT NULL,
	"role" "role" DEFAULT 'USER' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_raffle_id_raffles_id_fk" FOREIGN KEY ("raffle_id") REFERENCES "public"."raffles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "squares" ADD CONSTRAINT "squares_raffle_id_raffles_id_fk" FOREIGN KEY ("raffle_id") REFERENCES "public"."raffles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "squares" ADD CONSTRAINT "squares_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "squares" ADD CONSTRAINT "squares_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "orders_user_idx" ON "orders" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "orders_status_idx" ON "orders" USING btree ("status");--> statement-breakpoint
CREATE INDEX "sessions_user_idx" ON "sessions" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "squares_raffle_position_uq" ON "squares" USING btree ("raffle_id","position");--> statement-breakpoint
CREATE UNIQUE INDEX "squares_raffle_label_uq" ON "squares" USING btree ("raffle_id","label");--> statement-breakpoint
CREATE INDEX "squares_order_idx" ON "squares" USING btree ("order_id");