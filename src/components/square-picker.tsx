"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { reserveAction } from "@/app/actions/player";
import { formatBRL } from "@/lib/money";
import { MAX_SQUARES_PER_ORDER } from "@/lib/rules";
import { Alert } from "./ui";

type SquareView = { id: string; position: number; label: string; status: "AVAILABLE" | "RESERVED" | "PENDING" | "PAID"; mine: boolean; winner: boolean; owner: string | null };

export function SquarePicker(props: { raffleId: string; priceCents: number; open: boolean; loggedIn: boolean; names: boolean; squares: SquareView[] }) {
  const [selected, setSelected] = useState<string[]>([]);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  const toggle = (id: string) => {
    setError(undefined);
    setSelected((cur) => {
      if (cur.includes(id)) return cur.filter((x) => x !== id);
      if (cur.length >= MAX_SQUARES_PER_ORDER) {
        setError(`Você pode escolher até ${MAX_SQUARES_PER_ORDER} casas por vez.`);
        return cur;
      }
      return [...cur, id];
    });
  };

  const reserve = () =>
    startTransition(async () => {
      const result = await reserveAction(props.raffleId, selected);
      if (result?.error) {
        setError(result.error);
        setSelected([]);
      }
    });

  const free = props.squares.filter((s) => s.status === "AVAILABLE").length;
  const total = selected.length * props.priceCents;

  return (
    <>
      <div className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
        <Legend className="border-line bg-surface-2" text={`Livre (${free})`} />
        <Legend className="border-gold bg-gold text-black" text="Escolhida por você" />
        <Legend className="border-info/50 bg-info/15" text="Suas casas" />
        <Legend className="border-line bg-bg opacity-60" text="Já escolhida" />
      </div>

      <ul className="grid grid-cols-4 gap-2 sm:grid-cols-5 md:grid-cols-8">
        {props.squares.map((s) => {
          const isSel = selected.includes(s.id);
          const available = s.status === "AVAILABLE" && props.open;
          // Já escolhida por outra pessoa: aguardando a admin (apagada) ou confirmada (com o apelido)
          let cls = s.owner ? "border-line bg-bg text-muted" : "border-line bg-bg text-muted/50 line-through";
          if (s.winner) cls = "border-ok bg-ok/20 text-ok ring-2 ring-ok";
          else if (s.mine) cls = "border-info/50 bg-info/15 text-info";
          else if (isSel) cls = "border-gold bg-gold text-black scale-[1.03] shadow-lg shadow-gold/20";
          else if (s.status === "AVAILABLE") cls = "border-line bg-surface-2 text-ink hover:border-gold/70";
          return (
            <li key={s.id}>
              <button
                type="button"
                disabled={!available || pending}
                onClick={() => toggle(s.id)}
                aria-pressed={isSel}
                aria-label={`Casa ${s.label}${s.status !== "AVAILABLE" ? " (ocupada)" : ""}`}
                className={`flex h-16 w-full flex-col items-center justify-center rounded-xl border px-1 text-center font-bold transition disabled:cursor-default ${cls}`}
              >
                <span className={`${props.names ? "text-[13px] leading-tight" : "text-xl tabular-nums"} break-words`}>{s.label}</span>
                {s.winner ? (
                  <span className="text-[10px] font-semibold">🏆 {s.owner ?? "sorteada"}</span>
                ) : s.owner ? (
                  <span className={`max-w-full truncate text-[10px] font-medium ${s.mine ? "" : "text-gold/80"}`}>{s.owner}</span>
                ) : (
                  s.mine && <span className="text-[10px] font-medium">aguardando</span>
                )}
              </button>
            </li>
          );
        })}
      </ul>

      {/* Barra fixa: valor de cada casa e total sempre à vista */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-3 px-4 py-3">
          <div className="mr-auto text-sm">
            <p className="text-muted">
              Valor de cada casa: <strong className="text-gold">{formatBRL(props.priceCents)}</strong>
            </p>
            <p className="text-base">
              {selected.length} {selected.length === 1 ? "casa" : "casas"} ·{" "}
              <strong className="text-lg tabular-nums">{formatBRL(total)}</strong>
            </p>
          </div>
          {error && <div className="w-full sm:order-last"><Alert tone="bad">{error}</Alert></div>}
          {!props.open ? (
            <span className="text-sm text-muted">Vendas encerradas</span>
          ) : props.loggedIn ? (
            <button className="btn-gold" disabled={selected.length === 0 || pending} onClick={reserve}>
              {pending ? "Enviando…" : "Escolher"}
            </button>
          ) : (
            <Link className="btn-gold" href={`/entrar?next=/rifa/${props.raffleId}`}>
              Entrar para jogar
            </Link>
          )}
        </div>
      </div>
    </>
  );
}

function Legend({ className, text }: { className: string; text: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={`inline-block h-3.5 w-3.5 rounded border ${className}`} /> {text}
    </span>
  );
}
