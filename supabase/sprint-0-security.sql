-- =============================================================================
-- SPRINT 0 — PERBAIKAN BUG & RISIKO KEAMANAN
-- Jalankan di Supabase Dashboard -> SQL Editor (atau psql sebagai postgres).
-- File ini idempoten: aman dijalankan berulang.
--
-- Cakupan:
--   1. RPC email_for_login hanya untuk service_role (tidak bisa dipanggil publik)
--   2. Username unik case-insensitive (best-effort bila belum ada duplikat)
--   3. Transaksi keuangan hanya untuk pengurus/admin
--   4. Profil: baca sesuai peran, email tidak bisa diubah sendiri, peran terkunci
--   5. Iuran: anggota hanya melihat tagihannya sendiri
--   6. Data pribadi anggota tidak lagi terbaca anon (view anggota_publik)
--   7. Program latihan publik hanya jenis umum yang aktif
--   8. Storage: pengurus hanya bisa mengubah/menghapus file miliknya
--   9. Trigger pencegahan eskalasi penerima program khusus
--  10. Pengurangan hak tulis/baca anon (defense in depth)
-- =============================================================================

begin;

-- -----------------------------------------------------------------------------
-- 1) Resolver username -> email hanya untuk server (service_role)
-- -----------------------------------------------------------------------------
create or replace function public.email_for_login(identifier text)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select case
    when identifier like '%@%' then identifier
    else (
      select email
      from public.profiles
      where lower(username) = lower(identifier)
      order by created_at asc
      limit 1
    )
  end;
$$;

revoke all on function public.email_for_login(text) from public;
revoke all on function public.email_for_login(text) from anon;
revoke all on function public.email_for_login(text) from authenticated;
grant execute on function public.email_for_login(text) to service_role;

-- Helper RLS (current_role/is_admin/is_pengurus) sengaja TETAP bisa dieksekusi
-- anon karena dipakai di ekspresi policy. Fungsi ini hanya membaca profil
-- pemanggil dan mengembalikan false untuk anon, jadi tidak membocorkan data.

-- -----------------------------------------------------------------------------
-- 2) Username unik case-insensitive (best-effort)
-- -----------------------------------------------------------------------------
do $$
begin
  begin
    execute 'create unique index if not exists profiles_username_lower_key
             on public.profiles (lower(username))
             where username is not null';
  exception when unique_violation then
    raise notice 'Index unik username dilewati: masih ada username duplikat.';
  end;
end $$;

-- -----------------------------------------------------------------------------
-- 3) Keuangan hanya untuk pengurus/admin
-- -----------------------------------------------------------------------------
drop policy if exists keuangan_select on public.keuangan;
create policy keuangan_select on public.keuangan
  for select to authenticated
  using (public.is_pengurus());

-- -----------------------------------------------------------------------------
-- 4) Profil: baca sesuai peran + kunci email & peran
-- -----------------------------------------------------------------------------
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles
  for select to authenticated
  using (
    id = auth.uid()
    or public.is_admin()
    or (public.is_pengurus() and role = 'anggota')
  );

create or replace function public.jaga_email_profil()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.email is distinct from old.email
     and auth.uid() is not null
     and auth.role() <> 'service_role'
     and not public.is_admin() then
    raise exception 'Email profil hanya dapat diubah oleh admin';
  end if;
  return new;
end;
$$;

drop trigger if exists jaga_email_profil on public.profiles;
create trigger jaga_email_profil
before update on public.profiles
for each row execute function public.jaga_email_profil();

create or replace function public.jaga_peran_profil()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT'
     and new.role <> 'anggota'
     and auth.role() <> 'service_role'
     and not public.is_admin() then
    raise exception 'Hanya admin yang bisa membuat akun bukan anggota';
  end if;

  if tg_op = 'UPDATE'
     and new.role is distinct from old.role
     and auth.role() <> 'service_role'
     and not public.is_admin() then
    raise exception 'Hanya admin yang bisa mengubah peran pengguna';
  end if;

  return new;
end;
$$;

drop trigger if exists jaga_peran_profil on public.profiles;
create trigger jaga_peran_profil
before insert or update on public.profiles
for each row execute function public.jaga_peran_profil();

-- -----------------------------------------------------------------------------
-- 5) Iuran: anggota hanya melihat tagihannya sendiri; pengurus/admin semua
-- -----------------------------------------------------------------------------
drop policy if exists iuran_select on public.iuran;
create policy iuran_select on public.iuran
  for select to authenticated
  using (
    public.is_pengurus()
    or exists (
      select 1
      from public.anggota a
      join public.profiles p on lower(p.email) = lower(a.email)
      where a.id = iuran.anggota_id
        and p.id = auth.uid()
    )
  );

-- -----------------------------------------------------------------------------
-- 6) Data pribadi anggota: view publik tanpa email/telepon/alamat
-- -----------------------------------------------------------------------------
create or replace view public.anggota_publik as
select id, nama, jenjang, jabatan, cabang, foto_url
from public.anggota
where status = 'Aktif';

