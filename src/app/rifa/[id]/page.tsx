import { notFound } from "next/navigation";
import { z } from "zod";
import { SquarePicker } from "@/components/square-picker";
import { Alert, Badge, PriceTag } from "@/components/ui";
import { formatDate, prizeText, RAFFLE_STATUS_TEXT } from "@/lib/format";
import { PodImage } from "@/components/pod-image";
import { getRaffleForPlayer } from "@/server/raffles";
import { getCurrentUser, requireUser } from "@/server/session";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return {};
  // O título só aparece para quem pode ver a rifa (senão vazaria pelo título da aba / prévia do link)
  const user = await getCurrentUser();
  if (!user) return {};
  const data = await getRaffleForPlayer(id, user);
  return data ? { title: data.raffle.title } : {};
}

export default async function RafflePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const user = await requireUser(`/rifa/${id}`); // cada rifa é só para os clientes da admin dela
  const data = await getRaffleForPlayer(id, user);
  if (!data) notFound();
  const { raffle, squares, winner } = data;
  const status = RAFFLE_STATUS_TEXT[raffle.status];

  return (
    <div className="pb-28">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="mb-2"><Badge tone={status.tone}>{status.text}</Badge></div>
          <h1 className="text-2xl font-extrabold tracking-tight">{raffle.title}</h1>
          <div className="mt-2 flex items-center gap-3">
            <PodImage podId={raffle.prizeType === "POD" ? raffle.prizePod : null} size={56} />
            <p className="text-sm">
              <span className="text-muted">Prêmio: </span>
              <span className="font-semibold text-gold">{prizeText(raffle)}</span>
              {raffle.prizeType === "POD" && raffle.prizePod && <span className="block text-xs text-muted">Toque na foto para ampliar</span>}
            </p>
          </div>
          {raffle.drawDate && <p className="text-sm text-muted">Sorteio em {formatDate(raffle.drawDate)}</p>}
          {raffle.description && <p className="mt-2 max-w-xl whitespace-pre-line text-sm text-muted">{raffle.description}</p>}
        </div>
        <PriceTag cents={raffle.priceCents} size="lg" />
      </div>

      {winner && (
        <div className="mb-5">
          <Alert tone="ok">
            🎉 Casa sorteada: <strong>{winner.label}</strong>{winner.nickname && <> — parabéns, {winner.nickname}!</>}
          </Alert>
        </div>
      )}
      {raffle.status === "CANCELLED" && (
        <div className="mb-5">
          <Alert tone="bad">Esta rifa foi cancelada e não terá sorteio. Se você pagou por alguma casa, fale com a admin sobre a devolução.</Alert>
        </div>
      )}
      {raffle.status === "CLOSED" && !winner && (
        <div className="mb-5"><Alert tone="gold">As vendas foram encerradas. Aguarde o sorteio!</Alert></div>
      )}

      <SquarePicker
        raffleId={raffle.id}
        priceCents={raffle.priceCents}
        open={raffle.status === "OPEN"}
        loggedIn={!!user}
        names={raffle.mode === "NAMES"}
        squares={squares}
      />
    </div>
  );
}
