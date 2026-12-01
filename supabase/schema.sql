-- =====================================================================
-- JasaKita - Skema Supabase (PostgreSQL + Auth + Storage + RLS)
-- Cara pakai: Supabase Dashboard > SQL Editor > New query > tempel semua > Run
-- =====================================================================
create extension if not exists pgcrypto;

-- ---------- TABEL ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  avatar_url text not null default '',
  bio text not null default '',
  province text not null default '', city text not null default '', district text not null default '',
  social_url text not null default '',
  wa_verified boolean not null default false,
  status text not null default 'ACTIVE' check (status in ('ACTIVE','SUSPENDED')),
  is_admin boolean not null default false,
  completed_orders int not null default 0,
  rating_sum int not null default 0,
  rating_count int not null default 0,
  created_at timestamptz not null default now()
);

-- Nomor WhatsApp & email dipisah dari profil publik: hanya pemilik/admin yang bisa membaca langsung
create table if not exists public.contacts (
  id uuid primary key references public.profiles(id) on delete cascade,
  whatsapp text not null default ''
);

create table if not exists public.services (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.profiles(id) on delete cascade,
  category text not null, subcategory text not null default '',
  title text not null check (char_length(title) between 8 and 120),
  description text not null check (char_length(description) >= 30),
  price_hourly bigint check (price_hourly > 0), price_daily bigint check (price_daily > 0), price_project bigint check (price_project > 0),
  warranty_days int not null default 0 check (warranty_days between 0 and 365),
  warranty_desc text not null check (char_length(warranty_desc) >= 10),
  mode text not null check (mode in ('ONSITE','REMOTE','BOTH')),
  province text not null default '', city text not null default '', district text not null default '',
  tags text[] not null default '{}',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  check (price_hourly is not null or price_daily is not null or price_project is not null)
);

create table if not exists public.requests (
  id uuid primary key default gen_random_uuid(),
  buyer_id uuid not null references public.profiles(id) on delete cascade,
  title text not null, description text not null, category text not null,
  mode text not null check (mode in ('ONSITE','REMOTE','BOTH')),
  province text not null default '', city text not null default '', district text not null default '',
  pricing_model text not null check (pricing_model in ('HOURLY','DAILY','PROJECT')),
  budget bigint not null check (budget > 0),
  status text not null default 'OPEN' check (status in ('OPEN','CLOSED')),
  created_at timestamptz not null default now()
);

create table if not exists public.bids (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.requests(id) on delete cascade,
  provider_id uuid not null references public.profiles(id) on delete cascade,
  pricing_model text not null check (pricing_model in ('HOURLY','DAILY','PROJECT')),
  price bigint not null check (price > 0),
  duration text not null default '',
  warranty_days int not null default 0, warranty_desc text not null check (char_length(warranty_desc) >= 10),
  note text not null default '',
  status text not null default 'PENDING' check (status in ('PENDING','ACCEPTED')),
  created_at timestamptz not null default now(),
  unique (request_id, provider_id)
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  service_id uuid references public.services(id) on delete set null,
  request_id uuid references public.requests(id) on delete set null,
  buyer_id uuid not null references public.profiles(id) on delete cascade,
  provider_id uuid not null references public.profiles(id) on delete cascade,
  pricing_model text not null check (pricing_model in ('HOURLY','DAILY','PROJECT')),
  agreed_price bigint not null check (agreed_price > 0),
  dp_percent int not null default 0 check (dp_percent between 0 and 100),
  payment_terms text not null, scope text not null,
  warranty_days int not null default 0, warranty_desc text not null,
  status text not null default 'AGREEMENT' check (status in ('AGREEMENT','IN_PROGRESS','DONE_WARRANTY','CLAIM','CLOSED')),
  buyer_ok boolean not null default false, provider_ok boolean not null default false,
  done_at timestamptz, warranty_ends_at timestamptz,
  claim_note text not null default '',
  rating int check (rating between 1 and 5), review text not null default '',
  created_at timestamptz not null default now(),
  check (buyer_id <> provider_id)
);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  target_id uuid not null references public.profiles(id) on delete cascade,
  reason text not null, evidence text not null check (char_length(evidence) >= 15),
  status text not null default 'PENDING' check (status in ('PENDING','VALID','REJECTED')),
  created_at timestamptz not null default now(),
  unique (reporter_id, target_id)
);

create table if not exists public.mod_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  kind text not null check (kind in ('service','request')),
  title text not null,
  verdict text not null check (verdict in ('APPROVED','REJECTED')),
  reason text not null default '',
  created_at timestamptz not null default now()
);

-- ---------- INDEKS ----------
create index if not exists idx_services_category on public.services(category);
create index if not exists idx_services_loc on public.services(province, city, district);
create index if not exists idx_services_active on public.services(is_active, created_at desc);
create index if not exists idx_services_provider on public.services(provider_id);
create index if not exists idx_requests_status on public.requests(status, created_at desc);
create index if not exists idx_bids_request on public.bids(request_id);
create index if not exists idx_orders_buyer on public.orders(buyer_id);
create index if not exists idx_orders_provider on public.orders(provider_id);
create index if not exists idx_reports_target on public.reports(target_id, status);

-- ---------- FUNGSI BANTU ----------
create or replace function public.is_admin() returns boolean
language sql security definer stable set search_path = public as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false)
$$;

