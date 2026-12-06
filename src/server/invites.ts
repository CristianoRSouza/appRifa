import "server-only";
import { randomInt } from "node:crypto";
import { cookies, headers } from "next/headers";
import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";

// Link de convite: cada admin tem um código; quem se cadastra pelo link dela vira cliente dela
// e só enxerga as rifas dela.

export const INVITE_COOKIE = "rifa_convite";
const ALPHABET = "abcdefghijkmnpqrstuvwxyz23456789"; // sem 0/o, 1/l
const CODE_RE = /^[a-z0-9]{6,16}$/;

export function newInviteCode() {
  return Array.from({ length: 8 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
}

/** Admin (ou master) dona do código; null se o código não existir. */
export async function findAdminByInvite(code: string | undefined | null) {
  if (!code || !CODE_RE.test(code)) return null;
  const [row] = await db
    .select({ id: users.id, name: users.name, nickname: users.nickname })
    .from(users)
    .where(and(eq(users.inviteCode, code), inArray(users.role, ["ADMIN", "MASTER"]), eq(users.blocked, false)))
    .limit(1);
  return row ?? null;
}

/** Admins que aparecem no select do cadastro: só ADMIN ativas (a master nunca aparece). */
export async function listSelectableAdmins() {
  const rows = await db
    .select({ id: users.id, name: users.name })
    .from(users)
    .where(and(eq(users.role, "ADMIN"), eq(users.blocked, false)))
    .orderBy(asc(users.name));
  // O nome completo não sai do servidor: o visitante vê só "Primeiro Segu."
  return rows.map((r) => ({ id: r.id, name: shortName(r.name) }));
}

/** "Cristiano Rodrigues Souza" → "Cristiano Rodr." (primeiro nome + 4 letras do segundo). */
export function shortName(full: string) {
  const [first = "", second = ""] = full.trim().split(/\s+/);
  if (!second) return first;
  return `${first} ${second.length > 4 ? `${second.slice(0, 4)}.` : second}`;
}

/** Confere no servidor a admin escolhida no select (o navegador pode mandar qualquer id). */
export async function findSelectableAdmin(id: string | undefined | null) {
  if (!id || !/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [row] = await db
    .select({ id: users.id, name: users.name })
    .from(users)
    .where(and(eq(users.id, id), eq(users.role, "ADMIN"), eq(users.blocked, false)))
    .limit(1);
  return row ?? null;
}

/** Código da admin; cria um se ela ainda não tiver. */
export async function ensureInviteCode(adminId: string) {
  const [row] = await db.select({ code: users.inviteCode }).from(users).where(eq(users.id, adminId)).limit(1);
  if (row?.code) return row.code;
  for (let i = 0; i < 5; i++) {
    const code = newInviteCode();
    try {
      const [done] = await db
        .update(users)
        .set({ inviteCode: code })
        .where(and(eq(users.id, adminId), isNull(users.inviteCode)))
        .returning({ code: users.inviteCode });
      if (done?.code) return done.code;
      const [again] = await db.select({ code: users.inviteCode }).from(users).where(eq(users.id, adminId)).limit(1);
      if (again?.code) return again.code;
    } catch {
      // código repetido (muito raro): tenta outro
    }
  }
  throw new Error("Não foi possível gerar o código de convite.");
}

/** Jogador sem admin passa a ser cliente desta admin. Quem já tem admin não muda (só a master muda). */
export async function attachClient(userId: string, adminId: string) {
  await db
    .update(users)
    .set({ adminId })
    .where(and(eq(users.id, userId), eq(users.role, "USER"), isNull(users.adminId)));
}

/** Código guardado no navegador quando a pessoa abriu o link de convite. */
export async function inviteFromCookie() {
  return (await cookies()).get(INVITE_COOKIE)?.value ?? null;
}

/** Endereço completo do site (para montar o link de convite). */
export async function siteUrl() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}
