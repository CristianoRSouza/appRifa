"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { NAME_POOL, randomNames, randomNumbers, sequentialNumbers, validateNames } from "@/lib/labels";
import { parseBRLToCents } from "@/lib/money";
import { whatsappDigits } from "@/lib/whatsapp";
import { getPod, podName } from "@/lib/pods";
import { isAdmin, isMaster } from "@/lib/roles";
import { MAX_PRICE_CENTS, MAX_SQUARES, MIN_PRICE_CENTS, MIN_SQUARES, PRICE_STEP_CENTS } from "@/lib/rules";
import {
  assertCanManageOrder,
  assertCanManageRaffle,
  cancelRaffle,
  createRaffle,
  deleteRaffle,
  drawRaffle,
  reviewOrder,
  RuleError,
  setRafflePrice,
  setRaffleStatus,
  stepRafflePrice,
  setAdminWhatsapp,
  setRaffleOwner,
  setRafflePrizePod,
} from "@/server/raffles";
import { getCurrentUser } from "@/server/session";
import { deleteProof } from "@/server/storage";

// Toda ação de admin confere o papel no servidor: esconder o botão na tela não protege nada.
async function assertAdmin() {
  const user = await getCurrentUser();
  if (!user || !isAdmin(user.role)) throw new Error("Acesso negado.");
  return user;
}

export type AdminResult = { error?: string; ok?: string; values?: Record<string, string> };

const uuid = z.uuid();

async function run(fn: () => Promise<string | void>): Promise<AdminResult> {
  try {
    const msg = await fn();
    return { ok: msg || "Pronto." };
  } catch (e) {
    if (e instanceof RuleError) return { error: e.message };
    throw e;
  }
}

/** Devolve o erro se a rifa não for da admin (a master pode todas); null se pode mexer. */
async function guardRaffle(admin: Awaited<ReturnType<typeof assertAdmin>>, raffleId: string): Promise<AdminResult | null> {
  try {
    await assertCanManageRaffle(admin, raffleId);
    return null;
  } catch (e) {
    if (e instanceof RuleError) return { error: e.message };
    throw e;
  }
}

const raffleSchema = z.object({
  title: z.string().trim().min(3, "Dê um nome para a rifa.").max(80),
  description: z.string().trim().max(500),
  mode: z.enum(["NUMBERS", "NAMES"]),
  numbersKind: z.enum(["SEQUENTIAL", "RANDOM"]),
  namesKind: z.enum(["RANDOM", "CUSTOM"]),
  names: z.string().max(4000),
  prizeType: z.enum(["MONEY", "POD"]),
  prizeDescription: z.string().trim().max(200),
  prizePod: z.string().max(80),
  drawDate: z.string().max(20),
  squareCount: z.coerce
    .number({ error: "Informe quantas casas a rifa vai ter." })
    .int("A quantidade de casas precisa ser um número inteiro.")
    .min(MIN_SQUARES, `A rifa precisa ter pelo menos ${MIN_SQUARES} casas.`)
    .max(MAX_SQUARES, `A rifa pode ter no máximo ${MAX_SQUARES} casas.`),
});