-- Kelengkapan profil (0-100): foto, nama+bio, domisili, WA terkonfirmasi, link sosial
create or replace function public.profile_pct(uid uuid) returns int
language sql security definer stable set search_path = public as $$
  select coalesce((select
      (case when avatar_url <> '' then 20 else 0 end)
    + (case when full_name <> '' and char_length(bio) >= 10 then 20 else 0 end)
    + (case when province <> '' and city <> '' and district <> '' then 20 else 0 end)
    + (case when wa_verified then 20 else 0 end)
    + (case when social_url ~* '^https?://.+\..+' then 20 else 0 end)
    from public.profiles where id = uid), 0)
$$;

-- ---------- TRIGGER ----------
-- 1) Profil otomatis dibuat saat user mendaftar (email atau Google)
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', ''))
  on conflict do nothing;
  insert into public.contacts (id) values (new.id) on conflict do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- 2) Pengguna biasa tidak boleh mengubah status/admin/statistik miliknya sendiri
create or replace function public.protect_profile() returns trigger
language plpgsql as $$
begin
  if coalesce(current_setting('jk.bypass', true), '') = '1' or public.is_admin() or auth.uid() is null then
    return new;
  end if;
  new.is_admin := old.is_admin; new.status := old.status;
  new.completed_orders := old.completed_orders; new.rating_sum := old.rating_sum;
  new.rating_count := old.rating_count; new.created_at := old.created_at;
  return new;
end $$;
drop trigger if exists trg_protect_profile on public.profiles;
create trigger trg_protect_profile before update on public.profiles for each row execute function public.protect_profile();

-- 3) Pesanan ditutup => statistik & rating penyedia diperbarui
create or replace function public.on_order_closed() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'CLOSED' and old.status <> 'CLOSED' then
    perform set_config('jk.bypass', '1', true);
    update public.profiles set
      completed_orders = completed_orders + 1,
      rating_sum = rating_sum + coalesce(new.rating, 0),
      rating_count = rating_count + (case when new.rating is not null then 1 else 0 end)
    where id = new.provider_id;
    perform set_config('jk.bypass', '', true);
  end if;
  return new;
end $$;
drop trigger if exists trg_order_closed on public.orders;
create trigger trg_order_closed after update on public.orders for each row execute function public.on_order_closed();

-- 4) >= 3 laporan VALID => akun SUSPENDED + semua listing disembunyikan
create or replace function public.on_report_validated() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'VALID' and old.status <> 'VALID'
     and (select count(*) from public.reports where target_id = new.target_id and status = 'VALID') >= 3 then
    perform set_config('jk.bypass', '1', true);
    update public.profiles set status = 'SUSPENDED' where id = new.target_id;
    update public.services set is_active = false where provider_id = new.target_id;
    perform set_config('jk.bypass', '', true);
  end if;
  return new;
end $$;
drop trigger if exists trg_report_validated on public.reports;
create trigger trg_report_validated after update on public.reports for each row execute function public.on_report_validated();

-- ---------- ROW LEVEL SECURITY ----------
alter table public.profiles enable row level security;
alter table public.contacts enable row level security;
alter table public.services enable row level security;
alter table public.requests enable row level security;
alter table public.bids enable row level security;
alter table public.orders enable row level security;
alter table public.reports enable row level security;
alter table public.mod_logs enable row level security;

-- profiles: publik bisa baca (tanpa nomor WA); hanya pemilik/admin yang mengubah
create policy profiles_read on public.profiles for select using (true);
create policy profiles_update on public.profiles for update using (id = auth.uid() or public.is_admin());

-- contacts: hanya PEMILIK/ADMIN yang bisa SELECT. Nomor WA orang lain diambil lewat RPC
-- get_contact_for_interaction() (lihat bagian v3) dengan syarat interaksi yang sah.
create policy contacts_read on public.contacts for select to authenticated using (id = auth.uid() or public.is_admin());
create policy contacts_insert on public.contacts for insert to authenticated with check (id = auth.uid());
create policy contacts_update on public.contacts for update to authenticated using (id = auth.uid());

-- services: tayang bila aktif; menerbitkan butuh profil >= 80% & akun ACTIVE
create policy services_read on public.services for select using (is_active or provider_id = auth.uid() or public.is_admin());
create policy services_insert on public.services for insert to authenticated
  with check (provider_id = auth.uid() and public.profile_pct(auth.uid()) >= 80
              and exists (select 1 from public.profiles where id = auth.uid() and status = 'ACTIVE'));
create policy services_update on public.services for update to authenticated using (provider_id = auth.uid() or public.is_admin());
create policy services_delete on public.services for delete to authenticated using (provider_id = auth.uid() or public.is_admin());

-- requests
create policy requests_read on public.requests for select using (true);
create policy requests_insert on public.requests for insert to authenticated
  with check (buyer_id = auth.uid() and exists (select 1 from public.profiles where id = auth.uid() and status = 'ACTIVE'));
create policy requests_update on public.requests for update to authenticated using (buyer_id = auth.uid() or public.is_admin());

-- bids: mengirim penawaran butuh profil >= 80%
create policy bids_read on public.bids for select to authenticated
  using (provider_id = auth.uid() or public.is_admin() or exists (select 1 from public.requests r where r.id = request_id and r.buyer_id = auth.uid()));
create policy bids_insert on public.bids for insert to authenticated
  with check (provider_id = auth.uid() and public.profile_pct(auth.uid()) >= 80
              and not exists (select 1 from public.requests r where r.id = request_id and r.buyer_id = auth.uid()));
