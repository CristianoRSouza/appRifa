"use client";

import { useState, useTransition } from "react";
import { reviewOrderAction } from "@/app/actions/admin";
import { formatDateTime } from "@/lib/format";
import { formatBRL } from "@/lib/money";
import { Alert } from "../ui";

type ReviewOrder = {
  id: string;
  raffleTitle: string;
  userName: string;
  userNickname: string;
  userPhone: string;
  totalCents: number;
  proofMime: string | null;
  createdAt: Date;
  labels: string[];
};

export function OrderReviewList({ orders }: { orders: ReviewOrder[] }) {
  if (!orders.length) return <div className="card p-8 text-center text-muted">Nenhuma escolha esperando confirmação. 🎉</div>;
  return (
    <ul className="grid gap-4 md:grid-cols-2">
      {orders.map((o) => <ReviewCard key={o.id} order={o} />)}
    </ul>
  );
}

function ReviewCard({ order }: { order: ReviewOrder }) {
  const [pending, start] = useTransition();
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState<{ error?: string; ok?: string }>({});
  const src = `/api/comprovantes/${order.id}`;
  const done = !!msg.ok;

  return (
    <li className={`card overflow-hidden ${done ? "opacity-60" : ""}`}>
      {order.proofMime && (
        <a href={src} target="_blank" rel="noopener" className="block bg-black/40">
          {order.proofMime === "application/pdf" ? (
            <div className="grid h-40 place-items-center text-muted">📄 Abrir PDF do comprovante</div>
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={src} alt="Comprovante enviado" className="h-64 w-full object-contain" />
          )}
        </a>
      )}
      <div className="space-y-3 p-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="font-bold">{order.userName}</p>
            <p className="text-xs text-muted">Apelido: {order.userNickname || "—"} · Tel. {order.userPhone}</p>
          </div>
          <p className="text-2xl font-extrabold text-gold tabular-nums">{formatBRL(order.totalCents)}</p>
        </div>
        <p className="text-sm">
          <span className="text-muted">{order.raffleTitle}: </span>
          <strong>{order.labels.join(", ")}</strong>
        </p>
        <p className="text-xs text-muted">
          Código <strong className="font-mono text-ink">{order.id.slice(0, 8).toUpperCase()}</strong> · escolhido {formatDateTime(order.createdAt)}
          <br />O comprovante chega no WhatsApp com este código.
        </p>
        {!done && (
          <>
            <input className="field text-sm" placeholder="Motivo, se não for confirmar (opcional)" value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} />
            <div className="grid grid-cols-2 gap-2">
              <button className="btn-danger" disabled={pending} onClick={() => start(async () => setMsg(await reviewOrderAction(order.id, false, note)))}>Recusar</button>
              <button className="btn btn-gold" disabled={pending} onClick={() => start(async () => setMsg(await reviewOrderAction(order.id, true, "")))}>Confirmar</button>
            </div>
          </>
        )}
        {msg.error && <Alert tone="bad">{msg.error}</Alert>}
        {msg.ok && <Alert tone="ok">{msg.ok}</Alert>}
      </div>
    </li>
  );
}
