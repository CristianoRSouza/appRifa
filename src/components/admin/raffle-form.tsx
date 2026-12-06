"use client";

import { useActionState, useState } from "react";
import { createRaffleAction, type AdminResult } from "@/app/actions/admin";
import { NAME_POOL } from "@/lib/names";
import { podName } from "@/lib/pods";
import { parseBRLToCents, formatBRL } from "@/lib/money";
import { DEFAULT_SQUARES, MAX_PRICE_CENTS, MAX_SQUARES, MIN_PRICE_CENTS, MIN_SQUARES, PRICE_STEP_CENTS, SQUARE_PRESETS } from "@/lib/rules";
import { Alert } from "../ui";
import { PodPicker } from "./pod-picker";

function Choice({ name, value, checked, onChange, title, hint }: { name: string; value: string; checked: boolean; onChange: () => void; title: string; hint: string }) {
  return (
    <label className={`card flex cursor-pointer gap-3 p-3.5 transition ${checked ? "border-gold bg-gold/5" : "hover:border-muted"}`}>
      <input type="radio" name={name} value={value} checked={checked} onChange={onChange} className="mt-1 accent-[var(--gold)]" />
      <span>
        <span className="block font-semibold">{title}</span>
        <span className="text-sm text-muted">{hint}</span>
      </span>
    </label>
  );
}

