-- Migrasi v3: Materi Kegiatan (PDF/PPT/dll), Link Google Maps Opsional, & Web Push Notifikasi PWA
-- Jalankan script ini di SQL Editor Supabase.

-- 1. Tambah kolom lokasi maps & file materi di tabel kegiatan
alter table public.kegiatan add column if not exists maps_url text;
alter table public.kegiatan add column if not exists materi_url text;
alter table public.kegiatan add column if not exists materi_nama text;
alter table public.kegiatan add column if not exists materi_tipe text;

-- 2. Tabel langganan Web Push Notification (PWA)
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

-- 3. Bucket Supabase Storage untuk file materi (PDF, PPT, DOCX, dll.)
-- Public read agar anggota bisa langsung membuka/mengunduh materi, sedangkan upload/delete hanya lewat Edge Function service_role.
insert into storage.buckets (id, name, public)
values ('materi', 'materi', true)
on conflict (id) do update set public = true;
