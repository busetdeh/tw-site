-- Add Google Maps embed & metadata fields to fly_spots
alter table public.fly_spots
  add column if not exists map_embed_url text,
  add column if not exists best_time text,
  add column if not exists difficulty text not null default 'Intermediate',
  add column if not exists access_type text not null default 'Public';
