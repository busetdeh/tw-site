-- ============================================================================
-- Throttle Warriors — Demo Listing Moderation Queue Seed (Idempotent)
-- Jalankan di Supabase Dashboard -> SQL Editor setelah schema.sql
--
-- Menambahkan 5 produk sparepart member berstatus 'pending_review'
-- agar tab Listing Moderation Queue & badge merah di sidebar /admin terisi.
-- ============================================================================

do $$
declare
  v_seller_id uuid;
  v_prod_id uuid;
begin
  -- Pilih member non-admin jika ada; fallback ke akun pertama di profiles
  select id into v_seller_id
  from public.profiles
  order by (role = 'member') desc, created_at asc
  limit 1;

  if v_seller_id is null then
    raise notice 'Belum ada profile di public.profiles — daftar akun dulu lalu jalankan ulang script ini.';
    return;
  end if;

  insert into public.products (
    seller_id, listing_type, sku, name, slug, description, condition,
    base_price, deposit_amount, weight_grams, origin_city_name,
    images, moderation_status, is_active
  ) values
    (
      v_seller_id, 'sparepart', 'TW-MOD-001', 'ImpulseRC Apex 5" Top Plate (Carbon)', 'demo-mod-apex-top-plate',
      'Top plate cadangan original ImpulseRC Apex 5 inch tebal 2mm, kondisi baru belum pernah dipasang.',
      'new', 320000, 0, 80, 'Jakarta Selatan',
      array['/images/shop/image_3.png'], 'pending_review', true
    ),
    (
      v_seller_id, 'sparepart', 'TW-MOD-002', 'Foxeer Reaper Extreme 2.5W VTX', 'demo-mod-foxeer-reaper-vtx',
      'VTX analog high power bekas pemakaian 4 sesi, output normal tidak overheat. Bonus kabel MMCX to SMA.',
      'used', 650000, 0, 65, 'Bandung',
      array['/images/shop/image_4.png'], 'pending_review', true
    ),
    (
      v_seller_id, 'sparepart', 'TW-MOD-003', 'Tattu R-Line 6S 1300mAh 150C (x2 Pack)', 'demo-mod-tattu-rline-6s-x2',
      'Sepasang baterai LiPo 6S bekas race ringan, IR seimbang di bawah 3mΩ, disimpan selalu di storage voltage.',
      'used', 540000, 0, 420, 'Surabaya',
      array['/images/shop/image_2.png'], 'pending_review', true
    ),
    (
      v_seller_id, 'sparepart', 'TW-MOD-004', 'SpeedyBee F405 V4 BLS 55A Stack', 'demo-mod-speedybee-f405-v4',
      'Flight controller + ESC 4-in-1 55A baru BNIB segel pabrik, support Bluetooth tuning via aplikasi.',
      'new', 1050000, 0, 110, 'Yogyakarta',
      array['/images/shop/image_1.png'], 'pending_review', true
    ),
    (
      v_seller_id, 'sparepart', 'TW-MOD-005', 'RadioMaster Pocket ELRS 2.4GHz (Charcoal)', 'demo-mod-radiomaster-pocket',
      'Remote compact ELRS 2.4GHz bekas mulus lengkap dengan dus, kantong bawaan, dan baterai 18650.',
      'used', 920000, 0, 480, 'Denpasar',
      array['/images/admin-products/image_2.png'], 'pending_review', true
    )
  on conflict (slug) do nothing;

  for v_prod_id in
    select id from public.products
    where slug in (
      'demo-mod-apex-top-plate',
      'demo-mod-foxeer-reaper-vtx',
      'demo-mod-tattu-rline-6s-x2',
      'demo-mod-speedybee-f405-v4',
      'demo-mod-radiomaster-pocket'
    )
  loop
    if not exists (select 1 from public.product_variants where product_id = v_prod_id) then
      insert into public.product_variants (product_id, label, stock)
      values (v_prod_id, 'Default', 2);
    end if;
  end loop;
end $$;
