import "server-only";
import { randomInt } from "node:crypto";
import { and, asc, count, desc, eq, inArray, sql } from "drizzle-orm";
import { db, type Tx } from "@/db";
import { alias } from "drizzle-orm/pg-core";
import { orders, raffles, squares, users } from "@/db/schema";
import { getPod, podName } from "@/lib/pods";
import { isAdmin, type Role } from "@/lib/roles";
import { MAX_OPEN_ORDERS_PER_USER, MAX_PENDING_SQUARES_PER_RAFFLE, MAX_PRICE_CENTS, MIN_PRICE_CENTS, MAX_SQUARES, MAX_SQUARES_PER_ORDER, MIN_SQUARES } from "@/lib/rules";

export class RuleError extends Error {}

/**
 * Separação por admin: cada admin só enxerga e gerencia as PRÓPRIAS rifas, e cada jogador só enxerga as
 * rifas da admin de quem é cliente. A master enxerga tudo.
 */
export type Viewer = { id: string; role: Role; adminId: string | null };

/** De qual admin são as rifas que a pessoa enxerga: "ALL" (master), o próprio id (admin) ou a admin dela (jogador). */
export function audienceOf(v: Viewer): string | "ALL" | null {
  if (v.role === "MASTER") return "ALL";
  if (v.role === "ADMIN") return v.id;
  return v.adminId;
}

export function canSeeRaffle(v: Viewer, ownerId: string | null) {
  const audience = audienceOf(v);
  return audience === "ALL" || (audience !== null && audience === ownerId);
}

const ownerFilter = (audience: string | "ALL") => (audience === "ALL" ? undefined : eq(raffles.ownerId, audience));

/** Para as ações da admin: a rifa precisa ser dela (ou quem pede é a master). Senão, finge que não existe. */
export async function assertCanManageRaffle(actor: Viewer, raffleId: string) {
  const [r] = await db.select({ ownerId: raffles.ownerId }).from(raffles).where(eq(raffles.id, raffleId)).limit(1);
  if (!r || !isAdmin(actor.role) || !canSeeRaffle(actor, r.ownerId)) throw new RuleError("Rifa não encontrada.");
}

export async function assertCanManageOrder(actor: Viewer, orderId: string) {
  const [r] = await db
    .select({ ownerId: raffles.ownerId })
    .from(orders)
    .innerJoin(raffles, eq(raffles.id, orders.raffleId))
    .where(eq(orders.id, orderId))
    .limit(1);
  if (!r || !isAdmin(actor.role) || !canSeeRaffle(actor, r.ownerId)) throw new RuleError("Reserva não encontrada.");
}

const owner = alias(users, "owner");

/**
 * Fluxo: o jogador escolhe → a casa fica "aguardando confirmação" (UNDER_REVIEW) → só a admin confirma
 * (APPROVED: a casa fica vinculada ao jogador) ou recusa (a casa volta a ficar livre).
 */
async function releaseSquares(tx: Tx | typeof db, orderIds: string[]) {
  await tx
    .update(squares)
    .set({ status: "AVAILABLE", userId: null, orderId: null })
    .where(and(inArray(squares.orderId, orderIds), inArray(squares.status, ["RESERVED", "PENDING"])));
}

// ---------- Leitura pública ----------

