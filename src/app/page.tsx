import Link from "next/link";
import { Badge, PriceTag, ProgressBar } from "@/components/ui";
import { formatDate, prizeText, RAFFLE_STATUS_TEXT } from "@/lib/format";
import { PodImage } from "@/components/pod-image";
import { listRaffles } from "@/server/raffles";

export default async function Home() {
  const raffles = await listRaffles({ onlyActive: true });

  return (
    <div>
      <section className="mb-8">
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
          Escolha sua casa e <span className="text-gold">concorra</span>
        </h1>
        <p className="mt-2 max-w-xl text-muted">
          Escolha suas casas e aguarde a confirmação da admin: depois de
          confirmada, a casa fica no seu nome para o sorteio.
        </p>
      </section>

      {raffles.length === 0 ? (
        <div className="card p-8 text-center text-muted">Nenhuma rifa no momento. Volte em breve!</div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {raffles.map((r) => {
            const status = RAFFLE_STATUS_TEXT[r.status];
            return (
              <li key={r.id}>
                <Link href={`/rifa/${r.id}`} className="card block p-5 transition hover:border-gold/60">
                  <div className="mb-3 flex items-start justify-between gap-3">
                    <h2 className="text-lg font-bold leading-tight">{r.title}</h2>
                    <Badge tone={status.tone}>{status.text}</Badge>
                  </div>
                  <div className="mb-4 flex items-center gap-3">
                    <PodImage podId={r.prizeType === "POD" ? r.prizePod : null} size={44} zoom={false} />
                    <p className="text-sm">
                      <span className="text-muted">Prêmio: </span>
                      <span className="font-semibold">{prizeText(r)}</span>
                    </p>
                  </div>
                  <div className="mb-4 flex items-end justify-between gap-3">
                    <PriceTag cents={r.priceCents} />
                    <div className="text-right text-xs text-muted">
                      <p>{r.mode === "NAMES" ? "Casas com nomes" : "Casas com números"}</p>
                      {r.drawDate && <p>Sorteio: {formatDate(r.drawDate)}</p>}
                    </div>
                  </div>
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
