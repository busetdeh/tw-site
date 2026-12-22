-- ============================================================================
-- Migration: Custom Event Registration Forms (1-to-1 unique assignment per event)
-- Jalankan di Supabase Dashboard -> SQL Editor
-- ============================================================================

create table if not exists public.event_registration_forms (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  -- UNIQUE memastikan 1 form registrasi hanya bisa dipakai oleh 1 event saja
  event_id uuid unique references public.events(id) on delete set null,
  fields jsonb not null default '[]'::jsonb,
  registration_fee integer not null default 0 check (registration_fee >= 0),
  payment_enabled boolean not null default false,
  payment_methods text[] not null default array['transfer']::text[],
  payment_instructions text,
  payment_qr_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_event_reg_forms_updated_at on public.event_registration_forms;
create trigger trg_event_reg_forms_updated_at
  before update on public.event_registration_forms
  for each row execute function public.set_updated_at();

alter table public.event_registrations
  add column if not exists form_id uuid references public.event_registration_forms(id) on delete set null,
  add column if not exists custom_answers jsonb not null default '{}'::jsonb,
  add column if not exists amount_paid integer not null default 0 check (amount_paid >= 0),
  add column if not exists payment_method text,
  add column if not exists payment_status text not null default 'free' check (payment_status in ('free', 'pending', 'paid', 'rejected')),
  add column if not exists payment_proof_url text;

alter table public.event_registration_forms enable row level security;

drop policy if exists "event_reg_forms_public_read" on public.event_registration_forms;
create policy "event_reg_forms_public_read" on public.event_registration_forms
  for select using (true);

drop policy if exists "event_reg_forms_admin_write" on public.event_registration_forms;
create policy "event_reg_forms_admin_write" on public.event_registration_forms
  for all using (public.is_admin()) with check (public.is_admin());

grant select on public.event_registration_forms to anon, authenticated;
grant insert, update, delete on public.event_registration_forms to authenticated;