export async function listRaffles(opts: { onlyActive: boolean; audience: string | "ALL" | null }) {
  if (opts.audience === null) return []; // jogador sem admin (ou visitante): não vê rifa nenhuma
  const sold = db
    .select({ raffleId: squares.raffleId, taken: count().as("taken") })
    .from(squares)
    .where(inArray(squares.status, ["RESERVED", "PENDING", "PAID"]))
    .groupBy(squares.raffleId)
    .as("sold");
  // Casa sorteada e quem ficou com ela (para mostrar o vencedor no card)
  const winSq = alias(squares, "win_sq");
  const winUser = alias(users, "win_user");
  const rows = await db
    .select({
      id: raffles.id,
      title: raffles.title,
      mode: raffles.mode,
      priceCents: raffles.priceCents,
      squareCount: raffles.squareCount,
      prizeType: raffles.prizeType,
      prizeDescription: raffles.prizeDescription,
      prizeValueCents: raffles.prizeValueCents,
      prizePod: raffles.prizePod,
      drawDate: raffles.drawDate,
      status: raffles.status,
      taken: sql<number>`coalesce(${sold.taken}, 0)`.mapWith(Number),
      winnerLabel: winSq.label,
      winnerNickname: winUser.nickname, // o que o jogador vê
      winnerName: winUser.name, // só o painel da admin mostra
    })
    .from(raffles)
    .leftJoin(sold, eq(sold.raffleId, raffles.id))
    .leftJoin(winSq, eq(winSq.id, raffles.winnerSquareId))
    .leftJoin(winUser, eq(winUser.id, winSq.userId))
    .where(and(opts.onlyActive ? inArray(raffles.status, ["OPEN", "CLOSED", "DRAWN", "CANCELLED"]) : undefined, ownerFilter(opts.audience)))
    .orderBy(sql`case ${raffles.status} when 'OPEN' then 0 when 'CLOSED' then 1 else 2 end`, desc(raffles.createdAt));
  return rows;
}

/**
 * Cartela para quem joga. Mostra o estado de cada casa, quais são do próprio usuário e, nas casas
 * já confirmadas pela admin, o apelido de quem ficou com ela (nunca nome completo, telefone ou e-mail).
 */
export async function getRaffleForPlayer(raffleId: string, viewer: Viewer) {
  const viewerId = viewer.id;
  const [raffle] = await db.select().from(raffles).where(eq(raffles.id, raffleId)).limit(1);
  // Rifa de outra admin: responde como se não existisse (não revela nem o título)
  if (!raffle || !canSeeRaffle(viewer, raffle.ownerId)) return null;
  const rows = await db
    .select({
      id: squares.id,
      position: squares.position,
      label: squares.label,
      status: squares.status,
      userId: squares.userId,
      nickname: users.nickname,
    })
    .from(squares)
    .leftJoin(users, eq(users.id, squares.userId))
    .where(eq(squares.raffleId, raffleId))
    .orderBy(asc(squares.position));
  const winnerRow = rows.find((s) => s.id === raffle.winnerSquareId);
  return {
    raffle: {
      id: raffle.id,
      title: raffle.title,
      description: raffle.description,
      mode: raffle.mode,
      priceCents: raffle.priceCents,
      prizeType: raffle.prizeType,
      prizeDescription: raffle.prizeDescription,
      prizeValueCents: raffle.prizeValueCents,
      prizePod: raffle.prizePod,
      drawDate: raffle.drawDate,
      status: raffle.status,
    },
    squares: rows.map((s) => ({
      id: s.id,
      position: s.position,
      label: s.label,
      status: s.status,
      mine: viewerId !== null && s.userId === viewerId,
      winner: s.id === raffle.winnerSquareId,
      owner: s.status === "PAID" ? (s.nickname ?? null) : null,
    })),
    winner: winnerRow ? { label: winnerRow.label, nickname: winnerRow.nickname ?? "" } : null,
  };
}

// ---------- Jogador ----------

