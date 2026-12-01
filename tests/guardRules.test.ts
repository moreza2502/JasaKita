import { describe, expect, it } from 'vitest';
import { GUARD_RULES, checkRules, rejectMessage } from '@/lib/guardRules';

const rejected: [string, RegExp][] = [
  ['Jasa main slot gacor dijamin menang', /perjudian/],
  ['Agen TOGEL online terpercaya', /perjudian/],
  ['Jual pil koplo murah', /ilegal atau asusila/],
  ['Layanan open bo area Jakarta', /ilegal atau asusila/],
  ['Bikin ijazah palsu cepat', /pemalsuan/],
  ['Jasa hack akun Instagram', /pemalsuan/],
  ['Download aplikasi kami di bit.ly/promo', /Link singkat/],
  ['Install file app-bonus.apk', /Link singkat/],
  ['Mohon kirim kode OTP untuk verifikasi', /phishing/],
  ['Sebutkan pin atm anda', /phishing/],
  ['Wajib transfer dulu sebelum dikerjakan', /penipuan/],
  ['Investasi pasti untung 30% per bulan', /penipuan/],
  ['Program member get member', /penipuan/],
];
const accepted = [
  'Cuci & Servis AC panggilan area Depok, garansi 14 hari',
  'Jasa desain logo UMKM, revisi 3 kali',
  'Les privat matematika SMP dan SMA',
  'Pembuatan website toko online, pembayaran DP 30% lalu pelunasan',
  'Perbaikan atap bocor dan pengecatan rumah',
  'Konsultasi pajak & pelaporan SPT tahunan',
];

describe('AI Content Guard - aturan regex', () => {
  it.each(rejected)('menolak: %s', (text, reason) => {
    const hit = checkRules(text, '');
    expect(hit).not.toBeNull();
    expect(hit!.reason).toMatch(reason);
  });
  it.each(accepted)('menerima jasa legal: %s', (text) => {
    expect(checkRules(text, 'Pengerjaan rapi, komunikasi jelas, harga transparan.')).toBeNull();
  });
  it('memeriksa judul DAN deskripsi', () => {
    expect(checkRules('Jasa servis AC', 'Hubungi via t.me/joinchat/abc')).not.toBeNull();
  });
  it('kata yang hanya mengandung potongan kata terlarang tidak ikut tertolak', () => {
    expect(checkRules('Pasang kanopi taruhan', '')).toBeNull(); // bukan "taruhan bola"
    expect(checkRules('Jasa sablon kaos', 'judul desain bebas')).toBeNull(); // "judul" bukan "judi"
  });
  it('pesan penolakan seragam', () => {
    expect(rejectMessage('X.')).toBe('Ditolak: X. Silakan ubah konten lalu coba lagi.');
    expect(GUARD_RULES.length).toBe(6);
  });
});
