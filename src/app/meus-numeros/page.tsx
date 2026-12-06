import Link from "next/link";
import { Badge } from "@/components/ui";
import { formatDateTime, ORDER_STATUS_TEXT } from "@/lib/format";
import { formatBRL } from "@/lib/money";
import { listOrdersForUser } from "@/server/raffles";
import { requireUser } from "@/server/session";

export const metadata = { title: "Meus números" };

export default async function MyOrdersPage() {
  const user = await requireUser("/meus-numeros");
  const orders = await listOrdersForUser(user.id);
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="mb-1 text-2xl font-extrabold">Meus números</h1>
      <p className="mb-6 text-sm text-muted">Olá, {user.name.split(" ")[0]}! Aqui ficam todas as suas reservas.</p>
      {orders.length === 0 ? (
        <div className="card p-8 text-center text-muted">
          Você ainda não escolheu nenhuma casa. <Link className="font-semibold text-gold" href="/">Ver rifas</Link>
        </div>
      ) : (
        <ul className="space-y-3">
          {orders.map((o) => {
            const cancelled = o.raffleStatus === "CANCELLED";
            const st = o.won
              ? { text: "🏆 Você ganhou!", tone: "gold" as const }
              : cancelled
                ? { text: "Rifa cancelada", tone: "bad" as const }
                : ORDER_STATUS_TEXT[o.status];
            return (
              <li key={o.id}>
                <Link
                  href={`/pedido/${o.id}`}
                  className={`card block p-4 transition hover:border-gold/60 ${o.won ? "border-gold/60" : cancelled ? "border-bad/40" : ""}`}
                >
                  <div className="mb-2 flex items-start justify-between gap-3">
                    <p className="font-bold">{o.raffleTitle}</p>
                    <Badge tone={st.tone}>{st.text}</Badge>
                  </div>
                  <div className="flex items-end justify-between gap-3">
                    <p className="text-sm text-muted">{o.labels.length ? o.labels.join(" · ") : "casas liberadas"}</p>
                    <p className="font-bold tabular-nums">{formatBRL(o.totalCents)}</p>
                  </div>
                  <p className="mt-1 text-xs text-muted">{formatDateTime(o.createdAt)}</p>
                  {cancelled && o.status === "APPROVED" && (
                    <p className="mt-2 text-xs text-bad">A rifa foi cancelada e não terá sorteio. Fale com a admin sobre a devolução do seu dinheiro.</p>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
