import { getSupabase, isDemo } from './supabase';
import { seed } from './seed';
import { validateOrderUpdate } from './orderRules';
import { MATCH_MAX_SERVICES } from './constants';
import type { Bid, JobRequest, Order, PricingModel, Profile, Row, Service, Tbl } from './types';

export type { Tbl } from './types';
type Eq<K extends Tbl> = Partial<Row<K>>;
const K = (t: string) => 'jk_' + t;
function ensure() {
  if (localStorage.getItem('jk_seed') !== 'v2') {
    const s = seed();
    (Object.keys(s) as Tbl[]).forEach((t) => localStorage.setItem(K(t), JSON.stringify(s[t])));
    localStorage.setItem('jk_seed', 'v2');
  }
}
function rd<T extends Tbl>(t: T): Row<T>[] { if (typeof window === 'undefined') return []; ensure(); return JSON.parse(localStorage.getItem(K(t)) || '[]') as Row<T>[]; }
function wr<T extends Tbl>(t: T, rows: Row<T>[]) { localStorage.setItem(K(t), JSON.stringify(rows)); }
const field = (r: object, k: string): unknown => (r as Record<string, unknown>)[k];
const matches = <T extends Tbl>(r: Row<T>, eq: Eq<T>) => Object.keys(eq).every((k) => field(r, k) === field(eq, k));
const created = (r: object) => String(field(r, 'created_at') || '');
const uid = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
export const resetDemo = () => { Object.keys(localStorage).filter((k) => k.startsWith('jk_')).forEach((k) => localStorage.removeItem(k)); };
/** Sesi demo aktif (dipakai untuk menegakkan aturan yang di mode live dijaga trigger database). */
function demoActor(): string | null {
  try { const s = localStorage.getItem('jk_session'); return s ? (JSON.parse(s) as { id: string }).id : null; } catch { return null; }
}

export async function list<T extends Tbl>(t: T, eq: Eq<T> = {}, opts: { limit?: number } = {}): Promise<Row<T>[]> {
  if (isDemo) {
    const rows = rd(t).filter((r) => matches(r, eq)).sort((a, b) => created(b).localeCompare(created(a)));
    return opts.limit ? rows.slice(0, opts.limit) : rows;
  }
  let q = getSupabase().from(t).select('*');
  for (const [k, v] of Object.entries(eq)) q = q.eq(k, v);
  if (t !== 'contacts') q = q.order('created_at', { ascending: false });
  if (opts.limit) q = q.limit(opts.limit);
  const { data, error } = await q; if (error) throw new Error(error.message); return (data || []) as Row<T>[];
}
export async function get<T extends Tbl>(t: T, id: string): Promise<Row<T> | null> {
  if (isDemo) return rd(t).find((r) => r.id === id) || null;
  const { data, error } = await getSupabase().from(t).select('*').eq('id', id).maybeSingle(); if (error) throw new Error(error.message); return data as Row<T> | null;
}
export async function insert<T extends Tbl>(t: T, row: Partial<Row<T>>): Promise<Row<T>> {
  if (isDemo) {
    let r = { id: uid(), created_at: new Date().toISOString(), ...row } as Row<T>;
    if (t === 'orders') { // cermin trigger enforce_order_insert(): pesanan baru selalu mulai bersih
      r = { ...r, status: 'AGREEMENT', buyer_ok: true, provider_ok: false, done_at: null, warranty_ends_at: null, claim_note: '', rating: null, review: '' } as Row<T>;
    }
    wr(t, [...rd(t), r]); return r;
  }
  const { data, error } = await getSupabase().from(t).insert(row as Record<string, unknown>).select().single(); if (error) throw new Error(error.message); return data as Row<T>;
}
export async function patch<T extends Tbl>(t: T, id: string, p: Partial<Row<T>>) {
  if (isDemo) {
    const rows = rd(t);
    const i = rows.findIndex((r) => r.id === id);
    if (i < 0) return;
    if (t === 'orders') { // cermin trigger enforce_order_lifecycle()
      const res = validateOrderUpdate(rows[i] as Order, p as Partial<Order>, demoActor() || '');
      if (!res.ok) throw new Error(res.error);
      rows[i] = res.next as Row<T>;
    } else rows[i] = { ...rows[i], ...p };
    wr(t, rows); return;
  }
  const { error } = await getSupabase().from(t).update(p as Record<string, unknown>).eq('id', id); if (error) throw new Error(error.message);
}
export async function upsertContact(id: string, whatsapp: string, email: string) {
  if (isDemo) {
    const old = rd('contacts').find((r) => r.id === id);
    wr('contacts', [...rd('contacts').filter((r) => r.id !== id), { id, whatsapp, email }]);
    // cermin trigger on_contact_phone_change(): ganti nomor => verifikasi dicabut
    if (old && old.whatsapp.replace(/[^0-9+]/g, '') !== whatsapp.replace(/[^0-9+]/g, '')) wr('profiles', rd('profiles').map((p) => (p.id === id ? { ...p, wa_verified: false } : p)));
    return;
  }
  const { error } = await getSupabase().from('contacts').upsert({ id, whatsapp, email }); if (error) throw new Error(error.message);
}
export async function remove(t: Tbl, id: string) {
  if (isDemo) { wr(t, rd(t).filter((r) => r.id !== id)); return; }
  const { error } = await getSupabase().from(t).delete().eq('id', id); if (error) throw new Error(error.message);
}
// Hitung baris tanpa mengunduh datanya (admin dashboard)
export async function count<T extends Tbl>(t: T, eq: Eq<T> = {}): Promise<number> {
  if (isDemo) return rd(t).filter((r) => matches(r, eq)).length;
  let q = getSupabase().from(t).select('id', { count: 'exact', head: true });
  for (const [k, v] of Object.entries(eq)) q = q.eq(k, v);
  const { count: n, error } = await q; if (error) throw new Error(error.message); return n || 0;
}

