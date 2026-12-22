-- Optional album support for gallery_items
alter table public.gallery_items
  add column if not exists album_name text,
  add column if not exists media_urls text[] not null default '{}'::text[];
