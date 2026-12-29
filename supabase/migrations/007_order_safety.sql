-- One id per checkout attempt. Sending the same order twice returns the first one.
alter table public.orders add column if not exists request_id uuid;
create unique index if not exists idx_orders_student_request on public.orders(student_id, request_id);

-- Unmarked until the vendor chooses, so nothing is called vegetarian by default
alter table public.menu_items add column if not exists diet text;

-- The forms check these too, but a vendor or admin can call the API directly.
do $$
declare
  c record;
begin
  for c in select * from (values
    ('menu_items', 'menu_items_diet_check', $c$diet in ('veg', 'egg', 'nonveg')$c$),
    ('menu_items', 'menu_items_price_check', 'price between 1 and 1000000'),
    ('menu_items', 'menu_items_preparation_check', 'preparation_minutes between 0 and 1440'),
    ('outlets', 'outlets_slot_interval_check', 'slot_interval_minutes between 5 and 240'),
    ('outlets', 'outlets_slot_capacity_check', 'max_orders_per_slot between 1 and 1000'),
    ('order_items', 'order_items_quantity_check', 'quantity between 1 and 50')
  ) as v(tbl, name, rule) loop
    if not exists (select 1 from pg_constraint where conname = c.name) then
      execute format('alter table public.%I add constraint %I check (%s)', c.tbl, c.name, c.rule);
    end if;
  end loop;
end $$;

-- Sold-out items stay on the menu, marked as sold out. Vendors delete the ones they no longer sell.
drop policy if exists menu_items_public_read on public.menu_items;
create policy menu_items_public_read on public.menu_items for select using (true);
grant delete on public.menu_items to authenticated;

-- As in 002, plus p_request_id and errors that say what to fix.
drop function if exists public.place_order(uuid, timestamptz, jsonb, integer);
create or replace function public.place_order(
  p_outlet_id uuid, p_slot_start timestamptz, p_items jsonb, p_expected_total integer, p_request_id uuid
)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_order_id uuid;
  v_slot_id uuid;
  v_slot record;
  v_total integer;
  v_prep integer;
  v_matched integer;
  v_sold_out text;
