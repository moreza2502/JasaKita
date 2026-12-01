import type { Order, OrderStatus } from './types';

/**
 * Cermin TypeScript dari trigger SQL `enforce_order_lifecycle()` (supabase/update-v3.sql).
 * - Mode live: database yang menegakkan aturan; fungsi ini dipakai UI untuk menampilkan aksi yang sah.
 * - Mode demo: dipakai `db.patch('orders', ...)` agar aturan yang sama berlaku tanpa database.
 * Jika aturan diubah, ubah keduanya dan jalankan `npm test` + `supabase/tests/run-local.sh`.
 */
export const CONTRACT_FIELDS = ['agreed_price', 'dp_percent', 'payment_terms', 'scope', 'warranty_days', 'warranty_desc', 'pricing_model', 'title'] as const;
const IDENTITY_FIELDS = ['id', 'buyer_id', 'provider_id', 'created_at', 'service_id', 'request_id'] as const;

export type Transition = `${OrderStatus}>${OrderStatus}`;
export const TRANSITIONS: Record<string, { by: 'buyer' | 'provider'; label: string }> = {
  'AGREEMENT>IN_PROGRESS': { by: 'provider', label: 'Mulai mengerjakan' },
  'IN_PROGRESS>DONE_WARRANTY': { by: 'provider', label: 'Tandai selesai' },
  'DONE_WARRANTY>CLAIM': { by: 'buyer', label: 'Ajukan klaim garansi' },
  'CLAIM>DONE_WARRANTY': { by: 'provider', label: 'Klaim sudah ditangani' },
  'DONE_WARRANTY>CLOSED': { by: 'buyer', label: 'Tutup pesanan' },
  'CLAIM>CLOSED': { by: 'buyer', label: 'Tutup pesanan' },
};

export type OrderPatch = Partial<Omit<Order, 'id'>> & { id?: string };
export type OrderCheck = { ok: true; next: Order } | { ok: false; error: string };

const same = (a: unknown, b: unknown) => (a ?? null) === (b ?? null);
const DAY = 864e5;

/** Memvalidasi perubahan `patch` terhadap pesanan `old` oleh pengguna `actor`. */
export function validateOrderUpdate(old: Order, patch: OrderPatch, actor: string, now: number = Date.now()): OrderCheck {
  const next: Order = { ...old, ...patch } as Order;
  const isB = actor === old.buyer_id, isP = actor === old.provider_id;
  const err = (error: string): OrderCheck => ({ ok: false, error });
  if (!isB && !isP) return err('Hanya pembeli atau penyedia pesanan ini yang boleh mengubahnya.');
  if (IDENTITY_FIELDS.some((k) => !same(next[k], old[k]))) return err('Identitas pesanan (pembeli, penyedia, sumber) tidak boleh diubah.');
  if (old.status === 'CLOSED') return err('Pesanan sudah ditutup dan tidak bisa diubah lagi.');

  const bothOk = old.buyer_ok && old.provider_ok;
  if (CONTRACT_FIELDS.some((k) => !same(next[k], old[k]))) {
    if (bothOk || old.status !== 'AGREEMENT') return err('Isi kesepakatan (harga, DP, ketentuan bayar, lingkup, garansi) sudah dikunci setelah kedua pihak setuju.');
    next.buyer_ok = isB ? true : false; next.provider_ok = isP ? true : false;
  } else {
    if (next.buyer_ok !== old.buyer_ok && !isB) return err('Persetujuan pembeli hanya bisa diubah oleh pembeli.');
    if (next.provider_ok !== old.provider_ok && !isP) return err('Persetujuan penyedia hanya bisa diubah oleh penyedia.');
    if ((next.buyer_ok !== old.buyer_ok || next.provider_ok !== old.provider_ok) && (old.status !== 'AGREEMENT' || bothOk)) return err('Persetujuan kesepakatan sudah final.');
  }

  const tr = `${old.status}>${next.status}`;
  if (next.status !== old.status) {
    const rule = TRANSITIONS[tr];
    if (!rule) return err(`Transisi status tidak valid: ${old.status} -> ${next.status}.`);
    if (tr === 'AGREEMENT>IN_PROGRESS') {
      if (!isP) return err('Hanya penyedia yang bisa memulai pengerjaan.');
      if (!(next.buyer_ok && next.provider_ok)) return err('Pekerjaan baru bisa dimulai setelah kedua pihak menyetujui kesepakatan.');
    } else if (tr === 'IN_PROGRESS>DONE_WARRANTY') {
      if (!isP) return err('Hanya penyedia yang bisa menandai pekerjaan selesai.');
      next.done_at = new Date(now).toISOString();
      next.warranty_ends_at = new Date(now + next.warranty_days * DAY).toISOString();
    } else if (tr === 'DONE_WARRANTY>CLAIM') {
      if (!isB) return err('Hanya pembeli yang bisa mengajukan klaim garansi.');
      if (!old.warranty_ends_at || new Date(old.warranty_ends_at).getTime() <= now) return err('Masa garansi sudah berakhir.');
      if ((next.claim_note || '').trim().length < 10) return err('Jelaskan klaim garansi minimal 10 karakter.');
    } else if (tr === 'CLAIM>DONE_WARRANTY') {
      if (!isP) return err('Hanya penyedia yang bisa menandai klaim selesai ditangani.');
    } else if (!isB) return err('Hanya pembeli yang bisa menutup pesanan.');
  }

  if (tr !== 'IN_PROGRESS>DONE_WARRANTY' && (!same(next.done_at, old.done_at) || !same(next.warranty_ends_at, old.warranty_ends_at))) {
    return err('Waktu selesai & masa garansi diatur otomatis oleh sistem.');
  }
  if (tr !== 'DONE_WARRANTY>CLAIM' && tr !== 'CLAIM>DONE_WARRANTY' && !same(next.claim_note, old.claim_note)) {
    return err('Catatan klaim hanya bisa diisi saat mengajukan atau menyelesaikan klaim.');
  }
  if (tr !== 'DONE_WARRANTY>CLOSED' && tr !== 'CLAIM>CLOSED' && (!same(next.rating, old.rating) || !same(next.review, old.review))) {
    return err('Rating & ulasan hanya bisa diberikan saat menutup pesanan.');
  }
  return { ok: true, next };
}

/** Transisi yang boleh dilakukan `actor` sekarang (untuk menampilkan tombol yang relevan). */
export function allowedTransitions(o: Order, actor: string, now: number = Date.now()): OrderStatus[] {
  const role = actor === o.buyer_id ? 'buyer' : actor === o.provider_id ? 'provider' : null;
  if (!role) return [];
  return (Object.keys(TRANSITIONS) as string[])
    .filter((k) => k.startsWith(o.status + '>') && TRANSITIONS[k].by === role)
    .map((k) => k.split('>')[1] as OrderStatus)
    .filter((to) => {
      if (to === 'IN_PROGRESS') return o.buyer_ok && o.provider_ok;
      if (to === 'CLAIM') return !!o.warranty_ends_at && new Date(o.warranty_ends_at).getTime() > now;
      return true;
    });
}
