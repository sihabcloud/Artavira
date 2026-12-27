-- Skema Database PostgreSQL: Absensi Arthavira XV
-- Jalankan seluruh script ini di SQL Editor Supabase.
-- Semua tabel mengaktifkan Row Level Security (RLS) TANPA policy publik.
-- Seluruh akses baca/tulis hanya melalui Supabase Edge Function `api` dengan service_role key.

create extension if not exists pgcrypto;

-- 1. Tabel Anggota
create table if not exists public.anggota (
  nim text primary key,
  nama text not null,
  pin_hash text,
  avatar_url text
);

-- 2. Tabel Kegiatan
create table if not exists public.kegiatan (
  id uuid primary key default gen_random_uuid(),
  periode text not null,
  judul text not null,
  jenis text not null check (jenis in ('Rapat', 'Kajian', 'Proker')),
  waktu timestamptz not null,
  tempat text not null,
  buka boolean not null default true,
  kode text not null check (char_length(kode) = 4),
  token uuid not null unique default gen_random_uuid(),
  maps_url text,
  materi_url text,
  materi_nama text,
  materi_tipe text
);

create index if not exists idx_kegiatan_periode on public.kegiatan (periode);
create index if not exists idx_kegiatan_token on public.kegiatan (token);

-- 3. Tabel Kehadiran
create table if not exists public.hadir (
  kegiatan_id uuid not null references public.kegiatan(id) on delete cascade,
  nim text not null references public.anggota(nim) on delete cascade,
  waktu timestamptz not null default now(),
  primary key (kegiatan_id, nim),
  unique (kegiatan_id, nim)
);

create index if not exists idx_hadir_nim on public.hadir (nim);

-- 4. Tabel Nilai Pemateri (Kriteria: Intelektualitas)
create table if not exists public.nilai (
  kegiatan_id uuid not null references public.kegiatan(id) on delete cascade,
  nim text not null references public.anggota(nim) on delete cascade,
  bintang int not null check (bintang between 1 and 5),
  primary key (kegiatan_id, nim),
  unique (kegiatan_id, nim)
);

create index if not exists idx_nilai_nim on public.nilai (nim);

-- 5. Tabel Token Penilai Khusus (Ketua Angkatan & Pengurus Angkatan)
create table if not exists public.penilai_token (
  id uuid primary key default gen_random_uuid(),
  periode text not null,
  peran text not null check (peran in ('ketua', 'pengurus')),
  label text not null,
  token uuid not null unique default gen_random_uuid(),
  aktif boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists idx_penilai_token_periode on public.penilai_token (periode);
create index if not exists idx_penilai_token_token on public.penilai_token (token);

-- 6. Tabel Nilai Kriteria (Integritas, Loyalitas, Kontribusi, Solidaritas)
create table if not exists public.nilai_kriteria (
  id uuid primary key default gen_random_uuid(),
  token_id uuid not null references public.penilai_token(id) on delete cascade,
  periode text not null,
  nim text not null references public.anggota(nim) on delete cascade,
  kriteria text not null check (kriteria in ('integritas', 'loyalitas', 'kontribusi', 'solidaritas')),
  bintang int not null check (bintang between 1 and 5),
  updated_at timestamptz not null default now(),
  unique (token_id, nim, kriteria)
);

create index if not exists idx_nilai_kriteria_periode_nim on public.nilai_kriteria (periode, nim);
create index if not exists idx_nilai_kriteria_token on public.nilai_kriteria (token_id);

-- 7. Tabel Prestasi Anggota
create table if not exists public.prestasi (
  id uuid primary key default gen_random_uuid(),
  periode text not null,
  nim text not null references public.anggota(nim) on delete cascade,
  judul text not null,
  tanggal date not null,
  keterangan text
);

create index if not exists idx_prestasi_periode_nim on public.prestasi (periode, nim);

-- 8. Tabel Catatan Singkat Penilai Khusus (Opsional)
create table if not exists public.penilai_catatan (
  token_id uuid not null references public.penilai_token(id) on delete cascade,
  nim text not null references public.anggota(nim) on delete cascade,
  catatan text not null default '',
  updated_at timestamptz not null default now(),
  primary key (token_id, nim),
  unique (token_id, nim)
);

create index if not exists idx_penilai_catatan_token on public.penilai_catatan (token_id);

-- 9. Tabel Rate Limit Percobaan Login / Akses
create table if not exists public.percobaan (
  kunci text primary key,
  jumlah int not null default 0,
  sampai timestamptz
);

-- 10. Tabel Langganan Web Push Notification (PWA)
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  nim text references public.anggota(nim) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_push_subscriptions_nim on public.push_subscriptions (nim);

-- =========================================================================
-- KEAMANAN KETAT: Aktifkan RLS di SEMUA tabel tanpa policy publik
-- =========================================================================
alter table public.anggota enable row level security;
alter table public.kegiatan enable row level security;
alter table public.hadir enable row level security;
alter table public.nilai enable row level security;
alter table public.penilai_token enable row level security;
alter table public.nilai_kriteria enable row level security;
alter table public.penilai_catatan enable row level security;
alter table public.prestasi enable row level security;
alter table public.percobaan enable row level security;
alter table public.push_subscriptions enable row level security;

-- Cabut akses langsung dari role publik (anon & authenticated) sebagai pertahanan berlapis.
-- Edge Function tetap dapat mengakses semua tabel menggunakan service_role.
revoke all on table public.anggota from anon, authenticated;
revoke all on table public.kegiatan from anon, authenticated;
revoke all on table public.hadir from anon, authenticated;
revoke all on table public.nilai from anon, authenticated;
revoke all on table public.penilai_token from anon, authenticated;
revoke all on table public.nilai_kriteria from anon, authenticated;
revoke all on table public.penilai_catatan from anon, authenticated;
revoke all on table public.prestasi from anon, authenticated;
revoke all on table public.percobaan from anon, authenticated;
revoke all on table public.push_subscriptions from anon, authenticated;

-- Bucket Supabase Storage untuk materi kegiatan (PDF, PPT, DOCX, dll.)
insert into storage.buckets (id, name, public)
values ('materi', 'materi', true)
on conflict (id) do update set public = true;

insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do update set public = true;
