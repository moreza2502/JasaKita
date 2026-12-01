# Panduan Update JasaKita ke v1.4.0

## A. Ganti file proyek
1. Tutup terminal yang sedang menjalankan `npm run dev` (Ctrl + C).
2. Cadangkan folder proyek lama (mis. ganti nama jadi `jasakita-lama`).
3. Ekstrak `jasakita-v1.4.0.zip` ke folder baru, mis. `jasakita`.
4. Salin file `.env.local` dari folder lama ke folder baru (file ini sengaja TIDAK ada di zip karena berisi kunci rahasia).

## B. Install dependensi
```
cd jasakita
npm install
```

## C. Tambah variabel di `.env.local`
```
SUPABASE_SERVICE_ROLE_KEY=   # Supabase > Project Settings > API > service_role (RAHASIA)
AI_GUARD_FAIL_MODE=open      # atau closed
```
Lewati langkah C dan D jika memakai Mode Demo (tanpa Supabase).

## D. Update database Supabase (WAJIB sebelum aplikasi baru dipakai)
Supabase > SQL Editor > New query:
- Proyek lama: tempel isi `supabase/update-v3.sql` > Run.
  (Jika belum pernah menjalankan `update-v2.sql`, jalankan itu dulu.)
- Proyek baru: tempel isi `supabase/schema.sql` > Run.
Kedua file aman dijalankan ulang.

## E. Periksa & jalankan
```
npm run check   # typecheck + lint + test + build
npm run dev     # buka http://localhost:3000
```

## F. Deploy (Vercel)
Tambahkan `SUPABASE_SERVICE_ROLE_KEY` dan `AI_GUARD_FAIL_MODE` di Project Settings > Environment Variables, lalu Redeploy.
