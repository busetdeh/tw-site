-- ============================================================================
-- Throttle Warriors — 20 Dummy Seed Records (Idempotent / Aman dijalankan ulang)
-- Jalankan di Supabase Dashboard -> SQL Editor setelah schema.sql & 20261222_news_posts.sql
--
-- Komposisi (Total 20 data):
--   6 products (+ stok di product_variants): 2 Official Merch, 2 Sparepart, 2 Rental
--   4 events
--   4 news_posts
--   3 fly_spots
--   3 gallery_items
-- ============================================================================

do $$
declare
  v_seller_id uuid;
  v_prod_id uuid;
begin
  -- Ambil akun admin pertama (fallback: profile pertama yang ada)
  select id into v_seller_id
  from public.profiles
  order by (role = 'admin') desc, created_at asc
  limit 1;

  if v_seller_id is not null then
    -- ------------------------------------------------------------------------
    -- 1. PRODUCTS (6 items)
    -- ------------------------------------------------------------------------
    insert into public.products (
      seller_id, listing_type, sku, name, slug, description, condition,
      base_price, deposit_amount, weight_grams, origin_city_name,
      images, moderation_status, is_active
    ) values
      (
        v_seller_id, 'official_merch', 'TW-MRC-001', 'TW Carbon Pit Tee', 'tw-carbon-pit-tee',
        'Kaos pit-crew resmi Throttle Warriors bahan cotton combed 24s heavyweight dengan sablon reflektif merah.',
        'new', 225000, 0, 260, 'Jakarta Selatan',
        array['/images/shop/image_1.png'], 'approved', true
      ),
      (
        v_seller_id, 'official_merch', 'TW-MRC-002', 'TW Squadron Heavy Hoodie', 'tw-squadron-heavy-hoodie',
        'Hoodie fleece tebal edisi skuadron untuk sesi night fly dan gathering komunitas.',
        'new', 420000, 0, 620, 'Jakarta Selatan',
        array['/images/admin-products/image_2.png'], 'approved', true
      ),
      (
        v_seller_id, 'sparepart', 'TW-PRT-001', 'T-Motor F60 Pro V 1950KV (Set of 4)', 't-motor-f60-pro-v-1950kv',
        'Motor brushless 2207 6S bekas pemakaian ringan, bell mulus tanpa penyok, siap race.',
        'used', 890000, 0, 140, 'Bandung',
        array['/images/shop/image_3.png'], 'approved', true
      ),
      (
        v_seller_id, 'sparepart', 'TW-PRT-002', 'DJI O3 Air Unit (Like New)', 'dji-o3-air-unit',
        'VTX digital 4K DJI O3 Air Unit lengkap dengan kabel dan antena original. Sudah lolos tes.',
        'used', 2850000, 0, 120, 'Surabaya',
        array['/images/shop/image_4.png'], 'approved', true
      ),
      (
        v_seller_id, 'rental', 'TW-RNT-001', 'Ground Station Streamer Pack', 'ground-station-streamer-pack',
        'Paket hardcase lengkap monitor diversity, capture card HDMI, kabel, tripod, dan power bank untuk livestreaming event FPV.',
        'new', 150000, 200000, 3500, 'Jakarta Selatan',
        array['/images/rental/image_1.png'], 'approved', true
      ),
      (
        v_seller_id, 'rental', 'TW-RNT-002', '4-Channel Analog DVR Race Pack', '4ch-analog-dvr-race-pack',
        'Receiver 4-channel analog + DVR perekam race heat siap colok ke proyektor atau OBS.',
        'new', 180000, 250000, 2800, 'Surabaya',
        array['/images/admin-products/image_6.png'], 'approved', true
      )
    on conflict (slug) do nothing;

    -- Pastikan setiap produk punya minimal 1 variant stok
    for v_prod_id in
      select id from public.products
      where slug in (
        'tw-carbon-pit-tee', 'tw-squadron-heavy-hoodie',
        't-motor-f60-pro-v-1950kv', 'dji-o3-air-unit',
        'ground-station-streamer-pack', '4ch-analog-dvr-race-pack'
      )
    loop
      if not exists (select 1 from public.product_variants where product_id = v_prod_id) then
        insert into public.product_variants (product_id, label, stock)
        values (v_prod_id, 'Default', 8);
      end if;
    end loop;
  else
    raise notice 'Belum ada profile di public.profiles — 6 dummy products dilewati. Daftar akun dulu lalu jalankan ulang script ini.';
  end if;
