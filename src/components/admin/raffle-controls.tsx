"use client";

import { useState, useTransition } from "react";
import { cancelRaffleAction, changePriceAction, deleteRaffleAction, drawAction, setOwnerAction, setPrizePodAction, setStatusAction, type AdminResult } from "@/app/actions/admin";
import { PodPicker } from "./pod-picker";
import { formatBRL } from "@/lib/money";
import { Alert } from "../ui";

function useAdminAction() {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<AdminResult>({});
  const run = (fn: () => Promise<AdminResult>) => start(async () => setResult((await fn()) ?? {}));
  return { pending, result, run };
}

function Feedback({ result }: { result: AdminResult }) {
  if (result.error) return <Alert tone="bad">{result.error}</Alert>;
  if (result.ok) return <Alert tone="ok">{result.ok}</Alert>;
  return null;
}

export function PriceControl({ raffleId, priceCents, squareCount, editable }: { raffleId: string; priceCents: number; squareCount: number; editable: boolean }) {
  const { pending, result, run } = useAdminAction();
  const [typed, setTyped] = useState("");
  return (
    <div className="card space-y-3 p-5">
      <h2 className="font-bold">Valor de cada casa</h2>
      <div className="flex items-center gap-2">
        <button className="btn-ghost h-14 w-14 text-3xl" disabled={!editable || pending} onClick={() => run(() => changePriceAction(raffleId, { delta: -1 }))} aria-label="Diminuir R$ 1,00">−</button>
        <div className="flex-1 rounded-xl border border-gold/40 bg-gold/10 py-2 text-center">
          <p className="text-3xl font-extrabold text-gold tabular-nums">{formatBRL(priceCents)}</p>
          <p className="text-xs text-muted">{squareCount} casas = {formatBRL(priceCents * squareCount)}</p>
        </div>
        <button className="btn-ghost h-14 w-14 text-3xl" disabled={!editable || pending} onClick={() => run(() => changePriceAction(raffleId, { delta: 1 }))} aria-label="Aumentar R$ 1,00">+</button>
      </div>
      {editable ? (
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (typed) run(() => changePriceAction(raffleId, { value: typed }));
            setTyped("");
          }}
        >
          <input className="field" inputMode="decimal" placeholder="Outro valor, ex.: 12,50" value={typed} onChange={(e) => setTyped(e.target.value)} />
          <button className="btn-ghost" disabled={pending || !typed}>Aplicar</button>
        </form>
      ) : (
        <p className="text-sm text-muted">O valor só pode mudar com as vendas abertas.</p>
      )}
      <p className="text-xs text-muted">Quem já reservou paga o valor do momento da reserva.</p>
      <Feedback result={result} />
    </div>
  );
}

export function StatusControl({ raffleId, status }: { raffleId: string; status: "OPEN" | "CLOSED" | "DRAWN" | "CANCELLED" }) {
  const { pending, result, run } = useAdminAction();
  if (status === "DRAWN") return <p className="text-sm text-muted">Rifa sorteada. Ela fica visível para todos com o resultado.</p>;
  if (status === "CANCELLED")
    return (
      <div className="space-y-2">
        <p className="text-sm text-muted">Rifa cancelada. Os jogadores veem o aviso de cancelamento. Quando não precisar mais dela, exclua no fim da página.</p>
        <Feedback result={result} />
      </div>
    );
  return (
    <div className="space-y-2">
      <h2 className="font-bold">Vendas</h2>
      {status === "OPEN" ? (
        <button className="btn-ghost w-full" disabled={pending} onClick={() => run(() => setStatusAction(raffleId, "CLOSED"))}>Encerrar vendas</button>
      ) : (
        <button className="btn-ghost w-full" disabled={pending} onClick={() => run(() => setStatusAction(raffleId, "OPEN"))}>Reabrir vendas</button>
      )}
      <button
        className="w-full rounded-xl border border-bad/50 px-4 py-2 text-sm font-semibold text-bad transition hover:bg-bad/10 disabled:opacity-50"
        disabled={pending}
        onClick={() =>
          confirm(
            "Cancelar esta rifa? Não haverá sorteio. As escolhas aguardando confirmação são canceladas. Quem já teve casa confirmada precisa receber o dinheiro de volta. Não dá para desfazer.",
          ) && run(() => cancelRaffleAction(raffleId))
        }
      >
        Cancelar rifa
      </button>
      <Feedback result={result} />
    </div>
  );
}

