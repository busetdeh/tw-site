-- Pilot management: ban & soft delete
-- Ban/deleted pilots disappear from the public roster and their community feed
-- posts (threads + replies) are hidden everywhere except for admins.

alter table public.profiles
  add column if not exists is_banned boolean not null default false,
  add column if not exists banned_at timestamptz,
  add column if not exists banned_by uuid references public.profiles(id) on delete set null,
  add column if not exists ban_reason text,
  add column if not exists deleted_at timestamptz,
  add column if not exists deleted_by uuid references public.profiles(id) on delete set null;

create index if not exists idx_profiles_moderation_status
  on public.profiles (is_banned, deleted_at);

-- Helper used by RLS. SECURITY DEFINER is required so anonymous visitors can
-- check an author's status without being able to read the profiles table.
create or replace function public.is_pilot_active(pilot_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = pilot_id
      and p.is_banned = false
      and p.deleted_at is null
  );
$$;

revoke all on function public.is_pilot_active(uuid) from public;
grant execute on function public.is_pilot_active(uuid) to anon, authenticated;

-- Public roster should no longer expose banned or soft-deleted pilots.
-- Column list/order must stay identical for CREATE OR REPLACE VIEW.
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
  created_at
from public.profiles
where is_banned = false
  and deleted_at is null;

grant select on public.public_pilots to anon, authenticated;

-- Community feed: hide posts/replies written by banned or soft-deleted pilots.
-- Admins still see everything for moderation purposes.
drop policy if exists "community_posts_select_visible" on public.community_posts;
create policy "community_posts_select_visible" on public.community_posts
  for select using (
    public.is_admin()
    or auth.uid() = author_id
    or (
      moderation_status in ('active', 'warning')
      and public.is_pilot_active(author_id)
    )
  );

-- Banned/deleted pilots can no longer create feed posts (even if an access
-- token from before the ban is still valid).
drop policy if exists "community_posts_insert_own" on public.community_posts;
create policy "community_posts_insert_own" on public.community_posts
  for insert with check (
    auth.uid() = author_id
    and moderation_status in ('active', 'warning')
    and public.is_pilot_active(auth.uid())
  );

-- A pilot can still edit their own profile, but must not be able to lift their
-- own ban, restore themselves, or grant themselves seller verification.
create or replace function public.guard_profile_moderation_fields()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_user in ('postgres', 'service_role')
     or coalesce(auth.role(), '') = 'service_role'
     or public.is_admin() then
    return new;
  end if;

  if new.is_banned is distinct from old.is_banned
     or new.banned_at is distinct from old.banned_at
     or new.banned_by is distinct from old.banned_by
     or new.ban_reason is distinct from old.ban_reason
     or new.deleted_at is distinct from old.deleted_at
     or new.deleted_by is distinct from old.deleted_by
     or new.is_seller_verified is distinct from old.is_seller_verified
     or new.role is distinct from old.role then
    raise exception 'Only admins can change pilot moderation fields.'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_profiles_guard_moderation on public.profiles;
create trigger trg_profiles_guard_moderation
  before update on public.profiles
  for each row execute function public.guard_profile_moderation_fields();
