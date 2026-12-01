import { insert } from './db';
import { getSupabase, isDemo } from './supabase';
import type { ApiError, GuardVerdict } from './aiSchemas';

/** Error dari API AI, membawa status HTTP agar UI bisa membedakan 401/429/400. */
export class AiApiError extends Error {
  constructor(message: string, public status: number) { super(message); }
}

/**
 * Memanggil route /api/ai/* dengan Bearer token Supabase (mode live).
 * Route menolak permintaan tanpa sesi valid (401) dan membatasi frekuensi (429).
 */
export async function aiFetch<T>(path: '/api/ai/guard' | '/api/ai/listing' | '/api/ai/match', body: unknown): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (!isDemo) {
    const { data } = await getSupabase().auth.getSession();
    const token = data.session?.access_token;
    if (!token) throw new AiApiError('Kamu harus masuk untuk memakai fitur AI.', 401);
    headers.Authorization = `Bearer ${token}`;
  }
  const r = await fetch(path, { method: 'POST', headers, body: JSON.stringify(body) });
  const j: unknown = await r.json().catch(() => null);
  if (!r.ok) {
    const msg = (j as ApiError | null)?.error || (j as GuardVerdict | null)?.reason || `Permintaan gagal (HTTP ${r.status}).`;
    throw new AiApiError(msg, r.status);
  }
  return j as T;
}

/**
 * AI Content Guard. Kebijakan klien: FAIL-CLOSED. Bila route tidak bisa dihubungi atau error,
 * konten TIDAK disimpan dan pengguna diminta mencoba lagi (sebelumnya: diloloskan diam-diam).
 * Log moderasi dicatat oleh server (service role). Di mode demo (tanpa server DB) dicatat lokal.
 */
export async function guard(kind: 'service' | 'request', title: string, description: string, userId: string): Promise<GuardVerdict> {
  let verdict: GuardVerdict;
  try {
    verdict = await aiFetch<GuardVerdict>('/api/ai/guard', { kind, title, description });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return { ok: false, reason: `Pemeriksaan konten gagal: ${msg} Isianmu belum disimpan, silakan coba lagi.`, source: 'client' };
  }
  if (isDemo) {
    try { await insert('mod_logs', { user_id: userId, kind, title, verdict: verdict.ok ? 'APPROVED' : 'REJECTED', reason: verdict.reason || '' }); } catch { /* log demo opsional */ }
  }
  return verdict;
}
