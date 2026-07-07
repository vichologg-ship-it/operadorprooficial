import "server-only";

/**
 * Rate limiter en memoria por usuario (suficiente para MVP en una
 * instancia; en multi-instancia se reemplaza por Redis/Upstash sin
 * cambiar a quienes lo llaman).
 */
const hits = new Map<string, number[]>();

export function rateLimit(
  key: string,
  max = 10,
  windowMs = 60_000
): { ok: boolean; retryAfterSecs?: number } {
  const now = Date.now();
  const windowStart = now - windowMs;
  const timestamps = (hits.get(key) ?? []).filter((t) => t > windowStart);

  if (timestamps.length >= max) {
    const oldest = timestamps[0];
    return {
      ok: false,
      retryAfterSecs: Math.ceil((oldest + windowMs - now) / 1000),
    };
  }

  timestamps.push(now);
  hits.set(key, timestamps);
  return { ok: true };
}
