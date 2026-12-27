-- Migrasi v2: Catatan opsional penilai khusus (Ketua & Pengurus Angkatan)
-- Jalankan script singkat ini di SQL Editor Supabase jika database sudah terpasang sebelumnya.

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
