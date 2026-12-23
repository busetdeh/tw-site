-- ============================================================================
-- Throttle Warriors — Supabase PostgreSQL Schema, RLS, Triggers & Storage
-- Jalankan file ini di Supabase Dashboard -> SQL Editor (satu kali eksekusi).
-- ============================================================================

-- Extensions
create extension if not exists pgcrypto;
create extension if not exists btree_gist;

-- ----------------------------------------------------------------------------
-- Enums
-- ----------------------------------------------------------------------------
do $$ begin
  create type public.user_role as enum ('member', 'admin');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.listing_type as enum ('official_merch', 'sparepart', 'rental');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.item_condition as enum ('new', 'used');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.moderation_status as enum ('pending_review', 'approved', 'rejected');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.payment_status as enum ('pending', 'paid', 'expired', 'failed');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.fulfillment_status as enum (
    'waiting_payment', 'to_process', 'shipped', 'delivered', 'completed', 'cancelled'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.rental_status as enum (
    'reserved', 'picked_up', 'returned', 'deposit_refunded', 'deposit_forfeited', 'cancelled'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.payout_status as enum ('pending', 'transferred');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.fee_type as enum ('percentage', 'fixed', 'hybrid');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.payment_gateway as enum ('midtrans', 'xendit');
exception when duplicate_object then null; end $$;

-- ----------------------------------------------------------------------------
-- Helper Functions
-- ----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- 1. profiles
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  callsign text not null unique,
  full_name text not null default '',
  avatar_url text,
  whatsapp text,
  city_id text,
  city_name text,
  province_id text,
  street_address text,
  kelurahan text,
  kecamatan text,
  district_id text,
  subdistrict_id text,
  province_name text,
  rajaongkir_destination_id text,
  postal_code text,
  specialty text,
  role public.user_role not null default 'member',
  is_seller_verified boolean not null default false,
  payout_bank_info jsonb not null default '[]'::jsonb,
  bio text,
  socials jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Helper: cek apakah user saat ini adalah admin
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

-- Auto-create profile saat user baru mendaftar via Supabase Auth
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  raw_callsign text;
  final_callsign text;
begin
  raw_callsign := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'callsign'), ''),
    'pilot_' || substr(replace(new.id::text, '-', ''), 1, 6)
  );
  final_callsign := lower(regexp_replace(raw_callsign, '[^a-zA-Z0-9_]', '', 'g'));
  if length(final_callsign) < 3 then
    final_callsign := 'pilot_' || substr(replace(new.id::text, '-', ''), 1, 6);
  end if;

  if exists (select 1 from public.profiles where lower(callsign) = final_callsign) then
    final_callsign := final_callsign || '_' || substr(replace(new.id::text, '-', ''), 1, 4);
  end if;

  insert into public.profiles (id, callsign, full_name, avatar_url)
  values (
    new.id,
    final_callsign,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- View publik tanpa membocorkan data sensitif (whatsapp, payout_bank_info)
create or replace view public.public_pilots as
select
  id,
  callsign,
  full_name,
  avatar_url,
  city_name,
  specialty,
  bio,
  socials,
  is_seller_verified,
  created_at
from public.profiles;

grant select on public.public_pilots to anon, authenticated;

-- ----------------------------------------------------------------------------
-- 2. pilot_rigs
-- ----------------------------------------------------------------------------
create table if not exists public.pilot_rigs (
  id uuid primary key default gen_random_uuid(),
  pilot_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  category text not null default 'Freestyle',
  frame text,
  motors text,
  fc_esc text,
  vtx_system text,
  camera text,
  specs_summary text,
  photo_url text,
  is_primary boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_pilot_rigs_pilot on public.pilot_rigs(pilot_id);

-- ----------------------------------------------------------------------------
-- 3. platform_settings (global singleton)
-- ----------------------------------------------------------------------------
create table if not exists public.platform_settings (
  id text primary key default 'global' check (id = 'global'),
  seller_fee_type public.fee_type not null default 'percentage',
  seller_fee_percent numeric(5, 2) not null default 5.00 check (seller_fee_percent >= 0 and seller_fee_percent <= 50),
  seller_fee_fixed integer not null default 0 check (seller_fee_fixed >= 0),
  require_listing_approval boolean not null default true,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

insert into public.platform_settings (id, seller_fee_type, seller_fee_percent, seller_fee_fixed, require_listing_approval)
values ('global', 'percentage', 5.00, 0, true)
on conflict (id) do nothing;

-- Kalkulasi platform fee dinamis di sisi server/DB
create or replace function public.calculate_platform_fee(gross_amount integer)
returns integer
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  s record;
begin
  select * into s from public.platform_settings where id = 'global';
  if not found then
    return 0;
  end if;

  if s.seller_fee_type = 'percentage' then
    return round(gross_amount * (s.seller_fee_percent / 100.0))::integer;
  elsif s.seller_fee_type = 'fixed' then
    return least(gross_amount, s.seller_fee_fixed);
  else
    return least(gross_amount, round(gross_amount * (s.seller_fee_percent / 100.0))::integer + s.seller_fee_fixed);
  end if;
end;
$$;

-- ----------------------------------------------------------------------------
-- 4. products
-- ----------------------------------------------------------------------------
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.profiles(id) on delete cascade,
  listing_type public.listing_type not null,
  sku text,
  name text not null,
  slug text not null unique,
  description text,
  condition public.item_condition not null default 'new',
  base_price integer not null check (base_price >= 0),
  deposit_amount integer not null default 0 check (deposit_amount >= 0),
  weight_grams integer not null default 100 check (weight_grams >= 0),
  origin_city_id text,
  origin_city_name text,
  specs jsonb not null default '{}'::jsonb,
  images text[] not null default '{}'::text[],
  moderation_status public.moderation_status not null default 'pending_review',
  moderation_note text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_rental_requires_deposit
    check (listing_type <> 'rental' or deposit_amount > 0)
);

create index if not exists idx_products_type_status on public.products(listing_type, moderation_status, is_active);
create index if not exists idx_products_seller on public.products(seller_id);

drop trigger if exists trg_products_updated_at on public.products;
create trigger trg_products_updated_at
  before update on public.products
  for each row execute function public.set_updated_at();

-- Pastikan member non-admin tidak bisa self-approve listing saat insert/update
create or replace function public.enforce_listing_moderation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  require_approval boolean;
begin
  if public.is_admin() then
    return new;
  end if;

  select coalesce(require_listing_approval, true) into require_approval
  from public.platform_settings where id = 'global';

  if tg_op = 'INSERT' then
    if require_approval then
      new.moderation_status := 'pending_review';
      new.moderation_note := null;
    end if;
  elsif tg_op = 'UPDATE' then
    -- Jika member mengubah nama, harga, deskripsi, atau kondisi, wajib review ulang
    if require_approval and (
      new.name is distinct from old.name or
      new.base_price is distinct from old.base_price or
      new.description is distinct from old.description or
      new.condition is distinct from old.condition or
      new.images is distinct from old.images
    ) then
      new.moderation_status := 'pending_review';
      new.moderation_note := null;
    else
      -- Cegah manipulasi status moderasi langsung oleh member
      new.moderation_status := old.moderation_status;
      new.moderation_note := old.moderation_note;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_products_moderation on public.products;
create trigger trg_products_moderation
  before insert or update on public.products
  for each row execute function public.enforce_listing_moderation();

-- ----------------------------------------------------------------------------
-- 5. product_variants
-- ----------------------------------------------------------------------------
create table if not exists public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  sku text,
  label text not null,
  attributes jsonb not null default '{}'::jsonb,
  price_override integer check (price_override is null or price_override >= 0),
  stock integer not null default 0 check (stock >= 0)
);

create index if not exists idx_product_variants_product on public.product_variants(product_id);

-- ----------------------------------------------------------------------------
-- 6. orders (Master Payment)
-- ----------------------------------------------------------------------------
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  buyer_id uuid not null references public.profiles(id) on delete restrict,
  payment_status public.payment_status not null default 'pending',
  subtotal integer not null default 0 check (subtotal >= 0),
  shipping_total integer not null default 0 check (shipping_total >= 0),
  deposit_total integer not null default 0 check (deposit_total >= 0),
  total_amount integer not null default 0 check (total_amount >= 0),
  shipping_address jsonb not null default '{}'::jsonb,
  payment_gateway public.payment_gateway,
  payment_method text,
  payment_ref text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_orders_buyer on public.orders(buyer_id);

drop trigger if exists trg_orders_updated_at on public.orders;
create trigger trg_orders_updated_at
  before update on public.orders
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 7. sub_orders (Per Seller / Per Fulfillment)
-- ----------------------------------------------------------------------------
create table if not exists public.sub_orders (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  seller_id uuid not null references public.profiles(id) on delete restrict,
  fulfillment_status public.fulfillment_status not null default 'waiting_payment',
  courier text,
  shipping_cost integer not null default 0 check (shipping_cost >= 0),
  tracking_number text,
  subtotal integer not null default 0 check (subtotal >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_sub_orders_order on public.sub_orders(order_id);
create index if not exists idx_sub_orders_seller on public.sub_orders(seller_id);

drop trigger if exists trg_sub_orders_updated_at on public.sub_orders;
create trigger trg_sub_orders_updated_at
  before update on public.sub_orders
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 8. order_items
-- ----------------------------------------------------------------------------
create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  sub_order_id uuid not null references public.sub_orders(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete restrict,
  variant_id uuid references public.product_variants(id) on delete set null,
  quantity integer not null check (quantity > 0),
  unit_price integer not null check (unit_price >= 0),
  custom_notes text
);

create index if not exists idx_order_items_sub_order on public.order_items(sub_order_id);

-- ----------------------------------------------------------------------------
-- 9. rental_bookings (Anti-Double Booking via EXCLUDE USING gist)
-- ----------------------------------------------------------------------------
create table if not exists public.rental_bookings (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete restrict,
  renter_id uuid not null references public.profiles(id) on delete restrict,
  sub_order_id uuid references public.sub_orders(id) on delete set null,
  start_date date not null,
  end_date date not null,
  total_days integer generated always as ((end_date - start_date) + 1) stored,
  daily_rate integer not null check (daily_rate >= 0),
  deposit_amount integer not null check (deposit_amount > 0),
  rental_status public.rental_status not null default 'reserved',
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_rental_dates check (end_date >= start_date),
  constraint no_double_booking exclude using gist (
    product_id with =,
    daterange(start_date, end_date, '[]') with &&
  ) where (rental_status not in ('cancelled', 'deposit_refunded', 'deposit_forfeited'))
);

create index if not exists idx_rental_bookings_product_dates on public.rental_bookings(product_id, start_date, end_date);
create index if not exists idx_rental_bookings_renter on public.rental_bookings(renter_id);

drop trigger if exists trg_rental_bookings_updated_at on public.rental_bookings;
create trigger trg_rental_bookings_updated_at
  before update on public.rental_bookings
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 10. seller_payouts
-- ----------------------------------------------------------------------------
create table if not exists public.seller_payouts (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.profiles(id) on delete restrict,
  sub_order_id uuid not null unique references public.sub_orders(id) on delete restrict,
  gross_amount integer not null check (gross_amount >= 0),
  platform_fee_snapshot jsonb not null default '{}'::jsonb,
  platform_fee integer not null default 0 check (platform_fee >= 0),
  net_amount integer generated always as (greatest(gross_amount - platform_fee, 0)) stored,
  payout_status public.payout_status not null default 'pending',
  transfer_proof_url text,
  paid_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_seller_payouts_seller on public.seller_payouts(seller_id);

-- ----------------------------------------------------------------------------
-- 11. events & event_registrations
-- ----------------------------------------------------------------------------
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  category text not null default 'Fun Fly',
  location text not null,
  city text,
  event_date timestamptz not null,
  description text,
  cover_image text,
  max_participants integer,
  registration_fee integer not null default 0 check (registration_fee >= 0),
  is_published boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.event_registrations (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  pilot_id uuid not null references public.profiles(id) on delete cascade,
  rig_id uuid references public.pilot_rigs(id) on delete set null,
  vtx_system text,
  qr_code_ref text not null unique default ('TW-EVT-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))),
  checked_in_at timestamptz,
  created_at timestamptz not null default now(),
  unique (event_id, pilot_id)
);

-- ----------------------------------------------------------------------------
-- 11b. news & events blog
-- ----------------------------------------------------------------------------
create table if not exists public.news_posts (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  category text not null check (category in ('recap', 'rules', 'gear', 'chapter')),
  category_label text not null,
  summary text not null,
  content text not null,
  cover_image text not null,
  image_alt text not null,
  location text not null default 'Indonesia',
  published_at timestamptz not null default now(),
  author_name text not null default 'Throttle Warriors',
  author_avatar text,
  read_minutes integer not null default 4 check (read_minutes > 0),
  is_featured boolean not null default false,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_news_posts_published_at on public.news_posts(published_at desc);
create index if not exists idx_news_posts_category on public.news_posts(category);

drop trigger if exists trg_news_posts_updated_at on public.news_posts;
create trigger trg_news_posts_updated_at
  before update on public.news_posts
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 12. Supporting Tables (RajaOngkir Cache, Fly Spots, Gallery, Repair Bench)
-- ----------------------------------------------------------------------------
create table if not exists public.shipping_rate_cache (
  cache_key text primary key,
  origin_city_id text not null,
  destination_city_id text not null,
  weight_grams integer not null,
  rates jsonb not null,
  expires_at timestamptz not null default (now() + interval '24 hours'),
  created_at timestamptz not null default now()
);

create table if not exists public.fly_spots (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  city text not null,
  spot_type text not null default 'Freestyle',
  coordinates text,
  description text,
  cover_image text,
  safety_notes text,
  is_published boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.gallery_items (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null default 'Freestyle',
  pilot_id uuid references public.profiles(id) on delete set null,
  media_type text not null default 'photo' check (media_type in ('photo', 'video')),
  media_url text not null,
  thumbnail_url text,
  is_featured boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.repair_bookings (
  id uuid primary key default gen_random_uuid(),
  booking_code text not null unique default ('REP-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6))),
  pilot_id uuid not null references public.profiles(id) on delete cascade,
  rig_id uuid references public.pilot_rigs(id) on delete set null,
  service_type text not null,
  issue_notes text,
  scheduled_at timestamptz not null,
  estimated_fee integer not null default 0 check (estimated_fee >= 0),
  status text not null default 'booked' check (status in ('booked', 'in_progress', 'done', 'cancelled')),
  created_at timestamptz not null default now()
);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.pilot_rigs enable row level security;
alter table public.platform_settings enable row level security;
alter table public.products enable row level security;
alter table public.product_variants enable row level security;
alter table public.orders enable row level security;
alter table public.sub_orders enable row level security;
alter table public.order_items enable row level security;
alter table public.rental_bookings enable row level security;
alter table public.seller_payouts enable row level security;
alter table public.events enable row level security;
alter table public.event_registrations enable row level security;
alter table public.shipping_rate_cache enable row level security;
alter table public.fly_spots enable row level security;
alter table public.gallery_items enable row level security;
alter table public.repair_bookings enable row level security;
alter table public.news_posts enable row level security;

-- profiles (data privat seperti whatsapp & payout_bank_info hanya untuk owner / admin)
drop policy if exists "profiles_select_own_or_admin" on public.profiles;
create policy "profiles_select_own_or_admin" on public.profiles
  for select using (auth.uid() = id or public.is_admin());

drop policy if exists "profiles_update_own_or_admin" on public.profiles;
create policy "profiles_update_own_or_admin" on public.profiles
  for update using (auth.uid() = id or public.is_admin())
  with check (
    public.is_admin()
    or (auth.uid() = id and role = (select p.role from public.profiles p where p.id = auth.uid()))
  );

drop policy if exists "profiles_insert_admin" on public.profiles;
create policy "profiles_insert_admin" on public.profiles
  for insert to authenticated
  with check (public.is_admin());

-- pilot_rigs
drop policy if exists "pilot_rigs_public_read" on public.pilot_rigs;
create policy "pilot_rigs_public_read" on public.pilot_rigs
  for select using (true);

drop policy if exists "pilot_rigs_manage_own" on public.pilot_rigs;
create policy "pilot_rigs_manage_own" on public.pilot_rigs
  for all using (auth.uid() = pilot_id or public.is_admin())
  with check (auth.uid() = pilot_id or public.is_admin());

-- platform_settings
drop policy if exists "platform_settings_read_all" on public.platform_settings;
create policy "platform_settings_read_all" on public.platform_settings
  for select using (true);

drop policy if exists "platform_settings_admin_write" on public.platform_settings;
create policy "platform_settings_admin_write" on public.platform_settings
  for all using (public.is_admin()) with check (public.is_admin());

-- products
drop policy if exists "products_public_approved" on public.products;
create policy "products_public_approved" on public.products
  for select using (
    (moderation_status = 'approved' and is_active = true)
    or seller_id = auth.uid()
    or public.is_admin()
  );

drop policy if exists "products_insert_own" on public.products;
create policy "products_insert_own" on public.products
  for insert with check (auth.uid() = seller_id or public.is_admin());

drop policy if exists "products_update_own" on public.products;
create policy "products_update_own" on public.products
  for update using (auth.uid() = seller_id or public.is_admin())
  with check (auth.uid() = seller_id or public.is_admin());

drop policy if exists "products_delete_own" on public.products;
create policy "products_delete_own" on public.products
  for delete using (auth.uid() = seller_id or public.is_admin());

-- product_variants
drop policy if exists "product_variants_select" on public.product_variants;
create policy "product_variants_select" on public.product_variants
  for select using (
    exists (
      select 1 from public.products p
      where p.id = product_id
        and ((p.moderation_status = 'approved' and p.is_active = true) or p.seller_id = auth.uid() or public.is_admin())
    )
  );

drop policy if exists "product_variants_manage" on public.product_variants;
create policy "product_variants_manage" on public.product_variants
  for all using (
    exists (select 1 from public.products p where p.id = product_id and (p.seller_id = auth.uid() or public.is_admin()))
  )
  with check (
    exists (select 1 from public.products p where p.id = product_id and (p.seller_id = auth.uid() or public.is_admin()))
  );

-- orders
drop policy if exists "orders_select_own_or_admin" on public.orders;
create policy "orders_select_own_or_admin" on public.orders
  for select using (buyer_id = auth.uid() or public.is_admin());

drop policy if exists "orders_admin_manage" on public.orders;
create policy "orders_admin_manage" on public.orders
  for all using (public.is_admin()) with check (public.is_admin());

-- sub_orders
drop policy if exists "sub_orders_select_participants" on public.sub_orders;
create policy "sub_orders_select_participants" on public.sub_orders
  for select using (
    seller_id = auth.uid()
    or public.is_admin()
    or exists (select 1 from public.orders o where o.id = order_id and o.buyer_id = auth.uid())
  );

drop policy if exists "sub_orders_seller_update_tracking" on public.sub_orders;
create policy "sub_orders_seller_update_tracking" on public.sub_orders
  for update using (seller_id = auth.uid() or public.is_admin())
  with check (seller_id = auth.uid() or public.is_admin());

-- order_items
drop policy if exists "order_items_select_participants" on public.order_items;
create policy "order_items_select_participants" on public.order_items
  for select using (
    public.is_admin()
    or exists (
      select 1 from public.sub_orders s
      left join public.orders o on o.id = s.order_id
      where s.id = sub_order_id and (s.seller_id = auth.uid() or o.buyer_id = auth.uid())
    )
  );

-- rental_bookings
drop policy if exists "rental_bookings_select_participants" on public.rental_bookings;
create policy "rental_bookings_select_participants" on public.rental_bookings
  for select using (renter_id = auth.uid() or public.is_admin());

drop policy if exists "rental_bookings_admin_manage" on public.rental_bookings;
create policy "rental_bookings_admin_manage" on public.rental_bookings
  for all using (public.is_admin()) with check (public.is_admin());

-- seller_payouts
drop policy if exists "seller_payouts_select_own_or_admin" on public.seller_payouts;
create policy "seller_payouts_select_own_or_admin" on public.seller_payouts
  for select using (seller_id = auth.uid() or public.is_admin());

drop policy if exists "seller_payouts_admin_manage" on public.seller_payouts;
create policy "seller_payouts_admin_manage" on public.seller_payouts
  for all using (public.is_admin()) with check (public.is_admin());

-- events & event_registrations
drop policy if exists "events_public_read" on public.events;
create policy "events_public_read" on public.events
  for select using (is_published = true or public.is_admin());

drop policy if exists "events_admin_write" on public.events;
create policy "events_admin_write" on public.events
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "news_posts_public_read" on public.news_posts;
create policy "news_posts_public_read" on public.news_posts
  for select using (is_published = true or public.is_admin());

drop policy if exists "news_posts_admin_write" on public.news_posts;
create policy "news_posts_admin_write" on public.news_posts
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "event_registrations_own_or_admin" on public.event_registrations;
create policy "event_registrations_own_or_admin" on public.event_registrations
  for select using (pilot_id = auth.uid() or public.is_admin());

drop policy if exists "event_registrations_insert_own" on public.event_registrations;
create policy "event_registrations_insert_own" on public.event_registrations
  for insert with check (pilot_id = auth.uid() or public.is_admin());

-- fly_spots, gallery_items, repair_bookings
drop policy if exists "fly_spots_public_read" on public.fly_spots;
create policy "fly_spots_public_read" on public.fly_spots
  for select using (is_published = true or public.is_admin());

drop policy if exists "fly_spots_admin_write" on public.fly_spots;
create policy "fly_spots_admin_write" on public.fly_spots
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "gallery_public_read" on public.gallery_items;
create policy "gallery_public_read" on public.gallery_items
  for select using (true);

drop policy if exists "gallery_member_insert" on public.gallery_items;
create policy "gallery_member_insert" on public.gallery_items
  for insert with check (auth.uid() = pilot_id or public.is_admin());

drop policy if exists "gallery_admin_manage" on public.gallery_items;
create policy "gallery_admin_manage" on public.gallery_items
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "repair_bookings_own_or_admin" on public.repair_bookings;
create policy "repair_bookings_own_or_admin" on public.repair_bookings
  for all using (pilot_id = auth.uid() or public.is_admin())
  with check (pilot_id = auth.uid() or public.is_admin());

-- shipping_rate_cache hanya diakses oleh service role / admin
drop policy if exists "shipping_cache_admin_only" on public.shipping_rate_cache;
create policy "shipping_cache_admin_only" on public.shipping_rate_cache
  for all using (public.is_admin()) with check (public.is_admin());

-- ============================================================================
-- STORAGE BUCKETS (WebP-friendly, max 5MB per file)
-- ============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('avatars', 'avatars', true, 2097152, array['image/webp', 'image/jpeg', 'image/png']),
  ('rigs', 'rigs', true, 5242880, array['image/webp', 'image/jpeg', 'image/png']),
  ('products', 'products', true, 5242880, array['image/webp', 'image/jpeg', 'image/png']),
  ('gallery', 'gallery', true, 5242880, array['image/webp', 'image/jpeg', 'image/png']),
  ('payout-proofs', 'payout-proofs', false, 5242880, array['image/webp', 'image/jpeg', 'image/png', 'application/pdf'])
on conflict (id) do nothing;

-- Public read untuk bucket publik
drop policy if exists "public_media_read" on storage.objects;
create policy "public_media_read" on storage.objects
  for select using (bucket_id in ('avatars', 'rigs', 'products', 'gallery'));

-- Authenticated member hanya boleh upload ke folder miliknya ({user_id}/...)
drop policy if exists "member_upload_own_folder" on storage.objects;
create policy "member_upload_own_folder" on storage.objects
  for insert to authenticated
  with check (
    bucket_id in ('avatars', 'rigs', 'products', 'gallery')
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "member_delete_own_folder" on storage.objects;
create policy "member_delete_own_folder" on storage.objects
  for delete to authenticated
  using (
    bucket_id in ('avatars', 'rigs', 'products', 'gallery')
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin())
  );

-- Bucket privat bukti transfer payout hanya untuk admin & seller terkait
drop policy if exists "payout_proofs_admin_all" on storage.objects;
create policy "payout_proofs_admin_all" on storage.objects
  for all to authenticated
  using (bucket_id = 'payout-proofs' and public.is_admin())
  with check (bucket_id = 'payout-proofs' and public.is_admin());

-- ============================================================================
-- EXPLICIT GRANTS (wajib untuk project Supabase terbaru)
-- ============================================================================
grant usage on schema public to anon, authenticated;

-- Public read tables (RLS tetap aktif membatasi baris yang boleh dibaca)
grant select on public.public_pilots to anon, authenticated;
grant select on public.platform_settings to anon, authenticated;
grant select on public.products to anon, authenticated;
grant select on public.product_variants to anon, authenticated;
grant select on public.pilot_rigs to anon, authenticated;
grant select on public.events to anon, authenticated;
grant select on public.fly_spots to anon, authenticated;
grant select on public.gallery_items to anon, authenticated;

-- Authenticated user privileges (dibatasi ketat oleh RLS per user_id / role)
grant select, insert, update on public.profiles to authenticated;
grant insert, update, delete on public.pilot_rigs to authenticated;
grant insert, update, delete on public.products to authenticated;
grant insert, update, delete on public.product_variants to authenticated;
grant select on public.orders to authenticated;
grant select, update on public.sub_orders to authenticated;
grant select on public.order_items to authenticated;
grant select on public.rental_bookings to authenticated;
grant select on public.seller_payouts to authenticated;
grant select, insert on public.event_registrations to authenticated;
grant insert on public.gallery_items to authenticated;
grant select, insert, update, delete on public.repair_bookings to authenticated;
grant select, insert, update, delete on public.platform_settings to authenticated;
grant select, insert, update, delete on public.events to authenticated;
grant select, insert, update, delete on public.fly_spots to authenticated;
grant select on public.news_posts to anon, authenticated;
grant select, insert, update, delete on public.news_posts to authenticated;
grant select, insert, update, delete on public.shipping_rate_cache to authenticated;
grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.calculate_platform_fee(integer) to anon, authenticated;

-- ============================================================================
-- REALTIME PUBLICATION (auto-refresh marketplace products & variants)
-- ============================================================================
do $$ begin
  alter publication supabase_realtime add table public.products;
exception when duplicate_object then null; end $$;

do $$ begin
  alter publication supabase_realtime add table public.product_variants;
exception when duplicate_object then null; end $$;

do $$ begin
  alter publication supabase_realtime add table public.community_posts;
exception when duplicate_object then null; end $$;

do $$ begin
  alter publication supabase_realtime add table public.community_likes;
exception when duplicate_object then null; end $$;
