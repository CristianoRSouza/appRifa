import { formatBRL } from "./money";

export function prizeText(r: { prizeType: "MONEY" | "POD"; prizeValueCents: number | null; prizeDescription: string }) {
  if (r.prizeType === "MONEY") return `${formatBRL(r.prizeValueCents ?? 0)} em dinheiro`;
  return r.prizeDescription ? `Pod: ${r.prizeDescription}` : "Pod";
}

const dateFmt = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric" });
const dateTimeFmt = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo",
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});
export const formatDate = (d: Date) => dateFmt.format(d);
export const formatDateTime = (d: Date) => dateTimeFmt.format(d).replace(",", " às");

export const ORDER_STATUS_TEXT: Record<string, { text: string; tone: "gold" | "info" | "ok" | "bad" | "muted" }> = {
  AWAITING_PROOF: { text: "Aguardando confirmação", tone: "gold" },
  UNDER_REVIEW: { text: "Aguardando confirmação", tone: "gold" },
  APPROVED: { text: "Confirmado", tone: "ok" },
  REJECTED: { text: "Não confirmado", tone: "bad" },
  EXPIRED: { text: "Cancelado", tone: "muted" },
  CANCELLED: { text: "Cancelada", tone: "muted" },
};

export const RAFFLE_STATUS_TEXT: Record<string, { text: string; tone: "gold" | "info" | "ok" | "bad" | "muted" }> = {
  OPEN: { text: "Vendas abertas", tone: "ok" },
  CLOSED: { text: "Vendas encerradas", tone: "gold" },
  DRAWN: { text: "Sorteada", tone: "info" },
  CANCELLED: { text: "Cancelada", tone: "bad" },
};
