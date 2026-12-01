-- =====================================================================
-- JasaKita - UJI KEAMANAN v3 (HANYA untuk PostgreSQL lokal, JANGAN dijalankan di Supabase produksi)
-- Jalankan lewat: bash supabase/tests/run-local.sh   (butuh PostgreSQL 14+ lokal)
-- Skrip ini membuat data uji, lalu memeriksa RLS/trigger/RPC v3 sebagai role `authenticated`
-- dengan klaim JWT tiruan. Hasil: tabel t_results (PASS/FAIL), keluar dengan error bila ada FAIL.
-- =====================================================================
\set ON_ERROR_STOP 1
set client_min_messages = warning;

-- ---------- utilitas uji (dibuat sebagai superuser) ----------
create table if not exists public.t_results (n serial primary key, name text, ok boolean, detail text);
grant insert, select on public.t_results to authenticated, anon;
grant usage on sequence public.t_results_n_seq to authenticated, anon;

create or replace function public.t_as(uid uuid) returns void language sql as
  $$ select set_config('request.jwt.claim.sub', coalesce(uid::text, ''), false) $$;
grant execute on function public.t_as(uuid) to authenticated, anon;

-- Menjalankan SQL dan mengharapkan error yang cocok dengan pola (ILIKE)
create or replace function public.t_err(name text, q text, pat text) returns void language plpgsql as $$
begin
  begin
    execute q;
    insert into public.t_results(name, ok, detail) values (name, false, 'tidak ada error');
  exception when others then
    insert into public.t_results(name, ok, detail) values (name, sqlerrm ilike pat, sqlerrm);
  end;
end $$;
-- Menjalankan SQL yang harus berhasil
create or replace function public.t_ok(name text, q text) returns void language plpgsql as $$
begin
  execute q;
  insert into public.t_results(name, ok, detail) values (name, true, '');
exception when others then
  insert into public.t_results(name, ok, detail) values (name, false, sqlerrm);
end $$;
-- Mengevaluasi ekspresi boolean
create or replace function public.t_true(name text, q text) returns void language plpgsql as $$
declare r boolean;
begin
  execute 'select (' || q || ')::boolean' into r;
  insert into public.t_results(name, ok, detail) values (name, coalesce(r, false), case when r then '' else 'bernilai false/null' end);
exception when others then
  insert into public.t_results(name, ok, detail) values (name, false, sqlerrm);
end $$;
grant execute on function public.t_err(text, text, text), public.t_ok(text, text), public.t_true(text, text) to authenticated, anon;

-- ---------- data uji (superuser => dianggap tepercaya) ----------
truncate public.t_results;
delete from auth.users where email like '%@uji.test';
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000b1', 'buyer@uji.test',  '{"full_name":"Pembeli Uji"}'),
  ('00000000-0000-0000-0000-0000000000a1', 'prov@uji.test',   '{"full_name":"Penyedia Uji"}'),
  ('00000000-0000-0000-0000-0000000000a2', 'prov2@uji.test',  '{"full_name":"Penyedia Dua"}'),
  ('00000000-0000-0000-0000-0000000000c1', 'other@uji.test',  '{"full_name":"Orang Lain"}'),
  ('00000000-0000-0000-0000-0000000000d1', 'admin@uji.test',  '{"full_name":"Admin Uji"}');
-- trigger signup sudah membuat profil & kontak; lengkapi datanya.
-- Nomor WA diisi DULU: mengganti nomor mencabut wa_verified (trigger on_contact_phone_change).
update public.contacts set whatsapp = case id
  when '00000000-0000-0000-0000-0000000000b1' then '081211110001' when '00000000-0000-0000-0000-0000000000a1' then '081211110002'
  when '00000000-0000-0000-0000-0000000000a2' then '081211110003' else '081211110004' end
  where id in ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-0000000000c1');
update public.profiles set avatar_url = 'https://x/y.jpg', bio = 'Bio lengkap untuk uji', province = 'Jawa Barat', city = 'Kota Depok',
  district = 'Beji', social_url = 'https://ig.com/x', wa_verified = true where id in
  ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-0000000000c1');
