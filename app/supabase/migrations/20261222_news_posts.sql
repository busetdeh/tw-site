-- News & Events Blog content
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

alter table public.news_posts enable row level security;

drop policy if exists "news_posts_public_read" on public.news_posts;
create policy "news_posts_public_read" on public.news_posts
  for select using (is_published = true);

drop policy if exists "news_posts_admin_write" on public.news_posts;
create policy "news_posts_admin_write" on public.news_posts
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

grant select on public.news_posts to anon, authenticated;
grant insert, update, delete on public.news_posts to authenticated;