create policy bids_update on public.bids for update to authenticated
  using (provider_id = auth.uid() or public.is_admin() or exists (select 1 from public.requests r where r.id = request_id and r.buyer_id = auth.uid()));

-- orders: hanya pembeli/penyedia terkait (dan admin)
create policy orders_read on public.orders for select to authenticated using (buyer_id = auth.uid() or provider_id = auth.uid() or public.is_admin());
create policy orders_insert on public.orders for insert to authenticated with check (buyer_id = auth.uid());
create policy orders_update on public.orders for update to authenticated using (buyer_id = auth.uid() or provider_id = auth.uid() or public.is_admin());

-- reports: pelapor menulis & melihat laporannya; admin melihat semua dan memutuskan
create policy reports_insert on public.reports for insert to authenticated with check (reporter_id = auth.uid() and target_id <> auth.uid());
create policy reports_read on public.reports for select to authenticated using (reporter_id = auth.uid() or public.is_admin());
create policy reports_update on public.reports for update to authenticated using (public.is_admin());

-- mod_logs: dicatat oleh SERVER (service role) di /api/ai/guard; hanya admin yang membaca
create policy modlogs_read on public.mod_logs for select to authenticated using (public.is_admin());

-- ---------- STORAGE (foto profil) ----------
insert into storage.buckets (id, name, public) values ('avatars', 'avatars', true) on conflict (id) do nothing;
create policy avatars_read on storage.objects for select using (bucket_id = 'avatars');
create policy avatars_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy avatars_update on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);


-- =============== BAGIAN PEMBARUAN v2 (kategori 3 tingkat, data wajib) ===============

-- 1) Kolom baru: banyak kategori & layanan per jasa, item permintaan, email kontak
alter table public.services add column if not exists categories text[] not null default '{}';
alter table public.services add column if not exists items text[] not null default '{}';
update public.services set categories = array[category] where categories = '{}' and category <> '';
alter table public.requests add column if not exists item text not null default '';
alter table public.contacts add column if not exists email text not null default '';
update public.contacts c set email = u.email from auth.users u where u.id = c.id and c.email = '';
create index if not exists idx_services_categories on public.services using gin (categories);
create index if not exists idx_services_items on public.services using gin (items);

-- 2) Usulan kategori baru (disetujui Admin)
create table if not exists public.category_suggestions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  group_id text not null default 'F',
  category_name text not null check (char_length(category_name) >= 4),
  items text not null default '',
  status text not null default 'PENDING' check (status in ('PENDING','APPROVED','REJECTED')),
  created_at timestamptz not null default now()
);
alter table public.category_suggestions enable row level security;
drop policy if exists sugg_read on public.category_suggestions;
create policy sugg_read on public.category_suggestions for select using (status = 'APPROVED' or user_id = auth.uid() or public.is_admin());
drop policy if exists sugg_insert on public.category_suggestions;
create policy sugg_insert on public.category_suggestions for insert to authenticated
  with check (user_id = auth.uid() and (status = 'PENDING' or public.is_admin()));
drop policy if exists sugg_update on public.category_suggestions;
create policy sugg_update on public.category_suggestions for update to authenticated using (public.is_admin());

-- 3) Kelengkapan profil: foto 20, nama+bio 15, domisili 20, WhatsApp 20, email 15, sosial 10
create or replace function public.profile_pct(uid uuid) returns int
language sql security definer stable set search_path = public as $$
  select coalesce((select
      (case when p.avatar_url <> '' then 20 else 0 end)
    + (case when p.full_name <> '' and char_length(p.bio) >= 10 then 15 else 0 end)
    + (case when p.province <> '' and p.city <> '' and p.district <> '' then 20 else 0 end)
    + (case when p.wa_verified then 20 else 0 end)
    + (case when coalesce(c.email, '') ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' then 15 else 0 end)
    + (case when p.social_url ~* '^https?://.+\..+' then 10 else 0 end)
    from public.profiles p left join public.contacts c on c.id = p.id where p.id = uid), 0)
$$;

-- Wajib: foto, domisili, WhatsApp terkonfirmasi, email  + skor >= 80 + akun ACTIVE
create or replace function public.profile_ok(uid uuid) returns boolean
language sql security definer stable set search_path = public as $$
  select coalesce((select
      p.status = 'ACTIVE' and p.avatar_url <> ''
      and p.province <> '' and p.city <> '' and p.district <> ''
      and p.wa_verified
      and coalesce(c.email, '') ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'
      and public.profile_pct(uid) >= 80
    from public.profiles p left join public.contacts c on c.id = p.id where p.id = uid), false)
$$;

-- 4) Pendaftar baru otomatis dibuatkan profil + kontak (termasuk email)
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', ''))
  on conflict do nothing;
  insert into public.contacts (id, email) values (new.id, coalesce(new.email, '')) on conflict do nothing;
  return new;
end $$;

-- 5) Perbaikan ikon Profil: pengguna lama yang belum punya baris profil dibuatkan sekarang
insert into public.profiles (id, full_name)
  select id, coalesce(raw_user_meta_data->>'full_name', raw_user_meta_data->>'name', '') from auth.users
  on conflict do nothing;
insert into public.contacts (id, email) select id, coalesce(email, '') from auth.users on conflict (id) do nothing;
update public.contacts c set email = u.email from auth.users u where u.id = c.id and c.email = '';

