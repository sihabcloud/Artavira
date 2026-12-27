# Dokumentasi Teknis Proyek — Absensi Arthavira XV

Dokumen ini menjelaskan arsitektur, skema database, daftar endpoint Edge Function, aturan perhitungan Leaderboard 6 kriteria, mekanisme keamanan, dan panduan troubleshooting proyek **Absensi Arthavira XV**.

---

## 1. Arsitektur Sistem

```text
[ Browser / PWA (HP & Desktop) ]
       │
       │ POST JSON { aksi, d }
       │ Header: Authorization: Bearer <ANON_KEY>, apikey: <ANON_KEY>
       ▼
[ Supabase Edge Function: /functions/v1/api ]
       │  (service_role key tersimpan aman di server)
       ├──► [ PostgreSQL (10 Tabel, RLS Aktif Tanpa Akses Publik) ]
       ├──► [ Supabase Storage Buckets: 'materi' & 'avatars' ]
       └──► [ Web Push Service (VAPID P-256) ──► HP Pengguna PWA ]
```

**Prinsip Utama**:
- Frontend **tidak pernah** mengakses database secara langsung dan **tidak pernah** menyimpan `service_role` key.
- Semua validasi, hashing PIN, rate limit, upload file, dan perhitungan ranking dilakukan di server (Edge Function `api`).
- Komunikasi frontend ↔ backend menggunakan satu endpoint seragam:
  - Request: `POST ${VITE_SUPABASE_URL}/functions/v1/api` dengan body `{ "aksi": "...", "d": { ... } }`
  - Response: `{ "ok": true, "data": ... }` atau `{ "ok": false, "error": "..." }`

---

## 2. Peran Pengguna & Akses

| Peran | Cara Masuk | Hak Akses Utama |
|---|---|---|
| **Anggota** | NIM + PIN (min. 4 digit; login pertama membuat PIN baru) | Presensi kode 4 digit, lihat materi & Maps, lihat statistik pribadi, ganti PIN, pilih 166 karakter / upload foto profil, lihat **Top 5 Leaderboard tanpa NIM**, aktifkan Web Push |
| **Admin (Sekretaris)** | Kata sandi `ADMIN_PASSWORD` | Buat/edit/hapus kegiatan, buka/tutup presensi, unggah/hapus materi, lihat daftar hadir, kelola tautan penilai khusus, lihat **semua peringkat + kategori keaktifan**, kelola prestasi, impor CSV & reset PIN, ekspor CSV |
| **Pemateri** | Tautan khusus per kegiatan (`#p=<token>`) tanpa login | Lihat peserta hadir & materi/Maps, beri/reset nilai **Intelektualitas** (1–5 bintang) |
| **Ketua & Pengurus Angkatan** | Tautan khusus per periode (`#k=<token>`) tanpa login | Beri/reset nilai **Integritas, Loyalitas, Kontribusi, Solidaritas** (1–5 bintang) + catatan singkat opsional per anggota |

---

## 3. Rumus Leaderboard 6 Kriteria

Total poin bintang adalah **penjumlahan langsung seluruh bintang tanpa pembobotan**:

```text
total_bintang = Integritas + Intelektualitas + Loyalitas + Kontribusi + Solidaritas + Keaktifan
```

- **Integritas, Loyalitas, Kontribusi, Solidaritas**: jumlah bintang dari Ketua Angkatan & Pengurus Angkatan (`nilai_kriteria`).
- **Intelektualitas**: jumlah bintang dari Pemateri pada seluruh kegiatan di periode aktif (`nilai`).
- **Keaktifan**: jumlah kehadiran kegiatan (`1 hadir = 1 poin bintang`).

**Aturan Pengurutan**:
1. `total_bintang` tertinggi (`DESC`)
2. `jumlah_hadir` terbanyak (`DESC`)
3. `nama` abjad (`ASC`)

Anggota yang belum pernah hadir (`jumlah_hadir = 0`) tidak ditampilkan di Top 5 publik anggota.

**Kategori Keaktifan (Khusus Admin)**:
- **Sangat aktif**: `>= 80%` kehadiran
- **Aktif**: `60% – 79.99%` kehadiran
- **Kurang aktif**: `< 60%` kehadiran

---

## 4. Skema Database (10 Tabel)

Seluruh tabel berada di schema `public` dengan **`ENABLE ROW LEVEL SECURITY`** dan **`REVOKE ALL FROM anon, authenticated`**:

1. `anggota` — `nim` (PK), `nama`, `pin_hash`, `avatar_url`
2. `kegiatan` — `id` (UUID PK), `periode`, `judul`, `jenis` (`Rapat`/`Kajian`/`Proker`), `waktu`, `tempat`, `buka`, `kode` (4 digit), `token` (UUID unique), `maps_url`, `materi_url`, `materi_nama`, `materi_tipe`
3. `hadir` — `(kegiatan_id, nim)` PK/unique, `waktu`
4. `nilai` — `(kegiatan_id, nim)` PK/unique, `bintang` (1–5) — *Intelektualitas dari Pemateri*
5. `penilai_token` — `id` (UUID PK), `periode`, `peran` (`ketua`/`pengurus`), `label`, `token` (UUID unique), `aktif`, `created_at`
6. `nilai_kriteria` — `id`, `token_id`, `periode`, `nim`, `kriteria`, `bintang` (1–5), `updated_at`, unique `(token_id, nim, kriteria)`
7. `penilai_catatan` — `(token_id, nim)` PK/unique, `catatan`, `updated_at`
8. `prestasi` — `id`, `periode`, `nim`, `judul`, `tanggal`, `keterangan`
9. `percobaan` — `kunci` (PK), `jumlah`, `sampai` *(rate limit 8x gagal / 10 menit)*
10. `push_subscriptions` — `id`, `endpoint` (unique), `p256dh`, `auth`, `nim`, `created_at`

