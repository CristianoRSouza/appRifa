/** Faixa dourada no topo do card de uma rifa já sorteada, com o nome do vencedor. */
export function WinnerBanner({ name, label, mode }: { name: string | null; label: string | null; mode: "NUMBERS" | "NAMES" }) {
  if (!label) return null;
  return (
    <div className="flex items-center gap-2 border-b border-gold/40 bg-gold/15 px-4 py-2.5 text-sm text-gold">
      <span aria-hidden className="text-lg leading-none">🏆</span>
      <p className="min-w-0 truncate">
        Vencedor: <strong className="text-base">{name ?? "conta removida"}</strong>
        <span className="text-gold/80"> · {mode === "NAMES" ? "casa" : "número"} {label}</span>
      </p>
    </div>
  );
}
