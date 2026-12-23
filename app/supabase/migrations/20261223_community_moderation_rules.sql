-- Pengaturan Filter Anti-SARA & Blacklisted Words untuk Community Feed
create table if not exists public.community_moderation_rules (
  id text primary key default 'global' check (id = 'global'),
  is_enabled boolean not null default true,
  action_mode text not null default 'flag_warning' check (action_mode in ('block', 'flag_warning')),
  blocked_words text[] not null default array[
    'adu domba',
    'rasis',
    'ujaran kebencian',
    'provokasi sara',
    'slot gacor',
    'judi online',
    'togel',
    'scam'
  ]::text[],
  warning_message text not null default 'Postingan Anda mengandung kata yang dibatasi oleh sistem moderasi komunitas (anti-SARA & etika diskusi).',
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

insert into public.community_moderation_rules (id)
values ('global')
on conflict (id) do nothing;

alter table public.community_moderation_rules enable row level security;

drop policy if exists "community_mod_rules_read_all" on public.community_moderation_rules;
create policy "community_mod_rules_read_all" on public.community_moderation_rules
  for select using (true);

drop policy if exists "community_mod_rules_admin_write" on public.community_moderation_rules;
create policy "community_mod_rules_admin_write" on public.community_moderation_rules
  for all using (public.is_admin())
  with check (public.is_admin());

grant select on public.community_moderation_rules to anon, authenticated;
grant insert, update, delete on public.community_moderation_rules to authenticated;

-- Izinkan auto-flag 'warning' saat user memposting teks yang terdeteksi filter
drop policy if exists "community_posts_insert_own" on public.community_posts;
create policy "community_posts_insert_own" on public.community_posts
  for insert with check (
    auth.uid() = author_id
    and moderation_status in ('active', 'warning')
  );
