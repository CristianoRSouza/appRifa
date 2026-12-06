import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt } from "drizzle-orm";
import { db } from "@/db";
import { sessions, users } from "@/db/schema";
import { isAdmin, isMaster, type Role } from "@/lib/roles";

const COOKIE = "rifa_session";
const SESSION_DAYS = 30;

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export type CurrentUser = { id: string; name: string; nickname: string; email: string; phone: string; role: Role; adminId: string | null; mustChangePassword: boolean };

export async function createSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await db.insert(sessions).values({ id: hashToken(token), userId, expiresAt });
  (await cookies()).set(COOKIE, token, {
    httpOnly: true, // o JavaScript da página não enxerga o cookie (protege contra roubo por XSS)
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function destroySession() {
  const store = await cookies();
  const token = store.get(COOKIE)?.value;
  if (token) await db.delete(sessions).where(eq(sessions.id, hashToken(token)));
  store.delete(COOKIE);
}

/** Usuário logado (ou null). Consulta o banco uma vez por requisição. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token || token.length > 100) return null;
  const [row] = await db
    .select({ id: users.id, name: users.name, nickname: users.nickname, email: users.email, phone: users.phone, role: users.role, adminId: users.adminId, mustChangePassword: users.mustChangePassword })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    // Conta bloqueada pela master perde o acesso na hora, mesmo com sessão aberta
    .where(and(eq(sessions.id, hashToken(token)), gt(sessions.expiresAt, new Date()), eq(users.blocked, false)))
    .limit(1);
  return row ?? null;
});

export async function requireUser(next?: string): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect(next ? `/entrar?next=${encodeURIComponent(next)}` : "/entrar");
  return user;
}

export async function requireAdmin(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/entrar?next=/admin");
  if (!isAdmin(user.role)) redirect("/");
  if (user.mustChangePassword) redirect("/conta?trocar=1"); // senha provisória: troca antes de usar o painel
  return user;
}

/** Só a master (dona do app): usuários, admins e senhas. */
export async function requireMaster(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/entrar?next=/admin/master");
  if (!isMaster(user.role)) redirect(isAdmin(user.role) ? "/admin" : "/");
  if (user.mustChangePassword) redirect("/conta?trocar=1");
  return user;
}

/** IP de quem fez a requisição, para o limite de tentativas. Só confia no proxy quando configurado. */
export async function clientIp(): Promise<string> {
  const h = await headers();
  if (process.env.TRUST_PROXY === "true") {
    const forwarded = h.get("x-forwarded-for")?.split(",")[0]?.trim();
    if (forwarded) return forwarded;
  }
  // Sem proxy confiável, qualquer cabeçalho de IP pode ser forjado: todos caem no mesmo balde.
  // Em produção o docker-compose liga TRUST_PROXY atrás do Caddy, e o limite passa a ser por IP real.
  return "direto";
}