end $$;

-- ----------------------------------------------------------------------------
-- 2. EVENTS (4 items)
-- ----------------------------------------------------------------------------
insert into public.events (
  slug, title, category, location, city, event_date,
  description, cover_image, max_participants, registration_fee, is_published
) values
  (
    'tw-night-series-round-2',
    'TW Night Series Round 2',
    'Race',
    'PIK 2 Indoor Warehouse',
    'Jakarta',
    now() + interval '10 days',
    'Balap FPV malam dengan LED gate merah. Kategori 5" Spec Class & Micro Whoop Open.',
    '/images/events/image_1.png', 48, 150000, true
  ),
  (
    'bandung-weekend-fun-fly',
    'Bandung Weekend Fun Fly',
    'Fun Fly',
    'Lapangan Terbuka Dago Atas',
    'Bandung',
    now() + interval '18 days',
    'Sesi freestyle santai pagi hari, sharing PID tune, dan ngopi bareng skuadron Bandung.',
    '/images/events/image_2.png', 60, 0, true
  ),
  (
    'surabaya-micro-whoop-open',
    'Surabaya Micro Whoop Open',
    'Race',
    'Basecamp Arena Surabaya',
    'Surabaya',
    now() + interval '26 days',
    'Turnamen tiny whoop indoor 1S 65mm untuk pemula dan pro dengan siaran livestream.',
    '/images/events/image_3.png', 32, 50000, true
  ),
  (
    'basecamp-pid-tuning-workshop',
    'Basecamp PID Tuning Workshop',
    'Workshop',
    'TW Basecamp Jaksel',
    'Jakarta Selatan',
    now() + interval '34 days',
    'Kelas praktis analisa Blackbox, filter gyro, dan soldering FC/ESC rapi bersama teknisi komunitas.',
    '/images/events/image_4.png', 20, 75000, true
  )
on conflict (slug) do nothing;

