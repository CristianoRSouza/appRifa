import { notFound } from "next/navigation";
import { z } from "zod";
import { DeleteRaffle, DrawPanel, OwnerControl, PodControl, PriceControl, StatusControl } from "@/components/admin/raffle-controls";
import { PodImage } from "@/components/pod-image";
import { OrderReviewList } from "@/components/admin/review-list";
import { Badge } from "@/components/ui";
import { formatDate, formatDateTime, prizeText, RAFFLE_STATUS_TEXT } from "@/lib/format";
import { formatBRL } from "@/lib/money";
import { audienceOf, canSeeRaffle, getRaffleForAdmin, listAdmins, listOrdersForAdmin } from "@/server/raffles";
import { requireAdmin } from "@/server/session";
import { isMaster } from "@/lib/roles";

export default async function AdminRafflePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const admin = await requireAdmin();
  const data = await getRaffleForAdmin(id);
  // Rifa de outra admin: para esta admin, ela não existe
  if (!data || !canSeeRaffle(admin, data.raffle.ownerId)) notFound();
  const { raffle, squares } = data;
  const orders = await listOrdersForAdmin({ audience: audienceOf(admin) ?? admin.id, raffleId: id });
  const admins = await listAdmins();
  const paid = squares.filter((s) => s.status === "PAID");
  const confirmedTotal = orders.filter((o) => o.status === "APPROVED").reduce((sum, o) => sum + o.totalCents, 0);
  const winner = squares.find((s) => s.id === raffle.winnerSquareId);
  const st = RAFFLE_STATUS_TEXT[raffle.status];
  const toReview = orders.filter((o) => o.status === "UNDER_REVIEW");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Badge tone={st.tone}>{st.text}</Badge>
          <h1 className="mt-2 text-2xl font-extrabold">{raffle.title}</h1>
          <div className="my-1">
            <PodImage podId={raffle.prizeType === "POD" ? raffle.prizePod : null} size={48} />
          </div>
          <p className="text-sm text-muted">
            {prizeText(raffle)} · {raffle.mode === "NAMES" ? "nomes" : "números"}
            {raffle.drawDate && <> · sorteio {formatDate(raffle.drawDate)}</>}
          </p>
          <p className="text-sm text-muted">
            Responsável: <strong className="text-ink">{data.responsible.name || "ninguém"}</strong>
          </p>
        </div>
        <a href={`/rifa/${raffle.id}`} target="_blank" className="btn-ghost px-3 py-1.5 text-sm">Ver como jogador ↗</a>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Casas confirmadas" value={`${paid.length} / ${squares.length}`} />
        <Stat label="Total confirmado" value={formatBRL(confirmedTotal)} />
        <Stat label="Esperando sua confirmação" value={String(toReview.length)} highlight={toReview.length > 0} />
      </div>

      {winner && (
        <div className="card border-ok/50 bg-ok/10 p-5">
          <p className="text-sm text-ok">Casa sorteada{raffle.drawnAt && <> em {formatDateTime(raffle.drawnAt)}</>}</p>
          <p className="text-3xl font-extrabold">{winner.label}</p>
          <p className="text-sm">{winner.ownerName} ({winner.ownerNickname}) · Tel. {winner.ownerPhone}</p>
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <PriceControl raffleId={raffle.id} priceCents={raffle.priceCents} squareCount={raffle.squareCount} editable={raffle.status === "OPEN"} />
        <div className="card space-y-4 p-5">
          <StatusControl raffleId={raffle.id} status={raffle.status} />
          {(raffle.status === "OPEN" || raffle.status === "CLOSED") && <DrawPanel raffleId={raffle.id} paid={paid.map((s) => ({ id: s.id, label: s.label, owner: s.ownerNickname || s.ownerName || "" }))} />}
        </div>
      </div>

      {isMaster(admin.role) && <OwnerControl raffleId={raffle.id} current={raffle.ownerId} admins={admins} />}

      {raffle.prizeType === "POD" && <PodControl raffleId={raffle.id} current={raffle.prizePod} editable={raffle.status === "OPEN" || raffle.status === "CLOSED"} />}

      {toReview.length > 0 && (
        <section>
          <h2 className="mb-3 text-lg font-bold">Esperando sua confirmação</h2>
          <OrderReviewList orders={toReview} />
        </section>
      )}

      <section>
        <h2 className="mb-3 text-lg font-bold">Cartela</h2>
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-5">
          {squares.map((s) => (
            <li
              key={s.id}
              className={`rounded-xl border p-2.5 text-sm ${
                s.id === raffle.winnerSquareId
                  ? "border-ok bg-ok/15"
                  : s.status === "PAID"
                    ? "border-gold/50 bg-gold/10"
                    : s.status === "AVAILABLE"
                      ? "border-line bg-surface"
                      : "border-info/40 bg-info/10"
              }`}
            >
              <p className="font-bold">{s.label}</p>
              <p className="truncate text-xs text-muted">
                {s.status === "AVAILABLE" ? "livre" : `${s.ownerNickname || s.ownerName || "?"} · ${s.status === "PAID" ? "confirmada" : "aguardando"}`}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-bold">Todas as escolhas</h2>
        {orders.length === 0 ? (
          <p className="text-sm text-muted">Ninguém escolheu ainda.</p>
        ) : (
          <div className="card overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase text-muted">
                <tr><th className="p-3">Quem</th><th className="p-3">Casas</th><th className="p-3">Valor</th><th className="p-3">Situação</th></tr>
              </thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={o.id} className="border-t border-line">
                    <td className="p-3">{o.userName}<br /><span className="text-xs text-muted">{o.userNickname} · {o.userPhone}</span></td>
                    <td className="p-3">{o.labels.join(", ") || "—"}</td>
                    <td className="p-3 tabular-nums">{formatBRL(o.totalCents)}</td>
                    <td className="p-3">{statusText(o.status)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <DeleteRaffle
        raffleId={raffle.id}
        canDelete={!(raffle.status === "OPEN" || raffle.status === "CLOSED") || !orders.some((o) => o.status === "UNDER_REVIEW" || o.status === "APPROVED")}
      />
    </div>
  );
}

function statusText(s: string) {
  return (
    { AWAITING_PROOF: "Aguardando", UNDER_REVIEW: "Aguardando", APPROVED: "Confirmado", REJECTED: "Recusado", EXPIRED: "Cancelado", CANCELLED: "Cancelado" } as Record<string, string>
  )[s];
}

function Stat({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className={`card p-4 ${highlight ? "border-bad/50" : ""}`}>
      <p className="text-xs text-muted">{label}</p>
      <p className={`text-2xl font-extrabold tabular-nums ${highlight ? "text-bad" : ""}`}>{value}</p>
    </div>
  );
}