**Storage Buckets (public read, write via Edge Function)**:
- `materi` — file materi kegiatan (maks. 10 MB; `pdf, ppt, pptx, doc, docx, xls, xlsx, png, jpg, jpeg, webp`)
- `avatars` — foto profil asli anggota (maks. 2 MB; `jpg, jpeg, png, webp`)

---

## 5. Daftar Aksi API Edge Function (`api`)

| Aksi | Peran | Fungsi |
|---|---|---|
| `masuk` | Anggota | Login NIM + PIN (auto-hash PIN saat login pertama), ambil kegiatan, Top 5 & statistik pribadi |
| `absen` | Anggota | Presensi kegiatan terbuka dengan kode 4 digit |
| `gantiPin` | Anggota | Ganti PIN mandiri dengan verifikasi PIN lama |
| `setAvatar` | Anggota | Simpan pilihan 166 karakter avatar lokal (`/avatars/...`) atau reset ke inisial |
| `uploadAvatar` | Anggota | Unggah foto profil asli (maks. 2 MB) ke bucket `avatars` |
| `admin` | Admin | Muat ringkasan, kegiatan, peringkat lengkap, prestasi & daftar penilai |
| `buat` | Admin | Buat kegiatan baru (kode acak 4 digit + token pemateri) & kirim Web Push |
| `editKegiatan` | Admin | Ubah judul, jenis, waktu, tempat & link Google Maps kegiatan |
| `hapusKegiatan` | Admin | Hapus kegiatan beserta data hadir & nilai terkait |
| `status` | Admin | Buka / tutup presensi kegiatan |
| `uploadMateri` | Admin | Unggah / ganti file materi ke bucket `materi` (maks. 10 MB) |
| `hapusMateri` | Admin | Hapus file materi dari bucket & database |
| `daftarHadir` | Admin | Lihat daftar peserta hadir & nilai intelektualitas per kegiatan |
| `resetPin` | Admin | Kosongkan `pin_hash` anggota agar dapat membuat PIN baru |
| `imporAnggota` | Admin | Impor massal anggota dari CSV (tanpa menimpa `pin_hash` anggota lama) |
| `prestasi` / `hapusPrestasi` | Admin | Tambah & hapus catatan prestasi |
| `buatPenilai` / `hapusPenilai` | Admin | Buat & hapus tautan token penilai khusus (`#k=`) |
| `pemateri` | Pemateri | Muat info kegiatan & daftar peserta hadir via token `#p=` |
| `nilai` / `resetNilai` | Pemateri | Simpan / reset nilai Intelektualitas (1–5 bintang) |
| `penilai` | Ketua/Pengurus | Muat daftar anggota, nilai 4 kriteria & catatan via token `#k=` |
| `nilaiKriteria` / `resetNilaiKriteria` | Ketua/Pengurus | Simpan / reset nilai 4 kriteria |
| `catatanPenilai` | Ketua/Pengurus | Simpan / hapus catatan singkat opsional per anggota |
| `getVapidPublicKey` | Publik | Ambil `VAPID_PUBLIC_KEY` untuk registrasi Web Push |
| `subscribePush` / `unsubscribePush` | PWA | Daftar / cabut langganan notifikasi push perangkat |

---

## 6. Mekanisme Keamanan

- **PBKDF2-SHA256** (`100.000` iterasi) + salt acak 16 byte untuk hash PIN anggota.
- **Constant-time comparison** untuk verifikasi password admin, PIN, dan kode 4 digit.
- **Rate Limiting**: 8 percobaan gagal berturut-turut dikunci selama 10 menit di tabel `percobaan`.
- **Formula Injection Defense**: sanitasi input teks & netralisasi awalan `=`, `+`, `-`, `@` pada ekspor CSV.
- **Strict RLS**: semua akses baca/tulis dibatasi hanya lewat Edge Function `api`.

---

## 7. Pratinjau Materi di Dalam Web

`MateriPreviewModal.tsx` menampilkan materi langsung di dalam web tanpa langsung mengunduh:
- **PDF** → Browser PDF Viewer bawaan (tersedia tombol *Ganti Viewer* ke Google Docs Viewer).
- **PPT / PPTX / DOC / DOCX / XLS / XLSX** → Microsoft Office Online Viewer (full-width di HP maupun desktop).
- **Gambar** → Native image viewer responsif.
- Pada layar HP otomatis fullscreen (`100dvh`) dan tetap menyediakan tombol **Unduh** serta **Buka di Tab Baru**.

---

## 8. Troubleshooting Cepat

- **`Gagal terhubung ke server` saat login**: pastikan Edge Function `api` sudah di-deploy di Supabase dan `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` sudah sesuai (dan saat build Docker, variabel ini wajib diset sebagai **build-time args / env**).
- **Notifikasi Web Push tidak muncul di HP**: pastikan web diakses via **HTTPS** (wajib untuk Service Worker & Push API), user sudah klik *Aktifkan Notifikasi*, dan 3 secret VAPID (`VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`) sudah diisi di Edge Functions Secrets.
- **Preview PPT/PDF kosong**: klik tombol **Ganti Viewer** di header modal atau pastikan bucket `materi` berstatus **public**.
