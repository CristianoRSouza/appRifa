import { randomInt } from "node:crypto";
import { NAME_POOL } from "./names";

export { NAME_POOL };

function shuffle<T>(items: T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** 01 até a última casa, na ordem (com 100 casas: 001 a 100). */
export function sequentialNumbers(count: number): string[] {
  const width = Math.max(2, String(count).length);
  return Array.from({ length: count }, (_, i) => String(i + 1).padStart(width, "0"));
}

/** Números diferentes sorteados entre 000 e 999, em ordem crescente na cartela. */
export function randomNumbers(count: number): string[] {
  const picked = shuffle(Array.from({ length: 1000 }, (_, i) => i)).slice(0, count);
  return picked.sort((a, b) => a - b).map((n) => String(n).padStart(3, "0"));
}

/** Nomes diferentes sorteados da lista padrão (no máximo o tamanho da lista). */
export function randomNames(count: number): string[] {
  if (count > NAME_POOL.length) throw new Error(`A lista padrão só tem ${NAME_POOL.length} nomes.`);
  return shuffle(NAME_POOL).slice(0, count);
}

/**
 * Confere a lista de nomes digitada pela admin: exatamente a quantidade de casas, sem repetir (ignorando maiúsculas e
 * espaços), até 24 caracteres cada. Devolve os nomes limpos ou a mensagem de erro.
 */
export function validateNames(raw: string, count: number): { ok: true; names: string[] } | { ok: false; error: string } {
  const names = raw
    .split(/\r?\n|,|;/)
    .map((n) => n.trim().replace(/\s+/g, " "))
    .filter(Boolean);
  if (names.length !== count)
    return { ok: false, error: `A rifa precisa de exatamente ${count} nomes (você informou ${names.length}).` };
  const long = names.find((n) => n.length > 24);
  if (long) return { ok: false, error: `O nome "${long}" é muito comprido (máximo 24 letras).` };
  const seen = new Set<string>();
  for (const n of names) {
    const key = n.toLocaleLowerCase("pt-BR");
    if (seen.has(key)) return { ok: false, error: `O nome "${n}" aparece mais de uma vez.` };
    seen.add(key);
  }
  return { ok: true, names };
}