-- Izin membuat profil sendiri (cadangan bila trigger belum aktif)
drop policy if exists profiles_insert on public.profiles;
create policy profiles_insert on public.profiles for insert to authenticated
  with check (id = auth.uid() and not is_admin and status = 'ACTIVE' and completed_orders = 0 and rating_sum = 0 and rating_count = 0);

-- 6) Gerbang data wajib diterapkan di database untuk semua konten baru
drop policy if exists services_insert on public.services;
create policy services_insert on public.services for insert to authenticated
  with check (provider_id = auth.uid() and public.profile_ok(auth.uid()));
drop policy if exists bids_insert on public.bids;
create policy bids_insert on public.bids for insert to authenticated
  with check (provider_id = auth.uid() and public.profile_ok(auth.uid())
              and not exists (select 1 from public.requests r where r.id = request_id and r.buyer_id = auth.uid()));
drop policy if exists requests_insert on public.requests;
create policy requests_insert on public.requests for insert to authenticated
  with check (buyer_id = auth.uid() and public.profile_ok(auth.uid()));
drop policy if exists orders_insert on public.orders;
create policy orders_insert on public.orders for insert to authenticated
  with check (buyer_id = auth.uid() and public.profile_ok(auth.uid()));


-- ---------- IZIN AKSES TABEL (wajib di proyek Supabase baru) ----------
grant usage on schema public to anon, authenticated;

-- Pengunjung (belum login): hanya boleh MEMBACA data publik
grant select on public.profiles, public.services, public.requests, public.category_suggestions to anon;

-- Pengguna login: akses penuh, tetapi tiap baris tetap dibatasi aturan RLS
grant select, insert, update, delete on all tables in schema public to authenticated;
grant execute on all functions in schema public to anon, authenticated;

-- Berlaku juga untuk tabel/fungsi yang dibuat di kemudian hari
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant execute on functions to anon, authenticated;

-- =============== BAGIAN PEMBARUAN v3 (keamanan & integritas) ===============
-- Sama persis dengan isi supabase/update-v3.sql. Diletakkan SETELAH blok izin akses agar
-- pencabutan EXECUTE dari `anon` pada RPC sensitif tidak tertimpa `grant execute on all functions`.

create extension if not exists pgcrypto;

-- Helper: true bila sedang di dalam fungsi tepercaya yang menyalakan bypass, dipanggil
-- tanpa JWT (SQL Editor / service role), atau oleh admin.
create or replace function public.jk_trusted() returns boolean
language sql stable set search_path = public as $$
  select coalesce(current_setting('jk.bypass', true), '') = '1' or auth.uid() is null or public.is_admin()
$$;

-- ---------------------------------------------------------------------
-- 1) PRIVASI KONTAK (celah kritis: sebelumnya semua user login bisa membaca semua nomor WA & email)
-- ---------------------------------------------------------------------
drop policy if exists contacts_read on public.contacts;
create policy contacts_read on public.contacts for select to authenticated
  using (id = auth.uid() or public.is_admin());

-- Mengembalikan nomor WhatsApp `target_id` HANYA jika pemanggil login dan punya alasan sah:
--   a) target punya jasa aktif (dan akunnya ACTIVE), ATAU
--   b) target mengirim penawaran ke permintaan milik pemanggil, ATAU
--   c) pemanggil & target terhubung dalam sebuah pesanan.
-- Selain itu mengembalikan NULL (tanpa membocorkan apakah nomornya ada).
create or replace function public.get_contact_for_interaction(target_id uuid) returns text
language plpgsql stable security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  t uuid := get_contact_for_interaction.target_id;
  wa text;
begin
  if me is null or t is null then return null; end if;
  if t = me
     or public.is_admin()
     or exists (select 1 from public.services s join public.profiles p on p.id = s.provider_id
                where s.provider_id = t and s.is_active and p.status = 'ACTIVE')
     or exists (select 1 from public.bids b join public.requests r on r.id = b.request_id
                where b.provider_id = t and r.buyer_id = me)
     or exists (select 1 from public.orders o
                where (o.buyer_id = me and o.provider_id = t) or (o.provider_id = me and o.buyer_id = t))
  then
    select c.whatsapp into wa from public.contacts c where c.id = t;
    return nullif(wa, '');
  end if;
  return null;
end $$;

-- ---------------------------------------------------------------------
-- 2) VERIFIKASI WHATSAPP
-- Mode saat ini: SELF-CONFIRMATION (MVP gratis). Kode dibuat & di-hash di SERVER (RPC), dikirim
-- pengguna ke nomornya sendiri via wa.me, lalu dimasukkan kembali. RISIKO yang DITERIMA: karena kode
-- dikembalikan ke klien, cara ini TIDAK membuktikan kepemilikan nomor; ini hanya memastikan flag
-- `wa_verified` diset oleh server, terikat pada nomor yang tersimpan saat kode dibuat, kedaluwarsa
-- 15 menit, maks. 5 percobaan & 5 kode/jam. Untuk OTP sungguhan: ubah wa_start_verification() agar
-- MENGIRIM kode lewat WhatsApp Business API (Edge Function / service role) dan mengembalikan NULL;
-- wa_confirm_verification() dan klien tidak perlu diubah.
-- ---------------------------------------------------------------------
create table if not exists public.wa_verifications (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  phone text not null,
  code_hash text not null,
  expires_at timestamptz not null,
  attempts int not null default 0,
  sent_count int not null default 1,
  window_start timestamptz not null default now(),
  created_at timestamptz not null default now()
);
alter table public.wa_verifications enable row level security; -- tanpa policy: hanya lewat RPC
revoke all on public.wa_verifications from anon, authenticated;