export function RaffleForm() {
  const [state, action, pending] = useActionState<AdminResult, FormData>(createRaffleAction, {});
  const v = state.values ?? {};
  const [mode, setMode] = useState(v.mode ?? "NUMBERS");
  const [numbersKind, setNumbersKind] = useState(v.numbersKind ?? "SEQUENTIAL");
  const [namesKind, setNamesKind] = useState(v.namesKind ?? "RANDOM");
  const [prizeType, setPrizeType] = useState(v.prizeType ?? "MONEY");
  const [price, setPrice] = useState(v.price ?? "10,00");
  const [names, setNames] = useState(v.names ?? "");
  const [prizePod, setPrizePod] = useState(v.prizePod ?? "");
  const [prizeDescription, setPrizeDescription] = useState(v.prizeDescription ?? "");
  const [countText, setCountText] = useState(v.squareCount ?? String(DEFAULT_SQUARES));

  const parsedCount = Number(countText);
  const countOk = countText !== "" && Number.isInteger(parsedCount) && parsedCount >= MIN_SQUARES && parsedCount <= MAX_SQUARES;
  // Enquanto a admin digita um valor fora da faixa, os textos usam o limite mais próximo
  const count = countOk ? parsedCount : Math.min(MAX_SQUARES, Math.max(MIN_SQUARES, Math.trunc(parsedCount) || MIN_SQUARES));
  const stepCount = (delta: number) => setCountText(String(Math.min(MAX_SQUARES, Math.max(MIN_SQUARES, count + delta))));
  const tooManyForPool = mode === "NAMES" && namesKind === "RANDOM" && count > NAME_POOL.length;
  const width = Math.max(2, String(count).length);
  const sequentialRange = `${"1".padStart(width, "0")} a ${String(count).padStart(width, "0")}`;

  const priceCents = parseBRLToCents(price);
  const step = (delta: number) => {
    const next = Math.min(MAX_PRICE_CENTS, Math.max(MIN_PRICE_CENTS, (priceCents ?? 0) + delta));
    setPrice((next / 100).toFixed(2).replace(".", ","));
  };
  const namesCount = names.split(/\r?\n|,|;/).map((n) => n.trim()).filter(Boolean).length;

  return (
    <form action={action} className="space-y-6">
      <section className="card space-y-4 p-5">
        <div>
          <label className="label" htmlFor="title">Nome da rifa</label>
          <input className="field" id="title" name="title" required maxLength={80} placeholder="Ex.: Rifa de Natal" defaultValue={v.title} />
        </div>
        <div>
          <label className="label" htmlFor="description">Descrição (opcional)</label>
          <textarea className="field min-h-20" id="description" name="description" maxLength={500} defaultValue={v.description} />
        </div>
        <div>
          <label className="label" htmlFor="drawDate">Data do sorteio (opcional)</label>
          <input className="field" id="drawDate" name="drawDate" type="date" defaultValue={v.drawDate} />
        </div>
      </section>

      <section className="card space-y-3 p-5">
        <h2 className="font-bold">Quantas casas a rifa vai ter</h2>
        <div className="flex items-center gap-2">
          <button type="button" className="btn-ghost h-12 w-12 text-2xl" onClick={() => stepCount(-1)} aria-label="Menos uma casa">−</button>
          <input
            className="field h-12 flex-1 text-center text-2xl font-extrabold tabular-nums"
            name="squareCount"
            aria-label="Quantidade de casas"
            inputMode="numeric"
            value={countText}
            onChange={(e) => setCountText(e.target.value.replace(/\D/g, "").slice(0, 3))}
            required
          />
          <button type="button" className="btn-ghost h-12 w-12 text-2xl" onClick={() => stepCount(1)} aria-label="Mais uma casa">+</button>
        </div>
        <div className="flex flex-wrap gap-2">
          {SQUARE_PRESETS.map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setCountText(String(n))}
              className={`rounded-lg border px-3 py-1.5 text-sm font-semibold transition ${countOk && parsedCount === n ? "border-gold bg-gold/10 text-gold" : "border-line text-muted hover:border-muted"}`}
            >
              {n}
            </button>
          ))}
        </div>
        <p className={`text-sm ${countOk ? "text-muted" : "text-bad"}`}>
          {countOk ? `A cartela terá ${count} casas.` : `Escolha de ${MIN_SQUARES} a ${MAX_SQUARES} casas.`}
        </p>
      </section>

      <section className="card space-y-3 p-5">
        <h2 className="font-bold">Valor de cada casa</h2>
        <div className="flex items-center gap-2">
          <button type="button" className="btn-ghost h-12 w-12 text-2xl" onClick={() => step(-PRICE_STEP_CENTS)} aria-label="Diminuir valor">−</button>
          <div className="relative flex-1">
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-bold text-gold">R$</span>
            <input className="field h-12 pl-11 text-center text-2xl font-extrabold text-gold" name="price" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} required />
          </div>
          <button type="button" className="btn-ghost h-12 w-12 text-2xl" onClick={() => step(PRICE_STEP_CENTS)} aria-label="Aumentar valor">+</button>
        </div>
        {priceCents !== null && (
          <p className="text-sm text-muted">
            Se vender as {count} casas: <strong className="text-ink">{formatBRL(priceCents * count)}</strong>
          </p>
        )}
      </section>

      <section className="card space-y-3 p-5">
        <h2 className="font-bold">O que vai nas {count} casas</h2>
        <div className="grid gap-2 sm:grid-cols-2">
          <Choice name="mode" value="NUMBERS" checked={mode === "NUMBERS"} onChange={() => setMode("NUMBERS")} title="Números" hint="Cada casa é um número" />
          <Choice name="mode" value="NAMES" checked={mode === "NAMES"} onChange={() => setMode("NAMES")} title="Nomes" hint="Cada casa é um nome" />
        </div>
        {mode === "NUMBERS" ? (
          <div className="grid gap-2 sm:grid-cols-2">
            <Choice name="numbersKind" value="SEQUENTIAL" checked={numbersKind === "SEQUENTIAL"} onChange={() => setNumbersKind("SEQUENTIAL")} title={sequentialRange} hint="Em sequência" />
            <Choice name="numbersKind" value="RANDOM" checked={numbersKind === "RANDOM"} onChange={() => setNumbersKind("RANDOM")} title="Aleatórios" hint={`${count} números sorteados de 000 a 999`} />
          </div>
        ) : (
          <>
            <div className="grid gap-2 sm:grid-cols-2">
              <Choice name="namesKind" value="RANDOM" checked={namesKind === "RANDOM"} onChange={() => setNamesKind("RANDOM")} title="Nomes aleatórios" hint={`O app escolhe ${count} nomes (até ${NAME_POOL.length})`} />
              <Choice name="namesKind" value="CUSTOM" checked={namesKind === "CUSTOM"} onChange={() => setNamesKind("CUSTOM")} title="Eu escolho os nomes" hint={`Digite os ${count} nomes`} />
            </div>
            {tooManyForPool && (
              <Alert tone="bad">A lista do app tem {NAME_POOL.length} nomes. Para {count} casas, escolha &ldquo;Eu escolho os nomes&rdquo; ou use números.</Alert>
            )}
            {namesKind === "CUSTOM" && (
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="label mb-0" htmlFor="names">Um nome por linha</label>
                  <button
                    type="button"
                    className="text-sm font-semibold text-gold"
                    onClick={() => setNames([...NAME_POOL].sort(() => Math.random() - 0.5).slice(0, Math.min(count, NAME_POOL.length)).join("\n"))}
                  >
                    Preencher com exemplos
                  </button>
                </div>
                <textarea className="field min-h-56 font-mono text-sm" id="names" name="names" value={names} onChange={(e) => setNames(e.target.value)} />
                <p className={`mt-1 text-sm ${namesCount === count ? "text-ok" : "text-muted"}`}>
                  {namesCount} de {count} nomes
                </p>
              </div>
            )}
          </>
        )}
      </section>

      <section className="card space-y-3 p-5">
        <h2 className="font-bold">Prêmio</h2>
        <div className="grid gap-2 sm:grid-cols-2">
          <Choice name="prizeType" value="MONEY" checked={prizeType === "MONEY"} onChange={() => setPrizeType("MONEY")} title="Dinheiro" hint="Valor em reais" />
          <Choice name="prizeType" value="POD" checked={prizeType === "POD"} onChange={() => setPrizeType("POD")} title="Pod" hint="Descreva o modelo" />
        </div>
        {prizeType === "MONEY" ? (
          <div>
            <label className="label" htmlFor="prizeValue">Valor do prêmio (R$)</label>
            <input className="field" id="prizeValue" name="prizeValue" inputMode="decimal" placeholder="200,00" required defaultValue={v.prizeValue} />
          </div>
        ) : (
          <div className="space-y-4">
            <PodPicker
              name="prizePod"
              value={prizePod}
              onChange={(pod) => {
                setPrizePod(pod?.id ?? "");
                if (pod) setPrizeDescription(podName(pod));
              }}
            />
            <div>
              <label className="label" htmlFor="prizeDescription">Descrição do pod</label>
              <input
                className="field"
                id="prizeDescription"
                name="prizeDescription"
                maxLength={200}
                placeholder="Modelo, sabor, quantidade de puffs…"
                required
                value={prizeDescription}
                onChange={(e) => setPrizeDescription(e.target.value)}
              />
              <p className="mt-1 text-xs text-muted">Escolher uma foto preenche a descrição; dá para ajustar o texto.</p>
            </div>
          </div>
        )}
      </section>

      {state.error && <Alert tone="bad">{state.error}</Alert>}
      <button className="btn-gold w-full py-3 text-lg" disabled={pending}>{pending ? "Criando…" : "Criar rifa"}</button>
    </form>
  );
}
