-- Vendor and admin access. Student and public read policies are in 001.
-- Orders have no write policies on purpose: see place_order and update_order_status in 002.

grant usage on schema public to anon, authenticated;
grant select on public.outlets, public.menu_categories, public.menu_items, public.pickup_slots to anon, authenticated;
grant select on public.profiles, public.orders, public.order_items to authenticated;
grant insert, update on public.outlets, public.menu_categories, public.menu_items to authenticated;
grant update on public.profiles to authenticated;

drop policy if exists profiles_admin_select on public.profiles;
create policy profiles_admin_select on public.profiles
  for select using (public.is_admin());
drop policy if exists profiles_admin_update on public.profiles;
create policy profiles_admin_update on public.profiles
  for update using (public.is_admin()) with check (public.is_admin());

drop policy if exists outlets_admin_all on public.outlets;
create policy outlets_admin_all on public.outlets
  for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists outlets_vendor_select on public.outlets;
create policy outlets_vendor_select on public.outlets
  for select using (id = public.my_outlet_id());

drop policy if exists menu_categories_vendor_all on public.menu_categories;
create policy menu_categories_vendor_all on public.menu_categories
  for all using (outlet_id = public.my_outlet_id()) with check (outlet_id = public.my_outlet_id());
drop policy if exists menu_items_vendor_all on public.menu_items;
create policy menu_items_vendor_all on public.menu_items
  for all using (outlet_id = public.my_outlet_id()) with check (outlet_id = public.my_outlet_id());

drop policy if exists orders_vendor_select on public.orders;
create policy orders_vendor_select on public.orders
  for select using (outlet_id = public.my_outlet_id());
drop policy if exists order_items_vendor_select on public.order_items;
create policy order_items_vendor_select on public.order_items
  for select using (
    exists (select 1 from public.orders where orders.id = order_items.order_id and orders.outlet_id = public.my_outlet_id())
  );

-- Live order updates
do $$ begin
  alter publication supabase_realtime add table public.orders;
exception when duplicate_object then null;
end $$;