comment on view public.anggota_publik is
  'Proyeksi publik data anggota aktif tanpa email, telepon, dan alamat.';

grant select on public.anggota_publik to anon, authenticated;
revoke select on public.anggota from anon;

drop policy if exists anggota_select on public.anggota;
create policy anggota_select on public.anggota
  for select to authenticated
  using (
    public.is_pengurus()
    or exists (
      select 1
      from public.profiles p
      where p.id = auth.uid()
        and lower(p.email) = lower(anggota.email)
    )
  );

-- -----------------------------------------------------------------------------
-- 7) Program latihan publik hanya jenis umum yang aktif
-- -----------------------------------------------------------------------------
drop policy if exists program_latihan_select on public.program_latihan;
create policy program_latihan_select on public.program_latihan
  for select
  using (
    public.is_pengurus()
    or (
      status = 'Aktif'
      and jenis = any (
        array['Latihan Reguler', 'Latihan Dasar', 'Latihan Lanjutan', 'Pembinaan']::text[]
      )
    )
  );

-- -----------------------------------------------------------------------------
-- 8) Storage: pisahkan insert/update/delete + cek kepemilikan objek
-- -----------------------------------------------------------------------------
drop policy if exists media_storage_write on storage.objects;
drop policy if exists media_storage_insert on storage.objects;
drop policy if exists media_storage_update on storage.objects;
drop policy if exists media_storage_delete on storage.objects;

create policy media_storage_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'media' and public.is_pengurus());

create policy media_storage_update on storage.objects
  for update to authenticated
  using (bucket_id = 'media' and (owner = auth.uid() or public.is_admin()))
  with check (bucket_id = 'media' and (owner = auth.uid() or public.is_admin()));

create policy media_storage_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'media' and (owner = auth.uid() or public.is_admin()));

drop policy if exists bukti_storage_write on storage.objects;
drop policy if exists bukti_storage_insert on storage.objects;
drop policy if exists bukti_storage_update on storage.objects;
drop policy if exists bukti_storage_delete on storage.objects;

create policy bukti_storage_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'bukti' and public.is_pengurus());

create policy bukti_storage_update on storage.objects
  for update to authenticated
  using (bucket_id = 'bukti' and (owner = auth.uid() or public.is_admin()))
  with check (bucket_id = 'bukti' and (owner = auth.uid() or public.is_admin()));

create policy bukti_storage_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'bukti' and (owner = auth.uid() or public.is_admin()));

-- -----------------------------------------------------------------------------
-- 9) Cegah penerima program khusus memindahkan baris ke program/akun lain
-- -----------------------------------------------------------------------------
create or replace function public.jaga_penerima_program()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'UPDATE'
     and (new.program_id is distinct from old.program_id
          or new.profil_id is distinct from old.profil_id) then
    raise exception 'program_id dan profil_id tidak boleh diubah';
  end if;
  return new;
end;
$$;

drop trigger if exists jaga_penerima_program on public.program_khusus_penerima;
create trigger jaga_penerima_program
before update on public.program_khusus_penerima
for each row execute function public.jaga_penerima_program();

-- -----------------------------------------------------------------------------
-- 10) Defense in depth: anon tidak boleh menulis & tidak boleh membaca
--     tabel internal. Select publik yang dibutuhkan tetap dipertahankan.
-- -----------------------------------------------------------------------------
revoke insert, update, delete, truncate, references, trigger
  on all tables in schema public from anon;

revoke select on public.profiles from anon;
revoke select on public.keuangan from anon;
revoke select on public.iuran from anon;
revoke select on public.program_khusus from anon;
revoke select on public.program_khusus_penerima from anon;
revoke select on public.anggota from anon;
revoke select on public.raport_atlet from anon;
revoke select on public.raport_pengukuran from anon;
revoke select on public.raport_performa from anon;
revoke select on public.raport_prestasi from anon;
revoke select on public.raport_kepribadian from anon;

-- Pastikan PostgREST memuat view & policy baru.
notify pgrst, 'reload schema';

commit;

-- =============================================================================
-- VERIFIKASI CEPAT (jalankan manual setelah commit; harus menghasilkan
-- has_function_privilege = false untuk anon/authenticated):
--
-- select has_function_privilege('anon', 'public.email_for_login(text)', 'execute');
-- select has_function_privilege('authenticated', 'public.email_for_login(text)', 'execute');
-- select has_function_privilege('service_role', 'public.email_for_login(text)', 'execute');
--
-- select polname, pg_get_expr(polqual, polrelid) as using_expr
-- from pg_policy
-- where polrelid in ('public.keuangan'::regclass, 'public.profiles'::regclass,
--                    'public.iuran'::regclass, 'public.anggota'::regclass,
--                    'public.program_latihan'::regclass);
-- =============================================================================
