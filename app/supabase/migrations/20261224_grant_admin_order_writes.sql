-- Grant authenticated write privileges on order, rental, and payout tables.
-- Access remains strictly restricted by existing RLS policies (public.is_admin() / owner checks).
-- Fixes 42501 "permission denied for table orders" on /admin/orders and /admin/pickup.

grant select, update on public.orders to authenticated;
grant select, update on public.sub_orders to authenticated;
grant select, update on public.rental_bookings to authenticated;
grant select, insert, update on public.seller_payouts to authenticated;
