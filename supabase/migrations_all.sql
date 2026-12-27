-- =========================================================================
-- MIGRASI GABUNGAN ALL-IN-ONE: Absensi Arthavira XV
-- Cukup jalankan 1 FILE INI di SQL Editor Supabase!
-- Mencakup:
--   1. Catatan opsional penilai khusus (penilai_catatan)
--   2. Lokasi Google Maps & file materi kegiatan (kegiatan.maps_url, materi_*)
--   3. Foto / Karakter profil anggota (anggota.avatar_url)
--   4. Web Push Notification PWA (push_subscriptions)
--   5. Supabase Storage buckets: 'materi' & 'avatars' (public read)
-- =========================================================================

-- 1. Catatan opsional penilai khusus (Ketua & Pengurus Angkatan)
create table if not exists public.penilai_catatan (
  token_id uuid not null references public.penilai_token(id) on delete cascade,
  nim text not null references public.anggota(nim) on delete cascade,
  catatan text not null default '',
  updated_at timestamptz not null default now(),
  primary key (token_id, nim),
  unique (token_id, nim)
);

create index if not exists idx_penilai_catatan_token on public.penilai_catatan (token_id);
alter table public.penilai_catatan enable row level security;
revoke all on table public.penilai_catatan from anon, authenticated;

-- 2. Kolom lokasi Maps & materi pada tabel kegiatan
alter table public.kegiatan add column if not exists maps_url text;
alter table public.kegiatan add column if not exists materi_url text;
alter table public.kegiatan add column if not exists materi_nama text;
alter table public.kegiatan add column if not exists materi_tipe text;

-- 3. Kolom avatar / foto profil pada tabel anggota
alter table public.anggota add column if not exists avatar_url text;

-- 4. Tabel langganan Web Push Notification (PWA)
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  nim text references public.anggota(nim) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_push_subscriptions_nim on public.push_subscriptions (nim);
alter table public.push_subscriptions enable row level security;
revoke all on table public.push_subscriptions from anon, authenticated;

-- 5. Bucket Supabase Storage (public read; upload/delete hanya lewat Edge Function service_role)
insert into storage.buckets (id, name, public)
values ('materi', 'materi', true)
on conflict (id) do update set public = true;

insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do update set public = true;