update public.profiles set is_admin = true where id = '00000000-0000-0000-0000-0000000000d1';
-- P (a1) punya jasa aktif; P2 (a2) tidak punya jasa
insert into public.services (id, provider_id, category, title, description, price_project, warranty_days, warranty_desc, mode)
values ('00000000-0000-0000-0000-00000000e001', '00000000-0000-0000-0000-0000000000a1', 'Servis Elektronik', 'Cuci AC Uji Coba', 'Deskripsi jasa uji yang cukup panjang untuk lolos.', 150000, 14, 'Garansi ulang gratis', 'ONSITE');
insert into public.requests (id, buyer_id, title, description, category, mode, pricing_model, budget)
values ('00000000-0000-0000-0000-00000000f001', '00000000-0000-0000-0000-0000000000b1', 'Atap bocor uji', 'Atap bocor di dua titik', 'Pertukangan & Listrik', 'REMOTE', 'PROJECT', 1000000);
insert into public.bids (id, request_id, provider_id, pricing_model, price, duration, warranty_days, warranty_desc)
values ('00000000-0000-0000-0000-0000000b1d02', '00000000-0000-0000-0000-00000000f001', '00000000-0000-0000-0000-0000000000a2', 'PROJECT', 900000, '2 hari', 30, 'Garansi 30 hari bocor ulang'),
       ('00000000-0000-0000-0000-0000000b1d01', '00000000-0000-0000-0000-00000000f001', '00000000-0000-0000-0000-0000000000a1', 'PROJECT', 950000, '2 hari', 14, 'Garansi 14 hari bocor ulang');

-- =====================================================================
set role authenticated;

-- ---------- 1) KONTAK ----------
select t_as('00000000-0000-0000-0000-0000000000c1');
select t_true('contacts: orang lain tidak bisa SELECT kontak penyedia', $q$ (select count(*) from contacts where id = '00000000-0000-0000-0000-0000000000a1') = 0 $q$);
select t_true('contacts: SELECT massal hanya mengembalikan milik sendiri', $q$ (select count(*) from contacts) = 1 $q$);
select t_true('rpc: penyedia dengan jasa aktif -> nomor WA', $q$ get_contact_for_interaction('00000000-0000-0000-0000-0000000000a1') = '081211110002' $q$);
select t_true('rpc: pembeli tanpa interaksi -> NULL', $q$ get_contact_for_interaction('00000000-0000-0000-0000-0000000000b1') is null $q$);
select t_true('rpc: penawar ke permintaan orang lain -> NULL', $q$ get_contact_for_interaction('00000000-0000-0000-0000-0000000000a2') is null $q$);
select t_as('00000000-0000-0000-0000-0000000000b1');
select t_true('rpc: pemilik permintaan -> nomor penawar', $q$ get_contact_for_interaction('00000000-0000-0000-0000-0000000000a2') = '081211110003' $q$);
select t_true('contacts: pemilik bisa SELECT kontaknya', $q$ (select count(*) from contacts where id = auth.uid()) = 1 $q$);
select t_as('00000000-0000-0000-0000-0000000000d1');
select t_true('contacts: admin bisa SELECT semua', $q$ (select count(*) from contacts) >= 5 $q$);
reset role;
set role anon;
select t_as(null);
select t_err('rpc: anon tidak boleh memanggil get_contact', $q$ select get_contact_for_interaction('00000000-0000-0000-0000-0000000000a1') $q$, '%permission denied%');
reset role;
set role authenticated;

-- ---------- 2) VERIFIKASI WHATSAPP ----------
select t_as('00000000-0000-0000-0000-0000000000c1');
select t_ok('wa: pemilik boleh menurunkan wa_verified', $q$ update profiles set wa_verified = false where id = auth.uid() $q$);
select t_err('wa: pemilik TIDAK boleh menaikkan wa_verified langsung', $q$ update profiles set wa_verified = true where id = auth.uid() $q$, '%hanya bisa diubah lewat proses verifikasi%');
select t_err('wa: konfirmasi tanpa minta kode', $q$ select wa_confirm_verification('123456') $q$, '%Minta kode verifikasi dulu%');
create temp table if not exists t_code (c text);
grant all on t_code to authenticated;
select t_ok('wa: minta kode', $q$ insert into t_code select wa_start_verification() $q$);
select t_true('wa: kode 6 digit', $q$ (select c from t_code) ~ '^[0-9]{6}$' $q$);
select t_true('wa: kode salah -> false', $q$ wa_confirm_verification('99999x') = false $q$);
select t_true('wa: kode benar -> true', $q$ wa_confirm_verification((select c from t_code)) = true $q$);
select t_true('wa: profil kini terverifikasi', $q$ (select wa_verified from profiles where id = auth.uid()) $q$);
select t_ok('wa: ganti nomor', $q$ update contacts set whatsapp = '081299999999' where id = auth.uid() $q$);
select t_true('wa: ganti nomor mencabut verifikasi', $q$ not (select wa_verified from profiles where id = auth.uid()) $q$);
select t_ok('wa: minta kode lagi', $q$ select wa_start_verification() $q$);
select t_ok('wa: 5x kode salah', $q$ select wa_confirm_verification('x'), wa_confirm_verification('x'), wa_confirm_verification('x'), wa_confirm_verification('x'), wa_confirm_verification('x') $q$);
select t_err('wa: percobaan ke-6 diblokir', $q$ select wa_confirm_verification('x') $q$, '%Terlalu banyak percobaan%');
select t_err('wa: maks 5 kode per jam', $q$ select wa_start_verification(), wa_start_verification(), wa_start_verification(), wa_start_verification(), wa_start_verification() $q$, '%Terlalu banyak permintaan kode%');
select t_true('wa: tabel kode tidak bisa dibaca langsung', $q$ not has_table_privilege('wa_verifications', 'select') $q$);
reset role;
select public.t_as(null);
update public.profiles set wa_verified = true where id = '00000000-0000-0000-0000-0000000000c1'; -- pulihkan (sebagai superuser, tanpa JWT)
set role authenticated;