// =====================================================================
// Profil terarah: hanya mengambil profil yang benar-benar ditampilkan.
// Menggantikan profileMap() lama yang mengunduh SELURUH tabel profiles.
// Kontrak sama persis di mode demo & live.
// =====================================================================
export const PROFILE_COLS = 'id, full_name, avatar_url, bio, status, is_admin, completed_orders, rating_sum, rating_count, created_at, province, city, district, social_url, wa_verified';
export type ProfileMap = Record<string, Profile>;
export async function profilesByIds(ids: (string | null | undefined)[]): Promise<ProfileMap> {
  const uniq = Array.from(new Set(ids.filter(Boolean) as string[]));
  const m: ProfileMap = {};
  if (!uniq.length) return m;
  if (isDemo) { const set = new Set(uniq); rd('profiles').forEach((p) => { if (set.has(p.id)) m[p.id] = p; }); return m; }
  for (let i = 0; i < uniq.length; i += 100) { // potong per 100 id agar URL query tetap pendek
    const { data, error } = await getSupabase().from('profiles').select(PROFILE_COLS).in('id', uniq.slice(i, i + 100));
    if (error) throw new Error(error.message);
    ((data || []) as unknown as Profile[]).forEach((p) => (m[p.id] = p));
  }
  return m;
}

export interface Page<T> { rows: T[]; hasMore: boolean }
export const PAGE_SIZE = 12;
const lc = (s: string) => (s || '').trim().toLowerCase();

