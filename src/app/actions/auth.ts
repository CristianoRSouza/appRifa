"use server";

import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { users } from "@/db/schema";
import { rateLimit } from "@/lib/rate-limit";
import { DUMMY_HASH, hashPassword, verifyPassword } from "@/server/password";
import { clientIp, createSession, destroySession } from "@/server/session";
import { isAdmin } from "@/lib/roles";
import { attachClient, findAdminByInvite, findSelectableAdmin, inviteFromCookie } from "@/server/invites";

export type FormState = { error?: string; values?: Record<string, string> };

/** Só aceita voltar para caminhos internos (evita redirecionar para site de golpe). */
function safeNext(next: FormDataEntryValue | null): string {
  const value = typeof next === "string" ? next : "";
  return value.startsWith("/") && !value.startsWith("//") && !value.startsWith("/\\") ? value : "/";
}

const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .max(80, "Nome muito comprido.")
    .refine((v) => v.split(/\s+/).length >= 2 && v.length >= 5, "Informe o nome completo (nome e sobrenome)."),
  nickname: z
    .string()
    .trim()
    .min(2, "Informe um apelido.")
    .max(20, "O apelido pode ter até 20 letras.")
    .regex(/^[\p{L}\p{N} ._-]+$/u, "Use só letras, números, espaço, ponto, hífen ou _ no apelido."),
  phone: z
    .string()
    .transform((v) => v.replace(/\D/g, ""))
    .pipe(z.string().regex(/^\d{10,11}$/, "Informe o WhatsApp com DDD (ex.: 13 99999-9999).")),
  email: z.email("E-mail inválido.").max(120).transform((v) => v.trim().toLowerCase()),
  password: z.string().min(8, "A senha precisa ter pelo menos 8 caracteres.").max(128),
});

export async function registerAction(_: FormState, form: FormData): Promise<FormState> {
  const values = {
    name: String(form.get("name") ?? ""),
    nickname: String(form.get("nickname") ?? ""),
    phone: String(form.get("phone") ?? ""),
    email: String(form.get("email") ?? ""),
    adminId: String(form.get("adminId") ?? ""),
  };
  const ip = await clientIp();
  if (!rateLimit(`register:${ip}`, 5, 10 * 60_000).ok)
    return { error: "Muitos cadastros em pouco tempo. Tente de novo em alguns minutos.", values };

  const parsed = registerSchema.safeParse({ ...values, email: values.email.trim(), password: form.get("password") });
  if (!parsed.success) return { error: parsed.error.issues[0].message, values };

  // A conta nasce cliente de uma admin: a do link de convite (travada) ou a escolhida no select.
  // Depois disso o jogador não troca sozinho; só a master troca.
  const inviter = (await findAdminByInvite(await inviteFromCookie())) ?? (await findSelectableAdmin(values.adminId));
  if (!inviter) return { error: "Escolha a sua admin para terminar o cadastro.", values };

  const { name, nickname, phone, email, password } = parsed.data;
  const existing = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
  if (existing.length) return { error: "Já existe uma conta com este e-mail. Entre com sua senha.", values };

  const [user] = await db
    .insert(users)
    .values({ name: name.replace(/\s+/g, " "), nickname, phone, email, passwordHash: await hashPassword(password), adminId: inviter.id }) // papel sempre USER: ninguém vira admin pelo cadastro
    .onConflictDoNothing({ target: users.email })
    .returning({ id: users.id });
  if (!user) return { error: "Já existe uma conta com este e-mail. Entre com sua senha.", values };

  await createSession(user.id);
  redirect(safeNext(form.get("next")));
}

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().max(120),
  password: z.string().min(1).max(128),
});

export async function loginAction(_: FormState, form: FormData): Promise<FormState> {
  const email = String(form.get("email") ?? "");
  const values = { email };
  const parsed = loginSchema.safeParse({ email, password: form.get("password") });
  if (!parsed.success) return { error: "Informe e-mail e senha.", values };

  const ip = await clientIp();
  const byIp = rateLimit(`login-ip:${ip}`, 20, 60_000);
  const byEmail = rateLimit(`login-email:${parsed.data.email}`, 5, 15 * 60_000);
  if (!byIp.ok || !byEmail.ok)
    return { error: "Muitas tentativas. Espere alguns minutos e tente de novo.", values };

  const [user] = await db
    .select({ id: users.id, passwordHash: users.passwordHash, role: users.role, blocked: users.blocked, mustChange: users.mustChangePassword })
    .from(users)
    .where(eq(users.email, parsed.data.email))
    .limit(1);
  // Mesmo sem usuário, calcula um hash: o tempo de resposta não revela se o e-mail existe
  const ok = await verifyPassword(parsed.data.password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !ok) return { error: "E-mail ou senha incorretos.", values };
  if (user.blocked) return { error: "Esta conta está bloqueada. Fale com a administração.", values };

  // Jogador ainda sem admin que entra depois de abrir um link de convite vira cliente dela
  if (user.role === "USER") {
    const inviter = await findAdminByInvite(await inviteFromCookie());
    if (inviter) await attachClient(user.id, inviter.id);
  }

  await createSession(user.id);
  // Entrou com a senha provisória que a master passou: vai direto trocar
  if (user.mustChange) redirect("/conta?trocar=1");
  const next = safeNext(form.get("next"));
  redirect(next === "/" && isAdmin(user.role) ? "/admin" : next);
}

export async function logoutAction() {
  await destroySession();
  redirect("/");
}
