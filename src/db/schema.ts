import {
  type AnyPgColumn,
  boolean,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  index,
  uuid,
} from "drizzle-orm/pg-core";

export const roleEnum = pgEnum("role", ["USER", "ADMIN", "MASTER"]);
export const raffleModeEnum = pgEnum("raffle_mode", ["NUMBERS", "NAMES"]);
export const prizeTypeEnum = pgEnum("prize_type", ["MONEY", "POD"]);
export const raffleStatusEnum = pgEnum("raffle_status", ["OPEN", "CLOSED", "DRAWN", "CANCELLED"]);
export const squareStatusEnum = pgEnum("square_status", ["AVAILABLE", "RESERVED", "PENDING", "PAID"]);
export const orderStatusEnum = pgEnum("order_status", [
  "AWAITING_PROOF", // (não usado mais: versão antiga com prazo para pagar)
  "UNDER_REVIEW", // casas escolhidas, esperando a admin confirmar
  "APPROVED",
  "REJECTED",
  "EXPIRED",
  "CANCELLED",
]);

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  // Apelido: é o que aparece na cartela quando a admin confirma a casa
  nickname: text("nickname").notNull().default(""),
  email: text("email").notNull().unique(),
  phone: text("phone").notNull(),
  // Só para admins: o WhatsApp que recebe os comprovantes das rifas dela
  whatsapp: text("whatsapp").notNull().default(""),
  passwordHash: text("password_hash").notNull(),
  role: roleEnum("role").notNull().default("USER"),
  // Conta bloqueada pela master: não entra e perde as sessões abertas
  blocked: boolean("blocked").notNull().default(false),
  // Senha provisória (criada ou redefinida pela master): a pessoa precisa trocar ao entrar
  mustChangePassword: boolean("must_change_password").notNull().default(false),
  // Jogador: a admin de quem é cliente (só vê as rifas dela). Vem do link de convite usado no cadastro.
  adminId: uuid("admin_id").references((): AnyPgColumn => users.id, { onDelete: "set null" }),
  // Admin: código do link de convite (/c/<código>) que ela manda para os clientes
  inviteCode: text("invite_code").unique(),
  createdAt: createdAt(),
});

export const sessions = pgTable(
  "sessions",
  {
    // Guardamos só o hash do token: quem ler o banco não consegue se passar pelo usuário
    id: text("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

export const raffles = pgTable("raffles", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  mode: raffleModeEnum("mode").notNull(),
  priceCents: integer("price_cents").notNull(),
  // Quantas casas a cartela tem (a admin escolhe ao criar; as rifas antigas tinham 40)
  squareCount: integer("square_count").notNull().default(40),
  prizeType: prizeTypeEnum("prize_type").notNull(),
  prizeDescription: text("prize_description").notNull().default(""),
  prizeValueCents: integer("prize_value_cents"),
  // Pod do catálogo (src/lib/pods.ts) cuja foto aparece no prêmio; vazio = sem foto
  prizePod: text("prize_pod"),
  drawDate: timestamp("draw_date", { withTimezone: true }),
  status: raffleStatusEnum("status").notNull().default("OPEN"),
  // Admin responsável: é para o WhatsApp dela que vão os comprovantes desta rifa
  ownerId: uuid("owner_id").references(() => users.id, { onDelete: "set null" }),
  winnerSquareId: uuid("winner_square_id"),
  drawnAt: timestamp("drawn_at", { withTimezone: true }),
  createdAt: createdAt(),
});

export const orders = pgTable(
  "orders",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    raffleId: uuid("raffle_id")
      .notNull()
      .references(() => raffles.id, { onDelete: "cascade" }),
    // Valor travado no momento da reserva: se a admin mudar o preço depois, quem já reservou não é afetado
    unitPriceCents: integer("unit_price_cents").notNull(),
    totalCents: integer("total_cents").notNull(),
    status: orderStatusEnum("status").notNull().default("UNDER_REVIEW"),
    proofFile: text("proof_file"),
    proofMime: text("proof_mime"),
    reviewNote: text("review_note"),
    proofSentAt: timestamp("proof_sent_at", { withTimezone: true }),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("orders_user_idx").on(t.userId), index("orders_status_idx").on(t.status)],
);

export const squares = pgTable(
  "squares",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    raffleId: uuid("raffle_id")
      .notNull()
      .references(() => raffles.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    label: text("label").notNull(),
    status: squareStatusEnum("status").notNull().default("AVAILABLE"),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    orderId: uuid("order_id").references(() => orders.id, { onDelete: "set null" }),
  },
  (t) => [
    uniqueIndex("squares_raffle_position_uq").on(t.raffleId, t.position),
    uniqueIndex("squares_raffle_label_uq").on(t.raffleId, t.label),
    index("squares_order_idx").on(t.orderId),
  ],
);

export type Raffle = typeof raffles.$inferSelect;
export type Square = typeof squares.$inferSelect;
export type Order = typeof orders.$inferSelect;
