import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { CancelOrderButton } from "@/components/order-client";
import { Alert, Badge } from "@/components/ui";
import { ORDER_STATUS_TEXT } from "@/lib/format";
import { formatBRL } from "@/lib/money";
import { proofMessage, whatsappLink } from "@/lib/whatsapp";
import { WhatsAppButton } from "@/components/whatsapp-button";
import { getOrderForUser } from "@/server/raffles";
import { requireUser } from "@/server/session";

export const metadata = { title: "Sua escolha" };

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/pedido/${id}`);
  if (!z.uuid().safeParse(id).success) notFound();
  const order = await getOrderForUser(id, user.id);
  if (!order) notFound(); // escolha de outra pessoa = "não existe"

  const raffleCancelled = order.raffleStatus === "CANCELLED";
  const status = raffleCancelled ? { text: "Rifa cancelada", tone: "bad" as const } : ORDER_STATUS_TEXT[order.status];
  const whatsapp = order.ownerWhatsapp ?? "";
  const waiting = order.status === "UNDER_REVIEW";
  const proofLink = whatsappLink(
    whatsapp,
    proofMessage({
      raffleTitle: order.raffleTitle,
      labels: order.labels,
      total: formatBRL(order.totalCents),
      nickname: user.nickname,
      name: user.name,
      code: order.id.slice(0, 8).toUpperCase(),
    }),
  );

  return (
    <div className="mx-auto max-w-lg space-y-5">
      <div>
        <Link href={`/rifa/${order.raffleId}`} className="text-sm text-muted hover:text-ink">← {order.raffleTitle}</Link>
        <div className="mt-2 flex items-center justify-between gap-3">
          <h1 className="text-2xl font-extrabold">Sua escolha</h1>
          <Badge tone={status.tone}>{status.text}</Badge>
        </div>
      </div>

      <div className="card p-5">
        <p className="mb-2 text-sm text-muted">Casas</p>
        <div className="mb-4 flex flex-wrap gap-2">
          {order.labels.map((l) => (
            <span key={l} className="rounded-lg border border-gold/40 bg-gold/10 px-3 py-1.5 font-bold text-gold">{l}</span>
          ))}
          {order.labels.length === 0 && <span className="text-sm text-muted">As casas foram liberadas.</span>}
        </div>
        <div className="flex items-end justify-between border-t border-line pt-4">
          <div className="text-sm text-muted">
            {order.labels.length || "—"} × {formatBRL(order.unitPriceCents)}
          </div>
          <div className="text-right">
            <p className="text-xs uppercase tracking-wide text-muted">Total</p>
            <p className="text-3xl font-extrabold text-gold tabular-nums">{formatBRL(order.totalCents)}</p>
          </div>
        </div>
      </div>

      {waiting && (
        <>
          <Alert tone="info">
            Suas casas estão separadas e aguardando a confirmação da admin. Quando ela confirmar, as casas ficam no seu nome.
          </Alert>

          <div className="card p-5">
            <h2 className="mb-1 font-bold">Enviar comprovante</h2>
            <p className="mb-4 text-sm text-muted">
              Depois de pagar, toque no botão: o WhatsApp da admin abre com a mensagem pronta. É só anexar a foto ou o print
              do comprovante e enviar.
            </p>
            {proofLink ? (
              <WhatsAppButton href={proofLink}>Enviar comprovante no WhatsApp</WhatsAppButton>
            ) : (
              <Alert tone="bad">A admin desta rifa ainda não cadastrou o WhatsApp para receber comprovantes. Tente de novo mais tarde.</Alert>
            )}
          </div>

          <CancelOrderButton orderId={order.id} />
        </>
      )}

      {raffleCancelled && order.status === "APPROVED" && (
        <Alert tone="bad">
          A admin cancelou esta rifa e ela não terá sorteio. Como suas casas estavam confirmadas, fale com ela sobre a devolução do seu dinheiro
          {whatsapp ? <> (WhatsApp {whatsapp})</> : null}.
        </Alert>
      )}
      {!raffleCancelled && order.status === "APPROVED" && <Alert tone="ok">Confirmado pela admin! Estas casas estão no seu nome para o sorteio. Boa sorte! 🍀</Alert>}
      {order.status === "REJECTED" && (
        <Alert tone="bad">
          A admin não confirmou esta escolha e as casas foram liberadas.{order.reviewNote && <> Motivo: {order.reviewNote}</>}
          {whatsapp && <> Dúvidas: WhatsApp {whatsapp}.</>}
        </Alert>
      )}
      {(order.status === "EXPIRED" || order.status === "CANCELLED") && (
        <Alert tone="info">
          {raffleCancelled ? "A admin cancelou esta rifa, e esta escolha foi cancelada junto." : "Esta escolha foi cancelada. Volte à cartela para escolher de novo."}
        </Alert>
      )}
      {order.hasProof && (
        <a href={`/api/comprovantes/${order.id}`} target="_blank" rel="noopener" className="btn-ghost w-full">
          Ver comprovante enviado
        </a>
      )}
    </div>
  );
}
