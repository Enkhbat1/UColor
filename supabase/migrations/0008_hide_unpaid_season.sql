-- The color type (orders.season) must stay secret until the order is paid: a pending order's season is the
-- result itself. Before this, "read own orders" let a signed-in buyer read it from the REST API in DevTools.
-- Now the browser can only read paid / refunded orders; pending, expired and failed ones are server-only.
-- The app works the same before and after this is applied (it only asks for paid / refunded rows).

drop policy if exists "read own orders" on public.orders;
create policy "read own orders" on public.orders for select
  using ((select auth.uid()) = user_id and status in ('paid', 'refunded'));