export async function createRaffleAction(_: AdminResult, form: FormData): Promise<AdminResult> {
  const admin = await assertAdmin();
  const values = Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === "string")) as Record<string, string>;
  const parsed = raffleSchema.safeParse({
    title: values.title ?? "",
    description: values.description ?? "",
    mode: values.mode,
    numbersKind: values.numbersKind ?? "SEQUENTIAL",
    namesKind: values.namesKind ?? "RANDOM",
    names: values.names ?? "",
    prizeType: values.prizeType,
    prizeDescription: values.prizeDescription ?? "",
    prizePod: values.prizePod ?? "",
    drawDate: values.drawDate ?? "",
    squareCount: values.squareCount ?? "",
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message, values };
  const d = parsed.data;

  const priceCents = parseBRLToCents(values.price ?? "");
  if (priceCents === null || priceCents < MIN_PRICE_CENTS || priceCents > MAX_PRICE_CENTS)
    return { error: "Informe o valor de cada casa (entre R$ 1,00 e R$ 1.000,00).", values };

  let prizeValueCents: number | null = null;
  const pod = d.prizeType === "POD" ? getPod(d.prizePod) : null;
  if (d.prizeType === "POD" && d.prizePod && !pod) return { error: "Escolha um pod da lista.", values };
  if (pod && d.prizeDescription.length < 3) d.prizeDescription = podName(pod);
  if (d.prizeType === "MONEY") {
    prizeValueCents = parseBRLToCents(values.prizeValue ?? "");
    if (prizeValueCents === null || prizeValueCents <= 0) return { error: "Informe o valor do prêmio em dinheiro.", values };
  } else if (d.prizeDescription.length < 3) {
    return { error: "Descreva o Pod do prêmio (modelo, sabor…).", values };
  }

  let labels: string[];
  const n = d.squareCount;
  if (d.mode === "NUMBERS") labels = d.numbersKind === "RANDOM" ? randomNumbers(n) : sequentialNumbers(n);
  else if (d.namesKind === "RANDOM") {
    if (n > NAME_POOL.length)
      return { error: `A lista de nomes do app tem ${NAME_POOL.length} nomes. Para ${n} casas, digite os nomes ou use números.`, values };
    labels = randomNames(n);
  } else {
    const check = validateNames(d.names, n);
    if (!check.ok) return { error: check.error, values };
    labels = check.names;
  }

  let drawDate: Date | null = null;
  if (d.drawDate) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d.drawDate)) return { error: "Data do sorteio inválida.", values };
    drawDate = new Date(`${d.drawDate}T12:00:00-03:00`);
  }

  const id = await createRaffle({
    title: d.title,
    description: d.description,
    mode: d.mode,
    priceCents,
    prizeType: d.prizeType,
    prizeDescription: d.prizeDescription,
    prizeValueCents,
    prizePod: pod?.id ?? null,
    drawDate,
    ownerId: admin.id, // quem cria é a responsável; dá para trocar depois na tela da rifa
    labels,
  });
  revalidatePath("/");
  redirect(`/admin/rifas/${id}`);
}

export async function setPrizePodAction(raffleId: string, podId: string): Promise<AdminResult> {
  const admin = await assertAdmin();
  if (!uuid.safeParse(raffleId).success) return { error: "Rifa inválida." };
  if (podId && !getPod(podId)) return { error: "Escolha um pod da lista." };
  const denied = await guardRaffle(admin, raffleId);
  if (denied) return denied;
  return run(async () => {
    await setRafflePrizePod(raffleId, podId || null);
    revalidatePath("/");
    revalidatePath(`/rifa/${raffleId}`);
    revalidatePath(`/admin/rifas/${raffleId}`);
    return podId ? "Foto do pod atualizada." : "Foto removida.";
  });
}

export async function changePriceAction(raffleId: string, input: { delta?: number; value?: string }): Promise<AdminResult> {
  const admin = await assertAdmin();
  if (!uuid.safeParse(raffleId).success) return { error: "Rifa inválida." };
  const denied = await guardRaffle(admin, raffleId);
  if (denied) return denied;
  return run(async () => {
    if (input.value !== undefined) {
      const value = parseBRLToCents(input.value);
      if (value === null || value < MIN_PRICE_CENTS || value > MAX_PRICE_CENTS)
        throw new RuleError("O valor precisa ficar entre R$ 1,00 e R$ 1.000,00.");
      await setRafflePrice(raffleId, value);
    } else {
      await stepRafflePrice(raffleId, Math.sign(input.delta ?? 0) * PRICE_STEP_CENTS);
    }
    revalidatePath(`/admin/rifas/${raffleId}`);
    revalidatePath(`/rifa/${raffleId}`);
    revalidatePath("/");
    return "Valor atualizado.";
  });
}

export async function setStatusAction(raffleId: string, status: "OPEN" | "CLOSED"): Promise<AdminResult> {
  const admin = await assertAdmin();
  if (!uuid.safeParse(raffleId).success || !["OPEN", "CLOSED"].includes(status)) return { error: "Pedido inválido." };
  const denied = await guardRaffle(admin, raffleId);
  if (denied) return denied;
  return run(async () => {
    await setRaffleStatus(raffleId, status);
    revalidatePath(`/admin/rifas/${raffleId}`);
    revalidatePath(`/rifa/${raffleId}`);
    revalidatePath("/");
    return status === "CLOSED" ? "Vendas encerradas." : "Vendas reabertas.";
  });
}