begin
  if p_request_id is null then
    raise exception 'Please reload the page and try again';
  end if;
  -- Makes one student's requests wait for each other, so a repeat always sees the first order
  perform 1 from public.profiles where id = auth.uid() and is_active for update;
  if not found then
    raise exception 'Please log in to place an order';
  end if;

  -- An order that was cancelled or refused must not block the same cart from being ordered again
  update public.orders set request_id = null
  where student_id = auth.uid() and request_id = p_request_id
    and order_status in ('CANCELLED', 'REJECTED', 'EXPIRED');
  select id into v_order_id from public.orders where student_id = auth.uid() and request_id = p_request_id;
  if found then
    return v_order_id;
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Your cart is empty';
  end if;
  if exists (
    select 1 from jsonb_to_recordset(p_items) as i(quantity integer)
    where i.quantity is null or i.quantity not between 1 and 50
  ) then
    raise exception 'Quantity must be between 1 and 50';
  end if;

  -- Holds the menu still, so the total and the saved items cannot disagree
  perform 1 from public.menu_items m
  where m.id in (select i.menu_item_id from jsonb_to_recordset(p_items) as i(menu_item_id uuid))
  order by m.id for share;

  -- Items cook in parallel, so an order takes as long as its slowest item.
  select count(*), sum(m.price * i.quantity), max(m.preparation_minutes)
  into v_matched, v_total, v_prep
  from jsonb_to_recordset(p_items) as i(menu_item_id uuid, quantity integer)
  join public.menu_items m on m.id = i.menu_item_id and m.outlet_id = p_outlet_id and m.is_available;

  if v_matched <> jsonb_array_length(p_items) then
    select string_agg(m.name, ', ' order by m.name) into v_sold_out
    from jsonb_to_recordset(p_items) as i(menu_item_id uuid)
    join public.menu_items m on m.id = i.menu_item_id and m.outlet_id = p_outlet_id and not m.is_available;
    if v_sold_out is not null then
      raise exception 'Sold out: %. Remove it from your cart to continue.', v_sold_out;
    end if;
    raise exception 'Something in your cart is no longer on the menu. Check your cart.';
  end if;
  if v_total is distinct from p_expected_total then
    raise exception 'Prices have changed. Check the new total, then place your order again.';
  end if;

  select * into v_slot
  from public.available_slots(p_outlet_id, (p_slot_start at time zone 'Asia/Kolkata')::date) a
  where a.slot_start = p_slot_start and a.remaining > 0;
  if not found then
    raise exception 'That pickup slot is no longer available. Please choose another.';
  end if;
  if p_slot_start < now() + v_prep * interval '1 minute' then
    raise exception 'This order needs % minutes to prepare. Please choose a later slot.', v_prep;
  end if;

  -- The conditional upsert is what stops two students taking the last place.
  insert into public.pickup_slots as ps (outlet_id, slot_start, slot_end, max_orders, reserved_orders)
  select o.id, v_slot.slot_start, v_slot.slot_end, o.max_orders_per_slot, 1
  from public.outlets o where o.id = p_outlet_id
  on conflict (outlet_id, slot_start) do update
    set reserved_orders = ps.reserved_orders + 1, max_orders = excluded.max_orders, updated_at = now()
    where ps.reserved_orders < excluded.max_orders
  returning ps.id into v_slot_id;
  if v_slot_id is null then
    raise exception 'That pickup slot just filled up. Please choose another.';
  end if;

  insert into public.orders (
    order_number, student_id, outlet_id, pickup_slot_id, subtotal, total_amount,
    scheduled_pickup_at, preparation_start_at, request_id
  ) values (
    'NM-' || upper(left(replace(gen_random_uuid()::text, '-', ''), 8)),
    auth.uid(), p_outlet_id, v_slot_id, v_total, v_total,
    p_slot_start, p_slot_start - v_prep * interval '1 minute', p_request_id
  ) returning id into v_order_id;

  insert into public.order_items (
    order_id, menu_item_id, item_name_snapshot, unit_price_snapshot, quantity,
    preparation_minutes_snapshot, total_price
  )
  select v_order_id, m.id, m.name, m.price, i.quantity, m.preparation_minutes, m.price * i.quantity
  from jsonb_to_recordset(p_items) as i(menu_item_id uuid, quantity integer)
  join public.menu_items m on m.id = i.menu_item_id;

  return v_order_id;
end $$;
revoke execute on function public.place_order(uuid, timestamptz, jsonb, integer, uuid) from public, anon;
grant execute on function public.place_order(uuid, timestamptz, jsonb, integer, uuid) to authenticated;

-- Vendors and college accounts are recognised by email, and only Google proves who owns one.
-- Holds even if the Email provider is left on in the Supabase dashboard.
create or replace function public.require_google()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.raw_app_meta_data ->> 'provider' is distinct from 'google' then
    raise exception 'Sign in with Google';
  end if;
  return new;
end $$;
revoke execute on function public.require_google() from public, anon, authenticated;
drop trigger if exists require_google on auth.users;
create trigger require_google before insert on auth.users
  for each row execute function public.require_google();

-- As in 005, plus an hourly limit: placing and cancelling over and over would keep alerting the kitchen.
create or replace function public.limit_upcoming_orders()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- Serialises one student's orders, so parallel requests cannot both pass the count
  perform 1 from public.profiles where id = new.student_id for update;
  if (select count(*) from public.orders
      where student_id = new.student_id and scheduled_pickup_at > now()
        and order_status in ('PLACED', 'ACCEPTED', 'PREPARING', 'READY')) >= 2 then
    raise exception 'You already have 2 upcoming orders. Collect or cancel one first.';
  end if;
  if (select count(*) from public.orders
      where student_id = new.student_id and created_at > now() - interval '1 hour') >= 10 then
    raise exception 'You have placed 10 orders in the last hour. Try again later.';
  end if;
  return new;
end $$;

-- The site reads available_slots, never this table, so booking counts need not be public
drop policy if exists pickup_slots_public_read on public.pickup_slots;
