-- Tambah kolom is_pinned untuk fitur "Pinned by Admin" di Community Feed
alter table public.community_posts
  add column if not exists is_pinned boolean not null default false;

create index if not exists idx_community_posts_pinned
  on public.community_posts(is_pinned, created_at desc);
