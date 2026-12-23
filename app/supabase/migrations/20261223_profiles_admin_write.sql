-- Allow an authenticated admin to create a profile row for a newly-created Auth user.
drop policy if exists "profiles_insert_admin" on public.profiles;
create policy "profiles_insert_admin" on public.profiles
  for insert to authenticated
  with check (public.is_admin());

grant insert on public.profiles to authenticated;
