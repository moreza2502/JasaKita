# JasaKita - Marketplace Jasa Tanpa Komisi (PWA)

Next.js 14 (App Router) + TypeScript + Tailwind CSS, Supabase (gratis) dan Google Gemini (gratis).

## Jalankan cepat (Mode Demo, tanpa akun apa pun)
1. Install Node.js LTS dari https://nodejs.org
2. Di folder proyek: `npm install` lalu `npm run dev`
3. Buka http://localhost:3000

Mode demo otomatis aktif jika `.env.local` tidak ada / kosong: data contoh Indonesia, AI simulasi, data disimpan di browser.

Akun demo: `demo@jasakita.id / demo1234` (pembeli, profil 60%), `budi@jasakita.id / demo1234` (penyedia 100%), `admin@jasakita.id / admin1234` (admin).

## Mode Live (Supabase + Gemini)
1. Salin `.env.example` menjadi `.env.local`, isi variabelnya (termasuk `SUPABASE_SERVICE_ROLE_KEY`, rahasia server).
2. Supabase SQL Editor:
   - **Instalasi baru:** jalankan seluruh `supabase/schema.sql` (sudah memuat v2 + v3).
   - **Sudah pakai versi lama:** jalankan `supabase/update-v2.sql` (bila belum), lalu `supabase/update-v3.sql`. Keduanya aman dijalankan ulang.
3. Supabase > Authentication > Providers > Google: aktifkan (butuh Client ID/Secret dari Google Cloud Console, gratis). Tambahkan Redirect URL aplikasi di Authentication > URL Configuration.
4. (Disarankan saat uji coba) Authentication > Providers > Email: matikan "Confirm email".
5. Daftar di aplikasi, lalu jalankan SQL di baris terakhir `schema.sql` untuk menjadikan dirimu admin.
6. Restart `npm run dev`.

## Uji PWA / Install
`npm run build && npm start` (service worker hanya aktif di mode produksi). Android: banner "Install Aplikasi". iPhone: Safari > Bagikan > Tambahkan ke Layar Utama. Install via HP butuh HTTPS (deploy ke Vercel/Cloudflare Pages).

## Deploy gratis (Vercel)
Upload proyek ke GitHub, import di vercel.com, tambahkan environment variable dari `.env.example` (tandai `SUPABASE_SERVICE_ROLE_KEY` & `GEMINI_API_KEY` sebagai rahasia), Deploy.

## Pemeriksaan kualitas
- `npm run check` = `typecheck` + `lint` + `test` + `build` (semua harus lolos tanpa flag ignore).
- `npm test` menjalankan unit test (vitest): Trust Score, format, tebakan layanan, aturan AI Guard, API routes, state machine pesanan, sinkronisasi SQL.
- `npm run test:sql` menguji RLS/trigger/RPC di PostgreSQL **lokal** (butuh `psql`; bukan untuk Supabase produksi).

## Catatan keamanan
- **Kontak (WhatsApp & email)** hanya bisa dibaca pemiliknya/admin. Nomor pihak lain diambil lewat RPC `get_contact_for_interaction()` dan hanya diberikan bila ada interaksi sah: penyedia punya jasa aktif, penyedia menawar permintaanmu, atau kalian terhubung dalam pesanan.
- **Verifikasi WhatsApp** dilakukan lewat RPC server (`wa_start_verification` / `wa_confirm_verification`): kode di-hash, berlaku 15 menit, maks. 5 percobaan & 5 kode/jam; mengganti nomor otomatis mencabut status terverifikasi. Kolom `wa_verified` dikunci trigger dan tidak bisa diset langsung lewat API. **Risiko yang diterima (MVP):** ini verifikasi mandiri (*self-confirmation*): kode dikembalikan ke pengguna lalu dikirim ke nomornya sendiri, jadi BELUM membuktikan kepemilikan nomor seperti OTP. Untuk OTP sungguhan, ubah `wa_start_verification()` agar mengirim kode lewat WhatsApp Business API di server dan tidak mengembalikannya (klien tidak perlu diubah).
- **Pesanan** dijaga trigger `enforce_order_lifecycle()`: isi kontrak terkunci setelah kedua pihak setuju, persetujuan hanya oleh pemiliknya, transisi status hanya yang sah dan oleh pihak yang berhak, masa garansi dihitung server, rating hanya saat menutup pesanan.
- **Menerima penawaran** berlangsung atomik lewat RPC `accept_bid_and_create_order()` (pesanan + penawaran ACCEPTED + permintaan CLOSED dalam satu transaksi; double-order dicegah kunci baris dan indeks unik).
- **API AI** (`/api/ai/*`) memvalidasi input dengan zod (payload rusak = 400), mewajibkan sesi Supabase (Bearer token) di mode live, dan dibatasi per pengguna (in-memory; untuk banyak instance serverless gunakan penyimpanan bersama seperti Upstash Redis).
- **AI Content Guard:** aturan regex selalu dijalankan di server (fail-closed). Bila Gemini tidak tersedia, perilaku mengikuti `AI_GUARD_FAIL_MODE`. Klien bersifat fail-closed: bila route tidak bisa dihubungi, konten tidak disimpan. Log `mod_logs` ditulis server dengan service role; klien tidak bisa lagi menulisnya. **Batas yang tersisa:** pemeriksaan ini mencatat & memandu pengguna jujur, tetapi pengguna teknis masih bisa memasukkan listing langsung lewat API Supabase tanpa melewati guard. Untuk penegakan penuh, pindahkan pembuatan listing ke route server.
- Gerbang profil 80% dipaksa di database (RLS), bukan hanya di UI.
- Data wilayah di `src/lib/locations.ts` memuat 38 provinsi dan seluruh kabupaten/kota; kecamatan tersedia untuk kota/kabupaten besar, sisanya diketik manual. Untuk data resmi lengkap, impor dataset Kemendagri/BPS.
- Kategori jasa 3 tingkat ada di `src/lib/constants.ts`. Admin bisa menyetujui usulan atau menambah kategori dari menu Admin > Kategori.
- Data wajib untuk menerbitkan jasa/penawaran/permintaan/kesepakatan: foto, WhatsApp terkonfirmasi, domisili, email, dan skor profil >= 80%.
