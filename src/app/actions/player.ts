"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { rateLimit } from "@/lib/rate-limit";
import { MAX_SQUARES_PER_ORDER } from "@/lib/rules";
import { cancelOrder, createOrder, RuleError } from "@/server/raffles";
import { getCurrentUser } from "@/server/session";

export type ActionResult = { error?: string; ok?: boolean };

const reserveSchema = z.object({
  raffleId: z.uuid(),
  squareIds: z.array(z.uuid()).min(1).max(MAX_SQUARES_PER_ORDER),
});

export async function reserveAction(raffleId: string, squareIds: string[]): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { error: "Entre na sua conta para escolher." };
  const parsed = reserveSchema.safeParse({ raffleId, squareIds });
  if (!parsed.success) return { error: `Escolha de 1 a ${MAX_SQUARES_PER_ORDER} casas.` };
  if (!rateLimit(`reserve:${user.id}`, 10, 60_000).ok) return { error: "Muitas tentativas. Espere um minuto." };

  let orderId: string;
  try {
    orderId = await createOrder(user.id, parsed.data.raffleId, parsed.data.squareIds);
  } catch (e) {
    if (e instanceof RuleError) return { error: e.message };
    throw e;
  }
  revalidatePath(`/rifa/${parsed.data.raffleId}`);
  redirect(`/pedido/${orderId}`);
}

export async function cancelOrderAction(orderId: string): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { error: "Sua sessão expirou. Entre de novo." };
  if (!z.uuid().safeParse(orderId).success) return { error: "Reserva inválida." };
  if (!rateLimit(`cancel:${user.id}`, 10, 60_000).ok) return { error: "Muitas tentativas. Espere um minuto." };
  try {
    await cancelOrder(user.id, orderId);
  } catch (e) {
    if (e instanceof RuleError) return { error: e.message };
    throw e;
  }
  redirect("/meus-numeros");
}