export async function drawAction(raffleId: string, manualSquareId?: string): Promise<AdminResult> {
  const admin = await assertAdmin();
  if (!uuid.safeParse(raffleId).success || (manualSquareId && !uuid.safeParse(manualSquareId).success))
    return { error: "Pedido inválido." };
  const denied = await guardRaffle(admin, raffleId);
  if (denied) return denied;
  return run(async () => {
    const label = await drawRaffle(raffleId, manualSquareId || undefined);
    revalidatePath(`/admin/rifas/${raffleId}`);
    revalidatePath(`/rifa/${raffleId}`);
    revalidatePath("/");
    return `Ganhador: ${label}`;
  });
}

export async function cancelRaffleAction(raffleId: string): Promise<AdminResult> {
  const admin = await assertAdmin();
  if (!uuid.safeParse(raffleId).success) return { error: "Rifa inválida." };
  const denied = await guardRaffle(admin, raffleId);
  if (denied) return denied;
  return run(async () => {
    const refund = await cancelRaffle(raffleId);
    revalidatePath(`/admin/rifas/${raffleId}`);
    revalidatePath(`/rifa/${raffleId}`);
    revalidatePath("/admin");
    revalidatePath("/");
    return refund.people > 0
      ? `Rifa cancelada. Devolva o dinheiro de ${refund.people} pessoa(s) com casa confirmada (total ${(refund.cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}).`
      : "Rifa cancelada.";
  });
}

export async function deleteRaffleAction(raffleId: string): Promise<AdminResult> {
  const admin = await assertAdmin();
  if (!uuid.safeParse(raffleId).success) return { error: "Rifa inválida." };
  const denied = await guardRaffle(admin, raffleId);
  if (denied) return denied;
  let files: string[] = [];
  const result = await run(async () => {
    files = await deleteRaffle(raffleId);
    return "Rifa excluída.";
  });
  if (result.error) return result;
  await Promise.all(files.map((f) => deleteProof(f)));
  revalidatePath("/");
  redirect("/admin");
}

export async function reviewOrderAction(orderId: string, approve: boolean, note: string): Promise<AdminResult> {
  const admin = await assertAdmin();
  if (!uuid.safeParse(orderId).success) return { error: "Reserva inválida." };
  try {
    await assertCanManageOrder(admin, orderId);
  } catch (e) {
    if (e instanceof RuleError) return { error: e.message };
    throw e;
  }
  return run(async () => {
    await reviewOrder(orderId, approve, note.trim().slice(0, 200));
    revalidatePath("/admin/comprovantes");
    revalidatePath("/admin");
    revalidatePath("/", "layout");
    return approve ? "Confirmado: as casas ficaram no nome da pessoa." : "Não confirmado: as casas voltaram a ficar livres.";
  });
}

const contactSchema = z.object({
  whatsapp: z
    .string()
    .trim()
    .max(20)
    .refine((v) => whatsappDigits(v) !== null, "Informe o WhatsApp com DDD, ex.: +55 41 99999-9999."),
});

/** Cada admin salva o PRÓPRIO WhatsApp (o id vem da sessão, nunca do formulário). */
export async function saveContactAction(_: AdminResult, form: FormData): Promise<AdminResult> {
  const admin = await assertAdmin();
  const parsed = contactSchema.safeParse({ whatsapp: form.get("whatsapp") ?? "" });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  await setAdminWhatsapp(admin.id, parsed.data.whatsapp);
  revalidatePath("/admin", "layout");
  return { ok: "Seu WhatsApp foi salvo. Os comprovantes das suas rifas vão para ele." };
}

export async function setOwnerAction(raffleId: string, ownerId: string): Promise<AdminResult> {
  const admin = await assertAdmin();
  // Mudar a dona muda quem enxerga a rifa: só a master pode
  if (!isMaster(admin.role)) return { error: "Só a master pode passar uma rifa para outra admin." };
  if (!uuid.safeParse(raffleId).success || !uuid.safeParse(ownerId).success) return { error: "Pedido inválido." };
  return run(async () => {
    await setRaffleOwner(raffleId, ownerId);
    revalidatePath(`/admin/rifas/${raffleId}`);
    revalidatePath("/admin");
    return "Responsável atualizada. Os próximos comprovantes vão para o WhatsApp dela.";
  });
}
