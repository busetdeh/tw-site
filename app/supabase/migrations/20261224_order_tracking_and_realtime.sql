-- Order tracking enhancements & Supabase Realtime for incoming new orders.
-- 1) Optional tracking URL + rejection reason + payment review metadata on orders/sub_orders.
alter table public.orders
  add column if not exists rejection_reason text,
  add column if not exists reviewed_at timestamptz,
  add column if not exists reviewed_by uuid references public.profiles(id) on delete set null;

alter table public.sub_orders
  add column if not exists tracking_url text,
  add column if not exists picked_up_at timestamptz,
  add column if not exists shipped_at timestamptz;

-- 2) Enable Supabase Realtime on orders & sub_orders for live admin alerts.
do $$ begin
  alter publication supabase_realtime add table public.orders;
exception when duplicate_object then null; end $$;

do $$ begin
  alter publication supabase_realtime add table public.sub_orders;
exception when duplicate_object then null; end $$;