create or replace function public.jk_norm_phone(p text) returns text
language sql immutable as $$ select regexp_replace(coalesce(p, ''), '[^0-9+]', '', 'g') $$;

create or replace function public.wa_start_verification() returns text
language plpgsql volatile security definer set search_path = public, extensions as $$
declare
  me uuid := auth.uid();
  ph text;
  v public.wa_verifications;
  code text;
begin
  if me is null then raise exception 'Kamu harus masuk dulu.' using errcode = '42501'; end if;
  select public.jk_norm_phone(c.whatsapp) into ph from public.contacts c where c.id = me;
  if ph is null or ph !~ '^(\+?62|0)8[0-9]{7,12}$' then
    raise exception 'Simpan nomor WhatsApp yang valid di profil dulu.' using errcode = '22023';
  end if;
  select * into v from public.wa_verifications w where w.user_id = me;
  if found and v.window_start > now() - interval '1 hour' and v.sent_count >= 5 then
    raise exception 'Terlalu banyak permintaan kode. Coba lagi dalam 1 jam.' using errcode = '54000';
  end if;
  code := lpad(((('x' || encode(gen_random_bytes(4), 'hex'))::bit(32)::bigint) % 1000000)::text, 6, '0');
  insert into public.wa_verifications as w (user_id, phone, code_hash, expires_at, attempts, sent_count, window_start)
  values (me, ph, crypt(code, gen_salt('bf', 6)), now() + interval '15 minutes', 0, 1, now())
  on conflict (user_id) do update set
    phone = excluded.phone, code_hash = excluded.code_hash, expires_at = excluded.expires_at, attempts = 0,
    sent_count = case when w.window_start > now() - interval '1 hour' then w.sent_count + 1 else 1 end,
    window_start = case when w.window_start > now() - interval '1 hour' then w.window_start else now() end;
  return code; -- self-confirmation: lihat catatan risiko di atas
end $$;

create or replace function public.wa_confirm_verification(p_code text) returns boolean
language plpgsql volatile security definer set search_path = public, extensions as $$
declare
  me uuid := auth.uid();
  v public.wa_verifications;
  ph text;
begin
  if me is null then raise exception 'Kamu harus masuk dulu.' using errcode = '42501'; end if;
  select * into v from public.wa_verifications w where w.user_id = me for update;
  if not found then raise exception 'Minta kode verifikasi dulu.' using errcode = '22023'; end if;
  if v.expires_at < now() then raise exception 'Kode sudah kedaluwarsa. Minta kode baru.' using errcode = '22023'; end if;
  if v.attempts >= 5 then raise exception 'Terlalu banyak percobaan. Minta kode baru.' using errcode = '54000'; end if;
  select public.jk_norm_phone(c.whatsapp) into ph from public.contacts c where c.id = me;
  if ph is distinct from v.phone then raise exception 'Nomor WhatsApp berubah setelah kode dibuat. Minta kode baru.' using errcode = '22023'; end if;
  if crypt(coalesce(p_code, ''), v.code_hash) <> v.code_hash then
    update public.wa_verifications set attempts = attempts + 1 where user_id = me;
    return false; -- tidak raise agar penambahan `attempts` tetap tersimpan
  end if;
  perform set_config('jk.bypass', '1', true);
  update public.profiles set wa_verified = true where id = me;
  perform set_config('jk.bypass', '', true);
  delete from public.wa_verifications where user_id = me;
  return true;
end $$;

-- Pengguna biasa tidak boleh mengubah status/admin/statistik/verifikasi miliknya sendiri
create or replace function public.protect_profile() returns trigger
language plpgsql as $$
begin
  if public.jk_trusted() then return new; end if;
  if new.wa_verified and not old.wa_verified then
    raise exception 'Status WhatsApp terverifikasi hanya bisa diubah lewat proses verifikasi.' using errcode = '42501';
  end if;
  new.id := old.id;
  new.is_admin := old.is_admin; new.status := old.status;
  new.completed_orders := old.completed_orders; new.rating_sum := old.rating_sum;
  new.rating_count := old.rating_count; new.created_at := old.created_at;
  return new; -- wa_verified true -> false (mis. ganti nomor) tetap diizinkan
end $$;
drop trigger if exists trg_protect_profile on public.profiles;
create trigger trg_protect_profile before update on public.profiles for each row execute function public.protect_profile();

-- Profil buatan sendiri (cadangan bila trigger signup belum aktif) tidak boleh langsung terverifikasi
drop policy if exists profiles_insert on public.profiles;
create policy profiles_insert on public.profiles for insert to authenticated
  with check (id = auth.uid() and not is_admin and not wa_verified and status = 'ACTIVE'
              and completed_orders = 0 and rating_sum = 0 and rating_count = 0);

-- Ganti nomor WhatsApp => status terverifikasi dicabut & kode lama dibatalkan
create or replace function public.on_contact_phone_change() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if public.jk_norm_phone(new.whatsapp) is distinct from public.jk_norm_phone(old.whatsapp) then
    perform set_config('jk.bypass', '1', true);
    update public.profiles set wa_verified = false where id = new.id and wa_verified;
    perform set_config('jk.bypass', '', true);
    delete from public.wa_verifications where user_id = new.id;
  end if;
  return new;
