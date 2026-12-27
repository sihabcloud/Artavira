# Absensi Arthavira XV

Aplikasi **Presensi & Penilaian Kader 6 Kriteria** berbasis **PWA (Progressive Web App)** untuk **PMII Komnivpam — Angkatan Arthavira XV** (Periode 2026–2027).

Dibangun dengan **Vite + React + TypeScript + Tailwind CSS** di frontend, serta **Supabase (PostgreSQL + RLS + Edge Function + Storage)** di backend.

---

## Fitur Utama

- **Presensi Kode 4 Digit (OTP-style)**: input 4 kotak terpisah, anti-duplikasi di server, buka/tutup presensi real-time.
- **Sistem Penilaian 6 Kriteria & 3 Unsur Penilai**:
  1. **Integritas** — Ketua & Pengurus Angkatan (via tautan token `#k=<token>`)
  2. **Intelektualitas** — Pemateri (via tautan token per kegiatan `#p=<token>`)
  3. **Loyalitas** — Ketua & Pengurus Angkatan
  4. **Kontribusi** — Ketua & Pengurus Angkatan
  5. **Solidaritas** — Ketua & Pengurus Angkatan
  6. **Keaktifan** — otomatis dari data absensi (1 hadir = 1 poin bintang)
- **Leaderboard Podium 3D & Statistik Dropdown**: total poin bintang adalah penjumlahan langsung seluruh 6 kriteria. Klik kartu podium (1–3) maupun baris daftar peringkat untuk melihat rincian indikator statistik 6 kriteria lengkap.
- **166 Karakter Avatar & Upload Foto Profil Asli**: anggota dapat memilih karakter (11 kategori) atau mengunggah foto profil asli (maks. 2 MB) yang langsung tampil di Leaderboard.
- **Materi Kegiatan & Preview Langsung di Web**: Admin dapat mengunggah file materi (`PDF`, `PPT/PPTX`, `DOC/DOCX`, `XLS/XLSX`, gambar maks. 10 MB). Anggota & Pemateri dapat langsung melakukan **pratinjau di dalam modal** (bukan langsung download), lengkap dengan tombol **Ganti Viewer** & **Unduh**.
- **Lokasi Google Maps Opsional**: tautan lokasi opsional pada setiap kegiatan yang bisa langsung dibuka ke Google Maps.
- **Web Push Notification PWA**: HP yang memasang PWA dan menekan *Aktifkan Notifikasi* otomatis menerima notifikasi saat Admin membuat kegiatan baru.
- **Navigasi Responsif**: Sidebar kiri di desktop dan **Mobile Bottom Navbar** di HP untuk Anggota maupun Admin.
- **Fitur Pendukung**: ingat sesi login, ganti PIN mandiri, filter & pencarian kegiatan, streak kehadiran, target 5 besar, catatan singkat penilai, progres penilaian, reset nilai, edit/hapus kegiatan, impor CSV anggota, reset PIN admin, ekspor rekap CSV aman, dan modal konfirmasi.

---

## Struktur Proyek

```text
.
├── Dockerfile                 # Multi-stage build (Node 22 -> Nginx 1.27 Alpine)
├── docker-compose.yml         # Deploy cepat 1 perintah via Docker Compose
├── nginx.conf                 # Config SPA fallback, gzip, cache & security headers
├── .env.example               # Template environment variable frontend
├── data/
│   └── contoh_anggota.csv     # Contoh format impor anggota (nim,nama)
├── public/
│   ├── avatars/               # 166 aset karakter avatar
│   ├── manifest.json          # Konfigurasi PWA
│   ├── sw.js                  # Service Worker (cache shell + Web Push)
│   └── logo-arthavira.png     # Logo resmi Arthavira XV
├── src/
│   ├── App.tsx                # Hash routing (#p=, #k=) & session persistence
│   ├── lib/                   # API client, TypeScript types, manifest avatar
│   └── components/            # Login, Anggota, Admin, Pemateri, Penilai, Leaderboard, Modals
├── supabase/
│   ├── schema.sql             # Skema database lengkap (10 tabel + RLS + Storage)
│   ├── migrations_all.sql     # Migrasi gabungan all-in-one untuk update DB lama
│   └── functions/api/index.ts # Supabase Edge Function `api`
├── PANDUAN_PEMASANGAN.md      # Panduan deploy pemula langkah demi langkah
└── DOKUMENTASI_PROYEK.md      # Dokumentasi teknis arsitektur, API & database
```

---

## Environment Variables

Salin `.env.example` menjadi `.env`:

```env
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<anon_public_key_supabase>
```

> **Peringatan Keamanan**: Jangan pernah menaruh `service_role` key atau `VAPID_PRIVATE_KEY` pada file `.env` frontend atau variabel berawalan `VITE_*`.

---

## Menjalankan Lokal (Development)

```bash
npm install
npm run dev
```

Aplikasi berjalan di `http://localhost:5173/`.

---

## Deploy Menggunakan Docker (Fleksibel di Mana Saja)

### 1. Docker Compose (Direkomendasikan untuk VPS / Server)

Pastikan file `.env` sudah terisi `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY`, lalu jalankan:

```bash
docker compose up -d --build
```

Aplikasi otomatis aktif di `http://localhost:8080` (bisa diubah via env `APP_PORT`).

### 2. Docker Build Manual

```bash
docker build \
  --build-arg VITE_SUPABASE_URL=https://<project-ref>.supabase.co \
  --build-arg VITE_SUPABASE_ANON_KEY=<anon_public_key> \
  -t absensi-arthavira .

docker run -d -p 8080:80 --name absensi-arthavira absensi-arthavira
```

### 3. Deploy di Coolify / Railway / Render / Dokploy

1. Pilih sumber repository Git ini (`Dockerfile` akan terdeteksi otomatis).
2. Tambahkan **Environment Variables** (Build-time):
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
3. Port container: **`80`**.
4. Klik **Deploy** — selesai!

---

## Setup Backend Supabase (Ringkas)

1. Jalankan `supabase/schema.sql` (untuk project baru) atau `supabase/migrations_all.sql` (untuk update project lama) di **SQL Editor**.
2. Deploy `supabase/functions/api/index.ts` ke **Edge Functions** dengan nama **`api`** (matikan opsi *Verify JWT*).
3. Tambahkan **Secrets** di **Edge Functions → Secrets**:
   - `ADMIN_PASSWORD` (kata sandi panel admin)
   - `PERIODE` (`2026-2027`)
   - `APP_URL` (URL domain frontend produksi)
   - *(Opsional untuk Web Push)* `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`

Dokumentasi teknis lengkap tersedia di [DOKUMENTASI_PROYEK.md](DOKUMENTASI_PROYEK.md) dan panduan pemula di [PANDUAN_PEMASANGAN.md](PANDUAN_PEMASANGAN.md).
