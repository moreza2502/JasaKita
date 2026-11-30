-- =====================================================================
-- JasaKita - PERBAIKAN "permission denied for table profiles"
-- Supabase > SQL Editor > New query > tempel > Run  (aman dijalankan berulang)
-- Proyek Supabase baru tidak lagi memberi izin tabel otomatis ke aplikasi.
-- Keamanan data tetap dijaga oleh aturan RLS di schema.sql.
-- =====================================================================
grant usage on schema public to anon, authenticated;

-- Pengunjung (belum login): hanya boleh MEMBACA data publik
grant select on public.profiles, public.services, public.requests, public.category_suggestions to anon;

-- Pengguna login: akses penuh, tetapi tiap baris tetap dibatasi aturan RLS
grant select, insert, update, delete on all tables in schema public to authenticated;
grant execute on all functions in schema public to anon, authenticated;

-- Berlaku juga untuk tabel/fungsi yang dibuat di kemudian hari
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant execute on functions to anon, authenticated;
