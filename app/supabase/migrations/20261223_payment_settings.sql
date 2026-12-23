-- Pengaturan Pembayaran Checkout: QRIS & Transfer Manual
create table if not exists public.payment_settings (
  id text primary key default 'global' check (id = 'global'),
  qris_enabled boolean not null default true,
  qris_label text not null default 'QRIS Throttle Warriors',
  qris_image_url text,
  qris_instructions text not null default 'Scan kode QRIS di atas menggunakan mobile banking atau e-wallet Anda sesuai total tagihan, lalu lakukan konfirmasi.',
  manual_transfer_enabled boolean not null default true,
  manual_transfer_accounts jsonb not null default '[]'::jsonb,
  manual_transfer_instructions text not null default 'Transfer sesuai total tagihan ke salah satu rekening resmi Throttle Warriors di atas, lalu kirim bukti transfer ke WhatsApp Admin.',
  confirmation_whatsapp text,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

insert into public.payment_settings (id)
values ('global')
on conflict (id) do nothing;

alter table public.payment_settings enable row level security;

drop policy if exists "payment_settings_read_all" on public.payment_settings;
create policy "payment_settings_read_all" on public.payment_settings
  for select using (true);

drop policy if exists "payment_settings_admin_write" on public.payment_settings;
create policy "payment_settings_admin_write" on public.payment_settings
  for all using (public.is_admin())
  with check (public.is_admin());

grant select on public.payment_settings to anon, authenticated;
grant insert, update, delete on public.payment_settings to authenticated;
