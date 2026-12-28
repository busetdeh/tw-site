-- Seller type support: allow both Pilot and Store (Toko Mitra) sellers
-- on the Throttle Warriors marketplace while keeping public_pilots view
-- backwards-compatible by appending new columns at the end.

alter table public.profiles
  add column if not exists seller_type text not null default 'pilot',
  add column if not exists store_name text;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'profiles_seller_type_check'
  ) then
    alter table public.profiles
      add constraint profiles_seller_type_check
      check (seller_type in ('pilot', 'store'));
  end if;
end $$;

create index if not exists idx_profiles_seller_type
  on public.profiles (seller_type);

-- Append seller_type and store_name to the end of public_pilots view so
-- CREATE OR REPLACE VIEW stays backwards-compatible with existing column order.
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
  created_at,
  seller_type,
  store_name
from public.profiles
where is_banned = false
  and deleted_at is null;

grant select on public.public_pilots to anon, authenticated;
