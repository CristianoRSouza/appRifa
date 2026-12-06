import "server-only";
import { randomInt } from "node:crypto";
import { and, count, desc, eq, ilike, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { orders, raffles, sessions, squares, users } from "@/db/schema";
import type { Role } from "@/lib/roles";
import { alias } from "drizzle-orm/pg-core";
import { newInviteCode } from "./invites";
import { hashPassword, verifyPassword } from "./password";
import { RuleError } from "./raffles";

// Área da master (dona do app). As senhas NÃO podem ser vistas: o banco guarda só o hash (scrypt), que
// não volta a ser senha. O que a master faz é gerar uma senha nova, mostrada uma única vez.

const TEMP_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789"; // sem 0/O, 1/l/I
export function tempPassword(length = 12) {
  return Array.from({ length }, () => TEMP_ALPHABET[randomInt(TEMP_ALPHABET.length)]).join("");
}

export type Person = {
  id: string;
  name: string;
  nickname: string;
  email: string;
  phone: string;
  whatsapp: string;
  role: Role;
  blocked: boolean;
  createdAt: Date;
  adminId: string | null;
  adminName: string | null;
  inviteCode: string | null;
  orders: number;
  paidSquares: number;
};

/** Todos os cadastros (jogadores e admins), com busca por nome, apelido, e-mail ou telefone. */
const clientOf = alias(users, "client_of");

export async function listPeople(opts: { search?: string; role?: Role | "ALL" } = {}): Promise<Person[]> {
  const term = (opts.search ?? "").trim().slice(0, 60);
  const like = `%${term.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
  const digits = term.replace(/\D/g, "");
  const orderCount = db.select({ userId: orders.userId, n: count().as("n") }).from(orders).groupBy(orders.userId).as("oc");
  const paidCount = db
    .select({ userId: squares.userId, n: count().as("paid_n") })
    .from(squares)
    .where(eq(squares.status, "PAID"))
    .groupBy(squares.userId)
    .as("pc");

  const filters = [];
  if (term)
    filters.push(
      or(
        ilike(users.name, like),
        ilike(users.nickname, like),
        ilike(users.email, like),
        ...(digits.length >= 3 ? [ilike(users.phone, `%${digits}%`)] : []),
      ),
    );
  if (opts.role && opts.role !== "ALL") filters.push(eq(users.role, opts.role));

  return db
    .select({
      id: users.id,
      name: users.name,
      nickname: users.nickname,
      email: users.email,
      phone: users.phone,
      whatsapp: users.whatsapp,
      role: users.role,
      blocked: users.blocked,
      createdAt: users.createdAt,
      adminId: users.adminId,
      adminName: clientOf.name,
      inviteCode: users.inviteCode,
      orders: sql<number>`coalesce(${orderCount.n}, 0)`.mapWith(Number),
      paidSquares: sql<number>`coalesce(${paidCount.n}, 0)`.mapWith(Number),
    })
    .from(users)
    .leftJoin(orderCount, eq(orderCount.userId, users.id))
    .leftJoin(paidCount, eq(paidCount.userId, users.id))
    .leftJoin(clientOf, eq(clientOf.id, users.adminId))
    .where(filters.length ? and(...filters) : undefined)
    .orderBy(sql`case ${users.role} when 'MASTER' then 0 when 'ADMIN' then 1 else 2 end`, desc(users.createdAt))
    .limit(300);
}

export async function countPeople() {
  const rows = await db.select({ role: users.role, n: count() }).from(users).groupBy(users.role);
  const by = Object.fromEntries(rows.map((r) => [r.role, r.n])) as Partial<Record<Role, number>>;
  return { users: by.USER ?? 0, admins: (by.ADMIN ?? 0) + (by.MASTER ?? 0) };
}

/** Carrega o alvo e garante que dá para mexer nele: ninguém mexe numa master nem em si mesma por aqui. */
async function loadTarget(actorId: string, targetId: string) {
  if (actorId === targetId) throw new RuleError("Para a sua própria conta, use a página Conta.");
  const [target] = await db.select({ id: users.id, role: users.role, name: users.name }).from(users).where(eq(users.id, targetId)).limit(1);
  if (!target) throw new RuleError("Usuário não encontrado.");
  if (target.role === "MASTER") throw new RuleError("Contas master não podem ser alteradas por aqui.");
  return target;
}

/** Cria uma admin nova com senha provisória (devolvida para a master repassar). */
export async function createAdminAccount(input: { name: string; email: string; phone: string }) {
  const password = tempPassword();
  const first = input.name.split(" ")[0].slice(0, 20);
  const [row] = await db
    .insert(users)
    .values({
      name: input.name,
      nickname: first,
      email: input.email,
      phone: input.phone,
      whatsapp: input.phone,
      passwordHash: await hashPassword(password),
      role: "ADMIN",
      inviteCode: newInviteCode(),
      mustChangePassword: true,
    })
    .onConflictDoNothing({ target: users.email })
    .returning({ id: users.id });
  if (!row) throw new RuleError("Já existe uma conta com este e-mail. Encontre a pessoa na lista e use “Tornar admin”.");
  return { id: row.id, password };
}

/**
 * Promove um jogador a admin ou tira o papel de admin. Ao tirar, as rifas que eram dela passam para a
 * master (senão os comprovantes continuariam indo para o WhatsApp de quem não é mais admin).
 */
export async function setPersonRole(actorId: string, targetId: string, role: "USER" | "ADMIN") {
  const target = await loadTarget(actorId, targetId);
  if (target.role === role) return;
  await db.transaction(async (tx) => {
    if (role === "ADMIN") {
      const [row] = await tx.select({ code: users.inviteCode }).from(users).where(eq(users.id, targetId));
      await tx.update(users).set({ role, adminId: null, inviteCode: row?.code ?? newInviteCode() }).where(eq(users.id, targetId));
    } else {
      // Ao deixar de ser admin: rifas e clientes dela passam para a master; o link dela para de funcionar
      await tx.update(users).set({ role, inviteCode: null, adminId: actorId }).where(eq(users.id, targetId));
      await tx.update(raffles).set({ ownerId: actorId }).where(eq(raffles.ownerId, targetId));
      await tx.update(users).set({ adminId: actorId }).where(eq(users.adminId, targetId));
    }
  });
}

/** Muda de qual admin o jogador é cliente (ele passa a ver só as rifas dela). */
export async function setClientAdmin(actorId: string, targetId: string, adminId: string) {
  const target = await loadTarget(actorId, targetId);
  if (target.role !== "USER") throw new RuleError("Só jogadores são clientes de uma admin.");
  const [admin] = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.id, adminId), or(eq(users.role, "ADMIN"), eq(users.role, "MASTER"))))
    .limit(1);
  if (!admin) throw new RuleError("Escolha uma admin válida.");
  await db.update(users).set({ adminId }).where(eq(users.id, targetId));
}

/** Gera uma senha nova para a pessoa e derruba as sessões abertas dela. */
export async function resetPersonPassword(actorId: string, targetId: string) {
  await loadTarget(actorId, targetId);
  const password = tempPassword();
  await db.update(users).set({ passwordHash: await hashPassword(password), mustChangePassword: true }).where(eq(users.id, targetId));
  await db.delete(sessions).where(eq(sessions.userId, targetId));
  return password;
}

/** Bloqueia (não entra mais, sai na hora) ou desbloqueia a conta. */
export async function setPersonBlocked(actorId: string, targetId: string, blocked: boolean) {
  await loadTarget(actorId, targetId);
  await db.update(users).set({ blocked }).where(eq(users.id, targetId));
  if (blocked) await db.delete(sessions).where(eq(sessions.userId, targetId));
}

/** Qualquer pessoa troca a própria senha (confirma a atual). Encerra todas as sessões; a ação abre uma nova. */
export async function changeOwnPassword(userId: string, current: string, next: string) {
  const [row] = await db.select({ hash: users.passwordHash }).from(users).where(eq(users.id, userId)).limit(1);
  if (!row || !(await verifyPassword(current, row.hash))) throw new RuleError("A senha atual está incorreta.");
  await db.update(users).set({ passwordHash: await hashPassword(next), mustChangePassword: false }).where(eq(users.id, userId));
  await db.delete(sessions).where(eq(sessions.userId, userId));
}
