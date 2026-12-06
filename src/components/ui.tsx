import { formatBRL } from "@/lib/money";

const tones = {
  gold: "bg-gold/15 text-gold border-gold/30",
  info: "bg-info/15 text-info border-info/30",
  ok: "bg-ok/15 text-ok border-ok/30",
  bad: "bg-bad/15 text-bad border-bad/30",
  muted: "bg-surface-2 text-muted border-line",
};

export function Badge({ tone, children }: { tone: keyof typeof tones; children: React.ReactNode }) {
  return <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${tones[tone]}`}>{children}</span>;
}

/** Valor de cada casa, em destaque. */
export function PriceTag({ cents, size = "md" }: { cents: number; size?: "md" | "lg" }) {
  return (
    <div className={`inline-flex flex-col rounded-xl border border-gold/40 bg-gold/10 ${size === "lg" ? "px-4 py-2" : "px-3 py-1.5"}`}>
      <span className="text-[11px] font-medium uppercase tracking-wide text-gold/80">Valor de cada casa</span>
      <span className={`font-bold text-gold tabular-nums ${size === "lg" ? "text-3xl" : "text-xl"}`}>{formatBRL(cents)}</span>
    </div>
  );
}

export function Alert({ tone, children }: { tone: "bad" | "ok" | "gold" | "info"; children: React.ReactNode }) {
  return (
    <p role={tone === "bad" ? "alert" : "status"} className={`rounded-xl border px-3.5 py-2.5 text-sm ${tones[tone]}`}>
      {children}
    </p>
  );
}

export function ProgressBar({ taken, total }: { taken: number; total: number }) {
  const pct = Math.round((taken / total) * 100);
  return (
    <div>
      <div className="h-2 overflow-hidden rounded-full bg-surface-2">
        <div className="h-full rounded-full bg-gold" style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-1 text-xs text-muted">
        {taken} de {total} casas escolhidas
      </p>
    </div>
  );
}