-- ----------------------------------------------------------------------------
-- 3. NEWS POSTS (4 items)
-- ----------------------------------------------------------------------------
insert into public.news_posts (
  slug, title, category, category_label, summary, content,
  cover_image, image_alt, location, published_at, author_name,
  read_minutes, is_featured, is_published
) values
  (
    'tw-night-series-round-1-recap',
    'TW Night Series Round 1: 48 Pilot, 120 Heat Tanpa Frame Drop',
    'recap', 'Event Recap',
    'Sorotan lengkap malam balap perdana musim 2026 di PIK 2 Indoor Warehouse dengan dukungan Ground Station Streamer Pack.',
    E'Sebanyak 48 pilot dari Jakarta, Bandung, dan Surabaya berkumpul di PIK 2 Indoor Warehouse untuk membuka musim balap Throttle Warriors 2026.\n\nDengan total 120 heat di bawah gerbang LED merah, seluruh race berhasil disiarkan secara langsung tanpa kendala sinyal menggunakan Ground Station Streamer Pack resmi komunitas.\n\nSelamat kepada podium utama @RYUSPEED (P1), @KAZEFPV (P2), dan @VORTEXFPV (P3). Pendaftaran Round 2 sudah dibuka di halaman Events!',
    '/images/events/image_1.png', 'TW Night Series Round 1 indoor LED track',
    'Jakarta', now() - interval '2 days', 'Throttle Warriors', 4, true, true
  ),
  (
    'panduan-spec-class-5-inch-2026',
    'Panduan & Aturan Resmi Spec Class 5-Inch Musim 2026',
    'rules', 'Race Rules',
    'Standar baterai 6S, batas KV motor, protokol fail-safe ELRS, dan aturan frekuensi VTX untuk menjaga persaingan tetap adil.',
    E'Memasuki musim 2026, pengurus Throttle Warriors merilis standar teknis Spec Class 5-Inch agar semua pilot bisa bersaing berdasarkan skill.\n\nSetiap peserta wajib menggunakan sistem VTX digital/analog pada frekuensi yang sudah ditentukan panitia, fail-safe aktif, serta kapasitas baterai maksimal 6S 1300mAh.\n\nCek kelengkapan rig sebelum scrutineering dimulai 60 menit sebelum heat pertama.',
    '/images/events/image_2.png', 'FPV drone spec class starting grid',
    'Indonesia', now() - interval '5 days', 'Race Committee', 3, false, true
  ),
  (
    'checklist-sewa-ground-station-streamer',
    'Checklist Wajib Sebelum Sewa Ground Station Streamer Pack',
    'gear', 'Gear & Tech',
    'Tips cepat merangkai monitor diversity, capture card, dan baterai cadangan untuk siaran balap FPV yang stabil.',
    E'Ground Station Streamer Pack Throttle Warriors dirancang ringkas dalam satu hardcase agar siap pakai di lapangan.\n\nSebelum melakukan pickup atau pengiriman kurir, pastikan tanggal sewa tidak bentrok dan siapkan kabel HDMI cadangan untuk kebutuhan OBS.\n\nDeposit jaminan bersifat wajib dan dikembalikan 100% setelah unit dicek kembali dalam kondisi lengkap.',
    '/images/rental/image_1.png', 'Ground Station Streamer Pack hardcase',
    'Jakarta Selatan', now() - interval '8 days', 'TW Tech Crew', 4, false, true
  ),
  (
    'chapter-bandung-buka-jadwal-latihan-rutin',
    'Chapter Bandung Buka Jadwal Fun Fly Rutin Tiap Akhir Pekan',
    'chapter', 'Chapter News',
    'Skuadron Bandung membuka sesi latihan bersama untuk pilot pemula yang ingin naik kelas dari simulator ke acro.',
    E'Kabar baik bagi pilot FPV di area Bandung dan sekitarnya! Setiap akhir pekan pagi, Chapter Bandung menggelar sesi fun fly terbuka.\n\nPilot senior siap membantu pengecekan build, binding ELRS, serta coaching dasar bagi member baru.\n\nDaftar gratis sebagai member Throttle Warriors untuk mendapatkan akses jadwal dan diskusi komunitas.',
    '/images/spots/image_2.png', 'Bandung mountain ridge FPV session',
    'Bandung', now() - interval '12 days', 'TW Bandung', 3, false, true
  )
on conflict (slug) do nothing;

-- ----------------------------------------------------------------------------
-- 4. FLY SPOTS (3 items)
-- ----------------------------------------------------------------------------
insert into public.fly_spots (
  slug, name, city, spot_type, coordinates, description, cover_image, safety_notes, is_published
) values
  (
    'pik-2-indoor-warehouse',
    'PIK 2 Indoor Warehouse',
    'Jakarta',
    'Indoor Arena',
    '-6.0485, 106.7012',
    'Arena indoor luas dengan instalasi LED gate malam hari, area pit-lane teduh, dan colokan charger.',
    '/images/spots/image_1.png',
    'Wajib lapor panitia; disarankan pakai prop guard untuk kelas whoop.',
    true
  ),
  (
    'dago-atas-open-field',
    'Dago Atas Open Field',
    'Bandung',
    'Open Field',
    '-6.8543, 107.6245',
    'Lahan terbuka berangin sejuk cocok untuk freestyle 5-inch, tes PID tuning, dan fun fly akhir pekan.',
    '/images/spots/image_2.png',
    'Terbang terbaik pukul 07:00–10:00 WIB sebelum angin kencang.',
    true
  ),
  (
    'kawah-putih-ridge',
    'Kawah Putih Ridge',
    'Bandung Selatan',
    'Mountain Ridge',
    '-7.1661, 107.4021',
    'Jalur long-range dan cinelifter pegunungan dengan lanskap kontras dramatis di pagi hari.',
    '/images/spots/image_3.png',
    'Gunakan GPS rescue dan pantau jarak VTX dengan ketat.',
    true
  )
