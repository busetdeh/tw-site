-- Community Feed (ala Threads) + Admin Moderation (Warning Flag, Soft Remove, Restore)
create table if not exists public.community_posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  parent_id uuid references public.community_posts(id) on delete cascade,
  content text not null check (char_length(trim(content)) > 0 and char_length(content) <= 1000),
  tag text not null default 'general' check (tag in ('general', 'freestyle', 'race', 'repair', 'flyday', 'wtb')),
  images text[] not null default '{}',
  moderation_status text not null default 'active' check (moderation_status in ('active', 'warning', 'removed')),
  moderation_note text,
  moderated_by uuid references public.profiles(id) on delete set null,
  moderated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_community_posts_parent on public.community_posts(parent_id, created_at desc);
create index if not exists idx_community_posts_author on public.community_posts(author_id, created_at desc);
create index if not exists idx_community_posts_status on public.community_posts(moderation_status, created_at desc);

create table if not exists public.community_likes (
  post_id uuid not null references public.community_posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create index if not exists idx_community_likes_post on public.community_likes(post_id);

-- RLS
alter table public.community_posts enable row level security;
alter table public.community_likes enable row level security;

drop policy if exists "community_posts_select_visible" on public.community_posts;
create policy "community_posts_select_visible" on public.community_posts
  for select using (
    moderation_status in ('active', 'warning')
    or auth.uid() = author_id
    or public.is_admin()
  );

drop policy if exists "community_posts_insert_own" on public.community_posts;
create policy "community_posts_insert_own" on public.community_posts
  for insert with check (
    auth.uid() = author_id
    and moderation_status = 'active'
  );

drop policy if exists "community_posts_update_own_or_admin" on public.community_posts;
create policy "community_posts_update_own_or_admin" on public.community_posts
  for update using (
    auth.uid() = author_id or public.is_admin()
  )
  with check (
    auth.uid() = author_id or public.is_admin()
  );

drop policy if exists "community_posts_delete_own_or_admin" on public.community_posts;
create policy "community_posts_delete_own_or_admin" on public.community_posts
  for delete using (
    auth.uid() = author_id or public.is_admin()
  );

drop policy if exists "community_likes_read_all" on public.community_likes;
create policy "community_likes_read_all" on public.community_likes
  for select using (true);

drop policy if exists "community_likes_insert_own" on public.community_likes;
create policy "community_likes_insert_own" on public.community_likes
  for insert with check (auth.uid() = user_id);

drop policy if exists "community_likes_delete_own" on public.community_likes;
create policy "community_likes_delete_own" on public.community_likes
  for delete using (auth.uid() = user_id);

-- Grants
grant select on public.community_posts to anon, authenticated;
grant insert, update, delete on public.community_posts to authenticated;
grant select on public.community_likes to anon, authenticated;
grant insert, delete on public.community_likes to authenticated;

-- Optional: trigger updated_at if helper exists
drop trigger if exists trg_community_posts_updated_at on public.community_posts;
create or replace function public.set_community_posts_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger trg_community_posts_updated_at
  before update on public.community_posts
  for each row execute function public.set_community_posts_updated_at();
