// Aturan deterministik AI Content Guard. Selalu dijalankan di server SEBELUM Gemini (fail-closed:
// konten yang cocok dengan aturan ini SELALU ditolak, apa pun status layanan AI).
export interface RuleHit { reason: string }

export const GUARD_RULES: readonly [RegExp, string][] = [
  [/\b(judi|slot gacor|togel|casino|poker online|judol|taruhan bola)\b/i, 'Konten terkait perjudian tidak diperbolehkan di JasaKita.'],
  [/\b(narkoba|sabu|ganja|pil koplo|obat terlarang|prostitusi|open bo|escort|esek)/i, 'Layanan ilegal atau asusila tidak diperbolehkan di JasaKita.'],
  [/\b(ijazah palsu|ktp palsu|dokumen palsu|carding|kartu kredit curian|hack akun|bobol|senjata api|pinjol ilegal)\b/i, 'Layanan pemalsuan, peretasan, atau kegiatan ilegal tidak diperbolehkan.'],
  [/\b(bit\.ly|tinyurl|cutt\.ly|t\.me\/joinchat|\.apk\b|\.xyz\/login)/i, 'Link singkat/mencurigakan atau file APK tidak diperbolehkan karena berisiko phishing.'],
  [/(kirim|berikan|minta)\s+(kode\s+)?otp|password\s+(anda|kamu)|pin\s+atm|data\s+kartu\s+kredit/i, 'Konten meminta data sensitif (OTP/PIN/password) terindikasi phishing.'],
  [/(transfer|bayar)\s+(penuh\s+)?(dulu|di muka)|investasi\s+(pasti\s+)?untung|profit\s+pasti|modal\s+kecil\s+untung\s+besar|member\s+get\s+member/i, 'Konten terindikasi penipuan (minta transfer di muka / janji untung pasti).'],
];

export const rejectMessage = (reason: string) => `Ditolak: ${reason} Silakan ubah konten lalu coba lagi.`;

/** Mengembalikan pelanggaran pertama, atau null bila lolos semua aturan. */
export function checkRules(title: string, description: string): RuleHit | null {
  const text = `${title || ''}\n${description || ''}`;
  for (const [re, reason] of GUARD_RULES) if (re.test(text)) return { reason };
  return null;
}
