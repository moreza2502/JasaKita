import 'server-only';
import { NextResponse } from 'next/server';
import type { ZodType, ZodTypeDef } from 'zod';
import { serverAnon, serverIsDemo } from './supabaseServer';
import { rateLimit } from './rateLimit';
import type { ApiError } from '../aiSchemas';

export const MAX_BODY_BYTES = 64 * 1024;
export const fail = (status: number, error: string, extra: Partial<ApiError> = {}, headers?: HeadersInit) =>
  NextResponse.json<ApiError>({ error, ...extra }, { status, headers });

/** Membaca & memvalidasi body JSON. Body rusak/salah skema => 400, terlalu besar => 413. */
export async function readJson<T>(req: Request, schema: ZodType<T, ZodTypeDef, unknown>): Promise<{ data: T } | { res: NextResponse }> {
  const len = Number(req.headers.get('content-length') || 0);
  if (len > MAX_BODY_BYTES) return { res: fail(413, 'Permintaan terlalu besar.') };
  let raw: unknown;
  try {
    const text = await req.text();
    if (text.length > MAX_BODY_BYTES) return { res: fail(413, 'Permintaan terlalu besar.') };
    raw = JSON.parse(text);
  } catch {
    return { res: fail(400, 'Body harus berupa JSON yang valid.') };
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }));
    return { res: fail(400, issues[0]?.message || 'Data tidak valid.', { issues }) };
  }
  return { data: parsed.data };
}

export function clientIp(req: Request) {
  return (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || req.headers.get('x-real-ip') || 'unknown';
}

export interface Caller { userId: string | null; token: string | null }
/**
 * Mode live: wajib Bearer token Supabase yang valid (401 bila tidak).
 * Mode demo: tidak ada akun server, pemanggil diidentifikasi lewat IP untuk rate limit.
 */
export async function requireCaller(req: Request): Promise<{ caller: Caller } | { res: NextResponse }> {
  if (serverIsDemo) return { caller: { userId: null, token: null } };
  const m = /^Bearer\s+(.+)$/i.exec(req.headers.get('authorization') || '');
  if (!m) return { res: fail(401, 'Kamu harus masuk untuk memakai fitur AI.') };
  const { data, error } = await serverAnon().auth.getUser(m[1]);
  if (error || !data.user) return { res: fail(401, 'Sesi tidak valid atau kedaluwarsa. Silakan masuk ulang.') };
  return { caller: { userId: data.user.id, token: m[1] } };
}

/** Gabungan: auth + rate limit per pengguna (atau per IP di mode demo). */
export async function guardRequest(req: Request, bucket: string, limit: number, windowMs = 60_000) {
  const auth = await requireCaller(req);
  if ('res' in auth) return auth;
  const key = `${bucket}:${auth.caller.userId || 'ip:' + clientIp(req)}`;
  const rl = rateLimit(key, limit, windowMs);
  if (!rl.ok) return { res: fail(429, `Terlalu banyak permintaan. Coba lagi dalam ${rl.retryAfter} detik.`, {}, { 'Retry-After': String(rl.retryAfter) }) };
  return auth;
}
