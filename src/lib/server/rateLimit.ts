// Rate limiter in-memory (sliding window) per kunci. Cukup untuk satu instance server / MVP.
// Catatan: di serverless multi-instance, tiap instance punya hitungan sendiri. Untuk produksi
// skala besar, ganti dengan penyimpanan bersama (mis. Upstash Redis / tabel Supabase).
const hits = new Map<string, number[]>();
let lastSweep = 0;

export function rateLimit(key: string, limit: number, windowMs: number, now = Date.now()) {
  if (now - lastSweep > 60_000) { // bersihkan kunci basi agar Map tidak tumbuh tanpa batas
    lastSweep = now;
    hits.forEach((ts, k) => { if (!ts.length || now - ts[ts.length - 1] > windowMs) hits.delete(k); });
  }
  const arr = (hits.get(key) || []).filter((t) => now - t < windowMs);
  if (arr.length >= limit) {
    hits.set(key, arr);
    return { ok: false as const, retryAfter: Math.max(1, Math.ceil((arr[0] + windowMs - now) / 1000)) };
  }
  arr.push(now);
  hits.set(key, arr);
  return { ok: true as const, remaining: limit - arr.length };
}
export const _resetRateLimit = () => { hits.clear(); lastSweep = 0; };
