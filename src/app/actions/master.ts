"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { rateLimit } from "@/lib/rate-limit";
import { isMaster } from "@/lib/roles";
import { changeOwnPassword, createAdminAccount, resetPersonPassword, setClientAdmin, setPersonBlocked, setPersonRole } from "@/server/master";
import { RuleError } from "@/server/raffles";
import { createSession, getCurrentUser, requireUser } from "@/server/session";

export type MasterResult = { error?: string; ok?: string; password?: string; who?: string; values?: Record<string, string> };

const uuid = z.uuid();

/** Toda ação daqui confere no servidor que quem chamou é a master (o botão escondido na tela não basta). */
async function assertMaster() {
  const user = await getCurrentUser();
  if (!user || !isMaster(user.role)) throw new Error("Acesso negado.");
  if (!rateLimit(`master:${user.id}`, 60, 60_000).ok) throw new RuleError("Muitas ações seguidas. Espere um minuto.");
  return user;
}

async function guard(fn: () => Promise<MasterResult>): Promise<MasterResult> {
  try {
    const result = await fn();
    revalidatePath("/admin/master");
    return result;
  } catch (e) {
    if (e instanceof RuleError) return { error: e.message };
    throw e;
  }
}

const newAdminSchema = z.object({
  name: z
    .string()
    .trim()
    .max(80, "Nome muito comprido.")
    .refine((v) => v.split(/\s+/).length >= 2 && v.length >= 5, "Informe o nome completo (nome e sobrenome)."),
  phone: z
    .string()
    .transform((v) => v.replace(/\D/g, ""))
    .pipe(z.string().regex(/^\d{10,11}$/, "Informe o WhatsApp com DDD (ex.: 41 99999-9999).")),
  email: z.email("E-mail inválido.").max(120).transform((v) => v.trim().toLowerCase()),
});

export async function createAdminAction(_: MasterResult, form: FormData): Promise<MasterResult> {
  const values = { name: String(form.get("name") ?? ""), phone: String(form.get("phone") ?? ""), email: String(form.get("email") ?? "") };
  try {
    await assertMaster();
  } catch (e) {
    if (e instanceof RuleError) return { error: e.message, values };
    throw e;
  }
  const parsed = newAdminSchema.safeParse(values);
  if (!parsed.success) return { error: parsed.error.issues[0].message, values };
  return guard(async () => {
    const { password } = await createAdminAccount({ ...parsed.data, name: parsed.data.name.replace(/\s+/g, " ") });
    return { ok: `Admin criada: ${parsed.data.email}`, password, who: parsed.data.email };
  });
}

export async function setRoleAction(targetId: string, role: "USER" | "ADMIN"): Promise<MasterResult> {
  const me = await assertMaster();
  if (!uuid.safeParse(targetId).success || !["USER", "ADMIN"].includes(role)) return { error: "Pedido inválido." };
  return guard(async () => {
    await setPersonRole(me.id, targetId, role);
    revalidatePath("/admin");
    return { ok: role === "ADMIN" ? "Agora é admin, com link de convite próprio." : "Deixou de ser admin. As rifas e os clientes dela passaram para você." };
  });
}

export async function setClientAdminAction(targetId: string, adminId: string): Promise<MasterResult> {
  const me = await assertMaster();
  if (!uuid.safeParse(targetId).success || !uuid.safeParse(adminId).success) return { error: "Pedido inválido." };
  return guard(async () => {
    await setClientAdmin(me.id, targetId, adminId);
    revalidatePath("/");
    return { ok: "Admin do cliente atualizada. Ele passa a ver só as rifas dela." };
  });
}

export async function resetPasswordAction(targetId: string): Promise<MasterResult> {
  const me = await assertMaster();
  if (!uuid.safeParse(targetId).success) return { error: "Pedido inválido." };
  return guard(async () => {
    const password = await resetPersonPassword(me.id, targetId);
    return { ok: "Senha nova gerada. A pessoa foi desconectada.", password };
  });
}

export async function setBlockedAction(targetId: string, blocked: boolean): Promise<MasterResult> {
  const me = await assertMaster();
  if (!uuid.safeParse(targetId).success) return { error: "Pedido inválido." };
  return guard(async () => {
    await setPersonBlocked(me.id, targetId, blocked === true);
    return { ok: blocked ? "Conta bloqueada e desconectada." : "Conta desbloqueada." };
  });
}

// ---------- Minha conta (qualquer pessoa logada) ----------

const passwordSchema = z
  .object({
    current: z.string().min(1, "Informe a senha atual.").max(128),
    next: z.string().min(8, "A senha nova precisa ter pelo menos 8 caracteres.").max(128),
    confirm: z.string().max(128),
  })
  .refine((v) => v.next === v.confirm, { message: "A confirmação não bate com a senha nova.", path: ["confirm"] })
  .refine((v) => v.next !== v.current, { message: "A senha nova precisa ser diferente da atual.", path: ["next"] });

export async function changePasswordAction(_: MasterResult, form: FormData): Promise<MasterResult> {
  const user = await requireUser("/conta");
  if (!rateLimit(`change-pass:${user.id}`, 5, 15 * 60_000).ok) return { error: "Muitas tentativas. Espere alguns minutos." };
  const parsed = passwordSchema.safeParse({ current: form.get("current"), next: form.get("next"), confirm: form.get("confirm") });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  try {
    await changeOwnPassword(user.id, parsed.data.current, parsed.data.next);
  } catch (e) {
    if (e instanceof RuleError) return { error: e.message };
    throw e;
  }
  await createSession(user.id); // as outras sessões (outros aparelhos) foram encerradas; esta continua
  redirect("/conta?ok=1");
}
