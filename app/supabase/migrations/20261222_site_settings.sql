-- ============================================================================
-- Migration: Site Settings (Short Desc, Social Media, Basecamp Address)
-- Jalankan di Supabase Dashboard -> SQL Editor
-- ============================================================================

create table if not exists public.site_settings (
  id text primary key default 'global' check (id = 'global'),
  short_description text not null default 'Free-to-join Indonesian FPV drone community, member marketplace, and streamer gear rental.',
  address text not null default 'Jakarta Selatan',
  operating_hours text not null default 'Mon–Sun 10:00–20:00 WIB',
  contact_whatsapp text,
  contact_email text,
  instagram_url text,
  youtube_url text,
  tiktok_url text,
  discord_url text,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_site_settings_updated_at on public.site_settings;
create trigger trg_site_settings_updated_at
  before update on public.site_settings
  for each row execute function public.set_updated_at();

alter table public.site_settings enable row level security;

drop policy if exists "site_settings_public_read" on public.site_settings;
create policy "site_settings_public_read" on public.site_settings
  for select using (true);

drop policy if exists "site_settings_admin_write" on public.site_settings;
create policy "site_settings_admin_write" on public.site_settings
  for all using (public.is_admin()) with check (public.is_admin());

grant select on public.site_settings to anon, authenticated;
grant insert, update on public.site_settings to authenticated;

insert into public.site_settings (
  id, short_description, address, operating_hours
) values (
  'global',
  'Free-to-join Indonesian FPV drone community, member marketplace, and streamer gear rental.',
  'Jakarta Selatan',
  'Mon–Sun 10:00–20:00 WIB'
)
on conflict (id) do nothing;