export async function createOrder(userId: string, raffleId: string, squareIds: string[]) {
  const ids = [...new Set(squareIds)];
  if (ids.length === 0) throw new RuleError("Escolha pelo menos uma casa.");
  if (ids.length > MAX_SQUARES_PER_ORDER) throw new RuleError(`Você pode escolher até ${MAX_SQUARES_PER_ORDER} casas por vez.`);

  return db.transaction(async (tx) => {
    // Trava a rifa: duas escolhas simultâneas nunca pegam a mesma casa nem leem um preço desatualizado
    const [raffle] = await tx.select().from(raffles).where(eq(raffles.id, raffleId)).for("update");
    if (!raffle) throw new RuleError("Rifa não encontrada.");
    const [buyer] = await tx.select({ id: users.id, role: users.role, adminId: users.adminId }).from(users).where(eq(users.id, userId)).limit(1);
    if (!buyer || !canSeeRaffle(buyer, raffle.ownerId)) throw new RuleError("Rifa não encontrada.");
    if (raffle.status !== "OPEN") throw new RuleError("As vendas desta rifa já foram encerradas.");

    const [{ open }] = await tx
      .select({ open: count() })
      .from(orders)
      .where(and(eq(orders.userId, userId), eq(orders.status, "UNDER_REVIEW")));
    if (open >= MAX_OPEN_ORDERS_PER_USER)
      throw new RuleError("Você já tem escolhas esperando a confirmação da admin. Aguarde ou cancele uma delas.");

    const [{ pending }] = await tx
      .select({ pending: count() })
      .from(squares)
      .where(and(eq(squares.raffleId, raffleId), eq(squares.userId, userId), eq(squares.status, "PENDING")));
    if (pending + ids.length > MAX_PENDING_SQUARES_PER_RAFFLE)
      throw new RuleError(
        `Você pode ter até ${MAX_PENDING_SQUARES_PER_RAFFLE} casas esperando a confirmação da admin nesta rifa` +
          (pending ? ` (já tem ${pending}).` : ".") +
          " Depois que ela confirmar, você pode escolher mais.",
      );

    const [order] = await tx
      .insert(orders)
      .values({
        userId,
        raffleId,
        unitPriceCents: raffle.priceCents,
        totalCents: raffle.priceCents * ids.length,
        status: "UNDER_REVIEW",
      })
      .returning({ id: orders.id });

    // Só segura se TODAS ainda estiverem livres; senão desfaz tudo
    const taken = await tx
      .update(squares)
      .set({ status: "PENDING", userId, orderId: order.id })
      .where(and(eq(squares.raffleId, raffleId), inArray(squares.id, ids), eq(squares.status, "AVAILABLE")))
      .returning({ id: squares.id });
    if (taken.length !== ids.length)
      throw new RuleError("Alguém acabou de escolher uma dessas casas. Atualize a cartela e escolha de novo.");

    return order.id;
  });
}

export async function getOrderForUser(orderId: string, userId: string) {
  const [order] = await db
    .select({
      id: orders.id,
      raffleId: orders.raffleId,
      raffleTitle: raffles.title,
      unitPriceCents: orders.unitPriceCents,
      totalCents: orders.totalCents,
      status: orders.status,
      reviewNote: orders.reviewNote,
      hasProof: sql<boolean>`${orders.proofFile} is not null`,
      createdAt: orders.createdAt,
      // WhatsApp da admin dona da rifa: é para ela que o jogador manda o comprovante
      ownerWhatsapp: owner.whatsapp,
      raffleStatus: raffles.status,
    })
    .from(orders)
    .innerJoin(raffles, eq(raffles.id, orders.raffleId))
    .leftJoin(owner, eq(owner.id, raffles.ownerId))
    .where(and(eq(orders.id, orderId), eq(orders.userId, userId)))
    .limit(1);
  if (!order) return null;
  const labels = await db
    .select({ label: squares.label })
    .from(squares)
    .where(eq(squares.orderId, orderId))
    .orderBy(asc(squares.position));
  return { ...order, labels: labels.map((l) => l.label) };
}

export async function listOrdersForUser(userId: string) {
  return db
    .select({
      id: orders.id,
      raffleTitle: raffles.title,
      raffleId: raffles.id,
      totalCents: orders.totalCents,
      status: orders.status,
      createdAt: orders.createdAt,
      labels: sql<string[]>`coalesce((select array_agg(${squares.label} order by ${squares.position}) from ${squares} where ${squares.orderId} = ${orders.id}), '{}')`,
      raffleStatus: raffles.status,
      // A casa sorteada é uma das casas desta escolha
      won: sql<boolean>`coalesce(${raffles.winnerSquareId} in (select ${squares.id} from ${squares} where ${squares.orderId} = ${orders.id}), false)`,
    })
    .from(orders)
    .innerJoin(raffles, eq(raffles.id, orders.raffleId))
    .where(eq(orders.userId, userId))
    .orderBy(desc(orders.createdAt))
    .limit(100);
}

