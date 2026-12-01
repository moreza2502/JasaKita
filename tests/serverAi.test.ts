import { describe, expect, it } from 'vitest';
import { ALL, guessItems } from '@/lib/server-ai';

describe('guessItems', () => {
  it('kata pendek (ac) dicocokkan sebagai kata utuh', () => {
    const g = guessItems('ac di rumah saya bocor dan kurang dingin, butuh cuci ac');
    expect(g[0].item).toBe('Cuci & Servis AC');
    expect(g[0].cat).toBe('Servis Elektronik');
  });
  it('mengembalikan maksimal n hasil, terurut skor menurun', () => {
    const g = guessItems('bikin website toko online dan landing page', 3);
    expect(g.length).toBeLessThanOrEqual(3);
    expect(g.map((x) => x.score)).toEqual([...g.map((x) => x.score)].sort((a, b) => b - a));
    expect(g.some((x) => x.cat === 'Website & Aplikasi')).toBe(true);
  });
  it('kata umum (stopword) & kata pendek acak tidak menghasilkan tebakan', () => {
    expect(guessItems('saya butuh jasa yang bisa untuk rumah')).toEqual([]);
    expect(guessItems('')).toEqual([]);
    expect(guessItems('ab xy zz')).toEqual([]);
  });
  it('setiap hasil adalah layanan yang benar-benar ada di taksonomi', () => {
    const valid = new Set(ALL.flatMap((c) => c.items));
    for (const q of ['servis kulkas', 'pengurusan sim dan stnk', 'les privat matematika', 'foto produk umkm']) {
      for (const h of guessItems(q)) expect(valid.has(h.item)).toBe(true);
    }
  });
  it('tidak peka huruf besar/kecil', () => {
    expect(guessItems('SERVIS KULKAS')[0].item).toBe(guessItems('servis kulkas')[0].item);
  });
});
