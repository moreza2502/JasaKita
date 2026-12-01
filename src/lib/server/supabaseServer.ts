import 'server-only';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
const service = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

/** Mode demo: Supabase belum dikonfigurasi (sama dengan logika `isDemo` di klien). */
export const serverIsDemo = !url || !anon;
export const hasServiceRole = !!url && !!service;

const opts = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };
let anonClient: SupabaseClient | null = null;
let adminClient: SupabaseClient | null = null;

/** Klien anon untuk memverifikasi access token pengguna. */
export function serverAnon(): SupabaseClient {
  if (!anonClient) anonClient = createClient(url, anon, opts);
  return anonClient;
}
/** Klien service role (melewati RLS). HANYA untuk server; null bila kunci tidak diset. */
export function serverAdmin(): SupabaseClient | null {
  if (!hasServiceRole) return null;
  if (!adminClient) adminClient = createClient(url, service, opts);
  return adminClient;
}