/** Comprovante opcional, enquanto a escolha espera a admin. O arquivo já foi conferido e salvo por quem chama. */
export async function attachProof(userId: string, orderId: string, file: { name: string; mime: string }) {
  return db.transaction(async (tx) => {
    const [order] = await tx
      .select()
      .from(orders)
      .where(and(eq(orders.id, orderId), eq(orders.userId, userId)))
      .for("update");
    if (!order) throw new RuleError("Reserva não encontrada.");
    if (order.status !== "UNDER_REVIEW") throw new RuleError("Esta escolha já foi resolvida pela admin.");
    await tx
      .update(orders)
      .set({ proofFile: file.name, proofMime: file.mime, proofSentAt: new Date() })
      .where(eq(orders.id, orderId));
    return order.proofFile; // arquivo antigo, se houver, para apagar
  });
}

export async function cancelOrder(userId: string, orderId: string) {
  await db.transaction(async (tx) => {
    const [order] = await tx
      .select()
      .from(orders)
      .where(and(eq(orders.id, orderId), eq(orders.userId, userId)))
      .for("update");
    if (!order) throw new RuleError("Reserva não encontrada.");
    if (order.status !== "UNDER_REVIEW") throw new RuleError("Só dá para cancelar antes da admin confirmar.");
    await tx.update(orders).set({ status: "CANCELLED" }).where(eq(orders.id, orderId));
    await releaseSquares(tx, [orderId]);
  });
}

/** Comprovante só pode ser visto pelo dono da reserva ou pela admin. */
export async function getProofForViewer(orderId: string, viewer: Viewer) {
  const [order] = await db
    .select({ userId: orders.userId, proofFile: orders.proofFile, proofMime: orders.proofMime, ownerId: raffles.ownerId })
    .from(orders)
    .innerJoin(raffles, eq(raffles.id, orders.raffleId))
    .where(eq(orders.id, orderId))
    .limit(1);
  if (!order?.proofFile || !order.proofMime) return null;
  const isAdminOfRaffle = isAdmin(viewer.role) && canSeeRaffle(viewer, order.ownerId);
  if (!isAdminOfRaffle && viewer.id !== order.userId) return null;
  return { file: order.proofFile, mime: order.proofMime };
}

/** WhatsApp da admin (cada admin cadastra o seu). */
export async function getAdminWhatsapp(adminId: string) {
  const [row] = await db.select({ whatsapp: users.whatsapp }).from(users).where(eq(users.id, adminId)).limit(1);
  return row?.whatsapp ?? "";
}

export async function listAdmins() {
  return db
    .select({ id: users.id, name: users.name, whatsapp: users.whatsapp })
    .from(users)
    .where(inArray(users.role, ["ADMIN", "MASTER"]))
    .orderBy(asc(users.name));
}

// ---------- Admin ----------

export async function createRaffle(input: {
  title: string;
  description: string;
  mode: "NUMBERS" | "NAMES";
  priceCents: number;
  prizeType: "MONEY" | "POD";
  prizeDescription: string;
  prizeValueCents: number | null;
  prizePod: string | null;
  drawDate: Date | null;
  ownerId: string;
  labels: string[];
}) {
  if (input.prizePod && (input.prizeType !== "POD" || !getPod(input.prizePod))) throw new RuleError("Pod do catálogo inválido.");
  const total = input.labels.length;
  if (!Number.isInteger(total) || total < MIN_SQUARES || total > MAX_SQUARES)
    throw new RuleError(`A rifa precisa ter de ${MIN_SQUARES} a ${MAX_SQUARES} casas.`);
  return db.transaction(async (tx) => {
    const { labels, ...data } = input;
    const [raffle] = await tx.insert(raffles).values({ ...data, squareCount: total }).returning({ id: raffles.id });
    await tx.insert(squares).values(labels.map((label, i) => ({ raffleId: raffle.id, position: i + 1, label })));
    return raffle.id;
  });
}