export function DrawPanel({ raffleId, paid }: { raffleId: string; paid: { id: string; label: string; owner: string }[] }) {
  const { pending, result, run } = useAdminAction();
  const [manual, setManual] = useState("");
  return (
    <div className="space-y-2 border-t border-line pt-4">
      <h2 className="font-bold">Sorteio</h2>
      <p className="text-xs text-muted">Só casas confirmadas participam. O sorteio automático usa um gerador seguro que ninguém consegue prever.</p>
      <button
        className="btn-gold w-full"
        disabled={pending || paid.length === 0}
        onClick={() => confirm("Sortear agora? Não dá para desfazer.") && run(() => drawAction(raffleId))}
      >
        Sortear automaticamente
      </button>
      <div className="flex gap-2">
        <select className="field" value={manual} onChange={(e) => setManual(e.target.value)} aria-label="Casa ganhadora">
          <option value="">Ou escolha a casa ganhadora…</option>
          {paid.map((p) => (
            <option key={p.id} value={p.id}>{p.label} — {p.owner}</option>
          ))}
        </select>
        <button
          className="btn-ghost"
          disabled={pending || !manual}
          onClick={() => confirm("Confirmar esta casa como ganhadora? Não dá para desfazer.") && run(() => drawAction(raffleId, manual))}
        >
          Confirmar
        </button>
      </div>
      <Feedback result={result} />
    </div>
  );
}

export function DeleteRaffle({ raffleId, canDelete }: { raffleId: string; canDelete: boolean }) {
  const { pending, result, run } = useAdminAction();
  return (
    <div className="space-y-2 border-t border-line pt-6">
      <button
        className="btn-danger"
        disabled={pending || !canDelete}
        onClick={() =>
          confirm("Excluir esta rifa de vez? Ela some para todos, junto com as casas, escolhas e comprovantes. Não dá para desfazer.") &&
          run(() => deleteRaffleAction(raffleId))
        }
      >
        Excluir rifa
      </button>
      {!canDelete && <p className="text-xs text-muted">Esta rifa tem casas escolhidas: cancele a rifa (ou sorteie) antes de excluir.</p>}
      <Feedback result={result} />
    </div>
  );
}

export function OwnerControl({
  raffleId,
  current,
  admins,
}: {
  raffleId: string;
  current: string | null;
  admins: { id: string; name: string; whatsapp: string }[];
}) {
  const { pending, result, run } = useAdminAction();
  const [value, setValue] = useState(current ?? "");
  const chosen = admins.find((a) => a.id === value);
  return (
    <div className="card space-y-3 p-5">
      <h2 className="font-bold">Responsável pela rifa</h2>
      <p className="text-xs text-muted">Os comprovantes desta rifa vão para o WhatsApp da responsável.</p>
      <div className="flex gap-2">
        <select className="field" value={value} onChange={(e) => setValue(e.target.value)} aria-label="Admin responsável">
          {!current && <option value="">Escolha…</option>}
          {admins.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
        <button className="btn-ghost" disabled={pending || !value || value === current} onClick={() => run(() => setOwnerAction(raffleId, value))}>
          Salvar
        </button>
      </div>
      <p className="text-sm">
        WhatsApp:{" "}
        {chosen?.whatsapp ? <strong>{chosen.whatsapp}</strong> : <span className="text-bad">não cadastrado — os jogadores não conseguem enviar o comprovante</span>}
      </p>
      <Feedback result={result} />
    </div>
  );
}

export function PodControl({ raffleId, current, editable }: { raffleId: string; current: string | null; editable: boolean }) {
  const { pending, result, run } = useAdminAction();
  const [value, setValue] = useState(current ?? "");
  return (
    <div className="card space-y-3 p-5">
      <h2 className="font-bold">Foto do pod do prêmio</h2>
      {editable ? (
        <>
          <PodPicker value={value} onChange={(pod) => setValue(pod?.id ?? "")} />
          <button className="btn-gold w-full" disabled={pending || value === (current ?? "")} onClick={() => run(() => setPrizePodAction(raffleId, value))}>
            {pending ? "Salvando…" : "Salvar foto"}
          </button>
          <p className="text-xs text-muted">Ao escolher uma foto, a descrição do prêmio passa a ser o nome do pod.</p>
        </>
      ) : (
        <p className="text-sm text-muted">A rifa já foi sorteada; o prêmio não muda mais.</p>
      )}
      <Feedback result={result} />
    </div>
  );
}
