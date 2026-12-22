-- ============================================================================
-- Migration: Hero Banners Management for Homepage Carousel
-- Jalankan di Supabase Dashboard -> SQL Editor
-- ============================================================================

create table if not exists public.hero_banners (
  id uuid primary key default gen_random_uuid(),
  headline text not null,
  description text not null,
  image_url text not null,
  image_alt text not null default '',
  primary_cta_label text not null default 'Explore Marketplace',
  primary_cta_href text not null default '/shop',
  secondary_cta_label text not null default 'Join Free',
  secondary_cta_href text not null default '/register',
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_hero_banners_updated_at on public.hero_banners;
create trigger trg_hero_banners_updated_at
  before update on public.hero_banners
  for each row execute function public.set_updated_at();

alter table public.hero_banners enable row level security;

drop policy if exists "hero_banners_public_read" on public.hero_banners;
create policy "hero_banners_public_read" on public.hero_banners
  for select using (is_active = true or public.is_admin());

drop policy if exists "hero_banners_admin_write" on public.hero_banners;
create policy "hero_banners_admin_write" on public.hero_banners
  for all using (public.is_admin()) with check (public.is_admin());

grant select on public.hero_banners to anon, authenticated;
grant insert, update, delete on public.hero_banners to authenticated;

-- Seed 3 banner default Throttle Warriors (hanya jika tabel masih kosong)
insert into public.hero_banners (
  headline, description, image_url, image_alt,
  primary_cta_label, primary_cta_href,
  secondary_cta_label, secondary_cta_href,
  sort_order, is_active
)
select * from (
  values
    (
      'FLY. BUILD. TRADE.',
      'Indonesia''s free-to-join FPV drone squadron. Trade verified member spareparts, gear up with official merch, or rent race-ready livestreaming kits for your next event.',
      '/images/image_1.png',
      'Custom 5-inch FPV drone banking mid-air inside a dark industrial hangar',
      'Explore Marketplace',
      '/shop',
      'Join Free',
      '/register',
      1,
      true
    ),
    (
      'TW NIGHT SERIES.',
      '48 pilots, 120 heats under the LED gates at PIK 2 Warehouse. Catch the Round 1 podium recap or register your quad for the West Java Spec Cup.',
      '/images/image_2.png',
      'TW Night Series Round 1 illuminated LED race gates in Jakarta',
      'Read Event Recap',
      '/events',
      'Register Pilot',
      '/events/register',
      2,
      true
    ),
    (
      'STREAM EVERY HEAT.',
      'Book our Pelican-cased Ground Station Streamer Pack from Rp 150.000 / day with Basecamp pickup or instant courier delivery.',
      '/images/image_3.png',
      'FPV ground station livestreaming desk with multi-feed monitors',
      'Book Streamer Gear',
      '/rentals',
      'Book Repair Bench',
      '/repair-booking',
      3,
      true
    )
) as seed(
  headline, description, image_url, image_alt,
  primary_cta_label, primary_cta_href,
  secondary_cta_label, secondary_cta_href,
  sort_order, is_active
)
where not exists (select 1 from public.hero_banners);
