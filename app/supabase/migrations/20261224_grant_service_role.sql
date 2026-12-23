-- Ensure service_role has full access to all public schema tables, sequences, and functions.
-- Fixes 42501 "permission denied for table products" (and orders/sub_orders/order_items/rental_bookings)
-- when server API routes (/api/checkout, /api/shipping/cost, /api/admin/members, /api/cron/maintenance)
-- query Supabase using SUPABASE_SERVICE_ROLE_KEY.

grant usage on schema public to service_role;

grant all privileges on all tables in schema public to service_role;
grant all privileges on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;

alter default privileges in schema public
  grant all privileges on tables to service_role;
alter default privileges in schema public
  grant all privileges on sequences to service_role;
alter default privileges in schema public
  grant execute on functions to service_role;