end $$;
drop trigger if exists trg_contact_phone_change on public.contacts;
create trigger trg_contact_phone_change after update of whatsapp on public.contacts for each row execute function public.on_contact_phone_change();

-- ---------------------------------------------------------------------
-- 3) STATE MACHINE PESANAN
--    AGREEMENT --(penyedia, kedua pihak setuju)--> IN_PROGRESS --(penyedia)--> DONE_WARRANTY
--    DONE_WARRANTY --(pembeli, garansi masih berlaku)--> CLAIM --(penyedia)--> DONE_WARRANTY
--    DONE_WARRANTY | CLAIM --(pembeli, + rating & ulasan)--> CLOSED
-- ---------------------------------------------------------------------
create or replace function public.enforce_order_lifecycle() returns trigger
language plpgsql set search_path = public as $$
declare
  me uuid := auth.uid();
  is_b boolean; is_p boolean;
  both_ok boolean := old.buyer_ok and old.provider_ok;
  tr text := old.status || '>' || new.status;
begin
  if public.jk_trusted() then return new; end if;
  is_b := me = old.buyer_id; is_p := me = old.provider_id;
  if not (is_b or is_p) then
    raise exception 'Hanya pembeli atau penyedia pesanan ini yang boleh mengubahnya.' using errcode = '42501';
  end if;
  if new.id <> old.id or new.buyer_id <> old.buyer_id or new.provider_id <> old.provider_id or new.created_at <> old.created_at
     or new.service_id is distinct from old.service_id or new.request_id is distinct from old.request_id then
    raise exception 'Identitas pesanan (pembeli, penyedia, sumber) tidak boleh diubah.' using errcode = '42501';
  end if;
  if old.status = 'CLOSED' then
    raise exception 'Pesanan sudah ditutup dan tidak bisa diubah lagi.' using errcode = '42501';
  end if;

  -- (1) Isi kontrak: terkunci setelah kedua pihak setuju. Sebelum itu, perubahan oleh satu pihak
  --     otomatis membatalkan persetujuan pihak lain (harus menyetujui ulang).
  if (new.agreed_price, new.dp_percent, new.payment_terms, new.scope, new.warranty_days, new.warranty_desc, new.pricing_model, new.title)
     is distinct from
     (old.agreed_price, old.dp_percent, old.payment_terms, old.scope, old.warranty_days, old.warranty_desc, old.pricing_model, old.title) then
    if both_ok or old.status <> 'AGREEMENT' then
      raise exception 'Isi kesepakatan (harga, DP, ketentuan bayar, lingkup, garansi) sudah dikunci setelah kedua pihak setuju.' using errcode = '42501';
    end if;
    if is_b then new.buyer_ok := true; new.provider_ok := false; else new.provider_ok := true; new.buyer_ok := false; end if;
  else
    -- (2) Persetujuan: masing-masing pihak hanya mengubah miliknya, dan hanya sebelum final
    if new.buyer_ok is distinct from old.buyer_ok and not is_b then
      raise exception 'Persetujuan pembeli hanya bisa diubah oleh pembeli.' using errcode = '42501';
    end if;
    if new.provider_ok is distinct from old.provider_ok and not is_p then
      raise exception 'Persetujuan penyedia hanya bisa diubah oleh penyedia.' using errcode = '42501';
    end if;
    if (new.buyer_ok, new.provider_ok) is distinct from (old.buyer_ok, old.provider_ok) and (old.status <> 'AGREEMENT' or both_ok) then
      raise exception 'Persetujuan kesepakatan sudah final.' using errcode = '42501';
    end if;
  end if;

  -- (3) Transisi status
  if new.status is distinct from old.status then
    if tr = 'AGREEMENT>IN_PROGRESS' then
      if not is_p then raise exception 'Hanya penyedia yang bisa memulai pengerjaan.' using errcode = '42501'; end if;
      if not (new.buyer_ok and new.provider_ok) then raise exception 'Pekerjaan baru bisa dimulai setelah kedua pihak menyetujui kesepakatan.' using errcode = '42501'; end if;
    elsif tr = 'IN_PROGRESS>DONE_WARRANTY' then
      if not is_p then raise exception 'Hanya penyedia yang bisa menandai pekerjaan selesai.' using errcode = '42501'; end if;
      new.done_at := now(); -- dihitung server: klien tidak bisa memperpanjang/memendekkan garansi
      new.warranty_ends_at := now() + make_interval(days => new.warranty_days);
    elsif tr = 'DONE_WARRANTY>CLAIM' then
      if not is_b then raise exception 'Hanya pembeli yang bisa mengajukan klaim garansi.' using errcode = '42501'; end if;
      if old.warranty_ends_at is null or old.warranty_ends_at <= now() then raise exception 'Masa garansi sudah berakhir.' using errcode = '42501'; end if;
      if char_length(btrim(coalesce(new.claim_note, ''))) < 10 then raise exception 'Jelaskan klaim garansi minimal 10 karakter.' using errcode = '22023'; end if;
    elsif tr = 'CLAIM>DONE_WARRANTY' then
      if not is_p then raise exception 'Hanya penyedia yang bisa menandai klaim selesai ditangani.' using errcode = '42501'; end if;
    elsif tr in ('DONE_WARRANTY>CLOSED', 'CLAIM>CLOSED') then
      if not is_b then raise exception 'Hanya pembeli yang bisa menutup pesanan.' using errcode = '42501'; end if;
    else
      raise exception 'Transisi status tidak valid: % -> %.', old.status, new.status using errcode = '42501';
    end if;
  end if;

  -- (4) Kolom yang hanya boleh berubah pada transisi tertentu
  if tr <> 'IN_PROGRESS>DONE_WARRANTY'
     and (new.done_at is distinct from old.done_at or new.warranty_ends_at is distinct from old.warranty_ends_at) then
    raise exception 'Waktu selesai & masa garansi diatur otomatis oleh sistem.' using errcode = '42501';
  end if;
  if tr not in ('DONE_WARRANTY>CLAIM', 'CLAIM>DONE_WARRANTY') and new.claim_note is distinct from old.claim_note then
    raise exception 'Catatan klaim hanya bisa diisi saat mengajukan atau menyelesaikan klaim.' using errcode = '42501';
  end if;
  if tr not in ('DONE_WARRANTY>CLOSED', 'CLAIM>CLOSED')
     and (new.rating is distinct from old.rating or new.review is distinct from old.review) then
    raise exception 'Rating & ulasan hanya bisa diberikan saat menutup pesanan.' using errcode = '42501';
  end if;
  return new;