on conflict (slug) do nothing;

-- ----------------------------------------------------------------------------
-- 5. GALLERY ITEMS (3 Albums, masing-masing 5 foto di media_urls[])
-- ----------------------------------------------------------------------------
alter table public.gallery_items
  add column if not exists album_name text,
  add column if not exists media_urls text[] not null default '{}'::text[];

insert into public.gallery_items (
  title, album_name, category, media_type, media_url, thumbnail_url, media_urls, is_featured
)
select v.title, v.album_name, v.category, v.media_type, v.media_url, v.thumbnail_url, v.media_urls, v.is_featured
from (values
  (
    'Neon Gate Powerloop',
    'TW Night Series Round 1',
    'Racing',
    'video',
    '/images/gallery/image_1.png',
    '/images/gallery/image_1.png',
    array[
      '/images/gallery/image_1.png',
      '/images/gallery/image_4.png',
      '/images/gallery/image_7.png',
      '/images/events/image_2.png',
      '/images/events/image_3.png'
    ],
    true
  ),
  (
    'Sundown Ridge Dive',
    'Bandung Mountain Sessions',
    'Freestyle',
    'photo',
    '/images/gallery/image_2.png',
    '/images/gallery/image_2.png',
    array[
      '/images/gallery/image_2.png',
      '/images/gallery/image_5.png',
      '/images/gallery/image_8.png',
      '/images/spots/image_2.png',
      '/images/spots/image_3.png'
    ],
    true
  ),
  (
    'Pit Lane Pre-Flight Check',
    'Basecamp Build & Pit Crew',
    'Events',
    'photo',
    '/images/gallery/image_3.png',
    '/images/gallery/image_3.png',
    array[
      '/images/gallery/image_3.png',
      '/images/gallery/image_6.png',
      '/images/gallery/image_9.png',
      '/images/events/image_4.png',
      '/images/events/image_5.png'
    ],
    true
  )
) as v(title, album_name, category, media_type, media_url, thumbnail_url, media_urls, is_featured)
where not exists (
  select 1 from public.gallery_items g where g.title = v.title
);

-- Pastikan album lama yang sudah ter-seed juga terisi minimal 5 foto
update public.gallery_items
set
  album_name = coalesce(album_name, 'TW Night Series Round 1'),
  media_urls = array[
    '/images/gallery/image_1.png',
    '/images/gallery/image_4.png',
    '/images/gallery/image_7.png',
    '/images/events/image_2.png',
    '/images/events/image_3.png'
  ]
where title = 'Neon Gate Powerloop' and coalesce(array_length(media_urls, 1), 0) < 5;

update public.gallery_items
set
  album_name = coalesce(album_name, 'Bandung Mountain Sessions'),
  media_urls = array[
    '/images/gallery/image_2.png',
    '/images/gallery/image_5.png',
    '/images/gallery/image_8.png',
    '/images/spots/image_2.png',
    '/images/spots/image_3.png'
  ]
where title = 'Sundown Ridge Dive' and coalesce(array_length(media_urls, 1), 0) < 5;

update public.gallery_items
set
  album_name = coalesce(album_name, 'Basecamp Build & Pit Crew'),
  media_urls = array[
    '/images/gallery/image_3.png',
    '/images/gallery/image_6.png',
    '/images/gallery/image_9.png',
    '/images/events/image_4.png',
    '/images/events/image_5.png'
  ]
where title = 'Pit Lane Pre-Flight Check' and coalesce(array_length(media_urls, 1), 0) < 5;