-- ---------- 3) PESANAN: INSERT ----------
select t_as('00000000-0000-0000-0000-0000000000b1');
select t_err('order insert: dari penawaran wajib lewat RPC', $q$ insert into orders (title, request_id, buyer_id, provider_id, pricing_model, agreed_price, payment_terms, scope, warranty_desc)
  values ('x', '00000000-0000-0000-0000-00000000f001', auth.uid(), '00000000-0000-0000-0000-0000000000a2', 'PROJECT', 1, 'lunas', 'lingkup kerja uji', 'garansi uji') $q$, '%accept_bid_and_create_order%');
select t_ok('order insert: dari jasa (nilai status dipaksa bersih)', $q$ insert into orders (id, title, service_id, buyer_id, provider_id, pricing_model, agreed_price, payment_terms, scope, warranty_days, warranty_desc, status, provider_ok, rating)
  values ('00000000-0000-0000-0000-0000000000e1', 'Cuci AC', '00000000-0000-0000-0000-00000000e001', auth.uid(), '00000000-0000-0000-0000-0000000000a1', 'PROJECT', 150000, 'lunas setelah selesai', 'cuci 2 unit AC split', 14, 'garansi 14 hari', 'CLOSED', true, 5) $q$);
select t_true('order insert: status dipaksa AGREEMENT, provider_ok false, rating null',
  $q$ (select status = 'AGREEMENT' and buyer_ok and not provider_ok and rating is null from orders where id = '00000000-0000-0000-0000-0000000000e1') $q$);
select t_err('order insert: jasa bukan milik penyedia', $q$ insert into orders (title, service_id, buyer_id, provider_id, pricing_model, agreed_price, payment_terms, scope, warranty_desc)
  values ('x', '00000000-0000-0000-0000-00000000e001', auth.uid(), '00000000-0000-0000-0000-0000000000a2', 'PROJECT', 1, 'lunas', 'lingkup kerja uji', 'garansi uji') $q$, '%bukan milik penyedia%');

