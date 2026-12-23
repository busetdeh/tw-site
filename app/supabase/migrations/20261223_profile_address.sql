-- Add complete pilot address fields to profiles.
alter table public.profiles
  add column if not exists province_id text,
  add column if not exists street_address text,
  add column if not exists kelurahan text,
  add column if not exists kecamatan text,
  add column if not exists district_id text,
  add column if not exists subdistrict_id text,
  add column if not exists province_name text,
  add column if not exists rajaongkir_destination_id text,
  add column if not exists postal_code text;