end $$;
drop trigger if exists trg_enforce_order_lifecycle on public.orders;
create trigger trg_enforce_order_lifecycle before update on public.orders for each row execute function public.enforce_order_lifecycle();

-- Pesanan baru selalu dimulai bersih di AGREEMENT; pesanan dari penawaran wajib lewat RPC atomik
create or replace function public.enforce_order_insert() returns trigger
language plpgsql set search_path = public as $$
begin
  if public.jk_trusted() then return new; end if;
  if new.buyer_id <> auth.uid() then raise exception 'Pesanan hanya bisa dibuat atas nama sendiri.' using errcode = '42501'; end if;
  if new.request_id is not null then
    raise exception 'Pesanan dari penawaran harus dibuat lewat accept_bid_and_create_order().' using errcode = '42501';
  end if;
  if new.service_id is not null and not exists (
       select 1 from public.services s where s.id = new.service_id and s.provider_id = new.provider_id and s.is_active) then
    raise exception 'Jasa tidak ditemukan, tidak aktif, atau bukan milik penyedia ini.' using errcode = '22023';
  end if;
  if not exists (select 1 from public.profiles p where p.id = new.provider_id and p.status = 'ACTIVE') then
    raise exception 'Akun penyedia sedang ditangguhkan.' using errcode = '42501';
  end if;
  new.status := 'AGREEMENT'; new.buyer_ok := true; new.provider_ok := false;
  new.done_at := null; new.warranty_ends_at := null; new.claim_note := ''; new.rating := null; new.review := '';
  new.created_at := now();
  return new;
end $$;
drop trigger if exists trg_enforce_order_insert on public.orders;
create trigger trg_enforce_order_insert before insert on public.orders for each row execute function public.enforce_order_insert();

-- ---------------------------------------------------------------------
-- 4) PENERIMAAN PENAWARAN ATOMIK (buat pesanan + bid ACCEPTED + permintaan CLOSED dalam 1 transaksi)
-- ---------------------------------------------------------------------
do $$ begin
  create unique index if not exists uq_orders_request on public.orders(request_id) where request_id is not null;
exception when unique_violation then
  raise notice 'uq_orders_request tidak dibuat: sudah ada permintaan dengan lebih dari satu pesanan. Bereskan datanya lalu jalankan ulang.';
end $$;

create or replace function public.accept_bid_and_create_order(
  p_bid_id uuid, p_agreed_price bigint, p_pricing_model text, p_dp_percent int,
  p_payment_terms text, p_scope text, p_warranty_days int, p_warranty_desc text
) returns uuid
language plpgsql volatile security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  b public.bids;
  r public.requests;
  oid uuid;
