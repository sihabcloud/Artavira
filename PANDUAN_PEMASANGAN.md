# Panduan Pemasangan — Absensi Arthavira XV

Panduan ini disusun langkah demi langkah untuk memasang backend **Supabase** dan frontend **Absensi Arthavira XV** dari awal hingga siap digunakan oleh anggota, admin, pemateri, ketua angkatan, dan pengurus angkatan.

---

## Informasi Proyek Supabase

- **Project URL**: `https://htqdcmvcyzbppdyfegsf.supabase.co`
- **Project Ref**: `htqdcmvcyzbppdyfegsf`
- **Edge Function**: `api` (file: `supabase/functions/api/index.ts`)
- **Skema Database**: `supabase/schema.sql`

> **Peringatan Keamanan Penting**
> Jangan pernah menaruh `service_role` key ke dalam file `.env`, `.env.local`, atau variabel berawalan `VITE_*`.
> Frontend hanya boleh memakai `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` (kunci publik).

---

## Langkah 1: Pasang Skema Database (SQL)

1. Buka [Supabase Dashboard](https://supabase.com/dashboard) lalu pilih proyek Anda.
2. Di menu kiri, klik **SQL Editor**.
3. Klik **New query**.
4. Salin seluruh isi file `supabase/schema.sql`, lalu tempel ke editor.
5. Klik tombol **Run** (atau `Ctrl + Enter`).
6. Pastikan muncul pesan sukses tanpa error.

Untuk memverifikasi:
- Buka menu **Table Editor**, pastikan 8 tabel berikut sudah ada:
  1. `anggota`
  2. `kegiatan`
  3. `hadir`
  4. `nilai`
  5. `penilai_token`
  6. `nilai_kriteria`
  7. `prestasi`
  8. `percobaan`
- Pastikan setiap tabel memiliki badge **RLS Enabled** (tanpa policy publik).

---

## Langkah 2: Ambil Project URL & Anon Public Key

1. Di Supabase Dashboard, buka **Project Settings** > **API** (atau **API Keys**).
2. Salin dua nilai ini:
   - **Project URL**: `https://htqdcmvcyzbppdyfegsf.supabase.co`
   - **anon / public key** (JWT panjang atau publishable key)
3. Jangan menyalin atau membagikan `service_role` key ke siapa pun.

---

## Langkah 3: Atur Secrets Edge Function

Secrets ini digunakan oleh server Edge Function `api`. Nilai `SUPABASE_URL` dan `SUPABASE_SERVICE_ROLE_KEY` **sudah otomatis disediakan (built-in)** oleh Supabase.

Anda hanya perlu menambahkan 3 secret tambahan:

| Nama Secret | Contoh Nilai | Keterangan |
| --- | --- | --- |
| `ADMIN_PASSWORD` | `Arthavira#2026!Kuat` | Kata sandi masuk panel Admin (gunakan yang kuat & unik) |
| `PERIODE` | `2026-2027` | Periode aktif absensi & leaderboard (default `2026-2027`) |
| `APP_URL` | `https://absensi-arthavira.vercel.app` | URL frontend hasil deploy (untuk CORS) |

### Cara lewat Dashboard Supabase
1. Buka **Edge Functions** > **Manage secrets** (atau **Project Settings** > **Edge Functions**).
2. Tambahkan `ADMIN_PASSWORD`, `PERIODE`, dan `APP_URL`.
3. Simpan perubahan.

### Cara lewat Supabase CLI
```powershell
npx supabase login
npx supabase link --project-ref htqdcmvcyzbppdyfegsf
npx supabase secrets set ADMIN_PASSWORD="GANTI_DENGAN_PASSWORD_KUAT" PERIODE="2026-2027" APP_URL="https://domain-frontend-anda.vercel.app"
```

---

## Langkah 4: Deploy Edge Function `api`

### Opsi A: Menggunakan Supabase CLI (Disarankan)
Pastikan sudah berada di folder `D:\absensi-arthavira`:

```powershell
npx supabase functions deploy api --no-verify-jwt
```

> **Mengapa `--no-verify-jwt`?**
> Aplikasi ini memiliki login kustom berbasis NIM + PIN (untuk anggota), kata sandi (untuk admin), serta tautan token khusus (untuk pemateri & penilai). Validasi keamanan dilakukan langsung di dalam Edge Function dengan PBKDF2, rate limit, dan perbandingan konstan.

### Opsi B: Menggunakan Dashboard Supabase
1. Buka **Edge Functions** > **Deploy a new function** > **Via Editor**.
2. Beri nama fungsi: **`api`**.
3. Salin seluruh isi file `supabase/functions/api/index.ts`.
4. Klik **Deploy**.
5. Pada pengaturan fungsi `api`, matikan opsi **Verify JWT** (karena verifikasi dilakukan di dalam kode server).

Alamat endpoint API Anda setelah terpasang:
```text
https://htqdcmvcyzbppdyfegsf.supabase.co/functions/v1/api
```

---

## Langkah 5: Konfigurasi Frontend & Hosting

### A. Menjalankan di Komputer Lokal
1. Salin `.env.example` menjadi `.env`:
   ```powershell
   Copy-Item .env.example .env
   ```
2. Buka `.env`, isi `VITE_SUPABASE_ANON_KEY` dengan anon key dari Langkah 2.
3. Install paket dan jalankan server lokal:
   ```powershell
   npm install
   npm run dev
   ```
4. Untuk membuat build produksi:
   ```powershell
   npm run build
   ```

### B. Deploy ke Vercel / Netlify / Cloudflare Pages
1. Push proyek ke repository GitHub/GitLab pribadi (pastikan `.env` tidak ikut ter-upload karena sudah ada di `.gitignore`).
2. Hubungkan repository ke layanan hosting pilihan Anda.
3. Pengaturan build:
   - **Framework Preset**: Vite
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
4. Tambahkan **Environment Variables** di dashboard hosting:
   - `VITE_SUPABASE_URL` = `https://htqdcmvcyzbppdyfegsf.supabase.co`
   - `VITE_SUPABASE_ANON_KEY` = *(anon public key)*
5. Deploy, lalu salin URL produksi yang didapat ke secret `APP_URL` di Supabase (Langkah 3).

---

## Langkah 6: Impor Data Anggota Awal

1. Buka aplikasi dan masuk ke tab **Admin** menggunakan `ADMIN_PASSWORD`.
2. Pilih menu **Impor Anggota** di sidebar kiri.
3. Siapkan file CSV dengan format dua kolom: `nim,nama` (lihat contoh di `data/contoh_anggota.csv`).
4. Unggah file CSV tersebut. Data anggota akan langsung masuk ke database.

Catatan:
- Anggota yang sudah ada dan sudah membuat PIN **tidak akan ter-reset** saat CSV diimpor ulang.
- Jika anggota lupa PIN, Admin dapat menekan tombol **Reset PIN** pada daftar anggota.

---

## Langkah 7: Checklist Uji Penerimaan

Lakukan pengujian berikut sebelum aplikasi dibagikan ke seluruh anggota:

- [ ] **Login Pertama Anggota**: Masukkan NIM terdaftar + PIN baru (minimal 4 digit). Pastikan berhasil masuk dan melihat sapaan nama.
- [ ] **Verifikasi PIN Salah & Rate Limit**: Coba masukkan PIN salah beberapa kali; sistem menolak. Setelah 8 kali gagal, akun dikunci selama 10 menit.
- [ ] **Buat Kegiatan (Admin)**: Buat kegiatan uji coba, pastikan muncul kode acak 4 digit dan status **Buka**.
- [ ] **Absen Anggota**: Di akun anggota, masukkan kode 4 digit dan tekan **Saya hadir**. Status berubah menjadi sudah hadir.
- [ ] **Link Pemateri (`#p=<token>`)**: Salin link pemateri dari Admin, buka di tab incognito tanpa login, beri nilai 1–5 bintang Intelektualitas kepada peserta hadir.
- [ ] **Link Penilai Khusus (`#k=<token>`)**: Di menu **Penilai Khusus**, buat token untuk `ketua` dan `pengurus`. Buka linknya di tab incognito tanpa login, beri nilai 1–5 bintang untuk Integritas, Loyalitas, Kontribusi, dan Solidaritas.
- [ ] **Leaderboard 6 Kriteria**: Klik kartu podium (1–3) atau baris daftar (4+) pada Leaderboard anggota maupun admin. Pastikan dropdown statistik menampilkan lengkap: Integritas, Intelektualitas, Loyalitas, Kontribusi, Solidaritas, dan Keaktifan.
- [ ] **Privasi Anggota**: Pastikan Leaderboard di tampilan anggota **hanya menampilkan 5 teratas** (anggota dengan minimal 1 kehadiran) dan **tidak menampilkan NIM**.
- [ ] **Prestasi & Rekap Admin**: Tambah lalu hapus 1 data prestasi di menu Prestasi; pastikan Admin melihat seluruh anggota lengkap dengan NIM, persentase hadir, dan kategori (`Sangat aktif` / `Aktif` / `Kurang aktif`).
- [ ] **Instalasi PWA**: Buka aplikasi di browser HP, pastikan opsi **Tambahkan ke Layar Utama** muncul dengan ikon Arthavira XV.

---

## Troubleshooting Umum

| Gejala | Penyebab & Solusi |
| --- | --- |
| Error `"ADMIN_PASSWORD belum diatur..."` | Secret `ADMIN_PASSWORD` belum diset di Supabase Edge Functions Secrets. Ulangi Langkah 3. |
| Error `401 Unauthorized` saat memanggil API | Pastikan `--no-verify-jwt` digunakan saat deploy fungsi `api`, dan `VITE_SUPABASE_ANON_KEY` sudah diisi dengan benar di `.env`. |
| Error CORS di console browser | Pastikan Edge Function `api` sudah ter-deploy versi terbaru dan secret `APP_URL` sesuai dengan domain frontend (tanpa path di belakang). |
| Link pemateri/penilai tidak ditemukan | Periksa apakah token sudah dihapus/dinonaktifkan oleh Admin atau URL hash (`#p=...` / `#k=...`) terpotong saat disalin. |
| `npm run build` gagal karena env kosong | Pastikan file `.env` sudah ada di `D:\absensi-arthavira\.env`. |
