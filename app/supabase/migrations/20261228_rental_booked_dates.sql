-- Public-safe availability calendar for rental gear.
-- Exposes only the blocked date ranges per product (no renter / pricing data).
-- The status filter matches the no_double_booking exclusion constraint.
create or replace view public.rental_booked_dates as
select
  product_id,
  start_date,
  end_date
from public.rental_bookings
where rental_status not in ('cancelled', 'deposit_refunded', 'deposit_forfeited');

grant select on public.rental_booked_dates to anon, authenticated;