-- ---------- 4) PESANAN: STATE MACHINE ----------
select t_err('order: pembeli tidak boleh set provider_ok', $q$ update orders set provider_ok = true where id = '00000000-0000-0000-0000-0000000000e1' $q$, '%Persetujuan penyedia hanya bisa diubah oleh penyedia%');
select t_ok('order: pembeli boleh ubah harga sebelum final', $q$ update orders set agreed_price = 175000 where id = '00000000-0000-0000-0000-0000000000e1' $q$);
select t_as('00000000-0000-0000-0000-0000000000a1');
select t_err('order: AGREEMENT -> CLOSED ditolak', $q$ update orders set status = 'CLOSED' where id = '00000000-0000-0000-0000-0000000000e1' $q$, '%Transisi status tidak valid%');
select t_err('order: mulai sebelum kedua pihak setuju', $q$ update orders set status = 'IN_PROGRESS' where id = '00000000-0000-0000-0000-0000000000e1' $q$, '%setelah kedua pihak menyetujui%');
select t_ok('order: penyedia menyetujui', $q$ update orders set provider_ok = true where id = '00000000-0000-0000-0000-0000000000e1' $q$);
select t_err('order: penyedia tidak boleh ubah identitas pembeli', $q$ update orders set buyer_id = '00000000-0000-0000-0000-0000000000c1' where id = '00000000-0000-0000-0000-0000000000e1' $q$, '%Identitas pesanan%');
select t_as('00000000-0000-0000-0000-0000000000b1');
select t_err('order: harga terkunci setelah kedua pihak setuju', $q$ update orders set agreed_price = 1 where id = '00000000-0000-0000-0000-0000000000e1' $q$, '%sudah dikunci%');
select t_err('order: pembeli tidak bisa memulai pengerjaan', $q$ update orders set status = 'IN_PROGRESS' where id = '00000000-0000-0000-0000-0000000000e1' $q$, '%Hanya penyedia yang bisa memulai%');
select t_err('order: persetujuan final tidak bisa dicabut', $q$ update orders set buyer_ok = false where id = '00000000-0000-0000-0000-0000000000e1' $q$, '%sudah final%');
select t_as('00000000-0000-0000-0000-0000000000a1');
select t_ok('order: AGREEMENT -> IN_PROGRESS oleh penyedia', $q$ update orders set status = 'IN_PROGRESS' where id = '00000000-0000-0000-0000-0000000000e1' $q$);
select t_ok('order: IN_PROGRESS -> DONE_WARRANTY (coba palsukan garansi 2099)', $q$ update orders set status = 'DONE_WARRANTY', done_at = now(), warranty_ends_at = '2099-01-01' where id = '00000000-0000-0000-0000-0000000000e1' $q$);
select t_true('order: masa garansi dihitung server (14 hari)', $q$ (select warranty_ends_at between now() + interval '13 days 23 hours' and now() + interval '14 days 1 hour' from orders where id = '00000000-0000-0000-0000-0000000000e1') $q$);
select t_err('order: penyedia tidak bisa mengajukan klaim', $q$ update orders set status = 'CLAIM', claim_note = 'masalah muncul lagi' where id = '00000000-0000-0000-0000-0000000000e1' $q$, '%Hanya pembeli yang bisa mengajukan klaim%');
select t_err('order: penyedia tidak bisa menutup pesanan', $q$ update orders set status = 'CLOSED', rating = 5 where id = '00000000-0000-0000-0000-0000000000e1' $q$, '%Hanya pembeli yang bisa menutup%');
select t_as('00000000-0000-0000-0000-0000000000b1');
select t_err('order: klaim tanpa penjelasan', $q$ update orders set status = 'CLAIM', claim_note = 'x' where id = '00000000-0000-0000-0000-0000000000e1' $q$, '%minimal 10 karakter%');
select t_ok('order: DONE_WARRANTY -> CLAIM oleh pembeli', $q$ update orders set status = 'CLAIM', claim_note = 'AC bocor lagi setelah 3 hari' where id = '00000000-0000-0000-0000-0000000000e1' $q$);
select t_err('order: rating di luar transisi penutupan', $q$ update orders set rating = 1 where id = '00000000-0000-0000-0000-0000000000e1' $q$, '%Rating & ulasan hanya%');
select t_as('00000000-0000-0000-0000-0000000000a1');
select t_ok('order: CLAIM -> DONE_WARRANTY oleh penyedia', $q$ update orders set status = 'DONE_WARRANTY', claim_note = '' where id = '00000000-0000-0000-0000-0000000000e1' $q$);
select t_as('00000000-0000-0000-0000-0000000000c1');
select t_ok('order: orang lain mencoba mengubah (RLS menyaring)', $q$ update orders set review = 'hack' where id = '00000000-0000-0000-0000-0000000000e1' $q$);
select t_as('00000000-0000-0000-0000-0000000000b1');
select t_true('order: ulasan tidak berubah oleh orang lain', $q$ (select review from orders where id = '00000000-0000-0000-0000-0000000000e1') = '' $q$);
select t_ok('order: DONE_WARRANTY -> CLOSED + rating oleh pembeli', $q$ update orders set status = 'CLOSED', rating = 5, review = 'mantap' where id = '00000000-0000-0000-0000-0000000000e1' $q$);
select t_true('order: statistik penyedia diperbarui trigger', $q$ (select completed_orders = 1 and rating_count = 1 and rating_sum = 5 from profiles where id = '00000000-0000-0000-0000-0000000000a1') $q$);
select t_err('order: pesanan CLOSED terkunci', $q$ update orders set review = 'ubah' where id = '00000000-0000-0000-0000-0000000000e1' $q$, '%sudah ditutup%');
select t_ok('profil: pemilik mencoba memalsukan statistik & admin', $q$ update profiles set completed_orders = 99, is_admin = true, status = 'ACTIVE' where id = auth.uid() $q$);
select t_true('profil: statistik & is_admin tetap (protect_profile)', $q$ (select completed_orders = 0 and not is_admin from profiles where id = auth.uid()) $q$);

