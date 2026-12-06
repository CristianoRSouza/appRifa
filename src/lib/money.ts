const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

export function formatBRL(cents: number): string {
  // O Intl usa espaço não separável; trocamos por espaço comum para textos e testes
  return brl.format(cents / 100).replace(/ /g, " ");
}

/** Converte "10", "10,50", "1.234,56" ou "R$ 10,00" em centavos. Devolve null se não for um valor válido. */
export function parseBRLToCents(input: string): number | null {
  const clean = input.replace(/R\$|\s/g, "").trim();
  if (!/^\d{1,3}(\.?\d{3})*(,\d{1,2})?$|^\d+(,\d{1,2})?$|^\d+(\.\d{1,2})?$/.test(clean)) return null;
  let normalized: string;
  if (clean.includes(",")) normalized = clean.replace(/\./g, "").replace(",", ".");
  else if (/^\d+\.\d{1,2}$/.test(clean)) normalized = clean;
  else normalized = clean.replace(/\./g, "");
  const value = Math.round(Number(normalized) * 100);
  return Number.isFinite(value) ? value : null;
}
