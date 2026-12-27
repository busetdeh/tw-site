-- Homepage Highlight Promotions & Popup Modals
create table if not exists public.promotions (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  subtitle text,
  badge_text text not null default 'PROMO',
  image_url text,
  cta_label text not null default 'Lihat Promo',
  cta_href text not null default '/shop',
  promo_code text,
  show_as_highlight boolean not null default true,
  show_as_popup boolean not null default false,
  is_active boolean not null default true,
  starts_at timestamptz,
  ends_at timestamptz,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_promotions_updated_at on public.promotions;
create trigger trg_promotions_updated_at
  before update on public.promotions
  for each row execute function public.set_updated_at();

alter table public.promotions enable row level security;

drop policy if exists "promotions_read_active_or_admin" on public.promotions;
create policy "promotions_read_active_or_admin" on public.promotions
  for select using (is_active = true or public.is_admin());

drop policy if exists "promotions_admin_write" on public.promotions;
create policy "promotions_admin_write" on public.promotions
  for all using (public.is_admin())
  with check (public.is_admin());

grant select on public.promotions to anon, authenticated;
grant insert, update, delete on public.promotions to authenticated;
grant all privileges on public.promotions to service_role;
