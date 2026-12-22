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

## 5. Optimasi Storage Gratis
Gunakan helper `uploadUserImage()` di `src/lib/supabase/storage.ts` agar setiap gambar otomatis dikompres ke **WebP** (maks. `1280px`) di browser sebelum diunggah.

## 6. News & Events Blog

Halaman blog tersedia di `/news` dan membaca artikel published dari tabel `news_posts`. Jika project Supabase belum memiliki tabel ini, jalankan migration [20261222_news_posts.sql](./migrations/20261222_news_posts.sql) melalui SQL Editor.
