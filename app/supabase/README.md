# Setup Supabase — Throttle Warriors

Panduan cepat menghubungkan aplikasi Next.js di folder `app/` ke project Supabase.

## 1. Buat Project Supabase
1. Buka [supabase.com](https://supabase.com) → **New Project**.
2. Pilih region terdekat (**Singapore — `ap-southeast-1`**) agar latensi Indonesia optimal.

## 2. Jalankan SQL Schema
1. Di Supabase Dashboard, buka **SQL Editor → New Query**.
2. Copy seluruh isi file [schema.sql](./schema.sql), lalu klik **Run**.
   Script ini otomatis membuat:
   - Semua tabel inti PRD + tabel pendukung (`shipping_rate_cache`, `fly_spots`, `gallery_items`, `repair_bookings`, `news_posts`).
   - **Constraint Anti-Double Booking** (`EXCLUDE USING gist`) pada `rental_bookings`.
   - **Constraint Deposit Wajib** (`deposit_amount > 0`) untuk semua unit `rental`.
   - **Trigger Moderasi Wajib** agar member non-admin tidak bisa *self-approve* listing.
   - **Function `calculate_platform_fee()`** berbasis tabel `platform_settings`.
   - **Row Level Security (RLS)** ketat + view publik aman `public_pilots`.
   - **5 Storage Buckets** (`avatars`, `rigs`, `products`, `gallery`, `payout-proofs`).

## 3. Isi Environment Variables
1. Salin `.env.example` menjadi `.env.local`:
   ```bash
   cd app
   cp .env.example .env.local
   ```
2. Ambil `Project URL`, `anon public key`, dan `service_role key` dari **Project Settings → API**, lalu isi ke `.env.local`.

## 4. Jadikan Akun Pertama sebagai Admin
Setelah mendaftar lewat aplikasi (atau membuat user di **Authentication → Users**), jalankan di SQL Editor:
```sql
update public.profiles
set role = 'admin', is_seller_verified = true
where callsign = 'callsign_kamu';
```

## 5. Alamat Profil & Password
Untuk menambahkan alamat lengkap pilot, jalankan migration [20261223_profile_address.sql](./migrations/20261223_profile_address.sql) di SQL Editor. Migration ini menambahkan alamat jalan, provinsi, kota, kecamatan, kelurahan, kode pos, dan `rajaongkir_destination_id` pada `profiles`.

Setelah migration dijalankan, halaman `/dashboard/profile` menyediakan pencarian wilayah dari RajaOngkir, form alamat lengkap, dan **Update Password** melalui Supabase Auth. Isi `RAJAONGKIR_API_KEY` di `.env.local` agar pencarian wilayah aktif; API key tetap dipanggil dari server melalui `/api/shipping/destinations`.

## 6. Setup Cloudflare R2 untuk Gambar
Semua gambar dinamis aplikasi diunggah ke Cloudflare R2 melalui endpoint server `/api/upload`. Supabase Storage tidak dipakai sebagai fallback.

1. Buat **R2 API Token** di Cloudflare Dashboard dengan izin object read/write untuk bucket yang digunakan.
2. Isi variabel berikut di `.env.local`:
   ```env
   R2_ACCOUNT_ID=...
   R2_ACCESS_KEY_ID=...
   R2_SECRET_ACCESS_KEY=...
   R2_BUCKET_NAME=...
   R2_PUBLIC_URL=https://media.domain-kamu.com
   ```
3. Pastikan bucket memiliki custom domain atau public `r2.dev` URL yang sama dengan `R2_PUBLIC_URL` agar gambar dapat ditampilkan di browser.

Gunakan helper `uploadUserImage()` di `src/lib/supabase/storage.ts`. Gambar otomatis dikompres ke **WebP** (maks. `1280px`) di browser sebelum dikirim ke R2. Jika konfigurasi R2 belum lengkap, upload akan gagal dengan pesan yang jelas dan tidak menyimpan gambar ke Supabase Storage.

## 7. News & Events Blog

Halaman blog tersedia di `/news` dan membaca artikel published dari tabel `news_posts`. Jika project Supabase belum memiliki tabel ini, jalankan migration [20261222_news_posts.sql](./migrations/20261222_news_posts.sql) melalui SQL Editor.

## 8. Pilot Management (Ban / Delete)

Jalankan migration [20261227_pilot_management.sql](./migrations/20261227_pilot_management.sql) di **Supabase SQL Editor**. Migration ini menambahkan status banned/soft-delete pada `profiles`, menyembunyikan pilot tersebut dari `public_pilots`, dan menyembunyikan seluruh thread/balasan community feed mereka.

Setelah migration dijalankan, buka `/admin/pilots` untuk CRUD pilot: tambah, detail, edit, ban/unban, hapus, dan pulihkan. Halaman `/admin/members` lama otomatis diarahkan ke `/admin/pilots`.