/** Troca a foto do pod do prêmio (ou tira, com null). Não vale depois do sorteio. */
export async function setRafflePrizePod(raffleId: string, podId: string | null) {
  if (podId && !getPod(podId)) throw new RuleError("Pod do catálogo inválido.");
  const pod = getPod(podId);
  const updated = await db
    .update(raffles)
    .set(pod ? { prizePod: pod.id, prizeDescription: podName(pod) } : { prizePod: null })
    .where(and(eq(raffles.id, raffleId), eq(raffles.prizeType, "POD"), inArray(raffles.status, ["OPEN", "CLOSED"])))
    .returning({ id: raffles.id });
  if (!updated.length) throw new RuleError("Só dá para trocar o pod de uma rifa de Pod que ainda não foi sorteada.");
}

export async function setRafflePrice(raffleId: string, priceCents: number) {
  const updated = await db
    .update(raffles)
    .set({ priceCents })
    .where(and(eq(raffles.id, raffleId), eq(raffles.status, "OPEN")))
    .returning({ id: raffles.id });
  if (!updated.length) throw new RuleError("Só dá para mudar o valor enquanto a rifa está aberta.");
}

/** + ou − no valor, feito direto no banco (dois cliques rápidos nunca se perdem) e sempre dentro dos limites. */
export async function stepRafflePrice(raffleId: string, deltaCents: number) {
  if (deltaCents === 0) return;
  const updated = await db
    .update(raffles)
    .set({ priceCents: sql`${raffles.priceCents} + ${deltaCents}` })
    .where(
      and(
        eq(raffles.id, raffleId),
        eq(raffles.status, "OPEN"),
        sql`${raffles.priceCents} + ${deltaCents} between ${MIN_PRICE_CENTS} and ${MAX_PRICE_CENTS}`,
      ),
    )
    .returning({ id: raffles.id });
  if (!updated.length) throw new RuleError("O valor precisa ficar entre R$ 1,00 e R$ 1.000,00, e a rifa precisa estar aberta.");
}

export async function setRaffleStatus(raffleId: string, status: "OPEN" | "CLOSED") {
  const updated = await db
    .update(raffles)
    .set({ status })
    .where(and(eq(raffles.id, raffleId), inArray(raffles.status, ["OPEN", "CLOSED"])))
    .returning({ id: raffles.id });
  if (!updated.length) throw new RuleError("Esta rifa já foi sorteada.");
}

/**
 * Cancela a rifa (antes do sorteio). As escolhas que esperavam confirmação são canceladas e as casas
 * delas ficam sem dono (a rifa não vende mais, então ninguém as pega). As confirmadas continuam registradas: a admin precisa devolver o dinheiro
 * a essas pessoas, e a lista mostra quem são.
 */
export async function cancelRaffle(raffleId: string) {
  return db.transaction(async (tx) => {
    const [raffle] = await tx.select({ status: raffles.status }).from(raffles).where(eq(raffles.id, raffleId)).for("update");
    if (!raffle) throw new RuleError("Rifa não encontrada.");
    if (raffle.status === "DRAWN") throw new RuleError("Esta rifa já foi sorteada e não pode ser cancelada.");
    if (raffle.status === "CANCELLED") throw new RuleError("Esta rifa já está cancelada.");
    const pending = await tx
      .update(orders)
      .set({ status: "CANCELLED", reviewNote: "Rifa cancelada pela admin." })
      .where(and(eq(orders.raffleId, raffleId), eq(orders.status, "UNDER_REVIEW")))
      .returning({ id: orders.id });
    if (pending.length)
      await tx
        .update(squares)
        // Fica sem dono, mas continua ligada à escolha: o jogador ainda vê o número em "Meus números"
        .set({ status: "AVAILABLE", userId: null })
        .where(and(eq(squares.raffleId, raffleId), inArray(squares.orderId, pending.map((o) => o.id))));
    await tx.update(raffles).set({ status: "CANCELLED" }).where(eq(raffles.id, raffleId));
    const [refund] = await tx
      .select({ people: sql<number>`count(distinct ${orders.userId})`.mapWith(Number), cents: sql<number>`coalesce(sum(${orders.totalCents}), 0)`.mapWith(Number) })
      .from(orders)
      .where(and(eq(orders.raffleId, raffleId), eq(orders.status, "APPROVED")));
    return refund; // quem já tinha pago e precisa receber de volta
  });
}

