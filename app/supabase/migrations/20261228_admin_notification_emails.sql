-- Additional admin notification emails managed from Admin Dashboard.
-- Note: emails configured in server env `ADMIN_NOTIFICATION_EMAIL` remain active
-- and are intentionally NOT stored or displayed in the dashboard.
alter table public.platform_settings
  add column if not exists admin_notification_emails text[] not null default '{}'::text[];

-- Enable Supabase Realtime on products & seller_payouts for Seller Hub auto-refresh.
do $$ begin
  alter publication supabase_realtime add table public.products;
exception when duplicate_object then null; end $$;

do $$ begin
  alter publication supabase_realtime add table public.seller_payouts;
exception when duplicate_object then null; end $$;