-- ---------- 5) PENAWARAN & RPC ATOMIK ----------
select t_as('00000000-0000-0000-0000-0000000000b1');
select t_err('bid: pemilik permintaan tidak bisa mengubah harga penawaran', $q$ update bids set price = 1 where id = '00000000-0000-0000-0000-0000000b1d02' $q$, '%Hanya penyedia yang bisa mengubah penawarannya%');
select t_err('bid: status tidak bisa diubah langsung', $q$ update bids set status = 'ACCEPTED' where id = '00000000-0000-0000-0000-0000000b1d02' $q$, '%lewat penerimaan penawaran%');
select t_as('00000000-0000-0000-0000-0000000000c1');
select t_err('rpc accept: bukan pemilik permintaan', $q$ select accept_bid_and_create_order('00000000-0000-0000-0000-0000000b1d02', 900000, 'PROJECT', 30, 'DP 30 persen', 'perbaiki atap bocor dua titik', 30, 'garansi 30 hari') $q$, '%Hanya pemilik permintaan%');
select t_as('00000000-0000-0000-0000-0000000000b1');
select t_err('rpc accept: validasi DP', $q$ select accept_bid_and_create_order('00000000-0000-0000-0000-0000000b1d02', 900000, 'PROJECT', 150, 'DP 30 persen', 'perbaiki atap bocor dua titik', 30, 'garansi 30 hari') $q$, '%DP harus antara 0 sampai 100%');
select t_true('rpc accept: gagal validasi tidak meninggalkan data setengah jadi', $q$ (select status from requests where id = '00000000-0000-0000-0000-00000000f001') = 'OPEN' and (select count(*) from orders where request_id = '00000000-0000-0000-0000-00000000f001') = 0 $q$);
select t_ok('rpc accept: berhasil', $q$ select accept_bid_and_create_order('00000000-0000-0000-0000-0000000b1d02', 900000, 'PROJECT', 30, 'DP 30 persen', 'perbaiki atap bocor dua titik', 30, 'garansi 30 hari') $q$);
select t_true('rpc accept: pesanan + bid ACCEPTED + permintaan CLOSED', $q$ (select count(*) from orders where request_id = '00000000-0000-0000-0000-00000000f001') = 1
   and (select status from bids where id = '00000000-0000-0000-0000-0000000b1d02') = 'ACCEPTED'
   and (select status from requests where id = '00000000-0000-0000-0000-00000000f001') = 'CLOSED' $q$);
select t_err('rpc accept: tidak bisa double-order', $q$ select accept_bid_and_create_order('00000000-0000-0000-0000-0000000b1d01', 950000, 'PROJECT', 0, 'lunas setelah selesai', 'perbaiki atap bocor dua titik', 14, 'garansi 14 hari') $q$, '%sudah ditutup%');
select t_err('request: tidak bisa dibuka lagi setelah penawaran diterima', $q$ update requests set status = 'OPEN' where id = '00000000-0000-0000-0000-00000000f001' $q$, '%tidak bisa diubah atau dibuka kembali%');
select t_as('00000000-0000-0000-0000-0000000000a2');
select t_true('rpc: penyedia terhubung pesanan -> WA pembeli', $q$ get_contact_for_interaction('00000000-0000-0000-0000-0000000000b1') = '081211110001' $q$);

-- ---------- 6) MOD LOGS ----------
select t_err('mod_logs: klien tidak bisa menulis log moderasi', $q$ insert into mod_logs (user_id, kind, title, verdict) values (auth.uid(), 'service', 'palsu', 'APPROVED') $q$, '%row-level security%');

reset role;
-- ---------- RINGKASAN ----------
select (case when ok then 'PASS' else 'FAIL' end) as hasil, name, nullif(detail, '') as detail from public.t_results order by n;
do $$ declare f int; t int; begin
  select count(*) filter (where not ok), count(*) into f, t from public.t_results;
  raise notice '% dari % uji lulus', t - f, t;
  if f > 0 then raise exception '% uji GAGAL', f; end if;
end $$;