// ---- Jasa: filter dasar dijalankan di database + pagination ----
export interface ServiceQuery {
  categories?: string[]; item?: string; mode?: '' | 'ONSITE' | 'REMOTE'; tier?: '' | 'HOURLY' | 'DAILY' | 'PROJECT';
  province?: string; city?: string; district?: string; q?: string; providerId?: string; includeInactive?: boolean;
}
const TIER_COL = { HOURLY: 'price_hourly', DAILY: 'price_daily', PROJECT: 'price_project' } as const;
const words = (q?: string) => lc(q || '').split(/\s+/).filter((w) => w.length > 1);
function matchService(s: Service, f: ServiceQuery) {
  if (!f.includeInactive && !s.is_active) return false;
  if (f.providerId && s.provider_id !== f.providerId) return false;
  const cats = s.categories?.length ? s.categories : [s.category];
  if (f.item && !(s.items || []).includes(f.item)) return false;
  if (f.categories?.length && !cats.some((c) => f.categories!.includes(c))) return false;
  if (f.mode === 'ONSITE' && s.mode === 'REMOTE') return false;
  if (f.mode === 'REMOTE' && s.mode === 'ONSITE') return false;
  if (f.tier && !s[TIER_COL[f.tier]]) return false;
  // Filter lokasi hanya untuk layanan On-Site; Remote berlaku se-Indonesia
  if (s.mode !== 'REMOTE' && (f.province || f.city || f.district)) {
    if (f.province && s.province !== f.province) return false;
    if (f.city && s.city !== f.city) return false;
    if (f.district && lc(s.district) !== lc(f.district)) return false;
  }
  const h = lc(`${s.title} ${s.description} ${s.category} ${s.subcategory}`);
  return words(f.q).every((w) => h.includes(w));
}
// Nilai di dalam filter .or() PostgREST perlu dikutip bila mengandung spasi/koma/kurung
const pq = (v: string) => `"${v.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
const pgArr = (a: string[]) => `{${a.map(pq).join(',')}}`;
const likeSafe = (v: string) => v.replace(/[%_*,()"\\]/g, ' ').trim();

export async function queryServices(f: ServiceQuery, page = 0, size = PAGE_SIZE): Promise<Page<Service>> {
  if (isDemo) {
    const all = rd('services').filter((s) => matchService(s, f)).sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
    const rows = all.slice(page * size, page * size + size);
    return { rows, hasMore: all.length > (page + 1) * size };
  }
  let q = getSupabase().from('services').select('*');
  if (!f.includeInactive) q = q.eq('is_active', true);
  if (f.providerId) q = q.eq('provider_id', f.providerId);
  // Elemen array dikutip manual: supabase-js tidak mengutipnya, sehingga nama berkoma seperti
  // "Cuci Sofa, Kasur & Karpet (Sedot Tungau)" akan terpecah menjadi dua elemen.
  if (f.item) q = q.filter('items', 'cs', pgArr([f.item]));
  else if (f.categories?.length) q = q.filter('categories', 'ov', pgArr(f.categories));
  if (f.mode === 'ONSITE') q = q.neq('mode', 'REMOTE');
  if (f.mode === 'REMOTE') q = q.neq('mode', 'ONSITE');
  if (f.tier) q = q.gt(TIER_COL[f.tier], 0);
  if (f.province || f.city || f.district) {
    const conds = [f.province && `province.eq.${pq(f.province)}`, f.city && `city.eq.${pq(f.city)}`, f.district && `district.ilike.${pq(likeSafe(f.district))}`].filter(Boolean).join(',');
    q = q.or(`mode.eq.REMOTE,and(${conds})`);
  }
  for (const w of words(f.q)) {
    const v = likeSafe(w); if (!v) continue;
    q = q.or(['title', 'description', 'category', 'subcategory'].map((c) => `${c}.ilike.${pq(`*${v}*`)}`).join(','));
  }
  const from = page * size;
  const { data, error } = await q.order('created_at', { ascending: false }).range(from, from + size); // minta 1 baris ekstra untuk tahu hasMore
  if (error) throw new Error(error.message);
  const rows = (data || []) as Service[];
  return { rows: rows.slice(0, size), hasMore: rows.length > size };
}
export async function servicesByIds(ids: string[]): Promise<Service[]> {
  const uniq = Array.from(new Set(ids.filter(Boolean)));
  if (!uniq.length) return [];
  if (isDemo) return rd('services').filter((s) => uniq.includes(s.id) && s.is_active);
  const { data, error } = await getSupabase().from('services').select('*').in('id', uniq).eq('is_active', true);
  if (error) throw new Error(error.message);
  return (data || []) as Service[];
}
// Katalog ringkas untuk pencocokan AI (hanya kolom yang dibutuhkan, dibatasi)
export async function aiCatalog(limit = MATCH_MAX_SERVICES) {
  type Row = Pick<Service, 'id' | 'title' | 'categories' | 'items' | 'tags' | 'mode' | 'city' | 'provider_id'>;
  let rows: Row[];
  if (isDemo) rows = rd('services').filter((s) => s.is_active).slice(0, limit);
  else {
    const { data, error } = await getSupabase().from('services').select('id, title, categories, items, tags, mode, city, provider_id').eq('is_active', true).order('created_at', { ascending: false }).limit(limit);
    if (error) throw new Error(error.message); rows = (data || []) as Row[];
  }
  return rows.map(({ id, title, categories, items, tags, mode, city, provider_id }) => ({ id, title, categories, items, tags, mode, city, provider_id }));
}

// ---- Permintaan: filter di database + pagination ----
export interface RequestQuery { status?: 'OPEN' | 'CLOSED'; category?: string; buyerId?: string }
export async function queryRequests(f: RequestQuery, page = 0, size = PAGE_SIZE): Promise<Page<JobRequest>> {
  if (isDemo) {
    const all = rd('requests').filter((r) => (!f.status || r.status === f.status) && (!f.category || r.category === f.category) && (!f.buyerId || r.buyer_id === f.buyerId))
      .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
    return { rows: all.slice(page * size, page * size + size), hasMore: all.length > (page + 1) * size };
  }
  let q = getSupabase().from('requests').select('*');
  if (f.status) q = q.eq('status', f.status);
  if (f.category) q = q.eq('category', f.category);
  if (f.buyerId) q = q.eq('buyer_id', f.buyerId);
  const from = page * size;
  const { data, error } = await q.order('created_at', { ascending: false }).range(from, from + size);
  if (error) throw new Error(error.message);
  const rows = (data || []) as JobRequest[];
  return { rows: rows.slice(0, size), hasMore: rows.length > size };
}
// Semua pesanan milik pengguna (sebagai pembeli DAN penyedia) dalam satu kali muat
export async function myOrders(uid: string): Promise<{ buyer: Order[]; provider: Order[] }> {
  const [buyer, provider] = await Promise.all([list('orders', { buyer_id: uid }), list('orders', { provider_id: uid })]);
  return { buyer, provider };
}
// Daftar profil berhalaman (khusus admin)
export async function queryProfiles(page = 0, size = 20): Promise<Page<Profile>> {
  if (isDemo) {
    const all = rd('profiles').sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
    return { rows: all.slice(page * size, page * size + size), hasMore: all.length > (page + 1) * size };
  }
  const from = page * size;
  const { data, error } = await getSupabase().from('profiles').select(PROFILE_COLS).order('created_at', { ascending: false }).range(from, from + size);
  if (error) throw new Error(error.message);
  const rows = (data || []) as unknown as Profile[];
  return { rows: rows.slice(0, size), hasMore: rows.length > size };
}
export async function suspendUser(id: string) {
  await patch('profiles', id, { status: 'SUSPENDED' });
  for (const s of await list('services', { provider_id: id })) await patch('services', s.id, { is_active: false });
}
export async function restoreUser(id: string) {
  await patch('profiles', id, { status: 'ACTIVE' });
  for (const s of await list('services', { provider_id: id })) await patch('services', s.id, { is_active: true });
}
// Admin memvalidasi laporan; >= 3 laporan valid => SUSPENDED otomatis
export async function validateReport(reportId: string, targetId: string) {
  await patch('reports', reportId, { status: 'VALID' });
  const valid = (await list('reports', { target_id: targetId })).filter((r) => r.status === 'VALID');
  if (valid.length >= 3) await suspendUser(targetId);
  return valid.length;
}
// Tutup pesanan + statistik penyedia (di Supabase statistik dihitung oleh trigger SQL)
export async function closeOrder(o: Order, rating: number, review: string) {
  await patch('orders', o.id, { status: 'CLOSED', rating, review });
  if (isDemo) {
    const p = await get('profiles', o.provider_id);
    if (p) await patch('profiles', p.id, { completed_orders: p.completed_orders + 1, rating_sum: p.rating_sum + rating, rating_count: p.rating_count + 1 });
  }
}

// =====================================================================
// RPC v3 (supabase/update-v3.sql). Mode demo memakai padanan lokal dengan aturan yang sama.
// =====================================================================
const digits = (s: string) => (s || '').replace(/[^0-9+]/g, '');

/**
 * Nomor WhatsApp pihak lain, HANYA bila ada interaksi sah (jasa aktif, penawaran ke permintaanmu,
 * atau terhubung pesanan). Tabel `contacts` tidak lagi bisa dibaca langsung oleh pengguna lain.
 */
export async function getContactForInteraction(targetId: string, me: string): Promise<string | null> {
  if (isDemo) {
    const ok = targetId === me
      || rd('services').some((s) => s.provider_id === targetId && s.is_active && rd('profiles').find((p) => p.id === targetId)?.status === 'ACTIVE')
      || rd('bids').some((b) => b.provider_id === targetId && rd('requests').find((r) => r.id === b.request_id)?.buyer_id === me)
      || rd('orders').some((o) => (o.buyer_id === me && o.provider_id === targetId) || (o.provider_id === me && o.buyer_id === targetId));
    return ok ? rd('contacts').find((c) => c.id === targetId)?.whatsapp || null : null;
  }
  const { data, error } = await getSupabase().rpc('get_contact_for_interaction', { target_id: targetId });
  if (error) throw new Error(error.message);
  return (data as string | null) || null;
}

// ---- Verifikasi WhatsApp (self-confirmation MVP; lihat catatan risiko di update-v3.sql) ----
interface DemoWa { uid: string; code: string; phone: string; exp: number; attempts: number }
const DEMO_WA = 'jk_wa_verification';
/** Membuat kode 6 digit di server (live) yang terikat ke nomor tersimpan, berlaku 15 menit. */
export async function waStartVerification(me: string): Promise<string> {
  if (isDemo) {
    const phone = digits(rd('contacts').find((c) => c.id === me)?.whatsapp || '');
    if (!/^(\+?62|0)8\d{7,12}$/.test(phone)) throw new Error('Simpan nomor WhatsApp yang valid di profil dulu.');
    const code = String(Math.floor(100000 + Math.random() * 900000));
    localStorage.setItem(DEMO_WA, JSON.stringify({ uid: me, code, phone, exp: Date.now() + 15 * 60e3, attempts: 0 } satisfies DemoWa));
    return code;
  }
  const { data, error } = await getSupabase().rpc('wa_start_verification');
  if (error) throw new Error(error.message);
  return String(data ?? '');
}
/** true bila kode cocok (server lalu menyetel wa_verified = true). */
export async function waConfirmVerification(me: string, code: string): Promise<boolean> {
  if (isDemo) {
    const raw = localStorage.getItem(DEMO_WA);
    const v = raw ? (JSON.parse(raw) as DemoWa) : null;
    if (!v || v.uid !== me) throw new Error('Minta kode verifikasi dulu.');
    if (v.exp < Date.now()) throw new Error('Kode sudah kedaluwarsa. Minta kode baru.');
    if (v.attempts >= 5) throw new Error('Terlalu banyak percobaan. Minta kode baru.');
    if (digits(rd('contacts').find((c) => c.id === me)?.whatsapp || '') !== v.phone) throw new Error('Nomor WhatsApp berubah setelah kode dibuat. Minta kode baru.');
    if (code.trim() !== v.code) { localStorage.setItem(DEMO_WA, JSON.stringify({ ...v, attempts: v.attempts + 1 })); return false; }
    wr('profiles', rd('profiles').map((p) => (p.id === me ? { ...p, wa_verified: true } : p)));
    localStorage.removeItem(DEMO_WA);
    return true;
  }
  const { data, error } = await getSupabase().rpc('wa_confirm_verification', { p_code: code.trim() });
  if (error) throw new Error(error.message);
  return data === true;
}

// ---- Terima penawaran: buat pesanan + bid ACCEPTED + permintaan CLOSED secara ATOMIK ----
export interface AcceptBidInput {
  bidId: string; agreedPrice: number; pricingModel: PricingModel; dpPercent: number;
  paymentTerms: string; scope: string; warrantyDays: number; warrantyDesc: string;
}
export async function acceptBidAndCreateOrder(me: string, x: AcceptBidInput): Promise<string> {
  if (isDemo) {
    // Satu thread + localStorage: validasi dulu, baru tulis semuanya (tidak ada status setengah jadi)
    const b = rd('bids').find((y) => y.id === x.bidId);
    if (!b) throw new Error('Penawaran tidak ditemukan.');
    const r = rd('requests').find((y) => y.id === b.request_id);
    if (!r || r.buyer_id !== me) throw new Error('Hanya pemilik permintaan yang bisa menerima penawaran.');
    if (r.status !== 'OPEN') throw new Error('Permintaan ini sudah ditutup; penawaran lain mungkin sudah diterima.');
    if (b.status !== 'PENDING') throw new Error('Penawaran ini sudah diproses.');
    if (rd('orders').some((o) => o.request_id === r.id)) throw new Error('Permintaan ini sudah punya pesanan.');
    if (!(x.agreedPrice > 0)) throw new Error('Harga yang disepakati harus lebih dari 0.');
    if (!(x.dpPercent >= 0 && x.dpPercent <= 100)) throw new Error('DP harus antara 0 sampai 100%.');
    const o: Order = {
      id: uid(), created_at: new Date().toISOString(), title: r.title, service_id: null, request_id: r.id, buyer_id: me, provider_id: b.provider_id,
      pricing_model: x.pricingModel, agreed_price: x.agreedPrice, dp_percent: x.dpPercent, payment_terms: x.paymentTerms.trim(), scope: x.scope.trim(),
      warranty_days: x.warrantyDays, warranty_desc: x.warrantyDesc.trim(), status: 'AGREEMENT', buyer_ok: true, provider_ok: false,
      done_at: null, warranty_ends_at: null, claim_note: '', rating: null, review: '',
    };
    wr('orders', [...rd('orders'), o]);
    wr('bids', rd('bids').map((y): Bid => (y.id === b.id ? { ...y, status: 'ACCEPTED' } : y)));
    wr('requests', rd('requests').map((y): JobRequest => (y.id === r.id ? { ...y, status: 'CLOSED' } : y)));
    return o.id;
  }
  const { data, error } = await getSupabase().rpc('accept_bid_and_create_order', {
    p_bid_id: x.bidId, p_agreed_price: x.agreedPrice, p_pricing_model: x.pricingModel, p_dp_percent: x.dpPercent,
    p_payment_terms: x.paymentTerms, p_scope: x.scope, p_warranty_days: x.warrantyDays, p_warranty_desc: x.warrantyDesc,
  });
  if (error) throw new Error(error.message);
  return String(data);
}
