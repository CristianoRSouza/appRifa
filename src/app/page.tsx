import { WinnerBanner } from "@/components/winner-banner";
import Link from "next/link";
import { Badge, PriceTag, ProgressBar } from "@/components/ui";
import { formatDate, prizeText, RAFFLE_STATUS_TEXT } from "@/lib/format";
import { PodImage } from "@/components/pod-image";
import { audienceOf, listRaffles } from "@/server/raffles";
import { getCurrentUser } from "@/server/session";

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ convite?: string }>;
}) {
  const { convite } = await searchParams;
  const user = await getCurrentUser();
  const audience = user ? audienceOf(user) : null;
  const raffles = await listRaffles({ onlyActive: true, audience });

  return (
    <div>
      <section className="mb-8">
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
          Faça sua <span className="text-gold">Aposta</span>
        </h1>
        <p className="mt-2 max-w-xl text-muted">
          Escolha suas casas e aguarde a confirmação da admin: depois de
          confirmada, a casa fica no seu nome para o sorteio.
        </p>
      </section>

      {convite === "invalido" && (
        <p className="mb-4 rounded-xl border border-bad/30 bg-bad/10 px-3.5 py-2.5 text-sm text-bad">
          Este link de convite não existe ou não vale mais. Peça um novo para a
          sua admin.
        </p>
      )}
      {convite === "outra" && (
        <p className="mb-4 rounded-xl border border-gold/30 bg-gold/10 px-3.5 py-2.5 text-sm text-gold">
          Sua conta já é cliente de outra admin. Para trocar, fale com a
          administração.
        </p>
      )}
      {!user ? (
        <div className="card space-y-3 p-6 text-center">
          <p className="font-semibold">
            As rifas são exclusivas de cada admin.
          </p>
          <p className="text-sm text-muted">
            Para participar, crie sua conta e escolha a sua admin (ou abra o{" "}
            <strong className="text-ink">link de convite</strong> que ela te
            mandou).
          </p>
          <div className="flex justify-center gap-2">
            <Link href="/cadastrar" className="btn-gold inline-block px-5 py-2">
              Criar conta
            </Link>
            <Link href="/entrar" className="btn-ghost inline-block px-5 py-2">
              Entrar
            </Link>
          </div>
        </div>
      ) : audience === null ? (
        <div className="card space-y-2 p-6 text-center">
          <p className="font-semibold">
            Sua conta ainda não está ligada a nenhuma admin.
          </p>
          <p className="text-sm text-muted">
            Abra o link de convite que a sua admin te mandou ou fale com a
            administração.
          </p>
        </div>
      ) : raffles.length === 0 ? (
        <div className="card p-8 text-center text-muted">
          Nenhuma rifa no momento. Volte em breve!
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {raffles.map((r) => {
            const status = RAFFLE_STATUS_TEXT[r.status];
            return (
              <li key={r.id}>
                <Link
                  href={`/rifa/${r.id}`}
                  className={`card block overflow-hidden transition hover:border-gold/60 ${r.status === "DRAWN" ? "border-gold/60" : ""}`}
                >
                  {r.status === "DRAWN" && (
                    <WinnerBanner
                      name={r.winnerNickname || r.winnerName?.split(" ")[0] || null}
                      label={r.winnerLabel}
                      mode={r.mode}
                    />
                  )}
                  <div className="p-5">
                    <div className="mb-3 flex items-start justify-between gap-3">
                      <h2 className="text-lg font-bold leading-tight">
                        {r.title}
                      </h2>
                      <Badge tone={status.tone}>{status.text}</Badge>
                    </div>
                    <div className="mb-4 flex items-center gap-3">
                      <PodImage
                        podId={r.prizeType === "POD" ? r.prizePod : null}
                        size={44}
                        zoom={false}
                      />
                      <p className="text-sm">
                        <span className="text-muted">Prêmio: </span>
                        <span className="font-semibold">{prizeText(r)}</span>
                      </p>
                    </div>
                    <div className="mb-4 flex items-end justify-between gap-3">
                      <PriceTag cents={r.priceCents} />
                      <div className="text-right text-xs text-muted">
                        <p>
                          {r.mode === "NAMES"
                            ? "Casas com nomes"
                            : "Casas com números"}
                        </p>
                        {r.drawDate && <p>Sorteio: {formatDate(r.drawDate)}</p>}
                      </div>
                    </div>
                    <ProgressBar taken={r.taken} total={r.squareCount} />
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
