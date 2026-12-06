// Limite de tentativas em memória (janela fixa). Suficiente para um único servidor; se um dia rodar
// em várias instâncias, troque por um armazenamento compartilhado (Redis ou o próprio Postgres).
type Bucket = { count: number; resetAt: number };
const buckets = new Map<string, Bucket>();

export function rateLimit(key: string, limit: number, windowMs: number, now = Date.now()): { ok: boolean; retryInSec: number } {
  const current = buckets.get(key);
  if (!current || current.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    if (buckets.size > 10_000) sweep(now);
    return { ok: true, retryInSec: 0 };
  }
  current.count++;
  if (current.count > limit) return { ok: false, retryInSec: Math.ceil((current.resetAt - now) / 1000) };
  return { ok: true, retryInSec: 0 };
}

function sweep(now: number) {
  for (const [k, b] of buckets) if (b.resetAt <= now) buckets.delete(k);
}

export function resetRateLimits() {
  buckets.clear();
}
