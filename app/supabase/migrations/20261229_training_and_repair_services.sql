-- Dynamic Training / Lesson & Repair service programs
-- Plus optional link from repair_bookings to service_programs.

create table if not exists public.service_programs (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  category text not null default 'repair' check (category in ('training', 'repair')),
  title text not null,
  subtitle text,
  description text,
  price integer not null default 0 check (price >= 0),
  duration_label text,
  location text default 'TW Basecamp Jakarta Selatan',
  image_url text,
  is_published boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_service_programs_category
  on public.service_programs (category, is_published, sort_order);

alter table public.service_programs enable row level security;

drop policy if exists "service_programs_read_published" on public.service_programs;
create policy "service_programs_read_published" on public.service_programs
  for select using (is_published = true or public.is_admin());

drop policy if exists "service_programs_admin_write" on public.service_programs;
create policy "service_programs_admin_write" on public.service_programs
  for all using (public.is_admin())
  with check (public.is_admin());

grant select on public.service_programs to anon, authenticated;
grant insert, update, delete on public.service_programs to authenticated;

-- Optional program reference columns on repair_bookings
alter table public.repair_bookings
  add column if not exists service_program_id uuid references public.service_programs(id) on delete set null,
  add column if not exists service_category text not null default 'repair';

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'repair_bookings_service_category_check'
  ) then
    alter table public.repair_bookings
      add constraint repair_bookings_service_category_check
      check (service_category in ('training', 'repair'));
  end if;
end $$;

-- Seed starter programs (safe to re-run)
insert into public.service_programs (
  slug, category, title, subtitle, description, price, duration_label, location, image_url, is_published, sort_order
) values
  (
    '1-on-1-acro-coaching',
    'training',
    '1-on-1 Acro & Race Coaching',
    'Latihan terbang FPV bareng pilot berpengalaman',
    'Sesi coaching privat mulai dari simulator, throttle control, acro basic hingga race line & cornering.',
    250000,
    '2 Jam',
    'TW Basecamp Jakarta Selatan',
    '/images/image_1.png',
    true,
    1
  ),
  (
    'basic-fpv-build-class',
    'training',
    'Basic FPV Build & Betaflight Class',
    'Workshop merakit & setting drone dari nol',
    'Belajar soldering dasar, wiring FC/ESC/VTX/ELRS, flashing firmware, hingga konfigurasi Betaflight siap terbang.',
    350000,
    '3 Jam',
    'TW Basecamp Jakarta Selatan',
    '/images/repair/image_1.png',
    true,
    2
  ),
  (
    'esc-fc-soldering-repair',
    'repair',
    'ESC / FC Soldering & Repair',
    'Perbaikan crash, motor, dan konektor',
    'Servis komponen FPV, penggantian arm/motor/VTX, soldering ulang XT60 & FC/ESC dengan pengecekan smoke stopper.',
    150000,
    '1–2 Hari',
    'TW Basecamp Jakarta Selatan',
    '/images/repair/image_1.png',
    true,
    3
  ),
  (
    'blackbox-pid-filter-tune',
    'repair',
    'Blackbox PID & Filter Tune',
    'Hilangkan propwash & getaran di rekaman',
    'Analisis log Blackbox, penyesuaian filter gyro/RPM, dan PID tuning agar drone lebih smooth & responsif.',
    200000,
    '1 Hari',
    'TW Basecamp Jakarta Selatan',
    '/images/repair/image_1.png',
    true,
    4
  )
on conflict (slug) do nothing;
