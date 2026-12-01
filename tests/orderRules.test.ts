import { describe, expect, it } from 'vitest';
import { allowedTransitions, validateOrderUpdate, type OrderCheck } from '@/lib/orderRules';
import type { Order } from '@/lib/types';
import { BUYER, NOW, PROVIDER, STRANGER, order } from './helpers';

const ok = (r: OrderCheck): Order => { if (!r.ok) throw new Error('diharapkan lolos: ' + r.error); return r.next; };
const bad = (r: OrderCheck, re: RegExp) => { expect(r.ok).toBe(false); if (!r.ok) expect(r.error).toMatch(re); };
const DAY = 864e5;

describe('simulasi siklus hidup pesanan (cermin trigger enforce_order_lifecycle)', () => {
  it('jalur normal: AGREEMENT -> IN_PROGRESS -> DONE_WARRANTY -> CLOSED', () => {
    let o = order();
    o = ok(validateOrderUpdate(o, { provider_ok: true }, PROVIDER, NOW));
    o = ok(validateOrderUpdate(o, { status: 'IN_PROGRESS' }, PROVIDER, NOW));
    o = ok(validateOrderUpdate(o, { status: 'DONE_WARRANTY' }, PROVIDER, NOW));
    expect(o.done_at).toBe(new Date(NOW).toISOString());
    expect(o.warranty_ends_at).toBe(new Date(NOW + 14 * DAY).toISOString());
    o = ok(validateOrderUpdate(o, { status: 'CLOSED', rating: 5, review: 'mantap' }, BUYER, NOW + DAY));
    expect(o.status).toBe('CLOSED');
  });
  it('jalur klaim: DONE_WARRANTY -> CLAIM -> DONE_WARRANTY -> CLOSED', () => {
    let o = order({ status: 'DONE_WARRANTY', provider_ok: true, done_at: new Date(NOW).toISOString(), warranty_ends_at: new Date(NOW + 14 * DAY).toISOString() });
    o = ok(validateOrderUpdate(o, { status: 'CLAIM', claim_note: 'AC bocor lagi setelah 3 hari' }, BUYER, NOW + 3 * DAY));
    o = ok(validateOrderUpdate(o, { status: 'DONE_WARRANTY', claim_note: '' }, PROVIDER, NOW + 4 * DAY));
    o = ok(validateOrderUpdate(o, { status: 'CLAIM', claim_note: 'Masih bocor setelah perbaikan' }, BUYER, NOW + 5 * DAY));
    ok(validateOrderUpdate(o, { status: 'CLOSED', rating: 3 }, BUYER, NOW + 6 * DAY));
  });
  it('transisi lompat ditolak', () => {
    bad(validateOrderUpdate(order(), { status: 'CLOSED' }, BUYER, NOW), /Transisi status tidak valid: AGREEMENT -> CLOSED/);
    bad(validateOrderUpdate(order({ status: 'IN_PROGRESS', provider_ok: true }), { status: 'CLAIM', claim_note: 'xxxxxxxxxxxx' }, BUYER, NOW), /tidak valid/);
    bad(validateOrderUpdate(order({ status: 'DONE_WARRANTY', provider_ok: true }), { status: 'AGREEMENT' }, PROVIDER, NOW), /tidak valid/);
  });
  it('setiap transisi hanya oleh pihak yang berhak', () => {
    const both = order({ provider_ok: true });
    bad(validateOrderUpdate(both, { status: 'IN_PROGRESS' }, BUYER, NOW), /Hanya penyedia yang bisa memulai/);
    bad(validateOrderUpdate(order({ status: 'IN_PROGRESS', provider_ok: true }), { status: 'DONE_WARRANTY' }, BUYER, NOW), /Hanya penyedia/);
    const done = order({ status: 'DONE_WARRANTY', provider_ok: true, warranty_ends_at: new Date(NOW + DAY).toISOString() });
    bad(validateOrderUpdate(done, { status: 'CLAIM', claim_note: 'bocor lagi nih bos' }, PROVIDER, NOW), /Hanya pembeli yang bisa mengajukan klaim/);
    bad(validateOrderUpdate(done, { status: 'CLOSED', rating: 5 }, PROVIDER, NOW), /Hanya pembeli yang bisa menutup/);
    bad(validateOrderUpdate(order({ status: 'CLAIM', provider_ok: true }), { status: 'DONE_WARRANTY' }, BUYER, NOW), /Hanya penyedia/);
  });
  it('mulai mengerjakan butuh persetujuan kedua pihak', () => {
    bad(validateOrderUpdate(order(), { status: 'IN_PROGRESS' }, PROVIDER, NOW), /setelah kedua pihak/);
    ok(validateOrderUpdate(order(), { provider_ok: true, status: 'IN_PROGRESS' }, PROVIDER, NOW)); // setuju & mulai sekaligus
  });
  it('orang luar tidak bisa mengubah apa pun', () => {
    bad(validateOrderUpdate(order(), { review: 'x' }, STRANGER, NOW), /Hanya pembeli atau penyedia/);
  });
  it('persetujuan hanya oleh pemiliknya, dan final setelah keduanya setuju', () => {
    bad(validateOrderUpdate(order(), { provider_ok: true }, BUYER, NOW), /Persetujuan penyedia hanya/);
    bad(validateOrderUpdate(order({ buyer_ok: false }), { buyer_ok: true }, PROVIDER, NOW), /Persetujuan pembeli hanya/);
    bad(validateOrderUpdate(order({ provider_ok: true }), { buyer_ok: false }, BUYER, NOW), /sudah final/);
  });
  it('isi kontrak terkunci setelah kedua pihak setuju', () => {
    const both = order({ provider_ok: true });
    for (const p of [{ agreed_price: 1 }, { dp_percent: 90 }, { scope: 'lain' }, { warranty_days: 365 }, { pricing_model: 'HOURLY' as const }, { payment_terms: 'x' }, { warranty_desc: 'x' }, { title: 'x' }]) {
      bad(validateOrderUpdate(both, p, BUYER, NOW), /sudah dikunci/);
    }
  });
  it('negosiasi sebelum final: perubahan kontrak membatalkan persetujuan pihak lain', () => {
    const o = ok(validateOrderUpdate(order({ buyer_ok: true, provider_ok: false }), { agreed_price: 200000, provider_ok: true }, PROVIDER, NOW));
    expect(o.provider_ok).toBe(true);
    expect(o.buyer_ok).toBe(false);
  });
  it('identitas pesanan tidak bisa diubah', () => {
    bad(validateOrderUpdate(order(), { buyer_id: STRANGER }, BUYER, NOW), /Identitas pesanan/);
    bad(validateOrderUpdate(order(), { service_id: 's2' }, PROVIDER, NOW), /Identitas pesanan/);
  });
  it('masa garansi dihitung sistem: nilai dari klien diabaikan/ditolak', () => {
    const o = ok(validateOrderUpdate(order({ status: 'IN_PROGRESS', provider_ok: true }), { status: 'DONE_WARRANTY', warranty_ends_at: '2099-01-01T00:00:00.000Z' }, PROVIDER, NOW));
    expect(o.warranty_ends_at).toBe(new Date(NOW + 14 * DAY).toISOString());
    bad(validateOrderUpdate(o, { warranty_ends_at: '2099-01-01T00:00:00.000Z' }, BUYER, NOW), /diatur otomatis/);
  });
  it('klaim butuh masa garansi aktif & penjelasan', () => {
    const exp = order({ status: 'DONE_WARRANTY', provider_ok: true, warranty_ends_at: new Date(NOW - 1).toISOString() });
    bad(validateOrderUpdate(exp, { status: 'CLAIM', claim_note: 'AC bocor lagi setelah 3 hari' }, BUYER, NOW), /sudah berakhir/);
    const act = order({ status: 'DONE_WARRANTY', provider_ok: true, warranty_ends_at: new Date(NOW + DAY).toISOString() });
    bad(validateOrderUpdate(act, { status: 'CLAIM', claim_note: 'rusak' }, BUYER, NOW), /minimal 10 karakter/);
    bad(validateOrderUpdate(order({ status: 'DONE_WARRANTY', provider_ok: true, warranty_days: 0, warranty_ends_at: new Date(NOW).toISOString() }), { status: 'CLAIM', claim_note: 'AC bocor lagi setelah 3 hari' }, BUYER, NOW), /sudah berakhir/);
  });
  it('rating/ulasan & catatan klaim hanya pada transisinya', () => {
    const done = order({ status: 'DONE_WARRANTY', provider_ok: true, warranty_ends_at: new Date(NOW + DAY).toISOString() });
    bad(validateOrderUpdate(done, { rating: 1 }, BUYER, NOW), /Rating & ulasan hanya/);
    bad(validateOrderUpdate(done, { claim_note: 'diam-diam' }, BUYER, NOW), /Catatan klaim hanya/);
  });
  it('pesanan CLOSED terkunci total', () => {
    bad(validateOrderUpdate(order({ status: 'CLOSED', provider_ok: true, rating: 5 }), { review: 'ubah' }, BUYER, NOW), /sudah ditutup/);
  });
});

describe('allowedTransitions (tombol yang ditampilkan UI)', () => {
  it('sesuai peran & kondisi', () => {
    expect(allowedTransitions(order(), PROVIDER, NOW)).toEqual([]);
    expect(allowedTransitions(order({ provider_ok: true }), PROVIDER, NOW)).toEqual(['IN_PROGRESS']);
    expect(allowedTransitions(order({ provider_ok: true }), BUYER, NOW)).toEqual([]);
    const done = order({ status: 'DONE_WARRANTY', provider_ok: true, warranty_ends_at: new Date(NOW + DAY).toISOString() });
    expect(allowedTransitions(done, BUYER, NOW).sort()).toEqual(['CLAIM', 'CLOSED']);
    expect(allowedTransitions({ ...done, warranty_ends_at: new Date(NOW - 1).toISOString() }, BUYER, NOW)).toEqual(['CLOSED']);
    expect(allowedTransitions(done, STRANGER, NOW)).toEqual([]);
  });
});
