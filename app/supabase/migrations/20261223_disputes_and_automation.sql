-- ============================================================================
-- Migration: Order Disputes, Notification Queue & Escrow Auto-Maintenance
-- Jalankan di Supabase Dashboard -> SQL Editor
-- ============================================================================

-- 1. Order Disputes / Sengketa & Pembatalan
create table if not exists public.order_disputes (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  sub_order_id uuid references public.sub_orders(id) on delete set null,
  opened_by uuid not null references public.profiles(id) on delete cascade,
  reason text not null,
  evidence_urls text[] not null default '{}',
  status text not null default 'open' check (status in ('open', 'under_review', 'resolved_refund', 'resolved_release', 'cancelled')),
  admin_note text,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_order_disputes_updated_at on public.order_disputes;
create trigger trg_order_disputes_updated_at
  before update on public.order_disputes
  for each row execute function public.set_updated_at();

alter table public.order_disputes enable row level security;

drop policy if exists "order_disputes_select_own_or_admin" on public.order_disputes;
create policy "order_disputes_select_own_or_admin" on public.order_disputes
  for select using (opened_by = auth.uid() or public.is_admin());

drop policy if exists "order_disputes_insert_own" on public.order_disputes;
create policy "order_disputes_insert_own" on public.order_disputes
  for insert with check (opened_by = auth.uid());

drop policy if exists "order_disputes_admin_write" on public.order_disputes;
create policy "order_disputes_admin_write" on public.order_disputes
  for update using (public.is_admin()) with check (public.is_admin());

grant select, insert on public.order_disputes to authenticated;
grant update, delete on public.order_disputes to authenticated;

-- 2. Notification Logs (WhatsApp / Email queue)
create table if not exists public.notification_logs (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid references public.profiles(id) on delete set null,
  channel text not null check (channel in ('whatsapp', 'email', 'in_app')),
  event_type text not null,
  target text,
  title text not null,
  body text not null,
  status text not null default 'queued' check (status in ('queued', 'sent', 'failed')),
  created_at timestamptz not null default now()
);

alter table public.notification_logs enable row level security;

drop policy if exists "notification_logs_own_or_admin" on public.notification_logs;
create policy "notification_logs_own_or_admin" on public.notification_logs
  for select using (recipient_id = auth.uid() or public.is_admin());

drop policy if exists "notification_logs_admin_all" on public.notification_logs;
create policy "notification_logs_admin_all" on public.notification_logs
  for all using (public.is_admin()) with check (public.is_admin());

grant select on public.notification_logs to authenticated;
grant insert, update, delete on public.notification_logs to authenticated;