/**
 * Exclui a rifa de vez (some para todos, com casas, escolhas e comprovantes). Rifa em andamento com
 * casas escolhidas precisa ser cancelada (ou sorteada) antes, para ninguém perder o registro sem aviso.
 */
export async function deleteRaffle(raffleId: string) {
  const [raffle] = await db.select({ status: raffles.status }).from(raffles).where(eq(raffles.id, raffleId)).limit(1);
  if (!raffle) throw new RuleError("Rifa não encontrada.");
  if (raffle.status === "OPEN" || raffle.status === "CLOSED") {
    const [{ taken }] = await db
      .select({ taken: count() })
      .from(orders)
      .where(and(eq(orders.raffleId, raffleId), inArray(orders.status, ["UNDER_REVIEW", "APPROVED"])));
    if (taken > 0) throw new RuleError("Esta rifa tem casas escolhidas. Cancele a rifa primeiro e depois exclua.");
  }
  const proofs = await db.select({ file: orders.proofFile }).from(orders).where(eq(orders.raffleId, raffleId));
  await db.delete(raffles).where(eq(raffles.id, raffleId)); // casas e escolhas vão junto (cascade)
  return proofs.map((p) => p.file).filter((f): f is string => !!f); // arquivos de comprovante para apagar
}

/**
 * Sorteio: escolhe uma casa PAGA com gerador criptográfico (ninguém consegue prever),
 * ou grava a casa informada pela admin (ex.: resultado da Loteria Federal).
 */
export async function drawRaffle(raffleId: string, manualSquareId?: string) {
  return db.transaction(async (tx) => {
    const [raffle] = await tx.select().from(raffles).where(eq(raffles.id, raffleId)).for("update");
    if (!raffle) throw new RuleError("Rifa não encontrada.");
    if (raffle.status === "DRAWN") throw new RuleError("Esta rifa já foi sorteada.");
    if (raffle.status === "CANCELLED") throw new RuleError("Esta rifa foi cancelada.");
    const [{ waiting }] = await tx
      .select({ waiting: count() })
      .from(orders)
      .where(and(eq(orders.raffleId, raffleId), eq(orders.status, "UNDER_REVIEW")));
    if (waiting > 0) throw new RuleError("Ainda há escolhas esperando sua confirmação. Confirme ou recuse antes de sortear.");
    const paid = await tx
      .select({ id: squares.id, label: squares.label })
      .from(squares)
      .where(and(eq(squares.raffleId, raffleId), eq(squares.status, "PAID")));
    if (!paid.length) throw new RuleError("Nenhuma casa foi confirmada ainda.");
    let winner = paid[randomInt(paid.length)];
    if (manualSquareId) {
      const chosen = paid.find((p) => p.id === manualSquareId);
      if (!chosen) throw new RuleError("A casa escolhida não está confirmada.");
      winner = chosen;
    }
    await tx
      .update(raffles)
      .set({ status: "DRAWN", winnerSquareId: winner.id, drawnAt: new Date() })
      .where(eq(raffles.id, raffleId));
    return winner.label;
  });
}