begin
  if me is null then raise exception 'Kamu harus masuk dulu.' using errcode = '42501'; end if;
  if not public.profile_ok(me) then
    raise exception 'Lengkapi data wajib profil dulu (foto, WhatsApp terkonfirmasi, domisili, email).' using errcode = '42501';
  end if;
  select * into b from public.bids where id = p_bid_id for update;
  if not found then raise exception 'Penawaran tidak ditemukan.' using errcode = '22023'; end if;
  select * into r from public.requests where id = b.request_id for update; -- kunci baris: cegah double-order
  if r.buyer_id <> me then raise exception 'Hanya pemilik permintaan yang bisa menerima penawaran.' using errcode = '42501'; end if;
  if r.status <> 'OPEN' then raise exception 'Permintaan ini sudah ditutup; penawaran lain mungkin sudah diterima.' using errcode = '22023'; end if;
  if b.status <> 'PENDING' then raise exception 'Penawaran ini sudah diproses.' using errcode = '22023'; end if;
  if exists (select 1 from public.orders o where o.request_id = r.id) then raise exception 'Permintaan ini sudah punya pesanan.' using errcode = '22023'; end if;
  if not exists (select 1 from public.profiles p where p.id = b.provider_id and p.status = 'ACTIVE') then
    raise exception 'Akun penyedia sedang ditangguhkan.' using errcode = '42501';
  end if;
  if coalesce(p_agreed_price, 0) <= 0 then raise exception 'Harga yang disepakati harus lebih dari 0.' using errcode = '22023'; end if;
  if p_pricing_model not in ('HOURLY', 'DAILY', 'PROJECT') then raise exception 'Model harga tidak valid.' using errcode = '22023'; end if;
  if coalesce(p_dp_percent, -1) not between 0 and 100 then raise exception 'DP harus antara 0 sampai 100%%.' using errcode = '22023'; end if;
  if char_length(btrim(coalesce(p_payment_terms, ''))) < 5 then raise exception 'Tulis ketentuan pembayaran.' using errcode = '22023'; end if;
  if char_length(btrim(coalesce(p_scope, ''))) < 15 then raise exception 'Tulis ruang lingkup pekerjaan minimal 15 karakter.' using errcode = '22023'; end if;
  if coalesce(p_warranty_days, -1) not between 0 and 365 then raise exception 'Masa garansi harus 0 sampai 365 hari.' using errcode = '22023'; end if;
  if char_length(btrim(coalesce(p_warranty_desc, ''))) < 10 then raise exception 'Cakupan garansi wajib diisi.' using errcode = '22023'; end if;

  perform set_config('jk.bypass', '1', true);
  insert into public.orders (title, service_id, request_id, buyer_id, provider_id, pricing_model, agreed_price, dp_percent,
                             payment_terms, scope, warranty_days, warranty_desc, status, buyer_ok, provider_ok)
  values (r.title, null, r.id, me, b.provider_id, p_pricing_model, p_agreed_price, p_dp_percent,
          btrim(p_payment_terms), btrim(p_scope), p_warranty_days, btrim(p_warranty_desc), 'AGREEMENT', true, false)
  returning id into oid;
  update public.bids set status = 'ACCEPTED' where id = b.id;
  update public.requests set status = 'CLOSED' where id = r.id;
  perform set_config('jk.bypass', '', true);
  return oid;
end $$;

-- ---------------------------------------------------------------------
-- 5) PENGETATAN LAIN
-- ---------------------------------------------------------------------
-- bids: status hanya berubah lewat RPC; isi penawaran hanya bisa diedit penyedianya selama PENDING
create or replace function public.protect_bid() returns trigger
language plpgsql set search_path = public as $$
begin
  if public.jk_trusted() then return new; end if;
  if new.id <> old.id or new.request_id <> old.request_id or new.provider_id <> old.provider_id or new.created_at <> old.created_at then
    raise exception 'Identitas penawaran tidak boleh diubah.' using errcode = '42501';
  end if;
  if new.status is distinct from old.status then
    raise exception 'Status penawaran hanya berubah lewat penerimaan penawaran.' using errcode = '42501';
  end if;
  if (new.pricing_model, new.price, new.duration, new.warranty_days, new.warranty_desc, new.note)
     is distinct from (old.pricing_model, old.price, old.duration, old.warranty_days, old.warranty_desc, old.note)
     and (auth.uid() <> old.provider_id or old.status <> 'PENDING') then
    raise exception 'Hanya penyedia yang bisa mengubah penawarannya, dan hanya selama masih menunggu.' using errcode = '42501';
  end if;
  return new;
end $$;
drop trigger if exists trg_protect_bid on public.bids;
create trigger trg_protect_bid before update on public.bids for each row execute function public.protect_bid();

-- requests: identitas tetap; setelah ada penawaran diterima, permintaan terkunci (tidak bisa diedit/dibuka lagi)
create or replace function public.protect_request() returns trigger
language plpgsql set search_path = public as $$
begin
  if public.jk_trusted() then return new; end if;
  if new.id <> old.id or new.buyer_id <> old.buyer_id or new.created_at <> old.created_at then
    raise exception 'Identitas permintaan tidak boleh diubah.' using errcode = '42501';
  end if;
  if exists (select 1 from public.bids b where b.request_id = old.id and b.status = 'ACCEPTED')
     and row(new.*) is distinct from row(old.*) then
    raise exception 'Permintaan dengan penawaran yang sudah diterima tidak bisa diubah atau dibuka kembali.' using errcode = '42501';
  end if;
  return new;
end $$;
drop trigger if exists trg_protect_request on public.requests;
create trigger trg_protect_request before update on public.requests for each row execute function public.protect_request();

-- mod_logs: dicatat SERVER (route /api/ai/guard dengan SUPABASE_SERVICE_ROLE_KEY), bukan klien
drop policy if exists modlogs_insert on public.mod_logs;

-- ---------------------------------------------------------------------
-- IZIN FUNGSI (paling akhir, agar tidak tertimpa `grant execute on all functions`)
-- ---------------------------------------------------------------------
revoke execute on function public.get_contact_for_interaction(uuid) from public, anon;
revoke execute on function public.wa_start_verification() from public, anon;
revoke execute on function public.wa_confirm_verification(text) from public, anon;
revoke execute on function public.accept_bid_and_create_order(uuid, bigint, text, int, text, text, int, text) from public, anon;
grant execute on function public.get_contact_for_interaction(uuid) to authenticated;
grant execute on function public.wa_start_verification() to authenticated;
grant execute on function public.wa_confirm_verification(text) to authenticated;
grant execute on function public.accept_bid_and_create_order(uuid, bigint, text, int, text, text, int, text) to authenticated;

-- Selesai. Verifikasi cepat (opsional):
-- select policyname, qual from pg_policies where tablename = 'contacts';

-- ---------- JADIKAN DIRIMU ADMIN (jalankan SETELAH kamu daftar di aplikasi) ----------
-- update public.profiles set is_admin = true where id = (select id from auth.users where email = 'EMAIL_KAMU@gmail.com');
