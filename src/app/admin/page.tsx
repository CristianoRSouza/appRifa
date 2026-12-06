import Link from "next/link";
import { Badge, ProgressBar } from "@/components/ui";
import { formatDate, prizeText, RAFFLE_STATUS_TEXT } from "@/lib/format";
import { formatBRL } from "@/lib/money";
import { listRaffles } from "@/server/raffles";

export const metadata = { title: "Painel" };

export default async function AdminHome() {
  const raffles = await listRaffles({ onlyActive: false });
  return (
    <div>
      <h1 className="mb-4 text-2xl font-extrabold">Suas rifas</h1>
      {raffles.length === 0 ? (
        <div className="card p-8 text-center text-muted">
          Nenhuma rifa ainda. <Link className="font-semibold text-gold" href="/admin/rifas/nova">Criar a primeira</Link>
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {raffles.map((r) => {
            const st = RAFFLE_STATUS_TEXT[r.status];
            return (
              <li key={r.id}>
                <Link href={`/admin/rifas/${r.id}`} className="card block p-4 transition hover:border-gold/60">
                  <div className="mb-1 flex items-start justify-between gap-2">
                    <p className="font-bold">{r.title}</p>
                    <Badge tone={st.tone}>{st.text}</Badge>
                  </div>
                  <p className="mb-3 text-sm text-muted">
                    {prizeText(r)} · <strong className="text-gold">{formatBRL(r.priceCents)}</strong> por casa
                    {r.drawDate && <> · sorteio {formatDate(r.drawDate)}</>}
                  </p>
                  <ProgressBar taken={r.taken} total={r.squareCount} />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