export async function reviewOrder(orderId: string, approve: boolean, note: string) {
  await db.transaction(async (tx) => {
    const [order] = await tx.select().from(orders).where(eq(orders.id, orderId)).for("update");
    if (!order) throw new RuleError("Reserva não encontrada.");
    if (order.status !== "UNDER_REVIEW") throw new RuleError("Esta escolha já foi resolvida.");
    await tx
      .update(orders)
      .set({ status: approve ? "APPROVED" : "REJECTED", reviewNote: note || null, reviewedAt: new Date() })
      .where(eq(orders.id, orderId));
    if (approve) await tx.update(squares).set({ status: "PAID" }).where(eq(squares.orderId, orderId));
    else await releaseSquares(tx, [orderId]);
  });
}

export async function listOrdersForAdmin(filter: { audience: string | "ALL"; status?: "UNDER_REVIEW"; raffleId?: string }) {
  const where = and(
    ownerFilter(filter.audience),
    filter.status ? eq(orders.status, filter.status) : undefined,
    filter.raffleId ? eq(orders.raffleId, filter.raffleId) : undefined,
  );
  return db
    .select({
      id: orders.id,
      raffleId: raffles.id,
      raffleTitle: raffles.title,
      userName: users.name,
      userNickname: users.nickname,
      userPhone: users.phone,
      userEmail: users.email,
      totalCents: orders.totalCents,
      status: orders.status,
      proofMime: orders.proofMime,
      proofSentAt: orders.proofSentAt,
      createdAt: orders.createdAt,
      labels: sql<string[]>`coalesce((select array_agg(${squares.label} order by ${squares.position}) from ${squares} where ${squares.orderId} = ${orders.id}), '{}')`,
    })
    .from(orders)
    .innerJoin(raffles, eq(raffles.id, orders.raffleId))
    .innerJoin(users, eq(users.id, orders.userId))
    .where(where)
    .orderBy(filter.status ? asc(orders.createdAt) : desc(orders.createdAt))
    .limit(300);
}

export async function getRaffleForAdmin(raffleId: string) {
  const [row] = await db
    .select({ raffle: raffles, ownerName: owner.name, ownerWhatsapp: owner.whatsapp })
    .from(raffles)
    .leftJoin(owner, eq(owner.id, raffles.ownerId))
    .where(eq(raffles.id, raffleId))
    .limit(1);
  if (!row) return null;
  const { raffle } = row;
  const rows = await db
    .select({
      id: squares.id,
      position: squares.position,
      label: squares.label,
      status: squares.status,
      ownerName: users.name,
      ownerNickname: users.nickname,
      ownerPhone: users.phone,
    })
    .from(squares)
    .leftJoin(users, eq(users.id, squares.userId))
    .where(eq(squares.raffleId, raffleId))
    .orderBy(asc(squares.position));
  return { raffle, responsible: { name: row.ownerName ?? "", whatsapp: row.ownerWhatsapp ?? "" }, squares: rows };
}

export async function countPendingReviews(audience: string | "ALL") {
  const [{ n }] = await db
    .select({ n: count() })
    .from(orders)
    .innerJoin(raffles, eq(raffles.id, orders.raffleId))
    .where(and(eq(orders.status, "UNDER_REVIEW"), ownerFilter(audience)));
  return n;
}

export async function setAdminWhatsapp(adminId: string, whatsapp: string) {
  await db.update(users).set({ whatsapp }).where(and(eq(users.id, adminId), inArray(users.role, ["ADMIN", "MASTER"])));
}

/** Passa a rifa para outra admin (só a master): os clientes dela passam a ver, e os comprovantes vão para o WhatsApp dela. */
export async function setRaffleOwner(raffleId: string, ownerId: string) {
  const [admin] = await db.select({ id: users.id }).from(users).where(and(eq(users.id, ownerId), inArray(users.role, ["ADMIN", "MASTER"]))).limit(1);
  if (!admin) throw new RuleError("Escolha uma admin válida.");
  await db.update(raffles).set({ ownerId }).where(eq(raffles.id, raffleId));
}
