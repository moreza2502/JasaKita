import { describe, expect, it } from 'vitest';
import { errMsg, friendlyError, rp, tiers, waLink, warrantyLabel } from '@/lib/format';
import type { Service } from '@/lib/types';

describe('rp', () => {
  it('format rupiah dengan pemisah ribuan id-ID & pembulatan', () => {
    expect(rp(1500000)).toBe('Rp 1.500.000');
    expect(rp(0)).toBe('Rp 0');
    expect(rp(999.6)).toBe('Rp 1.000');
  });
  it('null/undefined menjadi tanda strip', () => {
    expect(rp(null)).toBe('-');
    expect(rp(undefined)).toBe('-');
  });
});

describe('waLink', () => {
  it('awalan 0 diganti 62 dan karakter non-digit dibuang', () => {
    expect(waLink('0812-3456 7890', 'Halo')).toBe('https://wa.me/6281234567890?text=Halo');
    expect(waLink('+62 812 345', '')).toBe('https://wa.me/62812345?text=');
  });
  it('teks di-encode aman untuk URL', () => {
    expect(waLink('62812', 'Jasa "AC" & cat\nbaris 2')).toBe('https://wa.me/62812?text=' + encodeURIComponent('Jasa "AC" & cat\nbaris 2'));
  });
});

describe('tiers & warrantyLabel', () => {
  const base = { price_hourly: null, price_daily: null, price_project: null } as unknown as Service;
  it('hanya model harga yang diisi, urutan jam > hari > proyek', () => {
    expect(tiers({ ...base, price_project: 500000, price_hourly: 50000 })).toEqual([{ pm: 'HOURLY', price: 50000 }, { pm: 'PROJECT', price: 500000 }]);
    expect(tiers(base)).toEqual([]);
  });
  it('label garansi', () => {
    expect(warrantyLabel(0)).toBe('Tanpa Garansi');
    expect(warrantyLabel(-1)).toBe('Tanpa Garansi');
    expect(warrantyLabel(14)).toBe('Garansi 14 Hari');
  });
});

describe('friendlyError', () => {
  it('memetakan error teknis Supabase ke petunjuk', () => {
    expect(friendlyError('new row violates row-level security policy for table "services"')).toMatch(/aturan keamanan/);
    expect(friendlyError('permission denied for table orders')).toMatch(/fix-grants\.sql/);
    expect(friendlyError("Could not find the 'items' column of 'services' in the schema cache")).toMatch(/update-v2\.sql/);
    expect(friendlyError('duplicate key value violates unique constraint "reports_reporter_id_target_id_key"')).toBe('Data ini sudah pernah dikirim.');
  });
  it('RPC v3 belum dipasang diarahkan ke update-v3.sql', () => {
    expect(friendlyError('Could not find the function public.get_contact_for_interaction(target_id) in the schema cache')).toMatch(/update-v3\.sql/);
  });
  it('pesan dari trigger v3 (Bahasa Indonesia) diteruskan apa adanya', () => {
    const m = 'Transisi status tidak valid: AGREEMENT -> CLOSED.';
    expect(friendlyError(m)).toBe(m);
  });
  it('errMsg aman untuk nilai catch bertipe unknown', () => {
    expect(errMsg(new Error('x'))).toBe('x');
    expect(errMsg('teks')).toBe('teks');
    expect(errMsg({})).toBe('Terjadi kesalahan.');
  });
});
