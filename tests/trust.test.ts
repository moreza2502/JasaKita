import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ageDays, avgRating, completeness, isNew, trustScore } from '@/lib/trust';
import { NOW, daysAgo, profile } from './helpers';

beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(NOW); });
afterEach(() => { vi.useRealTimers(); });

describe('completeness', () => {
  it('profil lengkap + email valid = 100% dan boleh menerbitkan', () => {
    const c = completeness(profile(), 'budi@mail.com');
    expect(c.pct).toBe(100);
    expect(c.missing).toEqual([]);
    expect(c.canPublish).toBe(true);
  });
  it('email undefined dianggap ada (menghitung skor akun orang lain)', () => {
    expect(completeness(profile()).pct).toBe(100);
  });
  it('email kosong/tidak valid = data wajib kurang', () => {
    for (const e of ['', null, 'bukan-email', 'a@b']) {
      const c = completeness(profile(), e);
      expect(c.pct).toBe(85);
      expect(c.missing.map((m) => m.key)).toEqual(['email']);
      expect(c.canPublish).toBe(false);
    }
  });
  it('tanpa WhatsApp terverifikasi tidak bisa menerbitkan walau skor 80', () => {
    const c = completeness(profile({ wa_verified: false }), 'a@b.co');
    expect(c.pct).toBe(80);
    expect(c.canPublish).toBe(false);
    expect(c.missing.map((m) => m.key)).toEqual(['wa']);
  });
  it('semua wajib terisi tapi skor < 80 tetap ditolak', () => {
    // foto 20 + domisili 20 + WA 20 + email 15 = 75 (tanpa bio & sosial)
    const c = completeness(profile({ bio: 'pendek', social_url: '' }), 'a@b.co');
    expect(c.pct).toBe(75);
    expect(c.missing).toEqual([]);
    expect(c.canPublish).toBe(false);
  });
  it('domisili harus lengkap 3 tingkat; link sosial harus http(s)', () => {
    expect(completeness(profile({ district: '' }), 'a@b.co').missing.map((m) => m.key)).toEqual(['loc']);
    expect(completeness(profile({ social_url: 'instagram.com/x' }), 'a@b.co').pct).toBe(90);
  });
});

describe('isNew, ageDays, avgRating', () => {
  it('akun < 30 hari ditandai baru', () => {
    expect(isNew(profile({ created_at: daysAgo(29) }))).toBe(true);
    expect(isNew(profile({ created_at: daysAgo(30) }))).toBe(false);
    expect(ageDays(profile({ created_at: daysAgo(10.5) }))).toBe(10);
  });
  it('avgRating aman saat belum ada ulasan', () => {
    expect(avgRating(profile())).toBe(0);
    expect(avgRating(profile({ rating_sum: 9, rating_count: 2 }))).toBe(4.5);
  });
});

describe('trustScore', () => {
  it('maksimal 100 untuk profil lengkap, lama, banyak pesanan, rating 5', () => {
    expect(trustScore(profile({ created_at: daysAgo(500), completed_orders: 50, rating_sum: 250, rating_count: 50 }))).toBe(100);
  });
  it('akun baru tanpa riwayat hanya dari kelengkapan profil (30)', () => {
    expect(trustScore(profile({ created_at: daysAgo(0) }))).toBe(30);
  });
  it('komponen usia & pesanan dibatasi (cap) dan proporsional', () => {
    // 30 (profil) + 90/180*20=10 + 5/10*25=12.5 + 4/5*25=20 = 72.5 -> 73
    expect(trustScore(profile({ created_at: daysAgo(90), completed_orders: 5, rating_sum: 20, rating_count: 5 }))).toBe(73);
  });
  it('profil kosong menurunkan skor', () => {
    const bare = profile({ avatar_url: '', bio: '', province: '', city: '', district: '', social_url: '', wa_verified: false, created_at: daysAgo(0) });
    expect(trustScore(bare)).toBe(Math.round((15 / 100) * 30)); // hanya email (dianggap ada) = 15%
  });
});
